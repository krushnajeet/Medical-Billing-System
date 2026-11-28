# -*- coding: utf-8 -*-
"""
Enterprise Supplier & Vendor Management Engine for Aarogyam Medical Billing ERP.
Handles supplier dashboard KPIs, purchase integration, payment settlement, running ledgers,
multi-format preview imports (CSV/XLSX/JSON), export generation, and statement PDFs.
"""

import io
import re
import csv
import json
from datetime import datetime, date
from typing import Dict, Any, List, Optional

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfgen import canvas

from python_app.core.database import JSONDatabase, get_iso_now
from python_app.core.models import Supplier, parse_money, to_minor_units


def sanitize_csv_cell(val: Any) -> str:
    """Sanitize CSV cells against CSV Formula Injection (=, +, -, @, tab, cr)."""
    s = str(val or '').strip()
    if s and s[0] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + s
    return s


def clean_input_cell(val: Any) -> str:
    """Strip leading single-quote if it was added for CSV injection prevention."""
    s = str(val or '').strip()
    if s.startswith("'") and len(s) > 1 and s[1] in ('=', '+', '-', '@'):
        return s[1:]
    return s


class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas for dynamic total page count in ReportLab PDFs."""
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
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor("#64748b"))

        # Footer
        footer_text = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(landscape(A4)[0] - 36, 20, footer_text)
        self.drawString(36, 20, "CONFIDENTIAL • AAROGYAM MEDICAL BILLING ERP • VENDOR ACCOUNTS")

        # Top Accent Line
        self.setStrokeColor(colors.HexColor("#2563eb"))
        self.setLineWidth(1.5)
        self.line(36, landscape(A4)[1] - 25, landscape(A4)[0] - 36, landscape(A4)[1] - 25)

        self.restoreState()


class SupplierManagementEngine:
    """Complete backend business engine for Supplier Management."""

    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Dynamically compute top KPI cards linking suppliers, purchases, and payments."""
        suppliers_raw = db._data.get('tables', {}).get('suppliers', [])
        purchases_raw = db._data.get('tables', {}).get('purchases', [])
        payments_raw = db._data.get('tables', {}).get('supplier_payments', [])

        total_suppliers = len(suppliers_raw)
        active_count = 0
        inactive_count = 0
        new_this_month = 0
        total_outstanding = 0.0
        pending_payments_count = 0

        now = datetime.now()
        current_year_month = now.strftime('%Y-%m')

        # Map supplier IDs to purchases
        sup_purchases_totals = {}
        for p in purchases_raw:
            s_id = str(p.get('supplierId') or '')
            s_name = str(p.get('supplierName') or '').strip().lower()
            tot = float(p.get('totalAmount') or p.get('grandTotal') or 0.0)
            if tot > 0 and isinstance(p.get('totalAmount'), int):
                tot = tot / 100.0  # normalize minor units
            for k in (s_id, s_name):
                if k:
                    sup_purchases_totals[k] = sup_purchases_totals.get(k, 0.0) + tot

        for s_doc in suppliers_raw:
            s_obj = Supplier.from_dict(s_doc)
            status = s_obj.status.upper()
            if status == 'ACTIVE':
                active_count += 1
            else:
                inactive_count += 1

            c_date = s_obj.createdAt or s_obj.registrationDate or ''
            if c_date and c_date.startswith(current_year_month):
                new_this_month += 1

            due = s_obj.outstandingBalance
            total_outstanding += due
            if due > 0:
                pending_payments_count += 1

        # Total purchases amount across all purchases
        total_purchase_amount = 0.0
        for p in purchases_raw:
            tot = float(p.get('totalAmount') or p.get('grandTotal') or 0.0)
            if tot > 0 and isinstance(p.get('totalAmount'), int):
                tot = tot / 100.0
            total_purchase_amount += tot

        # Total paid amount from payments table and purchase paidAmount
        total_paid_amount = sum(float(pay.get('amount') or 0.0) for pay in payments_raw)

        return {
            "totalSuppliers": total_suppliers,
            "activeSuppliers": active_count,
            "inactiveSuppliers": inactive_count,
            "newThisMonth": new_this_month,
            "totalPurchases": round(total_purchase_amount, 2),
            "totalPurchaseAmount": round(total_purchase_amount, 2),
            "totalPaid": round(total_paid_amount, 2),
            "totalPaidAmount": round(total_paid_amount, 2),
            "totalOutstanding": round(total_outstanding, 2),
            "totalOutstandingAmount": round(total_outstanding, 2),
            "suppliersWithPending": pending_payments_count,
            "suppliersWithPendingPayments": pending_payments_count,
            "totalPurchasesCount": len(purchases_raw),
            "totalPaymentsCount": len(payments_raw)
        }

    @staticmethod
    def get_supplier_profile(db: JSONDatabase, supplier_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve complete supplier dossier including purchases, payment receipts, and ledger."""
        suppliers_raw = db._data.get('tables', {}).get('suppliers', [])
        purchases_raw = db._data.get('tables', {}).get('purchases', [])
        payments_raw = db._data.get('tables', {}).get('supplier_payments', [])

        target_doc = None
        for s in suppliers_raw:
            if s.get('_id') == supplier_id or s.get('id') == supplier_id or s.get('supplierId') == supplier_id:
                target_doc = s
                break

        if not target_doc:
            return None

        s_obj = Supplier.from_dict(target_doc)
        s_dict = target_doc.copy()
        s_dict['id'] = s_obj.id or s_obj.supplierId
        s_dict['supplierId'] = s_obj.supplierId or s_obj.id
        s_dict['companyName'] = s_obj.companyName
        s_dict['name'] = s_obj.companyName
        s_dict['outstandingBalance'] = s_obj.outstandingBalance
        s_dict['creditLimit'] = s_obj.creditLimit
        s_dict['openingBalance'] = s_obj.openingBalance

        # Match purchases
        sup_purchases = []
        s_id = s_obj.id
        s_code = s_obj.supplierId
        s_name_lower = s_obj.companyName.lower()

        for p in purchases_raw:
            p_sup_id = str(p.get('supplierId') or '')
            p_sup_name = str(p.get('supplierName') or '').strip().lower()

            if (p_sup_id in (s_id, s_code)) or (s_name_lower and p_sup_name == s_name_lower):
                # Normalize money fields
                tot = float(p.get('totalAmount') or p.get('grandTotal') or 0.0)
                if tot > 0 and isinstance(p.get('totalAmount'), int):
                    tot = tot / 100.0

                paid = float(p.get('paidAmount') or 0.0)
                if paid > 0 and isinstance(p.get('paidAmount'), int):
                    paid = paid / 100.0

                due = float(p.get('outstandingAmount') or max(0.0, tot - paid))
                if due > 0 and isinstance(p.get('outstandingAmount'), int):
                    due = due / 100.0

                p_copy = p.copy()
                p_copy['totalAmount'] = round(tot, 2)
                p_copy['paidAmount'] = round(paid, 2)
                p_copy['outstandingAmount'] = round(due, 2)
                sup_purchases.append(p_copy)

        # Sort purchases by purchaseDate desc
        sup_purchases.sort(key=lambda x: x.get('purchaseDate') or x.get('createdAt') or '', reverse=True)

        # Match payments
        sup_payments = []
        for pay in payments_raw:
            pay_sup_id = str(pay.get('supplierId') or '')
            if pay_sup_id in (s_id, s_code):
                sup_payments.append(pay)

        sup_payments.sort(key=lambda x: x.get('paymentDate') or x.get('createdAt') or '', reverse=True)

        # Build chronological running ledger
        ledger = SupplierManagementEngine.build_ledger(s_obj, sup_purchases, sup_payments)

        # Calculate live financial totals
        total_purchases_spent = sum(p.get('totalAmount', 0.0) for p in sup_purchases)
        total_payments_settled = sum(float(pay.get('amount') or 0.0) for pay in sup_payments)

        s_dict['totalPurchases'] = round(total_purchases_spent, 2)
        s_dict['totalPaid'] = round(total_payments_settled, 2)

        return {
            "supplier": s_dict,
            "purchases": sup_purchases,
            "payments": sup_payments,
            "ledger": ledger,
            "summary": {
                "totalBills": len(sup_purchases),
                "totalPurchases": round(total_purchases_spent, 2),
                "totalPaid": round(total_payments_settled, 2),
                "outstandingBalance": round(s_obj.outstandingBalance, 2),
                "creditLimit": round(s_obj.creditLimit, 2),
                "paymentTerms": s_obj.paymentTerms,
                "lastPurchaseDate": sup_purchases[0].get('purchaseDate') if sup_purchases else s_obj.createdAt
            }
        }

    @staticmethod
    def build_ledger(
        supplier: Supplier,
        purchases: List[Dict[str, Any]],
        payments: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """Compute chronological running balance ledger entries for a supplier."""
        events = []

        # 1. Opening Balance Event
        if supplier.openingBalance > 0:
            events.append({
                "date": supplier.registrationDate or supplier.createdAt or "2026-01-01",
                "type": "OPENING_BALANCE",
                "refNumber": "OPENING",
                "particulars": "Opening Balance Payable",
                "debit": 0.0,
                "credit": supplier.openingBalance,
                "sortKey": supplier.registrationDate or supplier.createdAt or "2026-01-01T00:00:00"
            })

        # 2. Purchase Bills (increases payable = Credit)
        for p in purchases:
            p_date = p.get('purchaseDate') or p.get('createdAt') or ''
            inv_no = p.get('purchaseInvoiceNumber') or p.get('invoiceNumber') or 'PURCHASE'
            tot = float(p.get('totalAmount') or 0.0)
            events.append({
                "date": p_date.split('T')[0] if p_date else '',
                "type": "PURCHASE_BILL",
                "refNumber": inv_no,
                "particulars": f"Purchase Invoice #{inv_no}",
                "debit": 0.0,
                "credit": tot,
                "sortKey": p_date
            })

        # 3. Payments (decreases payable = Debit)
        for pay in payments:
            pay_date = pay.get('paymentDate') or pay.get('createdAt') or ''
            ref_no = pay.get('referenceNumber') or pay.get('id') or 'PAYMENT'
            mode = pay.get('paymentMode') or 'BANK_TRANSFER'
            amt = float(pay.get('amount') or 0.0)
            events.append({
                "date": pay_date.split('T')[0] if pay_date else '',
                "type": "PAYMENT_OUT",
                "refNumber": ref_no,
                "particulars": f"Payment Made ({mode}) - Ref: {ref_no}",
                "debit": amt,
                "credit": 0.0,
                "sortKey": pay_date
            })

        # Sort chronologically ascending
        events.sort(key=lambda x: x.get('sortKey') or '')

        # Calculate running balance
        running = 0.0
        ledger = []
        for ev in events:
            # Payable increases with credit, decreases with debit
            running += (ev['credit'] - ev['debit'])
            ev_copy = ev.copy()
            ev_copy['runningBalance'] = round(running, 2)
            ledger.append(ev_copy)

        return ledger

    @staticmethod
    def record_payment(
        db: JSONDatabase,
        supplier_id: str,
        amount: float,
        payment_mode: str = "BANK_TRANSFER",
        reference_number: str = "",
        notes: str = "",
        purchase_invoice_number: str = ""
    ) -> Dict[str, Any]:
        """Record payment to supplier, deduct outstanding balance, and log receipt."""
        if amount <= 0:
            raise ValueError("Payment amount must be greater than zero.")

        suppliers_raw = db._data.get('tables', {}).get('suppliers', [])
        target_doc = None
        for s in suppliers_raw:
            if s.get('_id') == supplier_id or s.get('id') == supplier_id or s.get('supplierId') == supplier_id:
                target_doc = s
                break

        if not target_doc:
            raise ValueError(f"Supplier with ID {supplier_id} not found.")

        s_obj = Supplier.from_dict(target_doc)
        old_balance = s_obj.outstandingBalance
        new_balance = max(0.0, round(old_balance - amount, 2))

        # Update in DB
        target_doc['outstandingBalance'] = to_minor_units(new_balance)
        target_doc['currentBalance'] = to_minor_units(new_balance)
        target_doc['totalPaid'] = to_minor_units(s_obj.totalPaid + amount)
        target_doc['updatedAt'] = get_iso_now()

        # If linked to a specific purchase invoice, update purchase paidAmount
        purchases_raw = db._data.get('tables', {}).get('purchases', [])
        if purchase_invoice_number:
            for p in purchases_raw:
                if (p.get('purchaseInvoiceNumber') == purchase_invoice_number or p.get('invoiceNumber') == purchase_invoice_number):
                    curr_paid = float(p.get('paidAmount') or 0.0)
                    if curr_paid > 0 and isinstance(p.get('paidAmount'), int):
                        curr_paid = curr_paid / 100.0
                    p_tot = float(p.get('totalAmount') or 0.0)
                    if p_tot > 0 and isinstance(p.get('totalAmount'), int):
                        p_tot = p_tot / 100.0

                    p['paidAmount'] = to_minor_units(curr_paid + amount)
                    p['outstandingAmount'] = to_minor_units(max(0.0, p_tot - (curr_paid + amount)))
                    if p_tot - (curr_paid + amount) <= 0:
                        p['paymentStatus'] = 'PAID'
                    else:
                        p['paymentStatus'] = 'PARTIAL'
                    p['updatedAt'] = get_iso_now()
                    break

        # Log into supplier_payments table
        if 'supplier_payments' not in db._data['tables']:
            db._data['tables']['supplier_payments'] = []

        now_iso = get_iso_now()
        seq = db.get_next_sequence('supplier_payments')
        pay_id = f"SPAY{seq:06d}"

        pay_record = {
            "_id": pay_id,
            "id": pay_id,
            "supplierId": s_obj.supplierId or s_obj.id,
            "supplierName": s_obj.companyName,
            "amount": amount,
            "paymentMode": payment_mode,
            "referenceNumber": reference_number or f"REF-{now_iso[:10]}-{seq}",
            "paymentDate": now_iso.split('T')[0],
            "notes": notes,
            "purchaseInvoiceNumber": purchase_invoice_number,
            "previousBalance": old_balance,
            "newBalance": new_balance,
            "createdAt": now_iso
        }
        db._data['tables']['supplier_payments'].append(pay_record)

        db.log_audit(
            user_id="ADMIN",
            username="System Administrator",
            action="SUPPLIER_PAYMENT",
            entity="Supplier",
            entity_id=s_obj.supplierId or s_obj.id,
            old_value=f"Outstanding: {old_balance:.2f}",
            new_value=f"Paid: {amount:.2f}, New Outstanding: {new_balance:.2f}, Ref: {reference_number}"
        )
        db.save()

        sup_dict = target_doc.copy()
        sup_dict['currentBalance'] = new_balance
        sup_dict['outstandingBalance'] = new_balance
        sup_dict['totalPaid'] = round(s_obj.totalPaid + amount, 2)

        return {
            "success": True,
            "payment": pay_record,
            "supplier": sup_dict,
            "newBalance": new_balance,
            "message": f"Payment of Rs. {amount:.2f} logged successfully. Remaining payable: Rs. {new_balance:.2f}"
        }

    @staticmethod
    def parse_preview(file_bytes: bytes, filename: str) -> Dict[str, Any]:
        """Preview supplier file (CSV, XLSX, JSON) with validation and duplicate detection."""
        fname_lower = filename.lower()
        rows_data = []

        if fname_lower.endswith('.json'):
            try:
                data = json.loads(file_bytes.decode('utf-8'))
                if isinstance(data, list):
                    rows_data = data
                elif isinstance(data, dict):
                    rows_data = data.get('suppliers') or data.get('vendors') or data.get('rows') or []
            except Exception as e:
                return {"success": False, "message": f"Malformed JSON: {str(e)}"}

        elif fname_lower.endswith('.xlsx'):
            try:
                wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
                ws = wb.active
                iter_rows = list(ws.iter_rows(values_only=True))
                if not iter_rows:
                    return {"success": False, "message": "Excel file is empty."}

                headers = [str(h).strip().lower().replace(' ', '_').replace('-', '_') if h is not None else f'col_{i}' for i, h in enumerate(iter_rows[0])]
                for row_vals in iter_rows[1:]:
                    if not any(row_vals):
                        continue
                    r_dict = {}
                    for i, val in enumerate(row_vals):
                        if i < len(headers):
                            r_dict[headers[i]] = clean_input_cell(val)
                    rows_data.append(r_dict)
            except Exception as e:
                return {"success": False, "message": f"Failed to parse Excel file: {str(e)}"}

        else:  # Default CSV
            try:
                text = ""
                for enc in ('utf-8-sig', 'utf-8', 'latin-1'):
                    try:
                        text = file_bytes.decode(enc)
                        break
                    except UnicodeDecodeError:
                        continue
                if not text:
                    return {"success": False, "message": "Unable to decode CSV text file."}

                reader = csv.DictReader(io.StringIO(text))
                for row in reader:
                    cleaned_row = {k.strip().lower().replace(' ', '_').replace('-', '_'): clean_input_cell(v) for k, v in row.items() if k}
                    rows_data.append(cleaned_row)
            except Exception as e:
                return {"success": False, "message": f"Failed to parse CSV: {str(e)}"}

        # Validate each row
        parsed_rows = []
        seen_phones = set()
        seen_gstins = set()
        seen_ids = set()

        for idx, raw in enumerate(rows_data):
            row_num = idx + 1
            company_name = (raw.get('company_name') or raw.get('name') or raw.get('supplier_name') or raw.get('vendor_name') or '').strip()
            sup_id = (raw.get('supplier_id') or raw.get('id') or raw.get('supp_id') or '').strip()
            contact_person = (raw.get('contact_person') or raw.get('contact') or '').strip()
            mobile = (raw.get('phone') or raw.get('mobile') or raw.get('mobile_number') or raw.get('primary_mobile') or '').strip()
            email = (raw.get('email') or raw.get('email_address') or '').strip()
            city = (raw.get('city') or 'Pune').strip()
            state = (raw.get('state') or 'Maharashtra').strip()
            gstin = (raw.get('gstin') or raw.get('gst_number') or '').strip().upper()
            drug_license = (raw.get('drug_license') or raw.get('dl_number') or raw.get('license') or '').strip()
            supplier_type = (raw.get('supplier_type') or raw.get('type') or 'Distributor').strip()
            category = (raw.get('category') or raw.get('supplier_category') or 'Pharmaceutical').strip()

            raw_due = raw.get('outstanding_balance') or raw.get('due_balance') or raw.get('opening_balance') or 0
            try:
                outstanding = float(str(raw_due).replace('Rs.', '').replace(',', '').strip() or 0.0)
            except Exception:
                outstanding = 0.0

            errors = []
            if not company_name:
                errors.append("Company / Supplier Name is required.")

            clean_mob = re.sub(r'[\s\-\+\(\)]', '', mobile)
            if clean_mob:
                if not re.match(r'^[6-9]\d{9}$', clean_mob[-10:]):
                    errors.append("Invalid 10-digit Indian Mobile Number.")
            else:
                errors.append("Primary mobile/phone number is required.")

            if email and not re.match(r'^[^@\s]+@[^@\s]+\.[^@\s]+$', email):
                errors.append("Invalid email address format.")

            if gstin and len(gstin) != 15:
                errors.append("GSTIN must be exactly 15 characters.")

            # Duplicate checking within import file
            status = "VALID"
            dup_reason = ""
            if clean_mob and clean_mob in seen_phones:
                status = "DUPLICATE"
                dup_reason = f"Duplicate mobile {clean_mob} within file"
            elif gstin and gstin in seen_gstins:
                status = "DUPLICATE"
                dup_reason = f"Duplicate GSTIN {gstin} within file"
            elif sup_id and sup_id in seen_ids:
                status = "DUPLICATE"
                dup_reason = f"Duplicate Supplier ID {sup_id} within file"

            if clean_mob:
                seen_phones.add(clean_mob)
            if gstin:
                seen_gstins.add(gstin)
            if sup_id:
                seen_ids.add(sup_id)

            if errors:
                status = "INVALID"

            parsed_rows.append({
                "rowNumber": row_num,
                "selected": status == "VALID",
                "status": status,
                "supplierId": sup_id,
                "companyName": company_name,
                "name": company_name,
                "contactPerson": contact_person,
                "mobile": clean_mob[-10:] if len(clean_mob) >= 10 else mobile,
                "email": email,
                "city": city,
                "state": state,
                "gstin": gstin,
                "drugLicense": drug_license,
                "supplierType": supplier_type,
                "category": category,
                "outstandingBalance": outstanding,
                "errors": errors,
                "duplicateReason": dup_reason
            })

        valid_count = sum(1 for r in parsed_rows if r['status'] == 'VALID')
        invalid_count = sum(1 for r in parsed_rows if r['status'] == 'INVALID')
        duplicate_count = sum(1 for r in parsed_rows if r['status'] == 'DUPLICATE')

        return {
            "success": True,
            "valid": True,
            "filename": filename,
            "totalRows": len(parsed_rows),
            "validCount": valid_count,
            "invalidCount": invalid_count,
            "duplicateCount": duplicate_count,
            "summary": {
                "totalRows": len(parsed_rows),
                "validRows": valid_count,
                "invalidRows": invalid_count,
                "duplicateRows": duplicate_count
            },
            "rows": parsed_rows
        }

    @staticmethod
    def commit_import(
        db: JSONDatabase,
        rows: List[Dict[str, Any]],
        update_existing: bool = False
    ) -> Dict[str, Any]:
        """Commit selected rows into the database."""
        suppliers_raw = db._data.get('tables', {}).get('suppliers', [])
        imported = []
        updated = []
        skipped = []

        now_iso = get_iso_now()

        # Build existing index
        existing_by_id = {}
        existing_by_mobile = {}
        existing_by_gstin = {}

        for s in suppliers_raw:
            s_id = s.get('id') or s.get('_id') or s.get('supplierId') or ''
            s_code = s.get('supplierId') or ''
            s_mob = re.sub(r'[\s\-\+\(\)]', '', str(s.get('phone') or s.get('mobile') or ''))
            s_gst = (s.get('gstin') or '').strip().upper()

            if s_id:
                existing_by_id[s_id] = s
            if s_code:
                existing_by_id[s_code] = s
            if s_mob and len(s_mob) >= 10:
                existing_by_mobile[s_mob[-10:]] = s
            if s_gst:
                existing_by_gstin[s_gst] = s

        for r in rows:
            if not r.get('selected'):
                continue

            r_id = (r.get('supplierId') or r.get('id') or '').strip()
            r_mob = re.sub(r'[\s\-\+\(\)]', '', str(r.get('mobile') or r.get('phone') or ''))
            r_mob_clean = r_mob[-10:] if len(r_mob) >= 10 else r_mob
            r_gst = (r.get('gstin') or '').strip().upper()

            match = None
            if r_id and r_id in existing_by_id:
                match = existing_by_id[r_id]
            elif r_gst and r_gst in existing_by_gstin:
                match = existing_by_gstin[r_gst]
            elif r_mob_clean and r_mob_clean in existing_by_mobile:
                match = existing_by_mobile[r_mob_clean]

            if match:
                if update_existing:
                    match['companyName'] = r.get('companyName') or r.get('name') or match.get('companyName')
                    match['contactPerson'] = r.get('contactPerson') or match.get('contactPerson')
                    match['phone'] = r_mob_clean or match.get('phone')
                    match['email'] = r.get('email') or match.get('email')
                    match['city'] = r.get('city') or match.get('city')
                    match['state'] = r.get('state') or match.get('state')
                    match['gstin'] = r_gst or match.get('gstin')
                    match['drugLicense'] = r.get('drugLicense') or match.get('drugLicense')
                    match['supplierType'] = r.get('supplierType') or match.get('supplierType')
                    match['category'] = r.get('category') or match.get('category')
                    match['updatedAt'] = now_iso
                    updated.append({"supplierId": match.get('supplierId'), "companyName": match.get('companyName')})
                else:
                    skipped.append({
                        "supplierId": r_id or r.get('companyName'),
                        "companyName": r.get('companyName'),
                        "reason": f"Matches existing supplier {match.get('supplierId')}"
                    })
            else:
                seq = db.get_next_sequence('suppliers')
                new_id = r_id or f"SUP{seq:06d}"
                new_supplier = Supplier(
                    id=new_id,
                    supplierId=new_id,
                    companyName=r.get('companyName') or r.get('name') or '',
                    contactPerson=r.get('contactPerson') or '',
                    phone=r_mob_clean,
                    email=r.get('email') or '',
                    address=r.get('address') or r.get('city') or '',
                    city=r.get('city') or 'Pune',
                    state=r.get('state') or 'Maharashtra',
                    gstin=r_gst,
                    drugLicense=r.get('drugLicense') or '',
                    supplierType=r.get('supplierType') or 'Distributor',
                    category=r.get('category') or 'Pharmaceutical',
                    outstandingBalance=float(r.get('outstandingBalance') or 0.0),
                    status="ACTIVE",
                    createdAt=now_iso,
                    updatedAt=now_iso
                )
                suppliers_raw.append(new_supplier.to_dict())
                imported.append({"supplierId": new_id, "companyName": new_supplier.companyName})

        db.save()
        return {
            "success": True,
            "totalSelected": len([r for r in rows if r.get('selected')]),
            "importedCount": len(imported),
            "created": len(imported),
            "updatedCount": len(updated),
            "updated": len(updated),
            "skippedCount": len(skipped),
            "importedSuppliers": imported + updated,
            "skippedSuppliers": skipped
        }

    @staticmethod
    def export_csv(suppliers: Any, scope: str = 'all') -> bytes:
        """Export suppliers to CSV with UTF-8 BOM for Microsoft Excel."""
        if hasattr(suppliers, '_data'):
            from backend.database_adapter import supplier_to_dict
            raw = suppliers._data.get('tables', {}).get('suppliers', [])
            suppliers = [supplier_to_dict(Supplier.from_dict(s)) for s in raw]

        out = io.StringIO()
        out.write('\ufeff')  # UTF-8 BOM
        writer = csv.writer(out, lineterminator='\r\n')

        fields = [
            ("supplierId", "Supplier ID"),
            ("companyName", "Company / Supplier Name"),
            ("supplierType", "Supplier Type"),
            ("contactPerson", "Contact Person"),
            ("phone", "Mobile Number"),
            ("email", "Email Address"),
            ("gstin", "GSTIN"),
            ("panNumber", "PAN Number"),
            ("drugLicense", "Drug License (DL)"),
            ("city", "City"),
            ("state", "State"),
            ("paymentTerms", "Payment Terms"),
            ("bankName", "Bank Name"),
            ("accountNumber", "Account Number"),
            ("ifscCode", "IFSC Code"),
            ("totalPurchases", "Total Purchases (Rs)"),
            ("totalPaid", "Total Paid (Rs)"),
            ("outstandingBalance", "Outstanding Balance (Rs)"),
            ("status", "Status")
        ]

        writer.writerow([f[1] for f in fields])
        for s in suppliers:
            row = []
            for field, label in fields:
                val = s.get(field, '')
                if field in ("totalPurchases", "totalPaid", "outstandingBalance"):
                    try:
                        val = f"{float(val):.2f}"
                    except Exception:
                        val = "0.00"
                row.append(sanitize_csv_cell(val))
            writer.writerow(row)

        return out.getvalue().encode('utf-8')

    @staticmethod
    def export_xlsx(suppliers: Any, scope: str = 'all') -> bytes:
        """Export suppliers to formatted Excel workbook (.xlsx)."""
        if hasattr(suppliers, '_data'):
            from backend.database_adapter import supplier_to_dict
            raw = suppliers._data.get('tables', {}).get('suppliers', [])
            suppliers = [supplier_to_dict(Supplier.from_dict(s)) for s in raw]

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Supplier Registry"
        ws.views.sheetView[0].showGridLines = True

        # Header Title Banner
        ws.merge_cells('A1:L1')
        title_cell = ws['A1']
        title_cell.value = "Aarogyam Medical Billing ERP — Verified Supplier Directory"
        title_cell.font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
        title_cell.fill = PatternFill(start_color="1E40AF", end_color="1E40AF", fill_type="solid")
        title_cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[1].height = 36

        # Subtitle
        ws.merge_cells('A2:L2')
        sub_cell = ws['A2']
        sub_cell.value = f"Generated on {datetime.now().strftime('%d-%b-%Y %I:%M %p')} • Total Vendors: {len(suppliers)}"
        sub_cell.font = Font(name="Calibri", size=9, italic=True, color="475569")
        sub_cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[2].height = 20

        columns = [
            ("supplierId", "Supplier ID", 15),
            ("companyName", "Company Name", 28),
            ("supplierType", "Type", 16),
            ("contactPerson", "Contact Person", 20),
            ("phone", "Mobile", 15),
            ("gstin", "GSTIN", 18),
            ("drugLicense", "Drug License", 18),
            ("city", "City", 15),
            ("paymentTerms", "Payment Terms", 15),
            ("totalPurchases", "Purchases (Rs)", 16),
            ("totalPaid", "Paid (Rs)", 16),
            ("outstandingBalance", "Outstanding (Rs)", 18),
            ("status", "Status", 12)
        ]

        header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
        thin_border = Border(
            left=Side(style='thin', color='CBD5E1'),
            right=Side(style='thin', color='CBD5E1'),
            top=Side(style='thin', color='CBD5E1'),
            bottom=Side(style='thin', color='CBD5E1')
        )

        ws.row_dimensions[4].height = 24
        for col_idx, (field, header_label, width) in enumerate(columns, start=1):
            cell = ws.cell(row=4, column=col_idx, value=header_label)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = thin_border
            ws.column_dimensions[get_column_letter(col_idx)].width = width

        # Data Rows
        zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
        for row_idx, s in enumerate(suppliers, start=5):
            ws.row_dimensions[row_idx].height = 20
            is_even = (row_idx % 2 == 0)

            for col_idx, (field, _, _) in enumerate(columns, start=1):
                cell = ws.cell(row=row_idx, column=col_idx)
                val = s.get(field, '')

                if field in ("totalPurchases", "totalPaid", "outstandingBalance"):
                    try:
                        cell.value = float(val or 0.0)
                        cell.number_format = '₹#,##0.00'
                        cell.alignment = Alignment(horizontal="right", vertical="center")
                    except Exception:
                        cell.value = 0.0
                else:
                    cell.value = str(val or '')
                    cell.alignment = Alignment(horizontal="left", vertical="center")

                cell.font = Font(name="Calibri", size=9)
                cell.border = thin_border
                if is_even:
                    cell.fill = zebra_fill

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()

    @staticmethod
    def export_pdf(
        suppliers: Any,
        report_title: str = "OFFICIAL SUPPLIER & DISTRIBUTOR DIRECTORY"
    ) -> bytes:
        """Export suppliers to formal landscape ReportLab PDF."""
        if hasattr(suppliers, '_data'):
            from backend.database_adapter import supplier_to_dict
            raw = suppliers._data.get('tables', {}).get('suppliers', [])
            suppliers = [supplier_to_dict(Supplier.from_dict(s)) for s in raw]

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
        normal_style = ParagraphStyle(
            name="Normal8",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=8,
            leading=10
        )
        bold_header_style = ParagraphStyle(
            name="HeaderWhite",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=8,
            leading=10,
            textColor=colors.white
        )

        story = []

        # Title Banner
        title_para = Paragraph(f"<b><font size=14 color='#1e3a8a'>{report_title}</font></b>", styles["Normal"])
        meta_para = Paragraph(f"<font size=8 color='#64748b'>Generated on {datetime.now().strftime('%d-%b-%Y %I:%M %p')} • Aarogyam ERP Vendor Management</font>", styles["Normal"])
        story.append(title_para)
        story.append(meta_para)
        story.append(Spacer(1, 12))

        # KPI Metrics Table
        total_count = len(suppliers)
        active_count = sum(1 for s in suppliers if str(s.get('status', '')).upper() == 'ACTIVE')
        total_due = sum(float(s.get('outstandingBalance') or 0.0) for s in suppliers)
        total_pur = sum(float(s.get('totalPurchases') or 0.0) for s in suppliers)

        kpi_data = [
            [
                Paragraph(f"<b>Total Suppliers:</b> {total_count}", normal_style),
                Paragraph(f"<b>Active:</b> <font color='#16a34a'>{active_count}</font>", normal_style),
                Paragraph(f"<b>Total Purchases:</b> ₹{total_pur:,.2f}", normal_style),
                Paragraph(f"<b>Total Outstanding Due:</b> <font color='#dc2626'><b>₹{total_due:,.2f}</b></font>", normal_style)
            ]
        ]
        kpi_table = Table(kpi_data, colWidths=[180, 180, 190, 200])
        kpi_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f1f5f9')),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ]))
        story.append(kpi_table)
        story.append(Spacer(1, 14))

        # Data Table
        headers = [
            Paragraph("<b>#</b>", bold_header_style),
            Paragraph("<b>Supplier ID</b>", bold_header_style),
            Paragraph("<b>Company / Vendor Name</b>", bold_header_style),
            Paragraph("<b>Type</b>", bold_header_style),
            Paragraph("<b>Contact & Mobile</b>", bold_header_style),
            Paragraph("<b>GSTIN</b>", bold_header_style),
            Paragraph("<b>City</b>", bold_header_style),
            Paragraph("<b>Purchases (₹)</b>", bold_header_style),
            Paragraph("<b>Due Balance (₹)</b>", bold_header_style),
            Paragraph("<b>Status</b>", bold_header_style)
        ]

        table_rows = [headers]
        for idx, s in enumerate(suppliers, start=1):
            due = float(s.get('outstandingBalance') or 0.0)
            purchases = float(s.get('totalPurchases') or 0.0)
            status_str = str(s.get('status') or 'ACTIVE').upper()
            status_color = '#16a34a' if status_str == 'ACTIVE' else '#64748b'

            table_rows.append([
                Paragraph(str(idx), normal_style),
                Paragraph(f"<b>{s.get('supplierId') or s.get('id')}</b>", normal_style),
                Paragraph(f"<b>{s.get('companyName') or s.get('name')}</b>", normal_style),
                Paragraph(s.get('supplierType') or 'Distributor', normal_style),
                Paragraph(f"{s.get('contactPerson') or ''}<br/>{s.get('phone') or ''}", normal_style),
                Paragraph(f"<font size=7>{s.get('gstin') or '—'}</font>", normal_style),
                Paragraph(s.get('city') or 'Pune', normal_style),
                Paragraph(f"₹{purchases:,.2f}", normal_style),
                Paragraph(f"<b><font color='{ '#dc2626' if due > 0 else '#1e293b' }'>₹{due:,.2f}</font></b>", normal_style),
                Paragraph(f"<b><font color='{status_color}'>{status_str}</font></b>", normal_style)
            ])

        col_widths = [24, 75, 140, 75, 110, 95, 65, 75, 80, 50]
        data_table = Table(table_rows, colWidths=col_widths, repeatRows=1)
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
    def export_statement_pdf(
        supplier: Any,
        purchases: Any = None,
        payments: Any = None,
        ledger: Any = None
    ) -> bytes:
        """Generate official Supplier Ledger & Statement PDF."""
        if hasattr(supplier, '_data'):
            # Called as export_statement_pdf(db, supplier_id)
            db = supplier
            sup_id = purchases
            profile = SupplierManagementEngine.get_supplier_profile(db, sup_id)
            if not profile:
                raise ValueError(f"Supplier {sup_id} not found")
            supplier = profile['supplier']
            purchases = profile['purchases']
            payments = profile['payments']
            ledger = profile['ledger']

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

        # Statement Header Banner
        company_name = supplier.get('companyName') or supplier.get('name') or 'Supplier'
        sup_code = supplier.get('supplierId') or supplier.get('id') or 'SUPP'

        title_para = Paragraph(f"<b><font size=14 color='#1e3a8a'>SUPPLIER ACCOUNT STATEMENT &amp; LEDGER</font></b>", styles["Normal"])
        sub_para = Paragraph(f"<font size=8 color='#64748b'>Aarogyam Clinical &amp; Medical Billing ERP • Vendor Payable Records</font>", styles["Normal"])
        story.append(title_para)
        story.append(sub_para)
        story.append(Spacer(1, 10))

        # Supplier Info Block
        meta_data = [
            [
                Paragraph("<b>Vendor Name:</b>", normal_style),
                Paragraph(f"<b>{company_name}</b>", normal_style),
                Paragraph("<b>Supplier ID:</b>", normal_style),
                Paragraph(f"<b>{sup_code}</b>", normal_style)
            ],
            [
                Paragraph("<b>Contact Person:</b>", normal_style),
                Paragraph(supplier.get('contactPerson') or '—', normal_style),
                Paragraph("<b>Mobile Phone:</b>", normal_style),
                Paragraph(supplier.get('phone') or '—', normal_style)
            ],
            [
                Paragraph("<b>GSTIN Number:</b>", normal_style),
                Paragraph(supplier.get('gstin') or '—', normal_style),
                Paragraph("<b>Payment Terms:</b>", normal_style),
                Paragraph(str(supplier.get('paymentTerms') or 'Net 30'), normal_style)
            ],
            [
                Paragraph("<b>Total Purchases:</b>", normal_style),
                Paragraph(f"₹{float(supplier.get('totalPurchases') or 0.0):,.2f}", normal_style),
                Paragraph("<b>Outstanding Due:</b>", normal_style),
                Paragraph(f"<font color='#dc2626'><b>₹{float(supplier.get('outstandingBalance') or 0.0):,.2f}</b></font>", normal_style)
            ]
        ]
        meta_table = Table(meta_data, colWidths=[100, 260, 110, 250])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f8fafc')),
            ('PADDING', (0, 0), (-1, -1), 4),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE')
        ]))
        story.append(meta_table)
        story.append(Spacer(1, 14))

        # Running Ledger Table
        ledger_headers = [
            Paragraph("<b>Date</b>", bold_header_style),
            Paragraph("<b>Type</b>", bold_header_style),
            Paragraph("<b>Ref / Invoice #</b>", bold_header_style),
            Paragraph("<b>Transaction Particulars</b>", bold_header_style),
            Paragraph("<b>Debit (Payment ₹)</b>", bold_header_style),
            Paragraph("<b>Credit (Bill ₹)</b>", bold_header_style),
            Paragraph("<b>Running Balance (₹)</b>", bold_header_style)
        ]

        ledger_rows = [ledger_headers]
        for row in ledger:
            d_amt = row.get('debit', 0.0)
            c_amt = row.get('credit', 0.0)
            bal = row.get('runningBalance', 0.0)

            ledger_rows.append([
                Paragraph(row.get('date', ''), normal_style),
                Paragraph(row.get('type', ''), normal_style),
                Paragraph(f"<b>{row.get('refNumber', '')}</b>", normal_style),
                Paragraph(row.get('particulars', ''), normal_style),
                Paragraph(f"₹{d_amt:,.2f}" if d_amt > 0 else "—", normal_style),
                Paragraph(f"₹{c_amt:,.2f}" if c_amt > 0 else "—", normal_style),
                Paragraph(f"<b><font color='{ '#dc2626' if bal > 0 else '#16a34a' }'>₹{bal:,.2f}</font></b>", normal_style)
            ])

        col_w = [80, 95, 110, 220, 85, 85, 95]
        ledger_table = Table(ledger_rows, colWidths=col_w, repeatRows=1)
        ledger_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1e40af')),
            ('PADDING', (0, 0), (-1, -1), 4),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e2e8f0')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')])
        ]))

        story.append(ledger_table)
        doc.build(story, canvasmaker=NumberedCanvas)
        return buffer.getvalue()

    @staticmethod
    def generate_template(format_type: str = 'csv') -> bytes:
        """Downloadable template for supplier import (CSV, XLSX, JSON)."""
        headers = [
            "Supplier ID", "Company Name", "Supplier Type", "Contact Person",
            "Mobile", "Alternative Mobile", "Email", "Address", "City", "State",
            "PIN Code", "GSTIN", "Drug License", "PAN Number", "Payment Terms Days",
            "Opening Balance", "Bank Name", "Account Number", "IFSC Code"
        ]
        sample_row = [
            "SUP000101", "Cipla Healthcare Distributors", "Distributor", "Amitabh Joshi",
            "9822012345", "9822099999", "orders@cipladist.com", "Plot 12, Bhosari MIDC", "Pune", "Maharashtra",
            "411026", "27AAAAA0000A1Z5", "MH-PUN-20B-12345", "AAAAA0000A", "30",
            "0", "State Bank of India", "30987654321", "SBIN0001234"
        ]

        if format_type.lower() == 'xlsx':
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Supplier Import Template"
            ws.append(headers)
            ws.append(sample_row)

            # Style header
            for col_idx in range(1, len(headers) + 1):
                cell = ws.cell(row=1, column=col_idx)
                cell.font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
                cell.fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
                ws.column_dimensions[get_column_letter(col_idx)].width = max(len(headers[col_idx - 1]) + 4, 14)

            out = io.BytesIO()
            wb.save(out)
            return out.getvalue()

        elif format_type.lower() == 'json':
            sample_data = [
                {
                    "supplierId": sample_row[0],
                    "companyName": sample_row[1],
                    "supplierType": sample_row[2],
                    "contactPerson": sample_row[3],
                    "mobile": sample_row[4],
                    "email": sample_row[6],
                    "city": sample_row[8],
                    "state": sample_row[9],
                    "gstin": sample_row[11],
                    "drugLicense": sample_row[12],
                    "paymentTermsDays": 30,
                    "openingBalance": 0
                }
            ]
            return json.dumps(sample_data, indent=2).encode('utf-8')

        else:  # CSV
            out = io.StringIO()
            out.write('\ufeff')
            writer = csv.writer(out, lineterminator='\r\n')
            writer.writerow(headers)
            writer.writerow(sample_row)
            return out.getvalue().encode('utf-8')
