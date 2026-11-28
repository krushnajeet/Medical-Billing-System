# -*- coding: utf-8 -*-
"""
Enterprise Purchase Management Engine for Aarogyam Medical Billing ERP.
Manages inward supplier bills, multi-item medicine entry, Indian GST (intra/inter-state),
automatic inventory batch synchronization, supplier payment reconciliation, purchase returns,
purchase orders, supplier bill attachments repository, import/export, and audit logging.
"""

import os
import io
import re
import csv
import json
import uuid
from datetime import datetime, date, timezone
from typing import Dict, Any, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas

from python_app.core.database import JSONDatabase, get_iso_now
from python_app.core.models import (
    Purchase, PurchaseItem, PurchaseReturn, PurchaseOrder,
    Supplier, Medicine, MedicineBatch, parse_money, to_minor_units
)
from backend.database_adapter import purchase_to_dict, supplier_to_dict


def sanitize_csv_cell(val: Any) -> str:
    """Sanitize CSV cells against Formula Injection (=, +, -, @, tab, cr)."""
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
        self.setFillColor(colors.HexColor("#64748b"))
        footer_text = f"Page {self._pageNumber} of {page_count} • Aarogyam Medical Billing ERP — Purchase Register"
        self.drawRightString(842 - 36, 20, footer_text)
        self.drawString(36, 20, f"Confidential & Proprietary • Printed: {datetime.now().strftime('%d-%b-%Y %I:%M %p')}")
        self.restoreState()


class PurchaseManagementEngine:
    """Core enterprise business logic engine for Purchase Management."""

    ATTACHMENTS_DIR = os.path.join("data", "purchase_bills")

    @classmethod
    def _ensure_attachments_dir(cls):
        os.makedirs(cls.ATTACHMENTS_DIR, exist_ok=True)

    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Compute real-time dynamic KPI metrics across all purchases, payments, and returns."""
        db.load()
        purchases_raw = db._data.get('tables', {}).get('purchases', [])
        returns_raw = db._data.get('tables', {}).get('purchase_returns', [])
        payments_raw = db._data.get('tables', {}).get('supplier_payments', [])

        total_bills = 0
        total_amount = 0.0
        total_paid = 0.0
        total_pending = 0.0
        today_amount = 0.0
        month_amount = 0.0
        overdue_count = 0

        today_str = datetime.now().strftime('%Y-%m-%d')
        month_str = datetime.now().strftime('%Y-%m')

        supplier_spend: Dict[str, Dict[str, Any]] = {}
        monthly_trend: Dict[str, float] = {}

        for p_doc in purchases_raw:
            p_obj = Purchase.from_dict(p_doc)
            if p_obj.status == 'CANCELLED':
                continue

            total_bills += 1
            tot = p_obj.totalAmount
            paid = p_obj.paidAmount
            pending = p_obj.outstandingAmount

            total_amount += tot
            total_paid += paid
            total_pending += pending

            p_date = p_obj.purchaseDate or p_obj.createdAt or ''
            if p_date.startswith(today_str):
                today_amount += tot
            if p_date.startswith(month_str):
                month_amount += tot

            # Monthly trend (YYYY-MM)
            if len(p_date) >= 7:
                ym = p_date[:7]
                monthly_trend[ym] = monthly_trend.get(ym, 0.0) + tot

            # Overdue check: dueDate passed and outstanding > 0
            due_date = p_obj.dueDate
            if due_date and due_date < today_str and pending > 0:
                overdue_count += 1

            # Supplier spend summary
            s_name = p_obj.supplierName or 'Unknown Supplier'
            if s_name not in supplier_spend:
                supplier_spend[s_name] = {
                    "supplierName": s_name,
                    "supplierId": p_obj.supplierId,
                    "billsCount": 0,
                    "totalPurchases": 0.0,
                    "totalPaid": 0.0,
                    "totalPending": 0.0
                }
            supplier_spend[s_name]["billsCount"] += 1
            supplier_spend[s_name]["totalPurchases"] += tot
            supplier_spend[s_name]["totalPaid"] += paid
            supplier_spend[s_name]["totalPending"] += pending

        # Total returns amount
        total_returns_amount = 0.0
        for ret in returns_raw:
            amt = float(ret.get('totalReturnAmount') or ret.get('returnAmount') or 0.0)
            if amt > 0 and isinstance(ret.get('totalReturnAmount'), int):
                amt = amt / 100.0
            total_returns_amount += amt

        # Top 5 suppliers by purchase volume
        top_suppliers = sorted(supplier_spend.values(), key=lambda x: x['totalPurchases'], reverse=True)[:5]

        return {
            "totalPurchaseBills": total_bills,
            "totalPurchaseAmount": round(total_amount, 2),
            "todayPurchases": round(today_amount, 2),
            "thisMonthPurchases": round(month_amount, 2),
            "totalPaidAmount": round(total_paid, 2),
            "totalPendingAmount": round(total_pending, 2),
            "overdueSupplierPayments": overdue_count,
            "totalPurchaseReturns": round(total_returns_amount, 2),
            "topSuppliers": top_suppliers,
            "monthlyTrend": dict(sorted(monthly_trend.items()))
        }

    @staticmethod
    def calculate_bill(
        db: JSONDatabase,
        supplier_id: str,
        items: List[Dict[str, Any]],
        additional_discount: float = 0.0,
        transport_charges: float = 0.0,
        additional_charges: float = 0.0
    ) -> Dict[str, Any]:
        """
        Calculate complete Indian GST purchase bill totals.
        Determines intra-state (CGST + SGST) vs inter-state (IGST) based on
        store state code (default: 27 Maharashtra) vs supplier state code.
        """
        # Determine store state code
        settings_raw = db._data.get('tables', {}).get('settings', [])
        store_state_code = "27"
        if settings_raw:
            store_gstin = str(settings_raw[0].get('shopGstin') or '')
            if len(store_gstin) >= 2 and store_gstin[:2].isdigit():
                store_state_code = store_gstin[:2]

        # Determine supplier state code
        supplier_state_code = "27"
        supplier_state = "Maharashtra"
        supplier_gstin = ""
        supplier_name = ""

        if supplier_id:
            sups = db._data.get('tables', {}).get('suppliers', [])
            for s in sups:
                if s.get('_id') == supplier_id or s.get('id') == supplier_id or s.get('supplierId') == supplier_id:
                    supplier_name = s.get('companyName') or s.get('name') or ''
                    supplier_gstin = str(s.get('gstin') or '').strip().upper()
                    supplier_state = s.get('state') or 'Maharashtra'
                    s_code = str(s.get('stateCode') or '')
                    if s_code:
                        supplier_state_code = s_code
                    elif len(supplier_gstin) >= 2 and supplier_gstin[:2].isdigit():
                        supplier_state_code = supplier_gstin[:2]
                    break

        is_inter_state = (supplier_state_code != store_state_code)

        calculated_items = []
        subtotal = 0.0
        item_discount_total = 0.0
        taxable_total = 0.0
        cgst_total = 0.0
        sgst_total = 0.0
        igst_total = 0.0
        tax_total = 0.0

        for it in items:
            qty = int(it.get('quantity') or 0)
            free_qty = int(it.get('freeQuantity') or 0)
            rate = float(it.get('purchasePrice') or it.get('costPrice') or 0.0)
            gst_rate = float(it.get('gstRate') if it.get('gstRate') is not None else 12.0)
            disc_pct = float(it.get('discountPercent') or 0.0)
            is_inclusive = bool(it.get('isInclusiveGst', False))

            base_val = round(qty * rate, 2)
            disc_amt = round((base_val * disc_pct) / 100.0, 2) if disc_pct > 0 else float(it.get('discountAmount') or 0.0)

            if is_inclusive:
                # GST is included in purchase price
                taxable_val = round((base_val - disc_amt) / (1.0 + (gst_rate / 100.0)), 2)
                item_tax = round((base_val - disc_amt) - taxable_val, 2)
            else:
                taxable_val = round(base_val - disc_amt, 2)
                item_tax = round((taxable_val * gst_rate) / 100.0, 2)

            if is_inter_state:
                cgst = 0.0
                sgst = 0.0
                igst = item_tax
            else:
                cgst = round(item_tax / 2.0, 2)
                sgst = round(item_tax - cgst, 2)
                igst = 0.0

            line_total = round(taxable_val + item_tax, 2)

            calc_item = it.copy()
            calc_item.update({
                "quantity": qty,
                "freeQuantity": free_qty,
                "purchasePrice": rate,
                "discountPercent": disc_pct,
                "discountAmount": disc_amt,
                "taxableAmount": taxable_val,
                "gstRate": gst_rate,
                "cgstAmount": cgst,
                "sgstAmount": sgst,
                "igstAmount": igst,
                "taxAmount": item_tax,
                "totalAmount": line_total
            })
            calculated_items.append(calc_item)

            subtotal += base_val
            item_discount_total += disc_amt
            taxable_total += taxable_val
            cgst_total += cgst
            sgst_total += sgst
            igst_total += igst
            tax_total += item_tax

        # Overall bill calculations
        taxable_after_bill_discount = max(0.0, round(taxable_total - additional_discount, 2))
        raw_grand_total = round(
            taxable_after_bill_discount + tax_total + transport_charges + additional_charges,
            2
        )
        rounded_total = round(raw_grand_total)
        round_off = round(rounded_total - raw_grand_total, 2)

        return {
            "supplierId": supplier_id,
            "supplierName": supplier_name,
            "supplierGstin": supplier_gstin,
            "supplierState": supplier_state,
            "supplierStateCode": supplier_state_code,
            "storeStateCode": store_state_code,
            "isInterState": is_inter_state,
            "items": calculated_items,
            "subtotal": round(subtotal, 2),
            "itemDiscountTotal": round(item_discount_total, 2),
            "additionalDiscount": round(additional_discount, 2),
            "taxableAmount": round(taxable_after_bill_discount, 2),
            "cgstAmount": round(cgst_total, 2),
            "sgstAmount": round(sgst_total, 2),
            "igstAmount": round(igst_total, 2),
            "taxAmount": round(tax_total, 2),
            "transportCharges": round(transport_charges, 2),
            "additionalCharges": round(additional_charges, 2),
            "roundOff": round_off,
            "grandTotal": float(rounded_total)
        }

    @staticmethod
    def create_or_update_purchase(
        db: JSONDatabase,
        data: Dict[str, Any],
        is_edit: bool = False
    ) -> Purchase:
        """Create or update a purchase record and conditionally synchronize inventory."""
        db.load()
        now_iso = get_iso_now()

        purchase_id = data.get('id') or data.get('_id')
        if not purchase_id:
            purchase_id = str(uuid.uuid4())

        # Generate unique bill sequence number if missing
        seq = db.get_next_sequence('purchases')
        internal_inv = data.get('purchaseInvoiceNumber') or f"PUR{seq:06d}"
        supplier_inv = data.get('supplierInvoiceNumber') or internal_inv

        # Resolve supplier details
        supplier_id = data.get('supplierId') or ''
        supplier_name = data.get('supplierName') or ''
        if supplier_id and not supplier_name:
            for s in db._data.get('tables', {}).get('suppliers', []):
                if s.get('_id') == supplier_id or s.get('id') == supplier_id or s.get('supplierId') == supplier_id:
                    supplier_name = s.get('companyName') or s.get('name') or ''
                    break

        items_raw = data.get('items', [])
        calc = PurchaseManagementEngine.calculate_bill(
            db=db,
            supplier_id=supplier_id,
            items=items_raw,
            additional_discount=float(data.get('additionalDiscount') or 0.0),
            transport_charges=float(data.get('transportCharges') or 0.0),
            additional_charges=float(data.get('additionalCharges') or 0.0)
        )

        grand_total = calc['grandTotal']
        paid_amount = float(data.get('paidAmount') or (grand_total if data.get('purchaseType') == 'CASH' else 0.0))
        outstanding = max(0.0, round(grand_total - paid_amount, 2))

        pay_status = 'PAID' if outstanding <= 0 else ('PARTIAL' if paid_amount > 0 else 'UNPAID')
        purchase_status = (data.get('status') or 'RECEIVED').upper()

        purchase_items: List[PurchaseItem] = []
        for it in calc['items']:
            p_it = PurchaseItem(
                medicineId=it.get('medicineId') or '',
                medicineName=it.get('medicineName') or '',
                genericName=it.get('genericName') or '',
                category=it.get('category') or '',
                manufacturer=it.get('manufacturer') or '',
                batchNumber=str(it.get('batchNumber') or '').strip().upper(),
                expiryDate=str(it.get('expiryDate') or '').strip(),
                manufacturingDate=str(it.get('manufacturingDate') or '').strip(),
                quantity=int(it.get('quantity') or 0),
                freeQuantity=int(it.get('freeQuantity') or 0),
                unit=it.get('unit') or 'Box',
                hsnCode=str(it.get('hsnCode') or ''),
                barcode=str(it.get('barcode') or ''),
                purchasePrice=float(it.get('purchasePrice') or 0.0),
                mrp=float(it.get('mrp') or 0.0),
                sellingPrice=float(it.get('sellingPrice') or 0.0),
                discountPercent=float(it.get('discountPercent') or 0.0),
                discountAmount=float(it.get('discountAmount') or 0.0),
                gstRate=float(it.get('gstRate') or 12.0),
                taxableAmount=float(it.get('taxableAmount') or 0.0),
                cgstAmount=float(it.get('cgstAmount') or 0.0),
                sgstAmount=float(it.get('sgstAmount') or 0.0),
                igstAmount=float(it.get('igstAmount') or 0.0),
                taxAmount=float(it.get('taxAmount') or 0.0),
                totalAmount=float(it.get('totalAmount') or 0.0),
                isInclusiveGst=bool(it.get('isInclusiveGst', False))
            )
            purchase_items.append(p_it)

        purchase = Purchase(
            id=purchase_id,
            purchaseId=internal_inv,
            purchaseInvoiceNumber=internal_inv,
            supplierInvoiceNumber=supplier_inv,
            poNumber=str(data.get('poNumber') or ''),
            supplierId=supplier_id,
            supplierName=supplier_name,
            supplierGstin=calc['supplierGstin'],
            supplierState=calc['supplierState'],
            supplierStateCode=calc['supplierStateCode'],
            purchaseDate=data.get('purchaseDate') or now_iso.split('T')[0],
            invoiceDate=data.get('invoiceDate') or data.get('purchaseDate') or now_iso.split('T')[0],
            dueDate=data.get('dueDate') or '',
            purchaseType=data.get('purchaseType') or ('CASH' if paid_amount >= grand_total else 'CREDIT'),
            paymentMode=data.get('paymentMode') or 'BANK_TRANSFER',
            paymentStatus=pay_status,
            paymentTerms=data.get('paymentTerms') or 'Net 30',
            referenceNumber=str(data.get('referenceNumber') or ''),
            subtotal=calc['subtotal'],
            itemDiscountTotal=calc['itemDiscountTotal'],
            additionalDiscount=calc['additionalDiscount'],
            taxableAmount=calc['taxableAmount'],
            cgstAmount=calc['cgstAmount'],
            sgstAmount=calc['sgstAmount'],
            igstAmount=calc['igstAmount'],
            taxAmount=calc['taxAmount'],
            transportCharges=calc['transportCharges'],
            additionalCharges=calc['additionalCharges'],
            roundOff=calc['roundOff'],
            totalAmount=grand_total,
            paidAmount=paid_amount,
            outstandingAmount=outstanding,
            items=purchase_items,
            attachments=data.get('attachments') if isinstance(data.get('attachments'), list) else [],
            status=purchase_status,
            notes=str(data.get('notes') or ''),
            receivedBy=data.get('receivedBy') or 'System Administrator',
            createdAt=now_iso if not is_edit else (data.get('createdAt') or now_iso),
            updatedAt=now_iso
        )

        purchases_table = db._data['tables'].setdefault('purchases', [])

        if is_edit:
            # Replace existing record
            idx = -1
            for i, p in enumerate(purchases_table):
                if p.get('_id') == purchase_id or p.get('id') == purchase_id:
                    idx = i
                    break
            if idx >= 0:
                purchases_table[idx] = purchase.to_dict()
            else:
                purchases_table.append(purchase.to_dict())
        else:
            purchases_table.append(purchase.to_dict())

        # Automatic Inventory Synchronisation (ONLY if status is RECEIVED or COMPLETED)
        if purchase_status in ('RECEIVED', 'COMPLETED'):
            PurchaseManagementEngine.post_inventory_and_accounts(db, purchase)

        db.save()
        return purchase

    @staticmethod
    def post_inventory_and_accounts(db: JSONDatabase, purchase: Purchase):
        """Update medicine batches, total stock, and supplier payable balances."""
        now_iso = get_iso_now()
        batches_table = db._data['tables'].setdefault('medicine_batches', [])
        medicines_table = db._data['tables'].setdefault('medicines', [])
        stock_movements = db._data['tables'].setdefault('inventory_transactions', [])
        suppliers_table = db._data['tables'].setdefault('suppliers', [])

        for it in purchase.items:
            tot_qty = it.quantity + it.freeQuantity

            # 1. Update or create Batch
            batch_found = False
            for b_doc in batches_table:
                if (b_doc.get('medicineId') == it.medicineId and
                        str(b_doc.get('batchNumber', '')).strip().upper() == it.batchNumber.strip().upper()):
                    curr_q = int(b_doc.get('quantity') or 0)
                    b_doc['quantity'] = str(curr_q + tot_qty)
                    b_doc['purchasePrice'] = to_minor_units(it.purchasePrice)
                    b_doc['mrp'] = to_minor_units(it.mrp)
                    b_doc['sellingPrice'] = to_minor_units(it.sellingPrice)
                    b_doc['expiryDate'] = it.expiryDate
                    b_doc['manufacturingDate'] = it.manufacturingDate
                    b_doc['updatedAt'] = now_iso
                    batch_found = True
                    break

            if not batch_found:
                new_batch = MedicineBatch(
                    id=str(uuid.uuid4()),
                    medicineId=it.medicineId,
                    batchNumber=it.batchNumber,
                    expiryDate=it.expiryDate,
                    manufacturingDate=it.manufacturingDate,
                    purchasePrice=it.purchasePrice,
                    mrp=it.mrp,
                    sellingPrice=it.sellingPrice,
                    quantity=tot_qty,
                    initialQuantity=tot_qty,
                    supplierId=purchase.supplierId,
                    purchaseInvoiceNumber=purchase.purchaseInvoiceNumber,
                    createdAt=now_iso,
                    updatedAt=now_iso
                )
                batches_table.append(new_batch.to_dict())

            # 2. Update Medicine total stock
            for m_doc in medicines_table:
                if m_doc.get('medicineId') == it.medicineId or m_doc.get('_id') == it.medicineId or m_doc.get('id') == it.medicineId:
                    cur_stock = int(m_doc.get('stock') or m_doc.get('quantity') or 0)
                    new_stock = cur_stock + tot_qty
                    m_doc['stock'] = new_stock
                    m_doc['quantity'] = new_stock
                    m_doc['costPrice'] = to_minor_units(it.purchasePrice)
                    m_doc['mrp'] = to_minor_units(it.mrp)
                    m_doc['updatedAt'] = now_iso
                    break

            # 3. Log Stock Movement
            stock_movements.append({
                "id": str(uuid.uuid4()),
                "medicineId": it.medicineId,
                "medicineName": it.medicineName,
                "batchNumber": it.batchNumber,
                "type": "PURCHASE_RECEIPT",
                "quantity": tot_qty,
                "refInvoice": purchase.purchaseInvoiceNumber,
                "supplierName": purchase.supplierName,
                "date": purchase.purchaseDate,
                "createdAt": now_iso
            })

        # 4. Update Supplier Payable Accounts
        if purchase.supplierId:
            for s_doc in suppliers_table:
                if s_doc.get('_id') == purchase.supplierId or s_doc.get('id') == purchase.supplierId or s_doc.get('supplierId') == purchase.supplierId:
                    # Update outstanding payable and total purchases
                    cur_due = parse_money(s_doc.get('outstandingBalance') if s_doc.get('outstandingBalance') is not None else s_doc.get('currentBalance'))
                    cur_pur = parse_money(s_doc.get('totalPurchases'))
                    cur_paid = parse_money(s_doc.get('totalPaid'))

                    s_doc['outstandingBalance'] = to_minor_units(cur_due + purchase.outstandingAmount)
                    s_doc['currentBalance'] = to_minor_units(cur_due + purchase.outstandingAmount)
                    s_doc['totalPurchases'] = to_minor_units(cur_pur + purchase.totalAmount)
                    s_doc['totalPaid'] = to_minor_units(cur_paid + purchase.paidAmount)
                    s_doc['updatedAt'] = now_iso
                    break

    @staticmethod
    def cancel_purchase(db: JSONDatabase, purchase_id: str, reason: str = "") -> Dict[str, Any]:
        """Cancel a purchase invoice and reverse inventory & supplier accounting balances."""
        db.load()
        purchases_table = db._data.get('tables', {}).get('purchases', [])
        target = None
        for p in purchases_table:
            if p.get('_id') == purchase_id or p.get('id') == purchase_id or p.get('purchaseInvoiceNumber') == purchase_id:
                target = p
                break

        if not target:
            raise ValueError(f"Purchase invoice {purchase_id} not found.")

        p_obj = Purchase.from_dict(target)
        if p_obj.status == 'CANCELLED':
            raise ValueError("This purchase invoice is already cancelled.")

        now_iso = get_iso_now()

        # Reversal only if it was posted to inventory
        if p_obj.status in ('RECEIVED', 'COMPLETED'):
            batches_table = db._data.get('tables', {}).get('medicine_batches', [])
            medicines_table = db._data.get('tables', {}).get('medicines', [])
            stock_movements = db._data.get('tables', {}).get('inventory_transactions', [])
            suppliers_table = db._data.get('tables', {}).get('suppliers', [])

            for it in p_obj.items:
                tot_qty = it.quantity + it.freeQuantity

                # Deduct batch quantity
                for b_doc in batches_table:
                    if (b_doc.get('medicineId') == it.medicineId and
                            str(b_doc.get('batchNumber', '')).strip().upper() == it.batchNumber.strip().upper()):
                        cur_q = int(b_doc.get('quantity') or 0)
                        b_doc['quantity'] = str(max(0, cur_q - tot_qty))
                        b_doc['updatedAt'] = now_iso
                        break

                # Deduct medicine stock
                for m_doc in medicines_table:
                    if m_doc.get('medicineId') == it.medicineId or m_doc.get('_id') == it.medicineId or m_doc.get('id') == it.medicineId:
                        cur_stock = int(m_doc.get('stock') or 0)
                        m_doc['stock'] = max(0, cur_stock - tot_qty)
                        m_doc['quantity'] = m_doc['stock']
                        m_doc['updatedAt'] = now_iso
                        break

                stock_movements.append({
                    "id": str(uuid.uuid4()),
                    "medicineId": it.medicineId,
                    "medicineName": it.medicineName,
                    "batchNumber": it.batchNumber,
                    "type": "PURCHASE_CANCEL_REVERSAL",
                    "quantity": -tot_qty,
                    "refInvoice": p_obj.purchaseInvoiceNumber,
                    "reason": reason,
                    "createdAt": now_iso
                })

            # Reverse supplier balance
            if p_obj.supplierId:
                for s_doc in suppliers_table:
                    if s_doc.get('_id') == p_obj.supplierId or s_doc.get('id') == p_obj.supplierId:
                        cur_due = parse_money(s_doc.get('outstandingBalance'))
                        cur_pur = parse_money(s_doc.get('totalPurchases'))
                        s_doc['outstandingBalance'] = to_minor_units(max(0.0, cur_due - p_obj.outstandingAmount))
                        s_doc['currentBalance'] = s_doc['outstandingBalance']
                        s_doc['totalPurchases'] = to_minor_units(max(0.0, cur_pur - p_obj.totalAmount))
                        s_doc['updatedAt'] = now_iso
                        break

        target['status'] = 'CANCELLED'
        target['cancelledReason'] = reason
        target['cancelledAt'] = now_iso
        target['updatedAt'] = now_iso

        db.save()
        return {
            "success": True,
            "message": f"Purchase bill #{p_obj.purchaseInvoiceNumber} cancelled successfully. Inventory & accounts reversed.",
            "purchase": purchase_to_dict(Purchase.from_dict(target))
        }

    @staticmethod
    def record_purchase_payment(
        db: JSONDatabase,
        purchase_id: str,
        amount: float,
        payment_mode: str = "BANK_TRANSFER",
        reference_number: str = "",
        notes: str = ""
    ) -> Dict[str, Any]:
        """Record supplier payment against a specific purchase invoice."""
        if amount <= 0:
            raise ValueError("Payment amount must be greater than zero.")

        db.load()
        purchases_table = db._data.get('tables', {}).get('purchases', [])
        target = None
        for p in purchases_table:
            if p.get('_id') == purchase_id or p.get('id') == purchase_id or p.get('purchaseInvoiceNumber') == purchase_id:
                target = p
                break

        if not target:
            raise ValueError(f"Purchase invoice {purchase_id} not found.")

        p_obj = Purchase.from_dict(target)
        if p_obj.status == 'CANCELLED':
            raise ValueError("Cannot disburse payment against a cancelled purchase invoice.")

        current_due = p_obj.outstandingAmount
        if amount > current_due + 0.01:
            raise ValueError(f"Payment amount (Rs. {amount:.2f}) exceeds outstanding payable (Rs. {current_due:.2f}).")

        now_iso = get_iso_now()
        new_paid = round(p_obj.paidAmount + amount, 2)
        new_outstanding = max(0.0, round(p_obj.totalAmount - new_paid, 2))
        new_status = 'PAID' if new_outstanding <= 0.01 else 'PARTIAL'

        # Update purchase
        target['paidAmount'] = to_minor_units(new_paid)
        target['outstandingAmount'] = to_minor_units(new_outstanding)
        target['paymentStatus'] = new_status
        target['updatedAt'] = now_iso

        # Log receipt voucher in supplier_payments
        payments_table = db._data['tables'].setdefault('supplier_payments', [])
        seq = db.get_next_sequence('supplier_payments')
        receipt_no = f"PAY-PUR-{now_iso[:10]}-{seq:04d}"

        pay_record = {
            "_id": str(uuid.uuid4()),
            "id": str(uuid.uuid4()),
            "receiptNumber": receipt_no,
            "purchaseInvoiceNumber": p_obj.purchaseInvoiceNumber,
            "supplierId": p_obj.supplierId,
            "supplierName": p_obj.supplierName,
            "amount": amount,
            "paymentMode": payment_mode,
            "referenceNumber": reference_number or f"REF-{receipt_no}",
            "paymentDate": now_iso.split('T')[0],
            "notes": notes,
            "createdAt": now_iso
        }
        payments_table.append(pay_record)

        # Update supplier account balance
        if p_obj.supplierId:
            suppliers_table = db._data['tables'].setdefault('suppliers', [])
            for s_doc in suppliers_table:
                if s_doc.get('_id') == p_obj.supplierId or s_doc.get('id') == p_obj.supplierId or s_doc.get('supplierId') == p_obj.supplierId:
                    cur_bal = parse_money(s_doc.get('outstandingBalance'))
                    cur_paid = parse_money(s_doc.get('totalPaid'))
                    s_doc['outstandingBalance'] = to_minor_units(max(0.0, cur_bal - amount))
                    s_doc['currentBalance'] = s_doc['outstandingBalance']
                    s_doc['totalPaid'] = to_minor_units(cur_paid + amount)
                    s_doc['updatedAt'] = now_iso
                    break

        db.save()
        return {
            "success": True,
            "receiptNumber": receipt_no,
            "amount": amount,
            "newOutstanding": new_outstanding,
            "paymentStatus": new_status,
            "message": f"Payment of Rs. {amount:.2f} logged against Bill #{p_obj.purchaseInvoiceNumber}."
        }

    @staticmethod
    def create_purchase_return(
        db: JSONDatabase,
        data: Dict[str, Any]
    ) -> PurchaseReturn:
        """Create a purchase return, decrement inventory, and issue vendor debit note."""
        db.load()
        now_iso = get_iso_now()

        purchase_id = data.get('purchaseId') or ''
        purchases_table = db._data.get('tables', {}).get('purchases', [])
        orig_p = None
        for p in purchases_table:
            if p.get('_id') == purchase_id or p.get('id') == purchase_id or p.get('purchaseInvoiceNumber') == purchase_id:
                orig_p = p
                break

        if not orig_p:
            raise ValueError(f"Original purchase bill {purchase_id} not found.")

        p_obj = Purchase.from_dict(orig_p)
        if p_obj.status == 'CANCELLED':
            raise ValueError("Cannot create a purchase return on a cancelled invoice.")

        seq = db.get_next_sequence('purchase_returns')
        return_no = f"PRN{seq:06d}"
        credit_note = data.get('creditNoteNumber') or f"CN-{return_no}"

        items = data.get('items', [])
        if not items:
            raise ValueError("Return must contain at least one medicine item.")

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        stock_movements = db._data.get('tables', {}).get('inventory_transactions', [])

        total_return_amount = 0.0
        total_tax_amount = 0.0

        for it in items:
            m_id = it.get('medicineId') or ''
            batch_no = str(it.get('batchNumber') or '').strip().upper()
            ret_qty = int(it.get('returnQuantity') or it.get('quantity') or 0)
            rate = float(it.get('purchasePrice') or 0.0)
            gst_rate = float(it.get('gstRate') or 12.0)

            if ret_qty <= 0:
                continue

            taxable = round(ret_qty * rate, 2)
            tax = round((taxable * gst_rate) / 100.0, 2)
            item_tot = round(taxable + tax, 2)

            total_return_amount += item_tot
            total_tax_amount += tax

            # Deduct from batch
            for b in batches_table:
                if b.get('medicineId') == m_id and str(b.get('batchNumber', '')).strip().upper() == batch_no:
                    cur_q = int(b.get('quantity') or 0)
                    b['quantity'] = str(max(0, cur_q - ret_qty))
                    b['updatedAt'] = now_iso
                    break

            # Deduct from medicine master
            for m in medicines_table:
                if m.get('medicineId') == m_id or m.get('_id') == m_id:
                    cur_s = int(m.get('stock') or 0)
                    m['stock'] = max(0, cur_s - ret_qty)
                    m['quantity'] = m['stock']
                    m['updatedAt'] = now_iso
                    break

            stock_movements.append({
                "id": str(uuid.uuid4()),
                "medicineId": m_id,
                "medicineName": it.get('medicineName') or '',
                "batchNumber": batch_no,
                "type": "PURCHASE_RETURN",
                "quantity": -ret_qty,
                "refInvoice": return_no,
                "reason": data.get('returnReason') or 'Damaged Medicine',
                "createdAt": now_iso
            })

        # Adjust supplier balance
        if p_obj.supplierId and total_return_amount > 0:
            for s in db._data.get('tables', {}).get('suppliers', []):
                if s.get('_id') == p_obj.supplierId or s.get('id') == p_obj.supplierId:
                    cur_due = parse_money(s.get('outstandingBalance'))
                    s['outstandingBalance'] = to_minor_units(max(0.0, cur_due - total_return_amount))
                    s['currentBalance'] = s['outstandingBalance']
                    s['updatedAt'] = now_iso
                    break

        p_return = PurchaseReturn(
            id=str(uuid.uuid4()),
            returnNumber=return_no,
            purchaseId=p_obj.id,
            purchaseInvoiceNumber=p_obj.purchaseInvoiceNumber,
            supplierInvoiceNumber=p_obj.supplierInvoiceNumber,
            supplierId=p_obj.supplierId,
            supplierName=p_obj.supplierName,
            returnDate=data.get('returnDate') or now_iso.split('T')[0],
            items=items,
            totalReturnAmount=round(total_return_amount, 2),
            taxAmount=round(total_tax_amount, 2),
            creditNoteNumber=credit_note,
            returnReason=data.get('returnReason') or 'Damaged Medicine',
            status='COMPLETED',
            notes=str(data.get('notes') or ''),
            createdAt=now_iso,
            updatedAt=now_iso
        )

        returns_table = db._data['tables'].setdefault('purchase_returns', [])
        returns_table.append(p_return.to_dict())
        db.save()
        return p_return

    @classmethod
    def save_attachment(
        cls,
        db: JSONDatabase,
        purchase_id: str,
        file_bytes: bytes,
        filename: str
    ) -> Dict[str, Any]:
        """Save supplier original invoice attachment to secure repository."""
        cls._ensure_attachments_dir()
        db.load()

        safe_name = re.sub(r'[^a-zA-Z0-9_\.-]', '_', filename)
        att_id = str(uuid.uuid4())
        disk_filename = f"{purchase_id}_{att_id}_{safe_name}"
        disk_path = os.path.join(cls.ATTACHMENTS_DIR, disk_filename)

        with open(disk_path, "wb") as f:
            f.write(file_bytes)

        att_meta = {
            "id": att_id,
            "filename": safe_name,
            "diskFilename": disk_filename,
            "fileSize": len(file_bytes),
            "uploadedAt": get_iso_now()
        }

        # Update purchase attachments array
        for p in db._data.get('tables', {}).get('purchases', []):
            if p.get('_id') == purchase_id or p.get('id') == purchase_id or p.get('purchaseInvoiceNumber') == purchase_id:
                if 'attachments' not in p or not isinstance(p['attachments'], list):
                    p['attachments'] = []
                p['attachments'].append(att_meta)
                p['updatedAt'] = get_iso_now()
                break

        db.save()
        return att_meta

    @classmethod
    def get_attachment(
        cls,
        db: JSONDatabase,
        purchase_id: str,
        att_id: str
    ) -> Tuple[bytes, str]:
        """Retrieve attachment bytes and original filename."""
        cls._ensure_attachments_dir()
        db.load()

        att_meta = None
        for p in db._data.get('tables', {}).get('purchases', []):
            if p.get('_id') == purchase_id or p.get('id') == purchase_id or p.get('purchaseInvoiceNumber') == purchase_id:
                for att in p.get('attachments', []):
                    if att.get('id') == att_id:
                        att_meta = att
                        break

        if not att_meta:
            raise FileNotFoundError(f"Attachment {att_id} not found for purchase {purchase_id}.")

        disk_path = os.path.join(cls.ATTACHMENTS_DIR, att_meta['diskFilename'])
        if not os.path.exists(disk_path):
            raise FileNotFoundError(f"Attachment file {att_meta['diskFilename']} not found on disk.")

        with open(disk_path, "rb") as f:
            data = f.read()

        return data, att_meta['filename']

    @staticmethod
    def parse_preview(file_bytes: bytes, filename: str, db: JSONDatabase) -> Dict[str, Any]:
        """
        Parse and validate purchase import file (CSV, XLSX, JSON).
        Performs row validation, supplier matching, medicine matching, and duplicate invoice detection.
        """
        db.load()
        fname_lower = filename.lower()
        rows_data = []

        if fname_lower.endswith('.json'):
            try:
                parsed_json = json.loads(file_bytes.decode('utf-8'))
                if isinstance(parsed_json, dict):
                    rows_data = parsed_json.get('purchases') or parsed_json.get('rows') or [parsed_json]
                elif isinstance(parsed_json, list):
                    rows_data = parsed_json
            except Exception as e:
                return {"success": False, "message": f"Malformed JSON: {str(e)}"}
        elif fname_lower.endswith('.xlsx'):
            try:
                wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
                ws = wb.active
                headers = [str(cell.value or '').strip().lower().replace(' ', '_') for cell in ws[1]]
                for row in ws.iter_rows(min_row=2, values_only=True):
                    if any(row):
                        row_dict = {headers[i]: row[i] for i in range(min(len(headers), len(row)))}
                        rows_data.append(row_dict)
            except Exception as e:
                return {"success": False, "message": f"Failed to read Excel workbook: {str(e)}"}
        else:  # CSV default
            try:
                text = ""
                for enc in ('utf-8-sig', 'utf-8', 'latin-1'):
                    try:
                        text = file_bytes.decode(enc)
                        break
                    except UnicodeDecodeError:
                        continue
                if not text:
                    return {"success": False, "message": "Unable to decode CSV file."}

                reader = csv.DictReader(io.StringIO(text))
                for row in reader:
                    cleaned = {k.strip().lower().replace(' ', '_'): v for k, v in row.items() if k}
                    rows_data.append(cleaned)
            except Exception as e:
                return {"success": False, "message": f"Failed to parse CSV: {str(e)}"}

        # Existing suppliers and medicines index
        existing_suppliers = {s.get('companyName', '').lower(): s for s in db._data.get('tables', {}).get('suppliers', [])}
        existing_invoices = {p.get('supplierInvoiceNumber', '').lower(): p for p in db._data.get('tables', {}).get('purchases', [])}

        parsed_rows = []
        for idx, r in enumerate(rows_data):
            row_num = idx + 1
            supp_name = str(r.get('supplier_name') or r.get('supplier') or r.get('vendor') or '').strip()
            inv_no = str(r.get('supplier_invoice_number') or r.get('invoice_number') or r.get('bill_number') or '').strip()
            med_name = str(r.get('medicine_name') or r.get('medicine') or r.get('item') or '').strip()
            batch_no = str(r.get('batch_number') or r.get('batch') or '').strip().upper()
            expiry = str(r.get('expiry_date') or r.get('expiry') or '').strip()
            qty = int(r.get('quantity') or r.get('qty') or 10)
            rate = float(r.get('purchase_price') or r.get('rate') or r.get('cost') or 0.0)
            gst = float(r.get('gst_rate') or r.get('gst') or 12.0)

            errors = []
            if not supp_name:
                errors.append("Supplier name is required.")
            if not inv_no:
                errors.append("Supplier invoice number is required.")
            if not med_name:
                errors.append("Medicine name is required.")
            if not batch_no:
                errors.append("Batch number is required.")
            if not expiry:
                errors.append("Expiry date is required.")

            status = "VALID"
            if errors:
                status = "INVALID"
            elif inv_no.lower() in existing_invoices:
                status = "DUPLICATE"
                errors.append(f"Invoice #{inv_no} already registered in database.")

            parsed_rows.append({
                "rowNumber": row_num,
                "status": status,
                "supplierName": supp_name,
                "supplierInvoiceNumber": inv_no,
                "medicineName": med_name,
                "batchNumber": batch_no,
                "expiryDate": expiry,
                "quantity": qty,
                "purchasePrice": rate,
                "gstRate": gst,
                "totalAmount": round((qty * rate) * (1.0 + (gst / 100.0)), 2),
                "errors": errors
            })

        valid_count = sum(1 for r in parsed_rows if r['status'] == 'VALID')
        dup_count = sum(1 for r in parsed_rows if r['status'] == 'DUPLICATE')
        inv_count = sum(1 for r in parsed_rows if r['status'] == 'INVALID')

        return {
            "success": True,
            "filename": filename,
            "totalRows": len(parsed_rows),
            "validCount": valid_count,
            "duplicateCount": dup_count,
            "invalidCount": inv_count,
            "summary": {
                "totalRows": len(parsed_rows),
                "validRows": valid_count,
                "duplicateRows": dup_count,
                "invalidRows": inv_count
            },
            "rows": parsed_rows
        }

    @staticmethod
    def commit_import(db: JSONDatabase, rows: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Commit validated import rows into purchase invoices and synchronize inventory."""
        db.load()
        created_count = 0
        skipped_count = 0

        # Group rows by supplier invoice number
        grouped_by_invoice: Dict[str, List[Dict[str, Any]]] = {}
        for r in rows:
            if r.get('status') == 'INVALID':
                skipped_count += 1
                continue
            inv = r.get('supplierInvoiceNumber')
            if not inv:
                continue
            grouped_by_invoice.setdefault(inv, []).append(r)

        medicines_list = db._data.get('tables', {}).get('medicines', [])
        suppliers_list = db._data.get('tables', {}).get('suppliers', [])

        for inv_no, items in grouped_by_invoice.items():
            first = items[0]
            s_name = first.get('supplierName', '')

            # Resolve or auto-create supplier
            s_match = None
            for s in suppliers_list:
                if s.get('companyName', '').lower() == s_name.lower():
                    s_match = s
                    break

            if not s_match:
                s_seq = db.get_next_sequence('suppliers')
                s_id = f"SUP{s_seq:06d}"
                s_match = {
                    "_id": str(uuid.uuid4()),
                    "id": s_id,
                    "supplierId": s_id,
                    "companyName": s_name,
                    "supplierType": "Distributor",
                    "status": "ACTIVE",
                    "createdAt": get_iso_now()
                }
                suppliers_list.append(s_match)

            purchase_items = []
            for it in items:
                m_name = it.get('medicineName', '')
                m_match = None
                for m in medicines_list:
                    if m.get('name', '').lower() == m_name.lower():
                        m_match = m
                        break

                if not m_match:
                    m_seq = db.get_next_sequence('medicines')
                    m_id = f"MED{m_seq:06d}"
                    m_match = {
                        "_id": str(uuid.uuid4()),
                        "id": m_id,
                        "medicineId": m_id,
                        "name": m_name,
                        "category": "Tablet",
                        "stock": 0,
                        "createdAt": get_iso_now()
                    }
                    medicines_list.append(m_match)

                purchase_items.append({
                    "medicineId": m_match.get('medicineId') or m_match.get('id'),
                    "medicineName": m_name,
                    "batchNumber": it.get('batchNumber'),
                    "expiryDate": it.get('expiryDate'),
                    "quantity": int(it.get('quantity') or 10),
                    "purchasePrice": float(it.get('purchasePrice') or 0.0),
                    "gstRate": float(it.get('gstRate') or 12.0)
                })

            p_data = {
                "supplierInvoiceNumber": inv_no,
                "supplierId": s_match.get('id') or s_match.get('_id'),
                "supplierName": s_name,
                "purchaseType": "CREDIT",
                "items": purchase_items,
                "status": "RECEIVED"
            }
            PurchaseManagementEngine.create_or_update_purchase(db, p_data)
            created_count += 1

        db.save()
        return {
            "success": True,
            "createdCount": created_count,
            "skippedCount": skipped_count,
            "message": f"Successfully created {created_count} purchase bills."
        }

    @staticmethod
    def export_csv(purchases: Any) -> bytes:
        """Export purchases list to formatted CSV with UTF-8 BOM."""
        if hasattr(purchases, '_data'):
            raw = purchases._data.get('tables', {}).get('purchases', [])
            purchases = [purchase_to_dict(Purchase.from_dict(p)) for p in raw]

        out = io.StringIO()
        out.write('\ufeff')
        writer = csv.writer(out, lineterminator='\r\n')

        fields = [
            ("purchaseInvoiceNumber", "Internal Bill #"),
            ("supplierInvoiceNumber", "Supplier Invoice #"),
            ("purchaseDate", "Purchase Date"),
            ("supplierName", "Distributor / Supplier"),
            ("supplierGstin", "Supplier GSTIN"),
            ("purchaseType", "Purchase Type"),
            ("subtotal", "Subtotal (Rs)"),
            ("taxAmount", "GST Total (Rs)"),
            ("totalAmount", "Grand Total (Rs)"),
            ("paidAmount", "Paid Amount (Rs)"),
            ("outstandingAmount", "Pending Amount (Rs)"),
            ("paymentStatus", "Payment Status"),
            ("status", "Bill Status")
        ]

        writer.writerow([f[1] for f in fields])
        for p in purchases:
            row = []
            for field, _ in fields:
                val = p.get(field, '')
                if field in ("subtotal", "taxAmount", "totalAmount", "paidAmount", "outstandingAmount"):
                    try:
                        val = f"{float(val):.2f}"
                    except Exception:
                        val = "0.00"
                row.append(sanitize_csv_cell(val))
            writer.writerow(row)

        return out.getvalue().encode('utf-8')

    @staticmethod
    def export_xlsx(purchases: Any) -> bytes:
        """Export purchases to professional Microsoft Excel (.xlsx) workbook."""
        if hasattr(purchases, '_data'):
            raw = purchases._data.get('tables', {}).get('purchases', [])
            purchases = [purchase_to_dict(Purchase.from_dict(p)) for p in raw]

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Purchase Register"
        ws.views.sheetView[0].showGridLines = True

        # Header Title
        ws.merge_cells('A1:K1')
        title_cell = ws['A1']
        title_cell.value = "Aarogyam Medical Billing ERP — Verified Purchase Inward Register"
        title_cell.font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
        title_cell.fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
        title_cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[1].height = 36

        # Subtitle
        ws.merge_cells('A2:K2')
        sub = ws['A2']
        sub.value = f"Generated on {datetime.now().strftime('%d-%b-%Y %I:%M %p')} • Total Inward Bills: {len(purchases)}"
        sub.font = Font(name="Calibri", size=9, italic=True, color="475569")
        sub.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[2].height = 20

        cols = [
            ("purchaseInvoiceNumber", "Internal Bill #", 16),
            ("supplierInvoiceNumber", "Supplier Inv #", 18),
            ("purchaseDate", "Date", 13),
            ("supplierName", "Distributor Name", 28),
            ("purchaseType", "Type", 10),
            ("taxableAmount", "Taxable (Rs)", 15),
            ("taxAmount", "GST (Rs)", 13),
            ("totalAmount", "Grand Total (Rs)", 16),
            ("paidAmount", "Paid (Rs)", 14),
            ("outstandingAmount", "Pending (Rs)", 15),
            ("status", "Status", 12)
        ]

        # Column Header Row
        header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
        thin_border = Border(
            left=Side(style='thin', color='CBD5E1'),
            right=Side(style='thin', color='CBD5E1'),
            top=Side(style='thin', color='CBD5E1'),
            bottom=Side(style='thin', color='CBD5E1')
        )

        for col_idx, (_, label, width) in enumerate(cols, 1):
            cell = ws.cell(row=3, column=col_idx, value=label)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = thin_border
            col_letter = get_column_letter(col_idx)
            ws.column_dimensions[col_letter].width = width

        ws.row_dimensions[3].height = 26

        # Data Rows
        zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
        for r_idx, p in enumerate(purchases, 4):
            ws.row_dimensions[r_idx].height = 20
            is_even = (r_idx % 2 == 0)
            for c_idx, (key, _, _) in enumerate(cols, 1):
                val = p.get(key, '')
                cell = ws.cell(row=r_idx, column=c_idx)

                if key in ("taxableAmount", "taxAmount", "totalAmount", "paidAmount", "outstandingAmount"):
                    try:
                        cell.value = float(val)
                        cell.number_format = '₹#,##0.00'
                    except Exception:
                        cell.value = 0.0
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                else:
                    cell.value = str(val or '-')
                    cell.alignment = Alignment(horizontal="left", vertical="center")

                cell.font = Font(name="Calibri", size=9)
                cell.border = thin_border
                if is_even:
                    cell.fill = zebra_fill

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()

    @staticmethod
    def export_pdf(purchases: Any, report_title: str = "OFFICIAL INWARD PURCHASE REGISTER") -> bytes:
        """Export purchases list to landscape ReportLab PDF."""
        if hasattr(purchases, '_data'):
            raw = purchases._data.get('tables', {}).get('purchases', [])
            purchases = [purchase_to_dict(Purchase.from_dict(p)) for p in raw]

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=landscape(A4),
            leftMargin=36,
            rightMargin=36,
            topMargin=36,
            bottomMargin=36
        )

        styles = getSampleStyleSheet()
        normal_style = ParagraphStyle(name="Norm8", parent=styles["Normal"], fontName="Helvetica", fontSize=8, leading=10)
        bold_header_style = ParagraphStyle(name="Head8", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=8, leading=10, textColor=colors.white)

        story = []

        # Title
        title_para = Paragraph(f"<b><font size=14 color='#1e3a8a'>{report_title}</font></b>", styles["Normal"])
        sub_para = Paragraph(f"<font size=8 color='#64748b'>Aarogyam Medical Billing ERP • Procurement Audit Register • Generated: {datetime.now().strftime('%d-%b-%Y %I:%M %p')}</font>", styles["Normal"])
        story.append(title_para)
        story.append(sub_para)
        story.append(Spacer(1, 10))

        # KPI Banner
        tot_count = len(purchases)
        tot_sum = sum(float(p.get('totalAmount') or 0.0) for p in purchases)
        tot_due = sum(float(p.get('outstandingAmount') or 0.0) for p in purchases)
        tot_paid = sum(float(p.get('paidAmount') or 0.0) for p in purchases)

        kpi_data = [
            [
                Paragraph(f"<b>Total Invoices:</b> {tot_count}", normal_style),
                Paragraph(f"<b>Total Purchases:</b> ₹{tot_sum:,.2f}", normal_style),
                Paragraph(f"<b>Total Disbursed:</b> ₹{tot_paid:,.2f}", normal_style),
                Paragraph(f"<b>Total Pending Due:</b> <font color='#dc2626'><b>₹{tot_due:,.2f}</b></font>", normal_style)
            ]
        ]
        kpi_table = Table(kpi_data, colWidths=[180, 190, 190, 210])
        kpi_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f1f5f9')),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER')
        ]))
        story.append(kpi_table)
        story.append(Spacer(1, 12))

        # Data Table
        headers = [
            Paragraph("<b>#</b>", bold_header_style),
            Paragraph("<b>Internal Bill #</b>", bold_header_style),
            Paragraph("<b>Supplier Inv #</b>", bold_header_style),
            Paragraph("<b>Date</b>", bold_header_style),
            Paragraph("<b>Distributor / Supplier</b>", bold_header_style),
            Paragraph("<b>Taxable (₹)</b>", bold_header_style),
            Paragraph("<b>GST (₹)</b>", bold_header_style),
            Paragraph("<b>Total (₹)</b>", bold_header_style),
            Paragraph("<b>Paid (₹)</b>", bold_header_style),
            Paragraph("<b>Pending (₹)</b>", bold_header_style),
            Paragraph("<b>Status</b>", bold_header_style)
        ]

        table_rows = [headers]
        for idx, p in enumerate(purchases, 1):
            tot = float(p.get('totalAmount') or 0.0)
            due = float(p.get('outstandingAmount') or 0.0)
            paid = float(p.get('paidAmount') or 0.0)
            taxable = float(p.get('taxableAmount') or 0.0)
            gst = float(p.get('taxAmount') or 0.0)

            row = [
                Paragraph(str(idx), normal_style),
                Paragraph(f"<b>{p.get('purchaseInvoiceNumber', '')}</b>", normal_style),
                Paragraph(p.get('supplierInvoiceNumber', '-'), normal_style),
                Paragraph(str(p.get('purchaseDate', ''))[:10], normal_style),
                Paragraph(f"<b>{p.get('supplierName', '-')}</b>", normal_style),
                Paragraph(f"₹{taxable:,.2f}", normal_style),
                Paragraph(f"₹{gst:,.2f}", normal_style),
                Paragraph(f"<b>₹{tot:,.2f}</b>", normal_style),
                Paragraph(f"₹{paid:,.2f}", normal_style),
                Paragraph(f"<font color='{'#dc2626' if due > 0 else '#16a34a'}'>₹{due:,.2f}</font>", normal_style),
                Paragraph(p.get('status', 'RECEIVED'), normal_style)
            ]
            table_rows.append(row)

        data_table = Table(table_rows, colWidths=[24, 80, 80, 60, 160, 65, 55, 75, 65, 65, 41])
        data_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2563eb')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('PADDING', (0, 0), (-1, -1), 4),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e2e8f0')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')])
        ]))

        story.append(data_table)
        doc.build(story, canvasmaker=NumberedCanvas)
        return buffer.getvalue()

    @staticmethod
    def generate_purchase_invoice_pdf(db: JSONDatabase, purchase_id: str) -> bytes:
        """Generate official Inward Goods Receipt Note (GRN) / Purchase Bill PDF."""
        db.load()
        purchases_table = db._data.get('tables', {}).get('purchases', [])
        target = None
        for p in purchases_table:
            if p.get('_id') == purchase_id or p.get('id') == purchase_id or p.get('purchaseInvoiceNumber') == purchase_id:
                target = p
                break

        if not target:
            raise ValueError(f"Purchase invoice {purchase_id} not found.")

        p = purchase_to_dict(Purchase.from_dict(target))

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=36,
            rightMargin=36,
            topMargin=36,
            bottomMargin=36
        )

        styles = getSampleStyleSheet()
        normal_style = ParagraphStyle(name="PNormal", parent=styles["Normal"], fontName="Helvetica", fontSize=9, leading=12)
        bold_style = ParagraphStyle(name="PBold", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=9, leading=12)
        header_bold = ParagraphStyle(name="HBold", parent=styles["Normal"], fontName="Helvetica-Bold", fontSize=8, textColor=colors.white)

        story = []

        # Store Info from Settings
        settings_raw = db._data.get('tables', {}).get('settings', [])
        shop_name = "Aarogyam Pharmacy & Super Speciality Medicals"
        shop_addr = "104, Medical Square, Near Civil Hospital, Pune, Maharashtra 411001"
        shop_phone = "+91 98200 11223"
        shop_gstin = "27AAAAA0000A1Z5"
        shop_dl = "MH-TZ-20B-12345, 21B-12346"

        if settings_raw:
            s0 = settings_raw[0]
            shop_name = s0.get('shopName') or shop_name
            shop_addr = s0.get('shopAddress') or shop_addr
            shop_phone = s0.get('shopPhone') or shop_phone
            shop_gstin = s0.get('shopGstin') or shop_gstin
            shop_dl = s0.get('shopDrugLicense') or shop_dl

        # Document Header
        story.append(Paragraph(f"<b><font size=14 color='#1e3a8a'>{shop_name.upper()}</font></b>", styles["Normal"]))
        story.append(Paragraph(f"<font size=8 color='#475569'>{shop_addr} • Phone: {shop_phone}</font>", styles["Normal"]))
        story.append(Paragraph(f"<font size=8 color='#475569'>GSTIN: <b>{shop_gstin}</b> • Drug License: <b>{shop_dl}</b></font>", styles["Normal"]))
        story.append(Spacer(1, 8))
        story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#2563eb"), spaceAfter=10))

        # Title Box
        story.append(Paragraph(f"<b><font size=12 color='#0f172a'>GOODS RECEIPT NOTE (GRN) / INWARD PURCHASE BILL</font></b>", styles["Normal"]))
        story.append(Spacer(1, 8))

        # Two-column Info: Supplier Info vs Bill Info
        sup_info = f"""
        <b>DISTRIBUTOR / SUPPLIER:</b><br/>
        <b>{p.get('supplierName')}</b><br/>
        Supplier ID: {p.get('supplierId') or '-'}<br/>
        GSTIN: {p.get('supplierGstin') or 'Unregistered'}<br/>
        State: {p.get('supplierState', 'Maharashtra')} (Code: {p.get('supplierStateCode', '27')})
        """

        bill_info = f"""
        <b>PURCHASE DETAILS:</b><br/>
        Internal Bill No: <b>{p.get('purchaseInvoiceNumber')}</b><br/>
        Supplier Invoice No: <b>{p.get('supplierInvoiceNumber')}</b><br/>
        Purchase Date: {str(p.get('purchaseDate'))[:10]}<br/>
        Payment Terms: {p.get('paymentTerms', 'Net 30')}<br/>
        Purchase Type: {p.get('purchaseType', 'CREDIT')}
        """

        meta_table = Table([
            [Paragraph(sup_info, normal_style), Paragraph(bill_info, normal_style)]
        ], colWidths=[260, 260])
        meta_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f8fafc')),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1'))
        ]))
        story.append(meta_table)
        story.append(Spacer(1, 14))

        # Items Table
        item_headers = [
            Paragraph("<b>#</b>", header_bold),
            Paragraph("<b>Medicine Name</b>", header_bold),
            Paragraph("<b>Batch</b>", header_bold),
            Paragraph("<b>Expiry</b>", header_bold),
            Paragraph("<b>Qty + Free</b>", header_bold),
            Paragraph("<b>Rate (₹)</b>", header_bold),
            Paragraph("<b>Taxable (₹)</b>", header_bold),
            Paragraph("<b>GST %</b>", header_bold),
            Paragraph("<b>Total (₹)</b>", header_bold)
        ]

        item_rows = [item_headers]
        for idx, it in enumerate(p.get('items', []), 1):
            qty_str = f"{it.get('quantity', 0)}" + (f" + {it.get('freeQuantity')}" if it.get('freeQuantity') else "")
            row = [
                Paragraph(str(idx), normal_style),
                Paragraph(f"<b>{it.get('medicineName')}</b>", normal_style),
                Paragraph(it.get('batchNumber', ''), normal_style),
                Paragraph(it.get('expiryDate', ''), normal_style),
                Paragraph(qty_str, normal_style),
                Paragraph(f"₹{float(it.get('purchasePrice') or 0.0):.2f}", normal_style),
                Paragraph(f"₹{float(it.get('taxableAmount') or 0.0):.2f}", normal_style),
                Paragraph(f"{float(it.get('gstRate') or 0.0):.1f}%", normal_style),
                Paragraph(f"<b>₹{float(it.get('totalAmount') or 0.0):.2f}</b>", normal_style)
            ]
            item_rows.append(row)

        items_table = Table(item_rows, colWidths=[20, 150, 60, 55, 55, 55, 55, 40, 60])
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('PADDING', (0, 0), (-1, -1), 4),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')])
        ]))
        story.append(items_table)
        story.append(Spacer(1, 14))

        # Financial Summary Table (Right aligned)
        subtotal = float(p.get('subtotal') or 0.0)
        disc = float(p.get('additionalDiscount') or 0.0)
        cgst = float(p.get('cgstAmount') or 0.0)
        sgst = float(p.get('sgstAmount') or 0.0)
        igst = float(p.get('igstAmount') or 0.0)
        charges = float(p.get('transportCharges') or 0.0) + float(p.get('additionalCharges') or 0.0)
        grand = float(p.get('totalAmount') or 0.0)
        paid = float(p.get('paidAmount') or 0.0)
        due = float(p.get('outstandingAmount') or 0.0)

        summary_rows = [
            [Paragraph("Subtotal Before Tax:", normal_style), Paragraph(f"₹{subtotal:,.2f}", bold_style)],
            [Paragraph("Additional Bill Discount:", normal_style), Paragraph(f"-₹{disc:,.2f}", normal_style)],
            [Paragraph("CGST Total:", normal_style), Paragraph(f"₹{cgst:,.2f}", normal_style)],
            [Paragraph("SGST Total:", normal_style), Paragraph(f"₹{sgst:,.2f}", normal_style)],
            [Paragraph("IGST Total:", normal_style), Paragraph(f"₹{igst:,.2f}", normal_style)],
            [Paragraph("Transportation / Other Charges:", normal_style), Paragraph(f"₹{charges:,.2f}", normal_style)],
            [Paragraph("<b>Grand Total:</b>", bold_style), Paragraph(f"<b>₹{grand:,.2f}</b>", bold_style)],
            [Paragraph("Paid Amount:", normal_style), Paragraph(f"₹{paid:,.2f}", normal_style)],
            [Paragraph("<b>Outstanding Payable:</b>", bold_style), Paragraph(f"<b><font color='{'#dc2626' if due > 0 else '#16a34a'}'>₹{due:,.2f}</font></b>", bold_style)]
        ]

        summary_table = Table(summary_rows, colWidths=[150, 100])
        summary_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'RIGHT'),
            ('PADDING', (0, 0), (-1, -1), 3),
            ('LINEABOVE', (0, 6), (1, 6), 1, colors.HexColor('#0f172a')),
            ('LINEBELOW', (0, 6), (1, 6), 1, colors.HexColor('#0f172a')),
        ]))

        # Container table for layout: Signatures on Left, Summary on Right
        sig_text = """
        <br/><br/>
        <b>Store Receiver Signature:</b> ___________________________<br/><br/>
        <b>Pharmacist In-Charge:</b> ___________________________<br/><br/>
        <i>Note: System-generated verification document under Indian Drugs & Cosmetics Act.</i>
        """
        container = Table([
            [Paragraph(sig_text, normal_style), summary_table]
        ], colWidths=[260, 260])
        container.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP')
        ]))
        story.append(container)

        doc.build(story)
        return buffer.getvalue()
