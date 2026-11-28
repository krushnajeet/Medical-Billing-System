# -*- coding: utf-8 -*-
"""
Purchase Return Management Module for Aarogyam Medical Billing System.
Manages medicine returns to pharmaceutical distributors/suppliers, original inward GRN purchase bill
reconciliation, batch inventory decrementing, supplier debit notes, credit note tracking,
supplier ledger reconciliation, PDF debit note vouchers, and audit trails.
"""

import io
import csv
import uuid
import datetime
from typing import Dict, Any, List, Optional, Tuple

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

from python_app.core.database import JSONDatabase, get_iso_now
from python_app.core.models import (
    PurchaseReturn, Purchase, Supplier, Medicine, MedicineBatch, parse_money, to_minor_units
)

def _sanitize_csv_cell(val: Any) -> str:
    """Neutralize CSV formula injection attacks (=, +, -, @)."""
    s = str(val or '').strip()
    if s and s[0] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + s
    return s

class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas for dynamic total page count."""
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_number(num_pages)
            super().showPage()
        super().save()

    def draw_page_number(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748B"))
        page_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(A4[0] - 36, 24, page_text)
        self.drawString(36, 24, "Aarogyam Pharmacy ERP - Official Purchase Return / Debit Note Document")
        self.restoreState()


class PurchaseReturnManagementEngine:
    """Core domain engine for Purchase Returns (Vendor/Supplier Medicine Returns & Debit Notes)."""

    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Compute real-time dynamic KPI metrics across all purchase returns matching Section 10 requirements."""
        db.load()
        returns_raw = db._data.get('tables', {}).get('purchase_returns', [])

        total_returns = len(returns_raw)
        today_str = datetime.datetime.now().strftime('%Y-%m-%d')
        month_prefix = datetime.datetime.now().strftime('%Y-%m')

        full_bill_returns_count = 0
        partial_bill_returns_count = 0
        separate_returns_count = 0

        today_returns_count = 0
        this_month_returns_count = 0
        total_returned_qty = 0
        total_return_amount = 0.0

        credit_notes_received_count = 0
        credit_notes_received_amount = 0.0
        pending_credit_notes_count = 0
        pending_credit_notes_amount = 0.0
        pending_supplier_refunds_count = 0
        pending_supplier_refunds_amount = 0.0

        completed_returns_count = 0
        pending_approval_count = 0

        for r in returns_raw:
            is_cancelled = r.get('status') == 'CANCELLED'
            r_type = r.get('returnType') or 'PARTIAL_PURCHASE_BILL_RETURN'
            r_date = str(r.get('returnDate') or r.get('createdAt') or '')[:10]

            if r_type == 'FULL_PURCHASE_BILL_RETURN':
                full_bill_returns_count += 1
            elif r_type == 'SEPARATE_SUPPLIER_RETURN':
                separate_returns_count += 1
            else:
                partial_bill_returns_count += 1

            if r_date == today_str:
                today_returns_count += 1
            if r_date.startswith(month_prefix):
                this_month_returns_count += 1

            if r.get('approvalStatus') == 'PENDING_APPROVAL':
                pending_approval_count += 1

            if not is_cancelled:
                completed_returns_count += 1
                ret_amt = parse_money(r.get('totalReturnAmount') if r.get('totalReturnAmount') is not None else r.get('returnAmount'))
                total_return_amount += ret_amt

                items = r.get('items', [])
                for it in items:
                    qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
                    total_returned_qty += qty

                settle_method = str(r.get('settlementMethod') or '').upper()
                settle_stat = str(r.get('settlementStatus') or '').upper()
                cn_no = str(r.get('creditNoteNumber') or '').strip()

                if cn_no and not cn_no.startswith('CN-PR-') and settle_stat == 'SETTLED':
                    credit_notes_received_count += 1
                    credit_notes_received_amount += ret_amt
                elif settle_stat in ('PENDING', 'PARTIAL') or not settle_stat:
                    if settle_method == 'SUPPLIER_REFUND':
                        pending_supplier_refunds_count += 1
                        pending_supplier_refunds_amount += ret_amt
                    else:
                        pending_credit_notes_count += 1
                        pending_credit_notes_amount += ret_amt

        return {
            "totalSupplierReturns": total_returns,
            "totalPurchaseReturns": total_returns,
            "fullPurchaseBillReturns": full_bill_returns_count,
            "partialPurchaseBillReturns": partial_bill_returns_count,
            "separateMedicineReturns": separate_returns_count,
            "todayReturns": today_returns_count,
            "thisMonthReturns": this_month_returns_count,
            "totalReturnedQuantity": total_returned_qty,
            "totalReturnAmount": round(total_return_amount, 2),
            "creditNotesReceived": credit_notes_received_count,
            "creditNotesReceivedCount": credit_notes_received_count,
            "creditNotesReceivedAmount": round(credit_notes_received_amount, 2),
            "pendingCreditNotes": pending_credit_notes_count,
            "pendingCreditNotesCount": pending_credit_notes_count,
            "pendingCreditNotesAmount": round(pending_credit_notes_amount, 2),
            "pendingSupplierRefunds": pending_supplier_refunds_count,
            "pendingSupplierRefundsCount": pending_supplier_refunds_count,
            "pendingSupplierRefundsAmount": round(pending_supplier_refunds_amount, 2),
            "completedSupplierReturns": completed_returns_count,
            "completedReturns": completed_returns_count,
            "pendingApprovalCount": pending_approval_count
        }

    @staticmethod
    def get_already_returned_quantities(db: JSONDatabase, original_purchase_id: str) -> Dict[Tuple[str, str], int]:
        """
        Calculates already returned quantities for a given purchase bill across all active returns.
        Key: (medicineId, batchNumber) -> int total_returned_qty
        """
        returned_map = {}
        returns_raw = db._data.get('tables', {}).get('purchase_returns', [])
        for r in returns_raw:
            if r.get('status') == 'CANCELLED':
                continue
            orig_p_id = str(r.get('purchaseId') or r.get('purchaseInvoiceNumber') or '').strip().lower()
            target_p = str(original_purchase_id).strip().lower()
            if orig_p_id == target_p:
                for it in r.get('items', []):
                    m_id = str(it.get('medicineId') or '').strip()
                    b_no = str(it.get('batchNumber') or '').strip().upper()
                    q = int(it.get('returnQuantity') or it.get('quantity') or 0)
                    key = (m_id, b_no)
                    returned_map[key] = returned_map.get(key, 0) + q
        return returned_map

    @classmethod
    def search_original_purchases(cls, db: JSONDatabase, query: str = "", limit: int = 30) -> List[Dict[str, Any]]:
        """
        Search purchase bills by purchase ID, supplier invoice #, supplier name, or item batch.
        Augments each line item with purchasedQuantity, alreadyReturnedQuantity, and remainingReturnableQuantity.
        """
        db.load()
        q_clean = str(query or '').strip().lower()
        all_purchases = db._data.get('tables', {}).get('purchases', [])
        results = []

        for p in all_purchases:
            if p.get('status') in ('CANCELLED', 'REVERTED'):
                continue

            p_id = str(p.get('id') or p.get('_id') or '').lower()
            p_inv = str(p.get('purchaseInvoiceNumber') or '').lower()
            s_inv = str(p.get('supplierInvoiceNumber') or '').lower()
            s_name = str(p.get('supplierName') or '').lower()
            p_date = str(p.get('purchaseDate') or p.get('createdAt') or '')[:10]

            matches = False
            if not q_clean:
                matches = True
            elif (q_clean in p_inv or q_clean in p_id or q_clean in s_inv or q_clean in s_name or q_clean in p_date):
                matches = True
            else:
                for it in p.get('items', []):
                    m_name = str(it.get('medicineName') or '').lower()
                    b_no = str(it.get('batchNumber') or '').lower()
                    if q_clean in m_name or q_clean in b_no:
                        matches = True
                        break

            if matches:
                p_id = str(p.get('id') or p.get('_id') or p.get('purchaseInvoiceNumber') or '').strip()
                returned_map = cls.get_already_returned_quantities(db, p_id)
                # also check purchaseInvoiceNumber
                p_inv_raw = str(p.get('purchaseInvoiceNumber') or '').strip()
                if p_inv_raw and p_inv_raw != p_id:
                    map2 = cls.get_already_returned_quantities(db, p_inv_raw)
                    for k, v in map2.items():
                        returned_map[k] = returned_map.get(k, 0) + v

                augmented_items = []
                has_returnable_items = False
                total_returnable_qty = 0

                for it in p.get('items', []):
                    m_id = str(it.get('medicineId') or it.get('id') or '').strip()
                    b_no = str(it.get('batchNumber') or '').strip().upper()
                    bought_q = int(it.get('quantity') or 0)
                    already_ret = returned_map.get((m_id, b_no), 0)
                    rem_q = max(0, bought_q - already_ret)

                    if rem_q > 0:
                        has_returnable_items = True
                        total_returnable_qty += rem_q

                    p_price = parse_money(it.get('purchasePrice'))
                    disc_pct = float(it.get('discountPercent') or 0.0)
                    gst = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)

                    augmented_items.append({
                        "medicineId": m_id,
                        "medicineName": it.get('medicineName') or it.get('name') or '',
                        "genericName": it.get('genericName') or '',
                        "batchNumber": b_no,
                        "expiryDate": it.get('expiryDate') or '',
                        "purchasedQuantity": bought_q,
                        "alreadyReturnedQuantity": already_ret,
                        "remainingReturnableQuantity": rem_q,
                        "purchasePrice": p_price,
                        "mrp": parse_money(it.get('mrp')) or p_price,
                        "discountPercent": disc_pct,
                        "gstRate": gst,
                        "taxableAmount": parse_money(it.get('taxableAmount')),
                        "taxAmount": parse_money(it.get('taxAmount')),
                        "totalAmount": parse_money(it.get('totalAmount'))
                    })

                tot_amt = parse_money(p.get('totalAmount'))
                results.append({
                    "id": p_id,
                    "purchaseInvoiceNumber": p.get('purchaseInvoiceNumber') or p_id,
                    "supplierInvoiceNumber": p.get('supplierInvoiceNumber') or '',
                    "purchaseDate": p.get('purchaseDate') or p.get('createdAt') or '',
                    "supplierId": p.get('supplierId') or '',
                    "supplierName": p.get('supplierName') or '',
                    "supplierGstin": p.get('supplierGstin') or '',
                    "totalAmount": tot_amt,
                    "paidAmount": parse_money(p.get('paidAmount')),
                    "outstandingAmount": parse_money(p.get('outstandingAmount')),
                    "status": p.get('status') or 'RECEIVED',
                    "items": augmented_items,
                    "hasReturnableItems": has_returnable_items,
                    "totalReturnableQuantity": total_returnable_qty
                })

        results.sort(key=lambda x: str(x.get('purchaseDate') or ''), reverse=True)
        return results[:limit]

    @classmethod
    def get_original_purchase_with_return_state(cls, db: JSONDatabase, purchase_id_or_no: str) -> Dict[str, Any]:
        """Fetch a specific purchase bill with item-level returnable state and return history."""
        matches = cls.search_original_purchases(db, query=purchase_id_or_no, limit=10)
        target = None
        target_clean = str(purchase_id_or_no).strip().lower()
        for m in matches:
            if (m.get('purchaseInvoiceNumber', '').lower() == target_clean or
                str(m.get('id', '')).lower() == target_clean or
                m.get('supplierInvoiceNumber', '').lower() == target_clean):
                target = m
                break
        if not target and matches:
            target = matches[0]

        if not target:
            raise ValueError(f"Purchase bill '{purchase_id_or_no}' not found.")

        # Attach linked purchase returns
        returns_raw = db._data.get('tables', {}).get('purchase_returns', [])
        linked_returns = []
        for r in returns_raw:
            orig_id = str(r.get('purchaseId') or r.get('purchaseInvoiceNumber') or '').strip().lower()
            if orig_id in (target['id'].lower(), target['purchaseInvoiceNumber'].lower()):
                linked_returns.append(r)

        target['returnHistory'] = linked_returns
        return target

    # =========================================================================
    # OPTION C VERIFICATION TOOL: PREVIOUS PURCHASES SCANNER
    # =========================================================================
    @classmethod
    def verify_previous_purchases(
        cls,
        db: JSONDatabase,
        supplier_id: str = "",
        supplier_name: str = "",
        supplier_gstin: str = "",
        medicine_name: str = "",
        batch_number: str = "",
        date_from: str = "",
        date_to: str = ""
    ) -> List[Dict[str, Any]]:
        """
        Verification tool for Option C (Separate Supplier Returns):
        Searches historical purchase records to verify whether supplier actually sold this drug/batch to store.
        """
        db.load()
        all_purchases = db._data.get('tables', {}).get('purchases', [])
        candidates = []

        s_id_clean = supplier_id.strip().lower()
        s_name_clean = supplier_name.strip().lower()
        s_gstin_clean = supplier_gstin.strip().lower()
        m_clean = medicine_name.strip().lower()
        b_clean = batch_number.strip().lower()

        for p in all_purchases:
            if p.get('status') in ('CANCELLED', 'REVERTED'):
                continue

            p_date = str(p.get('purchaseDate') or p.get('createdAt') or '')[:10]
            if date_from and p_date < date_from:
                continue
            if date_to and p_date > date_to:
                continue

            p_supp_id = str(p.get('supplierId') or '').lower()
            p_supp_name = str(p.get('supplierName') or '').lower()
            p_supp_gstin = str(p.get('supplierGstin') or '').lower()

            supp_match = bool(
                (s_id_clean and s_id_clean in p_supp_id) or
                (s_name_clean and s_name_clean in p_supp_name) or
                (s_gstin_clean and s_gstin_clean in p_supp_gstin)
            )

            for it in p.get('items', []):
                it_name = str(it.get('medicineName') or it.get('name') or '').lower()
                it_batch = str(it.get('batchNumber') or '').lower()

                med_match = bool(m_clean and m_clean in it_name)
                batch_match = bool(b_clean and b_clean in it_batch)

                match_score = 0
                if batch_match:
                    match_score += 40
                if supp_match:
                    match_score += 30
                if med_match:
                    match_score += 20

                if match_score >= 30 or supp_match or batch_match:
                    candidates.append({
                        "purchaseId": p.get('id') or p.get('_id'),
                        "purchaseInvoiceNumber": p.get('purchaseInvoiceNumber') or p.get('id'),
                        "supplierInvoiceNumber": p.get('supplierInvoiceNumber') or '',
                        "purchaseDate": p_date,
                        "supplierId": p.get('supplierId'),
                        "supplierName": p.get('supplierName'),
                        "supplierGstin": p.get('supplierGstin') or '',
                        "medicineName": it.get('medicineName') or it.get('name'),
                        "batchNumber": it.get('batchNumber'),
                        "expiryDate": it.get('expiryDate') or '',
                        "purchasedQuantity": it.get('quantity'),
                        "purchasePrice": parse_money(it.get('purchasePrice')),
                        "mrp": parse_money(it.get('mrp')),
                        "gstRate": float(it.get('gstRate') if it.get('gstRate') is not None else 12.0),
                        "matchScore": match_score
                    })

        candidates.sort(key=lambda x: (x.get('matchScore', 0), str(x.get('purchaseDate', ''))), reverse=True)
        return candidates[:20]

    # =========================================================================
    # OPTION A: FULL ORIGINAL PURCHASE BILL RETURN
    # =========================================================================
    @classmethod
    def create_full_purchase_bill_return(
        cls,
        db: JSONDatabase,
        data: Optional[Dict[str, Any]] = None,
        current_user: Optional[Dict[str, Any]] = None,
        **kwargs
    ) -> PurchaseReturn:
        """
        Option A: Returns ALL remaining returnable quantities across every line item on a purchase bill.
        Calculates eligible return amounts at original purchased unit prices, discounts, and GST.
        Decrements available batch and master medicine stock.
        """
        payload = dict(data or {})
        payload.update(kwargs)
        purchase_ref = str(
            payload.get('purchaseId') or
            payload.get('purchaseInvoiceNumber') or
            payload.get('purchase_reference') or
            payload.get('purchaseReference') or ''
        ).strip()
        if not purchase_ref:
            raise ValueError("Original purchase bill reference is required for Full Bill Return.")

        orig_p = cls.get_original_purchase_with_return_state(db, purchase_ref)
        if not orig_p:
            raise ValueError(f"Purchase bill '{purchase_ref}' could not be resolved.")

        if orig_p.get('status') in ('CANCELLED', 'REVERTED'):
            raise ValueError("Cannot return a cancelled purchase bill.")

        items_to_return = []
        for it in orig_p.get('items', []):
            rem_qty = int(it.get('remainingReturnableQuantity') or 0)
            if rem_qty > 0:
                items_to_return.append({
                    "medicineId": it.get('medicineId'),
                    "medicineName": it.get('medicineName'),
                    "batchNumber": it.get('batchNumber'),
                    "returnQuantity": rem_qty,
                    "returnReason": payload.get('returnReason') or payload.get('reason') or "Full Purchase Bill Return",
                    "condition": payload.get('inspectionResult') or "APPROVED_FOR_RETURN"
                })

        if not items_to_return:
            raise ValueError(f"All medicines on purchase bill #{orig_p.get('purchaseInvoiceNumber') or purchase_ref} have already been returned.")

        full_data = dict(payload)
        full_data['purchaseId'] = orig_p.get('id') or orig_p.get('purchaseInvoiceNumber') or purchase_ref
        full_data['returnType'] = 'FULL_PURCHASE_BILL_RETURN'
        full_data['items'] = items_to_return
        full_data['isOriginalPurchaseVerified'] = True
        full_data['approvalStatus'] = 'APPROVED'
        if 'settlement_method' in full_data and not full_data.get('settlementMethod'):
            full_data['settlementMethod'] = full_data['settlement_method']
        return cls.create_purchase_return(db, full_data, current_user)

    # =========================================================================
    # OPTION B: PARTIAL PURCHASE BILL RETURN (MULTIPLE MEDICINES)
    # =========================================================================
    @classmethod
    def create_partial_purchase_bill_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> PurchaseReturn:
        """
        Option B: Returns selected medicines and partial quantities from an original purchase bill.
        Validates returnQuantity <= remainingReturnableQuantity per item.
        """
        partial_data = dict(data)
        if 'purchaseReference' in partial_data and not partial_data.get('purchaseId'):
            partial_data['purchaseId'] = partial_data['purchaseReference']
        if 'purchase_reference' in partial_data and not partial_data.get('purchaseId'):
            partial_data['purchaseId'] = partial_data['purchase_reference']
        if 'reason' in partial_data and not partial_data.get('returnReason'):
            partial_data['returnReason'] = partial_data['reason']
        partial_data['returnType'] = 'PARTIAL_PURCHASE_BILL_RETURN'
        partial_data['isOriginalPurchaseVerified'] = True
        partial_data['approvalStatus'] = 'APPROVED'
        return cls.create_purchase_return(db, partial_data, current_user)

    # =========================================================================
    # OPTION C: SEPARATE SUPPLIER MEDICINE RETURN (WITHOUT PURCHASE BILL)
    # =========================================================================
    @classmethod
    def create_separate_supplier_medicine_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> PurchaseReturn:
        """
        Option C: Processes medicine returns to a supplier without requiring an original purchase bill.
        Supports scanning past purchase bills. If unverified, marked as UNVERIFIED / NO ORIGINAL PURCHASE BILL.
        Requires manager approval before restocking/settlement unless manager authorized upfront.
        """
        db.load()
        now_iso = get_iso_now()
        user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Store Manager'

        items_input = data.get('items', [])
        if not items_input:
            raise ValueError("Return must contain at least one medicine item.")

        supplier_id = str(data.get('supplierId') or '').strip()
        supplier_name = str(data.get('supplierName') or 'Unspecified Supplier').strip()
        supplier_gstin = str(data.get('supplierGstin') or '').strip()

        is_verified = bool(data.get('isOriginalPurchaseVerified', False))
        linked_invoice = str(data.get('purchaseInvoiceNumber') or '').strip()

        if not is_verified or not linked_invoice:
            linked_invoice = "UNVERIFIED / NO ORIGINAL PURCHASE BILL"
            is_verified = False

        manager_authorized = bool(data.get('managerAuthorized', False))
        approval_status = "APPROVED" if manager_authorized else "PENDING_APPROVAL"

        seq = db.get_next_sequence('purchase_returns')
        return_number = f"PR-{datetime.datetime.now().year}-{seq:05d}"
        credit_note = str(data.get('creditNoteNumber') or f"CN-{return_number}").strip()
        return_reason = str(data.get('returnReason') or 'Supplier Return - Defective/Expired').strip()

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        validated_items = []
        calc_taxable_total = 0.0
        calc_tax_total = 0.0
        calc_grand_total = 0.0

        for it in items_input:
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
            if ret_qty <= 0:
                continue

            rate = float(it.get('purchasePrice') or it.get('unitPrice') or 0.0)
            gst_rate = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)
            disc_pct = float(it.get('discountPercent') or 0.0)

            gross_line = round(rate * ret_qty, 2)
            disc_line = round((gross_line * disc_pct) / 100.0, 2)
            taxable_line = round(gross_line - disc_line, 2)
            tax_line = round((taxable_line * gst_rate) / 100.0, 2)
            item_tot = round(taxable_line + tax_line, 2)

            calc_taxable_total += taxable_line
            calc_tax_total += tax_line
            calc_grand_total += item_tot

            it_reason = str(it.get('returnReason') or return_reason).strip()
            packaging_cond = str(it.get('packagingCondition') or data.get('packagingCondition') or 'ORIGINAL_SEALED')
            physical_cond = str(it.get('physicalCondition') or data.get('physicalCondition') or 'INTACT')
            insp_res = str(it.get('inspectionResult') or data.get('inspectionResult') or 'APPROVED_FOR_RETURN')

            validated_items.append({
                "medicineId": m_id,
                "medicineName": str(it.get('medicineName') or 'Unknown Drug'),
                "batchNumber": b_no,
                "expiryDate": str(it.get('expiryDate') or ''),
                "purchasedQuantity": ret_qty,
                "returnQuantity": ret_qty,
                "purchasePrice": rate,
                "mrp": float(it.get('mrp') or rate),
                "discountPercent": disc_pct,
                "gstRate": gst_rate,
                "taxableAmount": taxable_line,
                "taxAmount": tax_line,
                "returnAmount": item_tot,
                "returnReason": it_reason,
                "packagingCondition": packaging_cond,
                "physicalCondition": physical_cond,
                "inspectionResult": insp_res,
                "inspectionNotes": str(it.get('inspectionNotes') or '')
            })

            # If manager authorized, decrement stock immediately
            if manager_authorized:
                for b in batches_table:
                    if (str(b.get('medicineId')).strip() == m_id and
                        str(b.get('batchNumber', '')).strip().upper() == b_no):
                        cur_q = int(b.get('quantity') or 0)
                        b['quantity'] = str(max(0, cur_q - ret_qty))
                        b['updatedAt'] = now_iso
                        break

                for m in medicines_table:
                    if m.get('medicineId') == m_id or m.get('_id') == m_id or m.get('id') == m_id:
                        cur_s = int(m.get('stock') or m.get('quantity') or 0)
                        m['stock'] = max(0, cur_s - ret_qty)
                        m['quantity'] = m['stock']
                        m['updatedAt'] = now_iso
                        break

                stock_movements.append({
                    "id": str(uuid.uuid4()),
                    "medicineId": m_id,
                    "medicineName": str(it.get('medicineName') or ''),
                    "batchNumber": b_no,
                    "type": "PURCHASE_RETURN",
                    "quantity": -ret_qty,
                    "refInvoice": return_number,
                    "reason": f"Separate Supplier Return #{return_number} - Dispatched to {supplier_name}",
                    "createdAt": now_iso
                })

        if not validated_items:
            raise ValueError("No valid items with quantity > 0.")

        settlement_method = str(data.get('settlementMethod') or 'CREDIT_NOTE').strip().upper()
        settlement_status = "SETTLED" if (manager_authorized and is_verified) else "PENDING"

        p_return = PurchaseReturn(
            id=str(uuid.uuid4()),
            returnNumber=return_number,
            returnType='SEPARATE_SUPPLIER_RETURN',
            purchaseId='',
            purchaseInvoiceNumber=linked_invoice,
            supplierInvoiceNumber=str(data.get('supplierInvoiceNumber') or ''),
            supplierId=supplier_id,
            supplierName=supplier_name,
            returnDate=str(data.get('returnDate') or now_iso.split('T')[0]),
            items=validated_items,
            totalReturnAmount=round(calc_grand_total, 2),
            taxAmount=round(calc_tax_total, 2),
            creditNoteNumber=credit_note if is_verified else '',
            creditNoteDate=str(data.get('creditNoteDate') or ''),
            creditNoteAmount=round(calc_grand_total, 2) if is_verified else 0.0,
            refundAmount=round(calc_grand_total, 2) if (settlement_method == 'SUPPLIER_REFUND' and manager_authorized) else 0.0,
            adjustmentAmount=round(calc_grand_total, 2) if (settlement_method == 'INVOICE_ADJUSTMENT' and manager_authorized) else 0.0,
            returnReason=return_reason,
            settlementMethod=settlement_method,
            settlementStatus=settlement_status,
            settlementReference=str(data.get('settlementReference') or ''),
            isOriginalPurchaseVerified=is_verified,
            approvalStatus=approval_status,
            approvedBy=user_name if manager_authorized else '',
            approvedAt=now_iso if manager_authorized else '',
            verificationNotes=str(data.get('verificationNotes') or ''),
            supportingProof=str(data.get('supportingProof') or ''),
            inspectionStatus=str(data.get('inspectionResult') or 'APPROVED_FOR_RETURN'),
            inspectedBy=user_name,
            inspectedAt=now_iso,
            packagingCondition=str(data.get('packagingCondition') or 'ORIGINAL_SEALED'),
            physicalCondition=str(data.get('physicalCondition') or 'INTACT'),
            inspectionResult=str(data.get('inspectionResult') or 'APPROVED_FOR_RETURN'),
            inspectionNotes=str(data.get('inspectionNotes') or ''),
            authorizedBy=user_name,
            status='COMPLETED',
            notes=str(data.get('notes') or ''),
            attachments=data.get('attachments') if isinstance(data.get('attachments'), list) else [],
            createdAt=now_iso,
            updatedAt=now_iso
        )

        returns_table = db._data.get('tables', {}).setdefault('purchase_returns', [])
        returns_table.append(p_return.to_dict())

        db.log_audit(
            user_id="admin",
            username=user_name,
            action="CREATE_SEPARATE_SUPPLIER_RETURN",
            entity="purchase_returns",
            entity_id=return_number,
            old_value="",
            new_value=f"Separate Supplier Return #{return_number} of ₹{round(calc_grand_total, 2)} for {supplier_name} ({approval_status})."
        )

        db.save()
        return p_return

    # =========================================================================
    # MANAGER APPROVAL & REJECTION WORKFLOW
    # =========================================================================
    @classmethod
    def approve_supplier_return(
        cls,
        db: JSONDatabase,
        return_id: Optional[str] = None,
        approver_name: Optional[str] = None,
        notes: str = "",
        **kwargs
    ) -> Dict[str, Any]:
        """Manager approves pending separate supplier return, decrements stock, and updates settlement."""
        db.load()
        now_iso = get_iso_now()
        ref = str(return_id or kwargs.get('return_number') or kwargs.get('returnNumber') or '').strip()
        approver = str(approver_name or kwargs.get('approved_by') or kwargs.get('approvedBy') or 'Store Manager').strip()

        returns_table = db._data.get('tables', {}).get('purchase_returns', [])
        target = None
        for r in returns_table:
            if r.get('id') == ref or r.get('_id') == ref or r.get('returnNumber') == ref:
                target = r
                break

        if not target:
            raise ValueError(f"Purchase return #{ref} not found.")

        if target.get('approvalStatus') == 'APPROVED':
            return {"success": True, "message": "Return is already approved.", "return": target}

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        for it in target.get('items', []):
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)

            for b in batches_table:
                if (str(b.get('medicineId')).strip() == m_id and
                    str(b.get('batchNumber', '')).strip().upper() == b_no):
                    cur_q = int(b.get('quantity') or 0)
                    b['quantity'] = str(max(0, cur_q - ret_qty))
                    b['updatedAt'] = now_iso
                    break

            for m in medicines_table:
                if m.get('medicineId') == m_id or m.get('_id') == m_id or m.get('id') == m_id:
                    cur_s = int(m.get('stock') or m.get('quantity') or 0)
                    m['stock'] = max(0, cur_s - ret_qty)
                    m['quantity'] = m['stock']
                    m['updatedAt'] = now_iso
                    break

            stock_movements.append({
                "id": str(uuid.uuid4()),
                "medicineId": m_id,
                "medicineName": str(it.get('medicineName') or ''),
                "batchNumber": b_no,
                "type": "PURCHASE_RETURN",
                "quantity": -ret_qty,
                "refInvoice": target.get('returnNumber'),
                "reason": f"Approved Separate Supplier Return #{target.get('returnNumber')}",
                "createdAt": now_iso
            })

        target['approvalStatus'] = 'APPROVED'
        target['approvedBy'] = approver
        target['approvedAt'] = now_iso
        target['notes'] = (target.get('notes', '') + f" | Approved by {approver}: {notes}").strip(' | ')
        target['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=approver,
            action="APPROVE_SUPPLIER_RETURN",
            entity="purchase_returns",
            entity_id=target.get('returnNumber'),
            old_value="PENDING_APPROVAL",
            new_value=f"Approved by {approver}. Notes: {notes}"
        )

        db.save()
        return {"success": True, "message": f"Supplier return #{target.get('returnNumber')} approved successfully.", "return": target}

    @classmethod
    def reject_supplier_return(
        cls,
        db: JSONDatabase,
        return_id: str,
        rejector_name: str = "Store Manager",
        reason: str = ""
    ) -> Dict[str, Any]:
        """Manager rejects separate supplier return."""
        db.load()
        now_iso = get_iso_now()
        returns_table = db._data.get('tables', {}).get('purchase_returns', [])
        target = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target = r
                break

        if not target:
            raise ValueError(f"Purchase return #{return_id} not found.")

        target['approvalStatus'] = 'REJECTED'
        target['rejectionReason'] = reason
        target['status'] = 'REJECTED'
        target['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=rejector_name,
            action="REJECT_SUPPLIER_RETURN",
            entity="purchase_returns",
            entity_id=target.get('returnNumber'),
            old_value="PENDING_APPROVAL",
            new_value=f"Rejected by {rejector_name}. Reason: {reason}"
        )

        db.save()
        return {"success": True, "message": f"Supplier return #{target.get('returnNumber')} rejected.", "return": target}

    # =========================================================================
    # SETTLEMENT PROCESSING
    # =========================================================================
    @classmethod
    def settle_purchase_return(
        cls,
        db: JSONDatabase,
        return_id: Optional[str] = None,
        settlement_data: Optional[Dict[str, Any]] = None,
        user_name: str = "Manager",
        **kwargs
    ) -> Dict[str, Any]:
        """Records supplier credit note, refund, or bill adjustment against a purchase return."""
        db.load()
        now_iso = get_iso_now()
        ref = str(return_id or kwargs.get('return_number') or kwargs.get('returnNumber') or '').strip()
        data = dict(settlement_data or {})
        data.update(kwargs)

        returns_table = db._data.get('tables', {}).get('purchase_returns', [])
        target = None
        for r in returns_table:
            if r.get('id') == ref or r.get('_id') == ref or r.get('returnNumber') == ref:
                target = r
                break

        if not target:
            raise ValueError(f"Purchase return #{ref} not found.")

        credit_note_num = str(data.get('creditNoteNumber') or data.get('credit_note_number') or '').strip()
        settlement_method = str(data.get('settlementMethod') or data.get('settlement_method') or 'CREDIT_NOTE').strip().upper()
        settlement_status = str(data.get('settlementStatus') or data.get('settlement_status') or 'SETTLED').strip().upper()
        settlement_ref = str(data.get('settlementReference') or data.get('settlement_reference') or '').strip()
        settle_amt = float(data.get('settlementAmount') or data.get('credit_note_amount') or data.get('creditNoteAmount') or target.get('totalReturnAmount') or 0.0)

        if credit_note_num:
            target['creditNoteNumber'] = credit_note_num
            target['creditNoteDate'] = str(data.get('creditNoteDate') or data.get('credit_note_date') or now_iso.split('T')[0])
            target['creditNoteAmount'] = settle_amt

        target['settlementMethod'] = settlement_method
        target['settlementStatus'] = settlement_status
        target['settlementReference'] = settlement_ref

        # If INVOICE_ADJUSTMENT: adjust supplier balance
        supplier_id = target.get('supplierId')
        if supplier_id and settlement_method == 'INVOICE_ADJUSTMENT' and settlement_status == 'SETTLED':
            suppliers_table = db._data.get('tables', {}).get('suppliers', [])
            for s in suppliers_table:
                if s.get('_id') == supplier_id or s.get('id') == supplier_id:
                    cur_due = parse_money(s.get('outstandingBalance'))
                    s['outstandingBalance'] = to_minor_units(max(0.0, cur_due - settle_amt))
                    s['currentBalance'] = s['outstandingBalance']
                    s['updatedAt'] = now_iso
                    break

        target['updatedAt'] = now_iso
        db.save()
        return {"success": True, "message": "Settlement recorded successfully.", "return": target}

    # =========================================================================
    # REPORTS AND ANALYTICS
    # =========================================================================
    @classmethod
    def get_purchase_return_reports(
        cls,
        db: JSONDatabase,
        report_type: str = "summary",
        start_date: str = "",
        end_date: str = "",
        supplier_id: str = ""
    ) -> Dict[str, Any]:
        """Generate specialized reporting datasets for purchase returns."""
        db.load()
        returns_raw = db._data.get('tables', {}).get('purchase_returns', [])
        filtered = []

        for r in returns_raw:
            r_date = str(r.get('returnDate') or r.get('createdAt') or '')[:10]
            if start_date and r_date < start_date:
                continue
            if end_date and r_date > end_date:
                continue
            if supplier_id and str(r.get('supplierId') or '').strip().lower() != str(supplier_id).strip().lower():
                continue
            filtered.append(r)

        total_returns = len(filtered)
        total_amount = sum(parse_money(r.get('totalReturnAmount') or r.get('returnAmount')) for r in filtered if r.get('status') != 'CANCELLED')
        total_items_qty = 0
        supplier_agg = {}
        reason_agg = {}

        for r in filtered:
            if r.get('status') == 'CANCELLED':
                continue
            s_name = r.get('supplierName') or 'Unspecified'
            amt = parse_money(r.get('totalReturnAmount') or r.get('returnAmount'))
            supplier_agg[s_name] = round(supplier_agg.get(s_name, 0.0) + amt, 2)

            for it in r.get('items', []):
                q = int(it.get('returnQuantity') or it.get('quantity') or 0)
                total_items_qty += q
                reason = it.get('returnReason') or r.get('returnReason') or 'Other'
                reason_agg[reason] = reason_agg.get(reason, 0) + q

        return {
            "success": True,
            "reportType": report_type,
            "totalReturns": total_returns,
            "totalAmount": round(total_amount, 2),
            "totalQuantity": total_items_qty,
            "supplierBreakdown": supplier_agg,
            "reasonBreakdown": reason_agg,
            "returns": filtered
        }

    @classmethod
    def create_purchase_return(
        cls,
        db: DatabaseAdapter,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> PurchaseReturn:
        """
        Create a validated purchase return, decrement batch & medicine inventory,
        adjust supplier balance, and issue debit note.
        """
        db.load()
        now_iso = get_iso_now()
        user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Store Manager'

        purchase_ref = str(data.get('purchaseId') or data.get('purchaseInvoiceNumber') or '').strip()
        if not purchase_ref:
            raise ValueError("Purchase bill reference (purchaseId or purchaseInvoiceNumber) is required.")

        orig_p = cls.get_original_purchase_with_return_state(db, purchase_ref)
        if not orig_p:
            raise ValueError(f"Original purchase bill '{purchase_ref}' could not be resolved.")

        if orig_p.get('status') in ('CANCELLED', 'REVERTED'):
            raise ValueError("Cannot create purchase return on a cancelled purchase bill.")

        items_input = data.get('items', [])
        if not items_input:
            raise ValueError("Return must contain at least one medicine item.")

        orig_items_map = {}
        for it in orig_p.get('items', []):
            key = (str(it.get('medicineId')).strip(), str(it.get('batchNumber')).strip().upper())
            orig_items_map[key] = it

        validated_return_items = []
        calc_taxable_total = 0.0
        calc_tax_total = 0.0
        calc_grand_return_total = 0.0

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        seq = db.get_next_sequence('purchase_returns')
        return_number = f"PR-{datetime.datetime.now().year}-{seq:05d}"
        credit_note = str(data.get('creditNoteNumber') or f"CN-{return_number}").strip()
        return_reason = str(data.get('returnReason') or 'Damaged Medicine').strip()

        for it in items_input:
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)

            if ret_qty <= 0:
                continue

            orig_item = orig_items_map.get((m_id, b_no))
            if not orig_item:
                raise ValueError(f"Item {it.get('medicineName') or m_id} (Batch {b_no}) was not found in original purchase bill.")

            rem_qty = orig_item.get('remainingReturnableQuantity', 0)
            if ret_qty > rem_qty:
                raise ValueError(
                    f"Return quantity ({ret_qty}) exceeds remaining returnable quantity ({rem_qty}) "
                    f"for {orig_item.get('medicineName')} (Batch {b_no})."
                )

            rate = float(orig_item.get('purchasePrice') or 0.0)
            gst_rate = float(orig_item.get('gstRate') if orig_item.get('gstRate') is not None else 12.0)
            disc_pct = float(orig_item.get('discountPercent') or 0.0)

            gross_line = round(rate * ret_qty, 2)
            disc_line = round((gross_line * disc_pct) / 100.0, 2)
            taxable_line = round(gross_line - disc_line, 2)
            tax_line = round((taxable_line * gst_rate) / 100.0, 2)
            item_tot = round(taxable_line + tax_line, 2)

            calc_taxable_total += taxable_line
            calc_tax_total += tax_line
            calc_grand_return_total += item_tot

            item_reason = str(it.get('returnReason') or return_reason).strip()

            validated_return_items.append({
                "medicineId": m_id,
                "medicineName": orig_item.get('medicineName') or '',
                "batchNumber": b_no,
                "purchasedQuantity": orig_item.get('purchasedQuantity', 0),
                "returnQuantity": ret_qty,
                "purchasePrice": rate,
                "mrp": float(orig_item.get('mrp') or rate),
                "discountPercent": disc_pct,
                "gstRate": gst_rate,
                "taxableAmount": taxable_line,
                "taxAmount": tax_line,
                "returnAmount": item_tot,
                "returnReason": item_reason
            })

            # Deduct from batch
            for b in batches_table:
                if (str(b.get('medicineId')).strip() == m_id and
                    str(b.get('batchNumber', '')).strip().upper() == b_no):
                    cur_q = int(b.get('quantity') or 0)
                    b['quantity'] = str(max(0, cur_q - ret_qty))
                    b['updatedAt'] = now_iso
                    break

            # Deduct from medicine master stock
            for m in medicines_table:
                if m.get('medicineId') == m_id or m.get('_id') == m_id or m.get('id') == m_id:
                    cur_s = int(m.get('stock') or m.get('quantity') or 0)
                    m['stock'] = max(0, cur_s - ret_qty)
                    m['quantity'] = m['stock']
                    m['updatedAt'] = now_iso
                    break

            # Log stock movement
            stock_movements.append({
                "id": str(uuid.uuid4()),
                "medicineId": m_id,
                "medicineName": orig_item.get('medicineName') or '',
                "batchNumber": b_no,
                "type": "PURCHASE_RETURN",
                "quantity": -ret_qty,
                "refInvoice": return_number,
                "reason": f"Supplier Return ({item_reason}) - Debit Note #{return_number}",
                "createdAt": now_iso
            })

        if not validated_return_items:
            raise ValueError("No valid items selected with return quantity > 0.")

        # Settlement handling
        settlement_method = str(data.get('settlementMethod') or 'CREDIT_NOTE').strip().upper()
        if settlement_method not in ('CREDIT_NOTE', 'SUPPLIER_REFUND', 'INVOICE_ADJUSTMENT', 'PENDING'):
            settlement_method = 'CREDIT_NOTE'

        settlement_status = str(data.get('settlementStatus') or 'SETTLED').strip().upper()
        supplier_id = orig_p.get('supplierId') or data.get('supplierId') or ''

        # Adjust supplier ledger if INVOICE_ADJUSTMENT or CREDIT_NOTE
        if supplier_id and calc_grand_return_total > 0 and settlement_method in ('INVOICE_ADJUSTMENT', 'CREDIT_NOTE'):
            suppliers_table = db._data.get('tables', {}).get('suppliers', [])
            for s in suppliers_table:
                if s.get('_id') == supplier_id or s.get('id') == supplier_id:
                    cur_due = parse_money(s.get('outstandingBalance'))
                    s['outstandingBalance'] = to_minor_units(max(0.0, cur_due - calc_grand_return_total))
                    s['currentBalance'] = s['outstandingBalance']
                    s['updatedAt'] = now_iso
                    break

        p_return = PurchaseReturn(
            id=str(uuid.uuid4()),
            returnNumber=return_number,
            returnType=str(data.get('returnType') or 'PARTIAL_PURCHASE_BILL_RETURN'),
            purchaseId=str(orig_p.get('id') or ''),
            purchaseInvoiceNumber=str(orig_p.get('purchaseInvoiceNumber') or ''),
            supplierInvoiceNumber=str(orig_p.get('supplierInvoiceNumber') or ''),
            supplierId=supplier_id,
            supplierName=orig_p.get('supplierName') or '',
            returnDate=str(data.get('returnDate') or now_iso.split('T')[0]),
            items=validated_return_items,
            totalReturnAmount=round(calc_grand_return_total, 2),
            taxAmount=round(calc_tax_total, 2),
            creditNoteNumber=credit_note,
            creditNoteDate=str(data.get('creditNoteDate') or now_iso.split('T')[0]),
            creditNoteAmount=round(calc_grand_return_total, 2) if settlement_method in ('CREDIT_NOTE', 'INVOICE_ADJUSTMENT') else 0.0,
            refundAmount=round(calc_grand_return_total, 2) if settlement_method == 'SUPPLIER_REFUND' else 0.0,
            adjustmentAmount=round(calc_grand_return_total, 2) if settlement_method == 'INVOICE_ADJUSTMENT' else 0.0,
            returnReason=return_reason,
            settlementMethod=settlement_method,
            settlementStatus=settlement_status,
            settlementReference=str(data.get('settlementReference') or ''),
            isOriginalPurchaseVerified=bool(data.get('isOriginalPurchaseVerified', True)),
            approvalStatus=str(data.get('approvalStatus') or 'APPROVED'),
            approvedBy=str(data.get('approvedBy') or user_name),
            approvedAt=str(data.get('approvedAt') or now_iso),
            authorizedBy=user_name,
            status='COMPLETED',
            notes=str(data.get('notes') or ''),
            createdAt=now_iso,
            updatedAt=now_iso
        )

        returns_table = db._data.get('tables', {}).setdefault('purchase_returns', [])
        returns_table.append(p_return.to_dict())

        db.log_audit(
            user_id="admin",
            username=user_name,
            action="CREATE_PURCHASE_RETURN",
            entity="purchase_returns",
            entity_id=return_number,
            old_value="",
            new_value=f"Purchase Return #{return_number} of ₹{round(calc_grand_return_total, 2)} issued to {p_return.supplierName}."
        )

        db.save()
        return p_return

    @classmethod
    def cancel_purchase_return(
        cls,
        db: JSONDatabase,
        return_id: str,
        reason: str,
        cancelled_by: str = "Administrator"
    ) -> Dict[str, Any]:
        """Cancel an existing purchase return and restore inventory and supplier ledger."""
        db.load()
        now_iso = get_iso_now()
        returns_table = db._data.get('tables', {}).get('purchase_returns', [])

        target = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target = r
                break

        if not target:
            raise ValueError(f"Purchase return #{return_id} not found.")

        if target.get('status') == 'CANCELLED':
            raise ValueError(f"Purchase return #{target.get('returnNumber')} is already cancelled.")

        # Restore inventory
        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        for it in target.get('items', []):
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()

            if ret_qty > 0:
                for b in batches_table:
                    if (str(b.get('medicineId')).strip() == m_id and
                        str(b.get('batchNumber', '')).strip().upper() == b_no):
                        cur_q = int(b.get('quantity') or 0)
                        b['quantity'] = str(cur_q + ret_qty)
                        b['updatedAt'] = now_iso
                        break

                for m in medicines_table:
                    if m.get('medicineId') == m_id or m.get('_id') == m_id or m.get('id') == m_id:
                        cur_s = int(m.get('stock') or m.get('quantity') or 0)
                        m['stock'] = cur_s + ret_qty
                        m['quantity'] = m['stock']
                        m['updatedAt'] = now_iso
                        break

                stock_movements.append({
                    "id": str(uuid.uuid4()),
                    "medicineId": m_id,
                    "medicineName": it.get('medicineName') or '',
                    "batchNumber": b_no,
                    "type": "PURCHASE_RETURN_REVERSAL",
                    "quantity": ret_qty,
                    "refInvoice": target.get('returnNumber'),
                    "reason": f"Cancellation of Debit Note #{target.get('returnNumber')}: {reason}",
                    "createdAt": now_iso
                })

        # Restore supplier balance
        supplier_id = target.get('supplierId')
        ret_amt = parse_money(target.get('totalReturnAmount') if target.get('totalReturnAmount') is not None else target.get('returnAmount'))
        if supplier_id and ret_amt > 0 and target.get('settlementMethod') in ('INVOICE_ADJUSTMENT', 'CREDIT_NOTE'):
            suppliers_table = db._data.get('tables', {}).get('suppliers', [])
            for s in suppliers_table:
                if s.get('_id') == supplier_id or s.get('id') == supplier_id:
                    cur_due = parse_money(s.get('outstandingBalance'))
                    s['outstandingBalance'] = to_minor_units(cur_due + ret_amt)
                    s['currentBalance'] = s['outstandingBalance']
                    s['updatedAt'] = now_iso
                    break

        target['status'] = 'CANCELLED'
        target['cancelledReason'] = reason
        target['cancelledAt'] = now_iso
        target['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=cancelled_by,
            action="CANCEL_PURCHASE_RETURN",
            entity="purchase_returns",
            entity_id=target.get('returnNumber'),
            old_value="COMPLETED",
            new_value=f"Cancelled: {reason}"
        )

        db.save()
        return {
            "success": True,
            "message": f"Purchase return #{target.get('returnNumber')} cancelled and inventory restored.",
            "return": target
        }

    @classmethod
    def generate_debit_note_pdf(cls, db: JSONDatabase, return_id: str) -> bytes:
        """Generate official PDF Purchase Return Voucher / Debit Note using ReportLab."""
        db.load()
        returns_table = db._data.get('tables', {}).get('purchase_returns', [])
        target = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target = r
                break

        if not target:
            raise ValueError(f"Purchase return #{return_id} not found.")

        settings = db.get_settings()
        shop_name = getattr(settings, 'shopName', 'AAROGYAM PHARMACY')
        shop_address = getattr(settings, 'shopAddress', 'Shop No. 4, Medical Square, MG Road, Mumbai, MH - 400001')
        shop_phone = getattr(settings, 'shopPhone', '+91 98765 43210')
        shop_gstin = getattr(settings, 'shopGstin', '27AABCA1234F1Z8')
        shop_dl = getattr(settings, 'shopDrugLicense', 'MH-TZ-20B-123456 / 21B-123457')

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=36,
            rightMargin=36,
            topMargin=36,
            bottomMargin=40
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'HeaderTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=16,
            leading=20,
            textColor=colors.HexColor('#0F172A'),
            alignment=1
        )
        subtitle_style = ParagraphStyle(
            'HeaderSub',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8.5,
            leading=12,
            textColor=colors.HexColor('#475569'),
            alignment=1
        )
        doc_type_style = ParagraphStyle(
            'DocType',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=11,
            leading=14,
            textColor=colors.HexColor('#DC2626'),
            alignment=1
        )
        meta_label_style = ParagraphStyle(
            'MetaLabel',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8,
            leading=10,
            textColor=colors.HexColor('#475569')
        )
        meta_val_style = ParagraphStyle(
            'MetaVal',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8.5,
            leading=11,
            textColor=colors.HexColor('#0F172A')
        )
        table_hdr_style = ParagraphStyle(
            'TableHdr',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8,
            leading=10,
            textColor=colors.white,
            alignment=1
        )
        table_cell_style = ParagraphStyle(
            'TableCell',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=10,
            textColor=colors.HexColor('#1E293B')
        )
        table_cell_right = ParagraphStyle(
            'TableCellR',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=10,
            textColor=colors.HexColor('#1E293B'),
            alignment=2
        )

        story = []

        # Header
        story.append(Paragraph(shop_name, title_style))
        story.append(Paragraph(f"{shop_address} | Phone: {shop_phone}", subtitle_style))
        story.append(Paragraph(f"GSTIN: <b>{shop_gstin}</b> | Drug License: <b>{shop_dl}</b>", subtitle_style))
        story.append(Spacer(1, 8))
        story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#DC2626'), spaceAfter=8))

        # Document Title Pill
        story.append(Paragraph("PURCHASE RETURN VOUCHER / VENDOR DEBIT NOTE", doc_type_style))
        story.append(Spacer(1, 10))

        # Metadata grid
        ret_no = target.get('returnNumber', '')
        ret_date = target.get('returnDate', '')
        p_inv = target.get('purchaseInvoiceNumber', '')
        s_inv = target.get('supplierInvoiceNumber', '-')
        supp_name = target.get('supplierName', 'Distributor')
        cn_no = target.get('creditNoteNumber', '-')
        settle_mode = target.get('settlementMethod', 'CREDIT_NOTE')
        auth_by = target.get('authorizedBy', 'Store Manager')

        meta_data = [
            [
                Paragraph("<b>Debit Note No:</b>", meta_label_style),
                Paragraph(f"<font color='#DC2626'><b>{ret_no}</b></font>", meta_val_style),
                Paragraph("<b>Purchase Bill / GRN:</b>", meta_label_style),
                Paragraph(f"<b>{p_inv}</b> (Supp Bill: {s_inv})", meta_val_style),
            ],
            [
                Paragraph("<b>Return Date:</b>", meta_label_style),
                Paragraph(ret_date, meta_val_style),
                Paragraph("<b>Supplier / Distributor:</b>", meta_label_style),
                Paragraph(f"<b>{supp_name}</b>", meta_val_style),
            ],
            [
                Paragraph("<b>Settlement Mode:</b>", meta_label_style),
                Paragraph(f"{settle_mode} (CN: {cn_no})", meta_val_style),
                Paragraph("<b>Authorized By:</b>", meta_label_style),
                Paragraph(auth_by, meta_val_style),
            ]
        ]

        meta_table = Table(meta_data, colWidths=[110, 150, 110, 153])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#FEF2F2')),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#FECACA')),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#FECACA')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ]))
        story.append(meta_table)
        story.append(Spacer(1, 12))

        # Items Table
        items_header = [
            Paragraph("#", table_hdr_style),
            Paragraph("Medicine Description", table_hdr_style),
            Paragraph("Batch", table_hdr_style),
            Paragraph("Reason", table_hdr_style),
            Paragraph("Ret Qty", table_hdr_style),
            Paragraph("Rate (₹)", table_hdr_style),
            Paragraph("GST %", table_hdr_style),
            Paragraph("Net Debit (₹)", table_hdr_style),
        ]
        items_data = [items_header]

        for idx, it in enumerate(target.get('items', []), 1):
            q = it.get('returnQuantity') or it.get('quantity') or 0
            u = parse_money(it.get('purchasePrice'))
            gst = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)
            tot = parse_money(it.get('returnAmount') if it.get('returnAmount') is not None else it.get('totalAmount'))
            reason = str(it.get('returnReason') or target.get('returnReason', 'Damaged Medicine'))

            items_data.append([
                Paragraph(str(idx), table_cell_style),
                Paragraph(f"<b>{it.get('medicineName')}</b>", table_cell_style),
                Paragraph(it.get('batchNumber') or '-', table_cell_style),
                Paragraph(reason, table_cell_style),
                Paragraph(str(q), table_cell_right),
                Paragraph(f"{u:.2f}", table_cell_right),
                Paragraph(f"{gst:.1f}%", table_cell_right),
                Paragraph(f"<b>{tot:.2f}</b>", table_cell_right),
            ])

        items_table = Table(items_data, colWidths=[24, 180, 65, 65, 45, 45, 45, 54])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#DC2626')),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ]))
        story.append(items_table)
        story.append(Spacer(1, 10))

        # Financial Summary
        tot_ret = parse_money(target.get('totalReturnAmount') if target.get('totalReturnAmount') is not None else target.get('returnAmount'))
        tot_tax = parse_money(target.get('taxAmount'))
        tot_taxable = max(0.0, tot_ret - tot_tax)

        summary_data = [
            [
                Paragraph(f"<b>Overall Reason:</b> {target.get('returnReason', 'Damaged Medicine')}<br/><b>Remarks:</b> {target.get('notes', 'None')}", meta_val_style),
                Paragraph("<b>Taxable Debit Value:</b>", meta_label_style),
                Paragraph(f"₹ {tot_taxable:.2f}", table_cell_right)
            ],
            [
                Paragraph("", meta_val_style),
                Paragraph("<b>Reversed GST Tax:</b>", meta_label_style),
                Paragraph(f"₹ {tot_tax:.2f}", table_cell_right)
            ],
            [
                Paragraph("", meta_val_style),
                Paragraph("<font color='#DC2626'><b>Total Debit Note Amount:</b></font>", meta_label_style),
                Paragraph(f"<font color='#DC2626'><b>₹ {tot_ret:.2f}</b></font>", table_cell_right)
            ]
        ]

        summary_table = Table(summary_data, colWidths=[273, 150, 100])
        summary_table.setStyle(TableStyle([
            ('LINEABOVE', (1, -1), (-1, -1), 1, colors.HexColor('#DC2626')),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        story.append(summary_table)
        story.append(Spacer(1, 35))

        # Signatures
        sig_data = [
            [
                Paragraph("__________________________<br/><b>Supplier / Transporter Acknowledgment</b>", subtitle_style),
                Paragraph("__________________________<br/><b>Authorised Signatory for Store</b>", subtitle_style)
            ]
        ]
        sig_table = Table(sig_data, colWidths=[261, 262])
        story.append(sig_table)

        doc.build(story, canvasmaker=NumberedCanvas)
        return buffer.getvalue()

    @classmethod
    def export_purchase_returns_csv(cls, returns: List[Dict[str, Any]]) -> bytes:
        """Export purchase returns to CSV."""
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow([
            "Return Number",
            "Return Date",
            "Purchase Bill Number",
            "Supplier Invoice Number",
            "Supplier Name",
            "Total Debit Amount (INR)",
            "Tax Amount (INR)",
            "Credit Note Number",
            "Settlement Method",
            "Settlement Status",
            "Return Reason",
            "Status",
            "Authorized By",
            "Notes"
        ])

        for r in returns:
            amt = parse_money(r.get('totalReturnAmount') if r.get('totalReturnAmount') is not None else r.get('returnAmount'))
            tax = parse_money(r.get('taxAmount'))
            writer.writerow([
                _sanitize_csv_cell(r.get('returnNumber')),
                _sanitize_csv_cell(r.get('returnDate')),
                _sanitize_csv_cell(r.get('purchaseInvoiceNumber')),
                _sanitize_csv_cell(r.get('supplierInvoiceNumber')),
                _sanitize_csv_cell(r.get('supplierName')),
                f"{amt:.2f}",
                f"{tax:.2f}",
                _sanitize_csv_cell(r.get('creditNoteNumber')),
                _sanitize_csv_cell(r.get('settlementMethod')),
                _sanitize_csv_cell(r.get('settlementStatus')),
                _sanitize_csv_cell(r.get('returnReason')),
                _sanitize_csv_cell(r.get('status')),
                _sanitize_csv_cell(r.get('authorizedBy')),
                _sanitize_csv_cell(r.get('notes'))
            ])

        return out.getvalue().encode('utf-8-sig')

    @classmethod
    def export_purchase_returns_xlsx(cls, returns: List[Dict[str, Any]]) -> bytes:
        """Export purchase returns to styled Excel workbook."""
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Purchase Returns (Debit Notes)"

        headers = [
            "Return #", "Date", "Purchase #", "Supplier Invoice #", "Supplier Name",
            "Debit Amount (₹)", "Tax (₹)", "Credit Note #", "Settlement",
            "Reason", "Status", "Authorized By"
        ]
        ws.append(headers)

        header_fill = PatternFill(start_color="DC2626", end_color="DC2626", fill_type="solid")
        header_font = Font(name="Segoe UI", size=10, bold=True, color="FFFFFF")
        thin_border = Border(
            left=Side(style='thin', color='E2E8F0'),
            right=Side(style='thin', color='E2E8F0'),
            top=Side(style='thin', color='E2E8F0'),
            bottom=Side(style='thin', color='E2E8F0')
        )

        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")

        for r_idx, r in enumerate(returns, start=2):
            amt = parse_money(r.get('totalReturnAmount') if r.get('totalReturnAmount') is not None else r.get('returnAmount'))
            tax = parse_money(r.get('taxAmount'))

            row_data = [
                r.get('returnNumber', ''),
                r.get('returnDate', ''),
                r.get('purchaseInvoiceNumber', ''),
                r.get('supplierInvoiceNumber', ''),
                r.get('supplierName', ''),
                amt,
                tax,
                r.get('creditNoteNumber', ''),
                r.get('settlementMethod', ''),
                r.get('returnReason', ''),
                r.get('status', ''),
                r.get('authorizedBy', '')
            ]
            ws.append(row_data)

            for c_idx in range(1, len(row_data) + 1):
                c = ws.cell(row=r_idx, column=c_idx)
                c.border = thin_border
                c.font = Font(name="Segoe UI", size=9)
                if c_idx in (6, 7):
                    c.number_format = '₹#,##0.00'
                    c.alignment = Alignment(horizontal="right")
                elif c_idx in (1, 2, 3, 4, 8, 9, 11):
                    c.alignment = Alignment(horizontal="center")

        for col in ws.columns:
            max_len = max(len(str(cell.value or '')) for cell in col)
            col_letter = openpyxl.utils.get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()
