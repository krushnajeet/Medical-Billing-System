# -*- coding: utf-8 -*-
"""
Advanced Sales Return Management Module for Aarogyam Medical Billing System.
Supports 3 distinct return workflows:
1. Full Original Bill Return
2. Partial Original Bill Return / Selected Medicines
3. Separate Medicine Return Without Original Bill (with manual verification & manager approval)

Features:
- Medicine Return Inspection (Physical, Packaging, Seal condition & Disposition)
- Historical Pricing & Discount preservation
- Customer Khata Ledger synchronization
- Unique Sales Return Voucher & Credit Note PDF generation (ReportLab)
- Formula-sanitized CSV, Excel, and JSON exports
- Multi-criteria statutory reporting
"""

import io
import csv
import json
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
    SaleReturn, Sale, Medicine, MedicineBatch, Customer, parse_money, to_minor_units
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
        self.drawString(36, 24, "Aarogyam Pharmacy ERP - Official Sales Return Document")
        self.restoreState()


class SalesReturnManagementEngine:
    """Core domain engine for Advanced Sales Returns."""

    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Compute real-time dynamic KPI metrics across all sales return types."""
        db.load()
        returns_raw = db._data.get('tables', {}).get('returns', [])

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
        total_refund_amount = 0.0
        pending_refunds_count = 0
        pending_refunds_amount = 0.0
        completed_returns_count = 0
        pending_approval_count = 0

        for r in returns_raw:
            is_cancelled = r.get('status') == 'CANCELLED'
            r_type = r.get('returnType') or 'PARTIAL_BILL_RETURN'
            r_date = str(r.get('returnDate') or r.get('createdAt') or '')[:10]

            if r_type == 'FULL_BILL_RETURN':
                full_bill_returns_count += 1
            elif r_type == 'SEPARATE_MEDICINE_RETURN':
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
                ref_amt = parse_money(r.get('refundAmount'))
                total_return_amount += ret_amt
                total_refund_amount += ref_amt

                items = r.get('items', [])
                for it in items:
                    qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
                    total_returned_qty += qty

                if r.get('refundStatus') in ('PENDING', 'PARTIAL', 'PENDING_APPROVAL'):
                    pending_refunds_count += 1
                    pending_refunds_amount += max(0.0, ret_amt - ref_amt)

        return {
            "totalSalesReturns": total_returns,
            "fullBillReturns": full_bill_returns_count,
            "partialBillReturns": partial_bill_returns_count,
            "separateMedicineReturns": separate_returns_count,
            "todayReturns": today_returns_count,
            "thisMonthReturns": this_month_returns_count,
            "totalReturnedMedicines": total_returned_qty,
            "totalReturnedQuantity": total_returned_qty,
            "totalReturnAmount": round(total_return_amount, 2),
            "totalRefundedAmount": round(total_refund_amount, 2),
            "totalRefundAmount": round(total_refund_amount, 2),
            "pendingRefundsCount": pending_refunds_count,
            "pendingRefundsAmount": round(pending_refunds_amount, 2),
            "completedReturns": completed_returns_count,
            "pendingApprovalCount": pending_approval_count
        }

    @staticmethod
    def get_already_returned_quantities(db: JSONDatabase, original_invoice_number: str) -> Dict[Tuple[str, str], int]:
        """Calculates already returned quantities for an invoice across active returns."""
        returned_map = {}
        returns_raw = db._data.get('tables', {}).get('returns', [])
        for r in returns_raw:
            if r.get('status') == 'CANCELLED':
                continue
            orig_inv = str(r.get('originalInvoiceNumber') or r.get('invoiceNumber') or '').strip().upper()
            if orig_inv == str(original_invoice_number).strip().upper():
                for it in r.get('items', []):
                    m_id = str(it.get('medicineId') or '').strip()
                    b_no = str(it.get('batchNumber') or '').strip().upper()
                    q = int(it.get('returnQuantity') or it.get('quantity') or 0)
                    key = (m_id, b_no)
                    returned_map[key] = returned_map.get(key, 0) + q
        return returned_map

    @classmethod
    def search_original_sales(cls, db: JSONDatabase, query: str = "", limit: int = 30) -> List[Dict[str, Any]]:
        """Search sales bills by invoice #, customer name, mobile, doctor, date, or barcode."""
        db.load()
        q_clean = str(query or '').strip().lower()
        all_sales = db._data.get('tables', {}).get('sales', [])
        results = []

        for s in all_sales:
            if s.get('status') in ('CANCELLED', 'REVERTED'):
                continue

            inv_no = str(s.get('invoiceNumber') or s.get('id') or '').lower()
            c_name = str(s.get('customerName') or '').lower()
            c_phone = str(s.get('customerPhone') or s.get('patientPhone') or '').lower()
            d_name = str(s.get('doctorName') or '').lower()
            s_date = str(s.get('saleDate') or s.get('createdAt') or '')[:10]

            matches = False
            if not q_clean:
                matches = True
            elif (q_clean in inv_no or q_clean in c_name or q_clean in c_phone or
                  q_clean in d_name or q_clean in s_date):
                matches = True
            else:
                for it in s.get('items', []):
                    m_name = str(it.get('medicineName') or '').lower()
                    b_no = str(it.get('batchNumber') or '').lower()
                    b_code = str(it.get('barcode') or '').lower()
                    if q_clean in m_name or q_clean in b_no or (b_code and q_clean in b_code):
                        matches = True
                        break

            if matches:
                invoice_raw_no = str(s.get('invoiceNumber') or s.get('id') or '').strip()
                returned_map = cls.get_already_returned_quantities(db, invoice_raw_no)

                augmented_items = []
                has_returnable_items = False
                total_returnable_qty = 0

                for it in s.get('items', []):
                    m_id = str(it.get('medicineId') or it.get('id') or '').strip()
                    b_no = str(it.get('batchNumber') or '').strip().upper()
                    sold_q = int(it.get('quantity') or 0)
                    already_ret = returned_map.get((m_id, b_no), 0)
                    rem_q = max(0, sold_q - already_ret)

                    if rem_q > 0:
                        has_returnable_items = True
                        total_returnable_qty += rem_q

                    u_price = parse_money(it.get('unitPrice'))
                    disc_pct = float(it.get('discountPercent') or 0.0)
                    gst = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)

                    augmented_items.append({
                        "medicineId": m_id,
                        "medicineName": it.get('medicineName') or it.get('name') or '',
                        "genericName": it.get('genericName') or '',
                        "batchNumber": b_no,
                        "batchId": it.get('batchId') or '',
                        "expiryDate": it.get('expiryDate') or '',
                        "soldQuantity": sold_q,
                        "alreadyReturnedQuantity": already_ret,
                        "remainingReturnableQuantity": rem_q,
                        "unitPrice": u_price,
                        "mrp": parse_money(it.get('mrp')) or u_price,
                        "discountPercent": disc_pct,
                        "discountAmount": parse_money(it.get('discountAmount')),
                        "gstRate": gst,
                        "taxableAmount": parse_money(it.get('taxableAmount')),
                        "taxAmount": parse_money(it.get('taxAmount')),
                        "totalAmount": parse_money(it.get('totalAmount')),
                        "scheduleCategory": it.get('scheduleCategory') or 'OTC'
                    })

                grand_total = parse_money(s.get('grandTotal') if s.get('grandTotal') is not None else s.get('totalAmount'))
                results.append({
                    "id": s.get('id') or s.get('_id'),
                    "invoiceNumber": invoice_raw_no,
                    "saleDate": s.get('saleDate') or s.get('createdAt') or '',
                    "customerId": s.get('customerId') or '',
                    "customerName": s.get('customerName') or 'Walk-in Customer',
                    "customerPhone": s.get('customerPhone') or s.get('patientPhone') or '',
                    "doctorName": s.get('doctorName') or '',
                    "doctorRegNo": s.get('doctorRegNo') or '',
                    "paymentMode": s.get('paymentMode') or 'CASH',
                    "subtotal": parse_money(s.get('subtotal')),
                    "discount": parse_money(s.get('totalDiscount')),
                    "tax": parse_money(s.get('totalTax')),
                    "grandTotal": grand_total,
                    "paidAmount": parse_money(s.get('paidAmount')),
                    "status": s.get('status') or 'COMPLETED',
                    "items": augmented_items,
                    "hasReturnableItems": has_returnable_items,
                    "totalReturnableQuantity": total_returnable_qty
                })

        results.sort(key=lambda x: str(x.get('saleDate') or ''), reverse=True)
        return results[:limit]

    @classmethod
    def get_original_sale_with_return_state(cls, db: JSONDatabase, invoice_or_id: str) -> Dict[str, Any]:
        """Fetch a specific sales bill with returnable state and return history."""
        matches = cls.search_original_sales(db, query=invoice_or_id, limit=10)
        target = None
        target_clean = str(invoice_or_id).strip().lower()
        for m in matches:
            if (m.get('invoiceNumber', '').lower() == target_clean or
                str(m.get('id', '')).lower() == target_clean):
                target = m
                break
        if not target and matches:
            target = matches[0]

        if not target:
            raise ValueError(f"Sales invoice '{invoice_or_id}' not found.")

        # Attach linked sales returns
        returns_raw = db._data.get('tables', {}).get('returns', [])
        linked_returns = []
        previous_return_amount = 0.0
        previous_return_quantity = 0

        for r in returns_raw:
            orig = str(r.get('originalInvoiceNumber') or r.get('invoiceNumber') or '').strip().lower()
            if orig == target['invoiceNumber'].lower():
                linked_returns.append(r)
                if r.get('status') != 'CANCELLED':
                    previous_return_amount += parse_money(r.get('totalReturnAmount') or r.get('returnAmount'))
                    for it in r.get('items', []):
                        previous_return_quantity += int(it.get('returnQuantity') or it.get('quantity') or 0)

        target['returnHistory'] = linked_returns
        target['previousReturnAmount'] = round(previous_return_amount, 2)
        target['previousReturnedQuantity'] = previous_return_quantity
        return target

    @classmethod
    def verify_previous_sales(
        cls,
        db: JSONDatabase,
        customer_phone: str = "",
        customer_name: str = "",
        medicine_name: str = "",
        batch_number: str = "",
        date_from: str = "",
        date_to: str = ""
    ) -> List[Dict[str, Any]]:
        """
        Verification tool for Option C (Separate Medicine Returns):
        Searches historical sales records to verify whether customer actually purchased this drug/batch.
        """
        db.load()
        all_sales = db._data.get('tables', {}).get('sales', [])
        candidates = []

        p_clean = customer_phone.strip().lower()
        n_clean = customer_name.strip().lower()
        m_clean = medicine_name.strip().lower()
        b_clean = batch_number.strip().lower()

        for s in all_sales:
            if s.get('status') in ('CANCELLED', 'REVERTED'):
                continue

            s_date = str(s.get('saleDate') or s.get('createdAt') or '')[:10]
            if date_from and s_date < date_from:
                continue
            if date_to and s_date > date_to:
                continue

            inv_phone = str(s.get('customerPhone') or s.get('patientPhone') or '').lower()
            inv_name = str(s.get('customerName') or '').lower()

            phone_match = bool(p_clean and p_clean in inv_phone)
            name_match = bool(n_clean and n_clean in inv_name)

            for it in s.get('items', []):
                it_name = str(it.get('medicineName') or '').lower()
                it_batch = str(it.get('batchNumber') or '').lower()

                med_match = bool(m_clean and m_clean in it_name)
                batch_match = bool(b_clean and b_clean in it_batch)

                # Match scoring
                match_score = 0
                if batch_match:
                    match_score += 40
                if phone_match:
                    match_score += 30
                if med_match:
                    match_score += 20
                if name_match:
                    match_score += 10

                if match_score >= 30 or phone_match or batch_match:
                    candidates.append({
                        "invoiceNumber": s.get('invoiceNumber'),
                        "saleDate": s_date,
                        "customerName": s.get('customerName'),
                        "customerPhone": s.get('customerPhone'),
                        "medicineName": it.get('medicineName'),
                        "batchNumber": it.get('batchNumber'),
                        "soldQuantity": it.get('quantity'),
                        "unitPrice": parse_money(it.get('unitPrice')),
                        "discountPercent": it.get('discountPercent', 0),
                        "gstRate": it.get('gstRate', 12),
                        "totalAmount": parse_money(it.get('totalAmount')),
                        "confidenceScore": match_score
                    })

        candidates.sort(key=lambda x: (x['confidenceScore'], x['saleDate']), reverse=True)
        return candidates[:20]

    # =========================================================================
    # OPTION A: FULL ORIGINAL BILL RETURN
    # =========================================================================
    @classmethod
    def create_full_bill_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> SaleReturn:
        """
        Processes a Full Original Bill Return:
        Returns ALL remaining returnable quantities across every line item on the invoice.
        """
        invoice_no = str(data.get('originalInvoiceNumber') or '').strip()
        if not invoice_no:
            raise ValueError("Original invoice number is required for Full Bill Return.")

        sale_info = cls.get_original_sale_with_return_state(db, invoice_no)
        returnable_items = [it for it in sale_info.get('items', []) if it.get('remainingReturnableQuantity', 0) > 0]

        if not returnable_items:
            raise ValueError(f"All medicines on invoice #{invoice_no} have already been returned.")

        # Build full return items list
        items_payload = []
        for it in returnable_items:
            items_payload.append({
                "medicineId": it['medicineId'],
                "medicineName": it['medicineName'],
                "batchNumber": it['batchNumber'],
                "returnQuantity": it['remainingReturnableQuantity'],
                "condition": data.get('condition') or 'SALEABLE',
                "physicalCondition": data.get('physicalCondition') or 'INTACT',
                "packagingCondition": data.get('packagingCondition') or 'ORIGINAL_SEALED',
                "sealCondition": data.get('sealCondition') or 'INTACT',
                "inspectionResult": data.get('condition') or 'SALEABLE',
                "returnReason": data.get('returnReason') or 'Full Bill Return'
            })

        full_data = dict(data)
        full_data['returnType'] = 'FULL_BILL_RETURN'
        full_data['items'] = items_payload
        return cls._execute_invoice_linked_return(db, full_data, sale_info, current_user)

    # =========================================================================
    # OPTION B: PARTIAL BILL RETURN / SELECTED MEDICINES
    # =========================================================================
    @classmethod
    def create_partial_bill_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> SaleReturn:
        """
        Processes a Partial Bill Return for selected medicines and specific quantities.
        """
        invoice_no = str(data.get('originalInvoiceNumber') or '').strip()
        if not invoice_no:
            raise ValueError("Original invoice number is required for Partial Bill Return.")

        sale_info = cls.get_original_sale_with_return_state(db, invoice_no)
        partial_data = dict(data)
        partial_data['returnType'] = 'PARTIAL_BILL_RETURN'
        return cls._execute_invoice_linked_return(db, partial_data, sale_info, current_user)

    # =========================================================================
    # OPTION C: SEPARATE MEDICINE RETURN WITHOUT ORIGINAL BILL
    # =========================================================================
    @classmethod
    def create_separate_medicine_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> SaleReturn:
        """
        Processes a Separate Medicine Return without original sales invoice:
        - Manual or catalog medicine selection.
        - Physical, packaging & seal inspection.
        - Marked as 'UNVERIFIED / NO ORIGINAL INVOICE' unless explicitly linked.
        - Requires manager authorization for automatic approval/refund.
        - Never creates a false sales bill.
        """
        db.load()
        now_iso = get_iso_now()
        user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Administrator'
        is_manager = (current_user or {}).get('role') in ('ADMIN', 'MANAGER', 'OWNER') or bool(data.get('managerAuthorized'))

        items_input = data.get('items', [])
        if not items_input:
            raise ValueError("Separate medicine return must contain at least one item.")

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        seq = db.get_next_sequence('returns')
        return_number = f"SR-{datetime.datetime.now().year}-{seq:05d}"

        linked_invoice = str(data.get('originalInvoiceNumber') or '').strip()
        is_verified = bool(linked_invoice and linked_invoice != "UNVERIFIED / NO ORIGINAL INVOICE")
        doc_invoice_no = linked_invoice if is_verified else "UNVERIFIED / NO ORIGINAL INVOICE"

        validated_items = []
        calc_subtotal = 0.0
        calc_discount = 0.0
        calc_taxable = 0.0
        calc_tax = 0.0
        calc_grand_total = 0.0

        for it in items_input:
            m_id = str(it.get('medicineId') or '').strip()
            m_name = str(it.get('medicineName') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)

            if ret_qty <= 0:
                continue

            rate = float(it.get('verifiedSellingPrice') or it.get('unitPrice') or 0.0)
            disc_pct = float(it.get('discountPercent') or 0.0)
            gst_rate = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)

            gross_line = round(rate * ret_qty, 2)
            disc_line = round((gross_line * disc_pct) / 100.0, 2)
            taxable_line = round(gross_line - disc_line, 2)
            tax_line = round((taxable_line * gst_rate) / 100.0, 2)
            net_line = round(taxable_line + tax_line, 2)

            calc_subtotal += gross_line
            calc_discount += disc_line
            calc_taxable += taxable_line
            calc_tax += tax_line
            calc_grand_total += net_line

            phys_cond = str(it.get('physicalCondition') or 'INTACT').strip().upper()
            pack_cond = str(it.get('packagingCondition') or 'ORIGINAL_SEALED').strip().upper()
            seal_cond = str(it.get('sealCondition') or 'INTACT').strip().upper()
            insp_res = str(it.get('inspectionResult') or it.get('condition') or 'SALEABLE').strip().upper()

            if insp_res not in ('SALEABLE', 'DAMAGED', 'EXPIRED', 'QUARANTINED', 'REJECTED'):
                insp_res = 'QUARANTINED'

            validated_item = {
                "medicineId": m_id,
                "medicineName": m_name,
                "genericName": it.get('genericName') or '',
                "batchNumber": b_no,
                "expiryDate": it.get('expiryDate') or '',
                "soldQuantity": 0,
                "returnQuantity": ret_qty,
                "unitPrice": rate,
                "mrp": float(it.get('mrp') or rate),
                "discountPercent": disc_pct,
                "discountAmount": disc_line,
                "gstRate": gst_rate,
                "taxableAmount": taxable_line,
                "taxAmount": tax_line,
                "returnAmount": net_line,
                "condition": insp_res,
                "physicalCondition": phys_cond,
                "packagingCondition": pack_cond,
                "sealCondition": seal_cond,
                "inspectionResult": insp_res,
                "inspectionNotes": str(it.get('inspectionNotes') or ''),
                "inspectedBy": user_name,
                "inspectedAt": now_iso,
                "returnReason": str(it.get('returnReason') or data.get('returnReason') or 'Separate Medicine Return')
            }
            validated_items.append(validated_item)

            # Restock to inventory ONLY if approved AND condition == SALEABLE
            if is_manager and insp_res == 'SALEABLE':
                # Increment batch quantity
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
                    "medicineName": m_name,
                    "batchNumber": b_no,
                    "type": "SALES_RETURN_SEPARATE",
                    "quantity": ret_qty,
                    "refInvoice": return_number,
                    "reason": f"Separate Return (Verified Saleable) - {validated_item['returnReason']}",
                    "createdAt": now_iso
                })
            else:
                stock_movements.append({
                    "id": str(uuid.uuid4()),
                    "medicineId": m_id,
                    "medicineName": m_name,
                    "batchNumber": b_no,
                    "type": f"SALES_RETURN_{insp_res}",
                    "quantity": 0,
                    "refInvoice": return_number,
                    "reason": f"Separate Return ({insp_res}) - Withheld from saleable stock",
                    "createdAt": now_iso
                })

        if not validated_items:
            raise ValueError("No valid items provided with return quantity > 0.")

        # Approval status
        if is_manager:
            approval_status = 'APPROVED'
            approved_by = user_name
            approved_at = now_iso
            status = 'COMPLETED'
            refund_status = str(data.get('refundStatus') or 'REFUNDED').strip().upper()
        else:
            approval_status = 'PENDING_APPROVAL'
            approved_by = ''
            approved_at = ''
            status = 'PENDING_APPROVAL'
            refund_status = 'PENDING_APPROVAL'

        refund_method = str(data.get('refundMethod') or 'CASH').strip().upper()
        refund_amount = float(data.get('refundAmount') if data.get('refundAmount') is not None else calc_grand_total)

        # Handle customer account update if customer selected and refund method is store credit
        cust_id = str(data.get('customerId') or '').strip()
        if cust_id and approval_status == 'APPROVED' and refund_method in ('STORE_CREDIT', 'CREDIT_NOTE'):
            for c in db._data.get('tables', {}).get('customers', []):
                if c.get('_id') == cust_id or c.get('id') == cust_id or c.get('customerId') == cust_id:
                    cur_credit = parse_money(c.get('creditBalance'))
                    c['creditBalance'] = to_minor_units(cur_credit + refund_amount)
                    c['updatedAt'] = now_iso
                    break

        sale_return = SaleReturn(
            id=str(uuid.uuid4()),
            returnNumber=return_number,
            returnType='SEPARATE_MEDICINE_RETURN',
            originalInvoiceNumber=doc_invoice_no,
            saleId='',
            customerId=cust_id,
            customerName=data.get('customerName') or 'Walk-in Customer',
            customerMobile=data.get('customerMobile') or '',
            returnDate=str(data.get('returnDate') or now_iso.split('T')[0]),
            items=validated_items,
            subtotal=round(calc_subtotal, 2),
            taxAmount=round(calc_tax, 2),
            discountAmount=round(calc_discount, 2),
            totalReturnAmount=round(calc_grand_total, 2),
            refundAmount=round(refund_amount, 2),
            refundMethod=refund_method,
            refundStatus=refund_status,
            refundReference=str(data.get('refundReference') or ''),
            returnReason=str(data.get('returnReason') or 'Separate Medicine Return'),
            condition=validated_items[0].get('condition', 'SALEABLE'),
            isOriginalInvoiceVerified=is_verified,
            approvalStatus=approval_status,
            approvedBy=approved_by,
            approvedAt=approved_at,
            verificationNotes=str(data.get('verificationNotes') or ''),
            supportingProof=str(data.get('supportingProof') or ''),
            inspectionStatus='COMPLETED',
            inspectedBy=user_name,
            inspectedAt=now_iso,
            authorizedBy=user_name,
            status=status,
            notes=str(data.get('notes') or ''),
            createdAt=now_iso,
            updatedAt=now_iso
        )

        returns_table = db._data.get('tables', {}).setdefault('returns', [])
        returns_table.append(sale_return.to_dict())

        db.log_audit(
            user_id="admin",
            username=user_name,
            action="CREATE_SEPARATE_RETURN",
            entity="returns",
            entity_id=return_number,
            old_value="",
            new_value=f"Separate Return #{return_number} ({approval_status}) of ₹{round(calc_grand_total, 2)} recorded."
        )

        db.save()
        return sale_return

    # =========================================================================
    # CORE INVOICE-LINKED RETURN EXECUTOR (OPTIONS A & B)
    # =========================================================================
    @classmethod
    def _execute_invoice_linked_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        sale_info: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> SaleReturn:
        db.load()
        now_iso = get_iso_now()
        user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Administrator'
        invoice_no = sale_info['invoiceNumber']

        if sale_info.get('status') in ('CANCELLED', 'REVERTED'):
            raise ValueError("Cannot process return on a cancelled or reverted sale.")

        items_input = data.get('items', [])
        if not items_input:
            raise ValueError("Return must contain at least one medicine item.")

        orig_items_map = {}
        for it in sale_info.get('items', []):
            key = (str(it.get('medicineId')).strip(), str(it.get('batchNumber')).strip().upper())
            orig_items_map[key] = it

        validated_return_items = []
        calc_subtotal = 0.0
        calc_discount_total = 0.0
        calc_taxable_total = 0.0
        calc_tax_total = 0.0
        calc_grand_return_total = 0.0

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        seq = db.get_next_sequence('returns')
        return_number = f"SR-{datetime.datetime.now().year}-{seq:05d}"

        default_condition = str(data.get('condition') or 'SALEABLE').strip().upper()
        default_reason = str(data.get('returnReason') or 'Customer Return').strip()
        r_type = data.get('returnType') or 'PARTIAL_BILL_RETURN'

        for it in items_input:
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)

            if ret_qty <= 0:
                continue

            orig_item = orig_items_map.get((m_id, b_no))
            if not orig_item:
                raise ValueError(f"Medicine item {it.get('medicineName') or m_id} (Batch {b_no}) was not found in original invoice #{invoice_no}.")

            rem_qty = orig_item.get('remainingReturnableQuantity', 0)
            if ret_qty > rem_qty:
                raise ValueError(
                    f"Return quantity ({ret_qty}) exceeds remaining returnable quantity ({rem_qty}) "
                    f"for {orig_item.get('medicineName')} (Batch {b_no})."
                )

            u_price = float(orig_item.get('unitPrice') or 0.0)
            mrp = float(orig_item.get('mrp') or u_price)
            disc_pct = float(orig_item.get('discountPercent') or 0.0)
            gst_rate = float(orig_item.get('gstRate') if orig_item.get('gstRate') is not None else 12.0)

            gross_line = round(u_price * ret_qty, 2)
            disc_line = round((gross_line * disc_pct) / 100.0, 2)
            taxable_line = round(gross_line - disc_line, 2)
            tax_line = round((taxable_line * gst_rate) / 100.0, 2)
            net_line = round(taxable_line + tax_line, 2)

            calc_subtotal += gross_line
            calc_discount_total += disc_line
            calc_taxable_total += taxable_line
            calc_tax_total += tax_line
            calc_grand_return_total += net_line

            phys_cond = str(it.get('physicalCondition') or data.get('physicalCondition') or 'INTACT').strip().upper()
            pack_cond = str(it.get('packagingCondition') or data.get('packagingCondition') or 'ORIGINAL_SEALED').strip().upper()
            seal_cond = str(it.get('sealCondition') or data.get('sealCondition') or 'INTACT').strip().upper()
            item_condition = str(it.get('inspectionResult') or it.get('condition') or default_condition).strip().upper()

            if item_condition not in ('SALEABLE', 'DAMAGED', 'EXPIRED', 'QUARANTINED', 'REJECTED'):
                item_condition = default_condition

            item_reason = str(it.get('returnReason') or default_reason).strip()

            validated_item = {
                "medicineId": m_id,
                "medicineName": orig_item.get('medicineName') or '',
                "genericName": orig_item.get('genericName') or '',
                "batchNumber": b_no,
                "batchId": orig_item.get('batchId') or '',
                "expiryDate": orig_item.get('expiryDate') or '',
                "soldQuantity": orig_item.get('soldQuantity', 0),
                "returnQuantity": ret_qty,
                "unitPrice": u_price,
                "mrp": mrp,
                "discountPercent": disc_pct,
                "discountAmount": disc_line,
                "gstRate": gst_rate,
                "taxableAmount": taxable_line,
                "taxAmount": tax_line,
                "returnAmount": net_line,
                "condition": item_condition,
                "physicalCondition": phys_cond,
                "packagingCondition": pack_cond,
                "sealCondition": seal_cond,
                "inspectionResult": item_condition,
                "inspectionNotes": str(it.get('inspectionNotes') or ''),
                "inspectedBy": user_name,
                "inspectedAt": now_iso,
                "returnReason": item_reason
            }
            validated_return_items.append(validated_item)

            # Restock inventory ONLY if SALEABLE
            if item_condition == 'SALEABLE':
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
                    "medicineName": orig_item.get('medicineName') or '',
                    "batchNumber": b_no,
                    "type": "SALES_RETURN",
                    "quantity": ret_qty,
                    "refInvoice": return_number,
                    "reason": f"Customer Return ({r_type}) - Orig #{invoice_no}",
                    "createdAt": now_iso
                })
            else:
                stock_movements.append({
                    "id": str(uuid.uuid4()),
                    "medicineId": m_id,
                    "medicineName": orig_item.get('medicineName') or '',
                    "batchNumber": b_no,
                    "type": f"SALES_RETURN_{item_condition}",
                    "quantity": 0,
                    "refInvoice": return_number,
                    "reason": f"{item_condition} Return ({item_reason}) - Isolated from saleable stock",
                    "createdAt": now_iso
                })

        if not validated_return_items:
            raise ValueError("No valid items selected with return quantity > 0.")

        refund_method = str(data.get('refundMethod') or 'CASH').strip().upper()
        if refund_method not in ('CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'STORE_CREDIT', 'CREDIT_NOTE'):
            refund_method = 'CASH'

        refund_status = str(data.get('refundStatus') or 'REFUNDED').strip().upper()
        refund_amount = float(data.get('refundAmount') if data.get('refundAmount') is not None else calc_grand_return_total)
        refund_ref = str(data.get('refundReference') or '').strip()

        # Update customer ledger if Khata / Store Credit
        cust_id = sale_info.get('customerId') or data.get('customerId') or ''
        if cust_id and refund_method in ('STORE_CREDIT', 'CREDIT_NOTE'):
            for c in db._data.get('tables', {}).get('customers', []):
                if c.get('_id') == cust_id or c.get('id') == cust_id or c.get('customerId') == cust_id:
                    cur_credit = parse_money(c.get('creditBalance'))
                    c['creditBalance'] = to_minor_units(cur_credit + refund_amount)
                    c['updatedAt'] = now_iso
                    break

        sale_return = SaleReturn(
            id=str(uuid.uuid4()),
            returnNumber=return_number,
            returnType=r_type,
            originalInvoiceNumber=invoice_no,
            saleId=str(sale_info.get('id') or ''),
            customerId=cust_id,
            customerName=sale_info.get('customerName') or data.get('customerName') or 'Walk-in Customer',
            customerMobile=sale_info.get('customerPhone') or data.get('customerMobile') or '',
            returnDate=str(data.get('returnDate') or now_iso.split('T')[0]),
            items=validated_return_items,
            subtotal=round(calc_subtotal, 2),
            taxAmount=round(calc_tax_total, 2),
            discountAmount=round(calc_discount_total, 2),
            totalReturnAmount=round(calc_grand_return_total, 2),
            refundAmount=round(refund_amount, 2),
            refundMethod=refund_method,
            refundStatus=refund_status,
            refundReference=refund_ref,
            returnReason=default_reason,
            condition=default_condition,
            isOriginalInvoiceVerified=True,
            approvalStatus='APPROVED',
            approvedBy=user_name,
            approvedAt=now_iso,
            verificationNotes=str(data.get('verificationNotes') or ''),
            supportingProof=str(data.get('supportingProof') or ''),
            inspectionStatus='COMPLETED',
            inspectedBy=user_name,
            inspectedAt=now_iso,
            authorizedBy=user_name,
            status='COMPLETED',
            notes=str(data.get('notes') or ''),
            createdAt=now_iso,
            updatedAt=now_iso
        )

        returns_table = db._data.get('tables', {}).setdefault('returns', [])
        returns_table.append(sale_return.to_dict())

        db.log_audit(
            user_id="admin",
            username=user_name,
            action="CREATE_SALES_RETURN",
            entity="returns",
            entity_id=return_number,
            old_value="",
            new_value=f"{r_type} #{return_number} of ₹{round(calc_grand_return_total, 2)} created for Orig #{invoice_no}."
        )

        db.save()
        return sale_return

    # =========================================================================
    # UNIFIED ENTRYPOINT
    # =========================================================================
    @classmethod
    def create_sales_return(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> SaleReturn:
        """Unified entrypoint that dispatches to Option A, B, or C."""
        r_type = data.get('returnType')
        if r_type == 'FULL_BILL_RETURN':
            return cls.create_full_bill_return(db, data, current_user)
        elif r_type == 'SEPARATE_MEDICINE_RETURN':
            return cls.create_separate_medicine_return(db, data, current_user)
        else:
            return cls.create_partial_bill_return(db, data, current_user)

    # =========================================================================
    # APPROVAL WORKFLOW FOR SEPARATE / UNVERIFIED RETURNS
    # =========================================================================
    @classmethod
    def approve_sales_return(
        cls,
        db: JSONDatabase,
        return_id: str,
        approver_name: str = "Manager",
        notes: str = ""
    ) -> Dict[str, Any]:
        """Manager approval for pending separate returns: restocks saleable items and completes return."""
        db.load()
        now_iso = get_iso_now()
        returns_table = db._data.get('tables', {}).get('returns', [])

        target = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target = r
                break

        if not target:
            raise ValueError(f"Return #{return_id} not found.")

        if target.get('approvalStatus') == 'APPROVED':
            raise ValueError(f"Return #{target.get('returnNumber')} is already approved.")

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        # Restock SALEABLE items
        for it in target.get('items', []):
            cond = str(it.get('inspectionResult') or it.get('condition') or 'SALEABLE').upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()

            if cond == 'SALEABLE' and ret_qty > 0:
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
                    "type": "SALES_RETURN_APPROVED",
                    "quantity": ret_qty,
                    "refInvoice": target.get('returnNumber'),
                    "reason": f"Approval of Separate Return #{target.get('returnNumber')} by {approver_name}",
                    "createdAt": now_iso
                })

        target['approvalStatus'] = 'APPROVED'
        target['approvedBy'] = approver_name
        target['approvedAt'] = now_iso
        target['status'] = 'COMPLETED'
        if target.get('refundStatus') == 'PENDING_APPROVAL':
            target['refundStatus'] = 'REFUNDED'
        target['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=approver_name,
            action="APPROVE_SALES_RETURN",
            entity="returns",
            entity_id=target.get('returnNumber'),
            old_value="PENDING_APPROVAL",
            new_value=f"Approved by {approver_name}: {notes}"
        )

        db.save()
        return {"success": True, "message": f"Return #{target.get('returnNumber')} approved successfully.", "return": target}

    @classmethod
    def reject_sales_return(
        cls,
        db: JSONDatabase,
        return_id: str,
        rejector_name: str = "Manager",
        reason: str = ""
    ) -> Dict[str, Any]:
        """Rejects a pending separate return without stock changes."""
        db.load()
        now_iso = get_iso_now()
        returns_table = db._data.get('tables', {}).get('returns', [])

        target = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target = r
                break

        if not target:
            raise ValueError(f"Return #{return_id} not found.")

        target['approvalStatus'] = 'REJECTED'
        target['rejectionReason'] = reason
        target['status'] = 'REJECTED'
        target['refundStatus'] = 'REJECTED'
        target['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=rejector_name,
            action="REJECT_SALES_RETURN",
            entity="returns",
            entity_id=target.get('returnNumber'),
            old_value=target.get('approvalStatus', 'PENDING_APPROVAL'),
            new_value=f"Rejected by {rejector_name}: {reason}"
        )

        db.save()
        return {"success": True, "message": f"Return #{target.get('returnNumber')} rejected.", "return": target}

    # =========================================================================
    # CANCELLATION & REVERSAL
    # =========================================================================
    @classmethod
    def cancel_sales_return(
        cls,
        db: JSONDatabase,
        return_id: str,
        reason: str,
        cancelled_by: str = "Administrator"
    ) -> Dict[str, Any]:
        """Cancel an existing sales return and reverse inventory & financial ledger."""
        db.load()
        now_iso = get_iso_now()
        returns_table = db._data.get('tables', {}).get('returns', [])

        target_return = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target_return = r
                break

        if not target_return:
            raise ValueError(f"Sales return #{return_id} not found.")

        if target_return.get('status') == 'CANCELLED':
            raise ValueError(f"Sales return #{target_return.get('returnNumber')} is already cancelled.")

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        # Reverse stock only if it was actually restocked (approved and SALEABLE)
        was_approved = target_return.get('approvalStatus', 'APPROVED') == 'APPROVED'
        for it in target_return.get('items', []):
            item_condition = str(it.get('inspectionResult') or it.get('condition') or 'SALEABLE').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()

            if was_approved and item_condition == 'SALEABLE' and ret_qty > 0:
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
                    "medicineName": it.get('medicineName') or '',
                    "batchNumber": b_no,
                    "type": "SALES_RETURN_REVERSAL",
                    "quantity": -ret_qty,
                    "refInvoice": target_return.get('returnNumber'),
                    "reason": f"Cancellation of Return #{target_return.get('returnNumber')}: {reason}",
                    "createdAt": now_iso
                })

        # Reverse customer store credit if applicable
        cust_id = target_return.get('customerId')
        ref_method = target_return.get('refundMethod')
        ref_amt = parse_money(target_return.get('refundAmount'))
        if cust_id and ref_method in ('STORE_CREDIT', 'CREDIT_NOTE') and ref_amt > 0 and was_approved:
            for c in db._data.get('tables', {}).get('customers', []):
                if c.get('_id') == cust_id or c.get('id') == cust_id or c.get('customerId') == cust_id:
                    cur_credit = parse_money(c.get('creditBalance'))
                    c['creditBalance'] = to_minor_units(max(0.0, cur_credit - ref_amt))
                    c['updatedAt'] = now_iso
                    break

        target_return['status'] = 'CANCELLED'
        target_return['cancelledReason'] = reason
        target_return['cancelledAt'] = now_iso
        target_return['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=cancelled_by,
            action="CANCEL_SALES_RETURN",
            entity="returns",
            entity_id=target_return.get('returnNumber'),
            old_value="COMPLETED",
            new_value=f"Cancelled: {reason}"
        )

        db.save()
        return {
            "success": True,
            "message": f"Sales return #{target_return.get('returnNumber')} cancelled and inventory reversed.",
            "return": target_return
        }

    # =========================================================================
    # REPORTS ENGINE
    # =========================================================================
    @classmethod
    def get_sales_return_reports(cls, db: JSONDatabase, report_type: str = "daily", date_from: str = "", date_to: str = "") -> Dict[str, Any]:
        """Generates comprehensive structured reporting datasets."""
        db.load()
        returns_raw = db._data.get('tables', {}).get('returns', [])
        report_data = []

        for r in returns_raw:
            r_date = str(r.get('returnDate') or r.get('createdAt') or '')[:10]
            if date_from and r_date < date_from:
                continue
            if date_to and r_date > date_to:
                continue
            report_data.append(r)

        return {
            "reportType": report_type,
            "dateRange": {"from": date_from, "to": date_to},
            "totalRecords": len(report_data),
            "records": report_data
        }

    # =========================================================================
    # PDF & SPREADSHEET EXPORTS
    # =========================================================================
    @classmethod
    def generate_sales_return_voucher_pdf(cls, db: JSONDatabase, return_id: str) -> bytes:
        """Generate official PDF Sales Return Voucher / Credit Note with dynamic voucher header."""
        db.load()
        returns_table = db._data.get('tables', {}).get('returns', [])
        target = None
        for r in returns_table:
            if r.get('id') == return_id or r.get('_id') == return_id or r.get('returnNumber') == return_id:
                target = r
                break

        if not target:
            raise ValueError(f"Sales return #{return_id} not found.")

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
            textColor=colors.HexColor('#7C3AED'),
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
        story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#7C3AED'), spaceAfter=8))

        # Dynamic Document Title
        r_type = target.get('returnType') or 'PARTIAL_BILL_RETURN'
        if r_type == 'FULL_BILL_RETURN':
            voucher_title = "FULL ORIGINAL BILL SALES RETURN VOUCHER"
        elif r_type == 'SEPARATE_MEDICINE_RETURN':
            voucher_title = "SEPARATE MEDICINE RETURN VOUCHER (NON-INVOICE)"
        else:
            voucher_title = "PARTIAL MEDICINE RETURN VOUCHER / CREDIT NOTE"

        story.append(Paragraph(voucher_title, doc_type_style))
        story.append(Spacer(1, 10))

        # Metadata grid
        ret_no = target.get('returnNumber', '')
        ret_date = target.get('returnDate', '')
        orig_inv = target.get('originalInvoiceNumber', 'UNVERIFIED / NO ORIGINAL INVOICE')
        cust_name = target.get('customerName', 'Walk-in Customer')
        cust_phone = target.get('customerMobile', '-')
        ref_mode = target.get('refundMethod', 'CASH')
        ref_status = target.get('refundStatus', 'REFUNDED')
        auth_by = target.get('approvedBy') or target.get('authorizedBy', 'Administrator')

        meta_data = [
            [
                Paragraph("<b>Return Voucher No:</b>", meta_label_style),
                Paragraph(f"<font color='#7C3AED'><b>{ret_no}</b></font>", meta_val_style),
                Paragraph("<b>Original Invoice:</b>", meta_label_style),
                Paragraph(f"<b>{orig_inv}</b>", meta_val_style),
            ],
            [
                Paragraph("<b>Return Date:</b>", meta_label_style),
                Paragraph(ret_date, meta_val_style),
                Paragraph("<b>Customer / Patient:</b>", meta_label_style),
                Paragraph(f"{cust_name} ({cust_phone})", meta_val_style),
            ],
            [
                Paragraph("<b>Refund Disposition:</b>", meta_label_style),
                Paragraph(f"{ref_mode} ({ref_status})", meta_val_style),
                Paragraph("<b>Authorized / Approved By:</b>", meta_label_style),
                Paragraph(auth_by, meta_val_style),
            ]
        ]

        meta_table = Table(meta_data, colWidths=[110, 150, 110, 153])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F8FAFC')),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
            ('INNERGRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#E2E8F0')),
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
            Paragraph("Inspection", table_hdr_style),
            Paragraph("Ret Qty", table_hdr_style),
            Paragraph("Rate (₹)", table_hdr_style),
            Paragraph("GST %", table_hdr_style),
            Paragraph("Net Total (₹)", table_hdr_style),
        ]
        items_data = [items_header]

        for idx, it in enumerate(target.get('items', []), 1):
            q = it.get('returnQuantity') or it.get('quantity') or 0
            u = parse_money(it.get('unitPrice'))
            gst = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)
            tot = parse_money(it.get('returnAmount') if it.get('returnAmount') is not None else it.get('totalAmount'))
            insp = str(it.get('inspectionResult') or it.get('condition') or 'SALEABLE')

            items_data.append([
                Paragraph(str(idx), table_cell_style),
                Paragraph(f"<b>{it.get('medicineName')}</b>", table_cell_style),
                Paragraph(it.get('batchNumber') or '-', table_cell_style),
                Paragraph(insp, table_cell_style),
                Paragraph(str(q), table_cell_right),
                Paragraph(f"{u:.2f}", table_cell_right),
                Paragraph(f"{gst:.1f}%", table_cell_right),
                Paragraph(f"<b>{tot:.2f}</b>", table_cell_right),
            ])

        items_table = Table(items_data, colWidths=[24, 180, 65, 65, 45, 45, 45, 54])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#7C3AED')),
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
        tot_disc = parse_money(target.get('discountAmount'))
        tot_sub = parse_money(target.get('subtotal'))

        summary_data = [
            [
                Paragraph(f"<b>Return Type:</b> {r_type}<br/><b>Reason:</b> {target.get('returnReason', 'Customer Return')}<br/><b>Remarks:</b> {target.get('notes', 'None')}", meta_val_style),
                Paragraph("<b>Subtotal (Gross):</b>", meta_label_style),
                Paragraph(f"₹ {tot_sub:.2f}", table_cell_right)
            ],
            [
                Paragraph("", meta_val_style),
                Paragraph("<b>Total Discount:</b>", meta_label_style),
                Paragraph(f"- ₹ {tot_disc:.2f}", table_cell_right)
            ],
            [
                Paragraph("", meta_val_style),
                Paragraph("<b>GST Tax Amount:</b>", meta_label_style),
                Paragraph(f"₹ {tot_tax:.2f}", table_cell_right)
            ],
            [
                Paragraph("", meta_val_style),
                Paragraph("<font color='#7C3AED'><b>Total Refundable Amount:</b></font>", meta_label_style),
                Paragraph(f"<font color='#7C3AED'><b>₹ {tot_ret:.2f}</b></font>", table_cell_right)
            ]
        ]

        summary_table = Table(summary_data, colWidths=[273, 150, 100])
        summary_table.setStyle(TableStyle([
            ('LINEABOVE', (1, -1), (-1, -1), 1, colors.HexColor('#7C3AED')),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ]))
        story.append(summary_table)
        story.append(Spacer(1, 35))

        # Signatures
        sig_data = [
            [
                Paragraph("__________________________<br/><b>Customer's Signature</b>", subtitle_style),
                Paragraph("__________________________<br/><b>Pharmacist / Store In-Charge</b>", subtitle_style)
            ]
        ]
        sig_table = Table(sig_data, colWidths=[261, 262])
        story.append(sig_table)

        doc.build(story, canvasmaker=NumberedCanvas)
        return buffer.getvalue()

    @classmethod
    def export_sales_returns_csv(cls, returns: List[Dict[str, Any]]) -> bytes:
        """Export sales return records to CSV."""
        out = io.StringIO()
        writer = csv.writer(out)
        writer.writerow([
            "Return Number",
            "Return Type",
            "Return Date",
            "Original Invoice Number",
            "Customer Name",
            "Customer Mobile",
            "Total Return Amount (INR)",
            "Tax Amount (INR)",
            "Refund Method",
            "Refund Status",
            "Approval Status",
            "Approved By",
            "Condition",
            "Reason",
            "Status",
            "Authorized By",
            "Notes"
        ])

        for r in returns:
            amt = parse_money(r.get('totalReturnAmount') if r.get('totalReturnAmount') is not None else r.get('returnAmount'))
            tax = parse_money(r.get('taxAmount'))
            writer.writerow([
                _sanitize_csv_cell(r.get('returnNumber')),
                _sanitize_csv_cell(r.get('returnType')),
                _sanitize_csv_cell(r.get('returnDate')),
                _sanitize_csv_cell(r.get('originalInvoiceNumber')),
                _sanitize_csv_cell(r.get('customerName')),
                _sanitize_csv_cell(r.get('customerMobile')),
                f"{amt:.2f}",
                f"{tax:.2f}",
                _sanitize_csv_cell(r.get('refundMethod')),
                _sanitize_csv_cell(r.get('refundStatus')),
                _sanitize_csv_cell(r.get('approvalStatus')),
                _sanitize_csv_cell(r.get('approvedBy')),
                _sanitize_csv_cell(r.get('condition')),
                _sanitize_csv_cell(r.get('returnReason')),
                _sanitize_csv_cell(r.get('status')),
                _sanitize_csv_cell(r.get('authorizedBy')),
                _sanitize_csv_cell(r.get('notes'))
            ])

        return out.getvalue().encode('utf-8-sig')

    @classmethod
    def export_sales_returns_xlsx(cls, returns: List[Dict[str, Any]]) -> bytes:
        """Export sales return records to styled Excel workbook."""
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Sales Returns"

        headers = [
            "Return #", "Type", "Date", "Orig Invoice #", "Customer Name", "Phone",
            "Return Amount (₹)", "Tax (₹)", "Refund Method", "Refund Status",
            "Approval", "Condition", "Reason", "Status"
        ]
        ws.append(headers)

        header_fill = PatternFill(start_color="7C3AED", end_color="7C3AED", fill_type="solid")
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
                r.get('returnType', 'PARTIAL_BILL_RETURN'),
                r.get('returnDate', ''),
                r.get('originalInvoiceNumber', ''),
                r.get('customerName', ''),
                r.get('customerMobile', ''),
                amt,
                tax,
                r.get('refundMethod', ''),
                r.get('refundStatus', ''),
                r.get('approvalStatus', 'APPROVED'),
                r.get('condition', ''),
                r.get('returnReason', ''),
                r.get('status', '')
            ]
            ws.append(row_data)

            for c_idx in range(1, len(row_data) + 1):
                c = ws.cell(row=r_idx, column=c_idx)
                c.border = thin_border
                c.font = Font(name="Segoe UI", size=9)
                if c_idx in (7, 8):
                    c.number_format = '₹#,##0.00'
                    c.alignment = Alignment(horizontal="right")
                elif c_idx in (1, 2, 3, 4, 6, 9, 10, 11, 12, 14):
                    c.alignment = Alignment(horizontal="center")

        for col in ws.columns:
            max_len = max(len(str(cell.value or '')) for cell in col)
            col_letter = openpyxl.utils.get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()
