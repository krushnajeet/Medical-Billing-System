# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Customer & Patient Management Engine
Provides full CRUD, dynamic KPI analytics, customer dossier profiling,
billing & payment history ledger, multi-format (Excel/CSV/PDF/JSON) import/export,
category rules, and audit logging.
"""

import io
import csv
import json
import uuid
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional, Tuple

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.pdfgen import canvas

from python_app.core.models import Customer
from python_app.core.database import JSONDatabase, get_iso_now

# Column specification for Customer Import/Export
CUSTOMER_COLUMNS = [
    ("customer_id", "Customer ID", "CUST-0001", False),
    ("name", "Full Name", "Ramesh Verma", True),
    ("first_name", "First Name", "Ramesh", False),
    ("middle_name", "Middle Name", "K.", False),
    ("last_name", "Last Name", "Verma", False),
    ("gender", "Gender (Male/Female/Other)", "Male", False),
    ("date_of_birth", "Date of Birth (YYYY-MM-DD)", "1985-06-15", False),
    ("age", "Age", "41", False),
    ("blood_group", "Blood Group", "B+", False),
    ("customer_type", "Customer Type", "Regular", False),
    ("category", "Category", "Regular Customer", False),
    ("mobile", "Mobile Number (10 Digits)", "9890012345", True),
    ("alt_mobile", "Alternate Mobile", "9822019999", False),
    ("whatsapp", "WhatsApp Number", "9890012345", False),
    ("email", "Email Address", "ramesh.verma@example.com", False),
    ("address_line1", "Address Line 1", "Flat 402, Shivajinagar", False),
    ("address_line2", "Address Line 2", "Near FC College", False),
    ("city", "City", "Pune", False),
    ("district", "District", "Pune", False),
    ("state", "State", "Maharashtra", False),
    ("country", "Country", "India", False),
    ("pincode", "PIN Code", "411005", False),
    ("doctor_name", "Preferred Doctor", "Dr. Arvind Joshi", False),
    ("preferred_hospital", "Preferred Hospital", "Sancheti Hospital Pune", False),
    ("allergies", "Known Allergies", "Penicillin, Sulfa", False),
    ("medical_conditions", "Medical Conditions", "Hypertension", False),
    ("current_medications", "Current Medications", "Telmisartan 40mg", False),
    ("medical_notes", "Medical Remarks", "Regular BP checkup", False),
    ("emergency_contact_name", "Emergency Contact Name", "Sunita Verma", False),
    ("emergency_relationship", "Emergency Relationship", "Spouse", False),
    ("emergency_mobile", "Emergency Mobile", "9890054321", False),
    ("gstin", "GSTIN", "", False),
    ("credit_limit", "Credit Limit (Rs)", "5000.00", False),
    ("opening_balance", "Opening Balance (Rs)", "0.00", False),
    ("payment_preference", "Payment Preference", "UPI", False),
    ("discount_percent", "Customer Discount (%)", "0.0", False),
    ("status", "Status (Active/Inactive)", "Active", False),
    ("notes", "Notes", "Long-time patron", False)
]

STANDARD_CUSTOMER_CATEGORIES = [
    {"id": "cat-reg", "name": "Regular Customer", "discountPercent": 0.0, "creditLimit": 5000.0, "description": "Standard retail dispensary customer"},
    {"id": "cat-snr", "name": "Senior Citizen", "discountPercent": 5.0, "creditLimit": 10000.0, "description": "Priority elder care discount (60+ yrs)"},
    {"id": "cat-corp", "name": "Corporate / TPA Patient", "discountPercent": 10.0, "creditLimit": 25000.0, "description": "Corporate institutional panel tie-up"},
    {"id": "cat-vip", "name": "VIP / Preferred Patron", "discountPercent": 7.5, "creditLimit": 15000.0, "description": "High volume loyalty member"},
    {"id": "cat-walk", "name": "Walk-in Customer", "discountPercent": 0.0, "creditLimit": 0.0, "description": "One-time counter billing, no credit"},
    {"id": "cat-mon", "name": "Monthly Chronic Care", "discountPercent": 8.0, "creditLimit": 12000.0, "description": "Recurring chronic prescription refills"}
]

def sanitize_csv_cell(val: Any) -> str:
    """Protect against CSV formula injection attacks (=, +, -, @)."""
    if val is None:
        return ""
    s = str(val).strip()
    if s and s[0] in ("=", "+", "-", "@"):
        return "'" + s
    return s

def clean_input_cell(val: Any) -> str:
    """Clean formula escape characters and whitespace."""
    if val is None:
        return ""
    s = str(val).strip()
    if s.startswith("'") and len(s) > 1 and s[1] in ("=", "+", "-", "@"):
        return s[1:]
    return s

class NumberedCanvas(canvas.Canvas):
    """Two-pass PDF canvas to print total page counts."""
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
        self.setStrokeColor(colors.HexColor("#cbd5e1"))
        self.setLineWidth(0.5)
        self.line(36, 32, self._pagesize[0] - 36, 32)

        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(self._pagesize[0] - 36, 20, page_str)
        self.drawString(36, 20, "Aarogyam Pro Medical ERP | Confidential Customer & Patient Registry")
        self.restoreState()


class CustomerManagementEngine:
    """Core backend engine for customer management and clinical billing link."""

    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Compute real-time dynamic statistics from database."""
        db.load()
        with db._lock:
            customers_raw = db._data['tables'].get('customers', [])
            sales_raw = db._data['tables'].get('sales', [])
            payments_raw = db._data['tables'].get('customer_payments', [])

        total_registered = len(customers_raw)
        active_count = 0
        inactive_count = 0
        new_this_month = 0
        total_outstanding = 0.0

        now = datetime.now()
        current_year_month = now.strftime('%Y-%m')

        # Count customer purchase occurrences
        cust_sale_counts = {}
        cust_total_spent = {}

        for sale in sales_raw:
            c_id = sale.get('customerId') or ''
            c_phone = sale.get('customerPhone') or ''
            grand_total = float(sale.get('grandTotal') or sale.get('totalAmount') or 0.0)

            keys = [k for k in (c_id, c_phone) if k]
            for k in keys:
                cust_sale_counts[k] = cust_sale_counts.get(k, 0) + 1
                cust_total_spent[k] = cust_total_spent.get(k, 0.0) + grand_total

        returning_customers_set = set()

        for c_doc in customers_raw:
            status = (c_doc.get('status') or 'ACTIVE').upper()
            if status == 'ACTIVE':
                active_count += 1
            else:
                inactive_count += 1

            c_id = c_doc.get('customerId') or c_doc.get('_id') or ''
            c_mob = c_doc.get('mobile') or ''
            c_created = c_doc.get('createdAt') or ''

            if c_created and c_created.startswith(current_year_month):
                new_this_month += 1

            # Returning customer check (> 1 sale)
            sales_for_this_cust = max(cust_sale_counts.get(c_id, 0), cust_sale_counts.get(c_mob, 0))
            if sales_for_this_cust > 1:
                returning_customers_set.add(c_id or c_mob)

            # Outstanding balance
            c_obj = Customer.from_dict(c_doc)
            total_outstanding += c_obj.outstandingBalance

        total_revenue = sum(float(s.get('grandTotal') or s.get('totalAmount') or 0.0) for s in sales_raw)

        return {
            "totalRegistered": total_registered,
            "activeCustomers": active_count,
            "inactiveCustomers": inactive_count,
            "newThisMonth": new_this_month,
            "returningCustomers": len(returning_customers_set),
            "totalOutstanding": round(total_outstanding, 2),
            "totalRevenue": round(total_revenue, 2),
            "totalBillsCount": len(sales_raw),
            "totalPaymentsCollected": sum(float(p.get('amount') or 0.0) for p in payments_raw)
        }

    @staticmethod
    def get_customer_profile(db: JSONDatabase, customer_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve full customer dossier with sales and payment history."""
        db.load()
        with db._lock:
            customers_raw = db._data['tables'].get('customers', [])
            sales_raw = db._data['tables'].get('sales', [])
            payments_raw = db._data['tables'].get('customer_payments', [])

        target = None
        for doc in customers_raw:
            if doc.get('customerId') == customer_id or doc.get('_id') == customer_id or doc.get('id') == customer_id:
                target = doc
                break

        if not target:
            return None

        c_obj = Customer.from_dict(target)
        c_dict = target.copy()
        c_dict['id'] = c_obj.id or c_obj.customerId
        c_dict['customerId'] = c_obj.customerId
        c_dict['outstandingBalance'] = c_obj.outstandingBalance
        c_dict['creditLimit'] = c_obj.creditLimit
        c_dict['totalPurchases'] = c_obj.totalPurchases

        # Filter sales
        match_keys = {c_obj.customerId, c_obj.id, c_obj.mobile}
        cust_sales = []
        total_spent = 0.0

        for s in sales_raw:
            s_cid = s.get('customerId') or ''
            s_mob = s.get('customerPhone') or ''
            if s_cid in match_keys or s_mob in match_keys or (c_obj.name and s.get('customerName') == c_obj.name):
                amt = float(s.get('grandTotal') or s.get('totalAmount') or 0.0)
                total_spent += amt
                cust_sales.append({
                    "id": s.get('_id') or s.get('id') or '',
                    "invoiceNumber": s.get('invoiceNumber') or s.get('id') or '',
                    "saleDate": s.get('saleDate') or s.get('createdAt') or '',
                    "itemsCount": len(s.get('items', [])),
                    "items": s.get('items', []),
                    "subtotal": float(s.get('subtotal') or 0.0),
                    "discountAmount": float(s.get('discountAmount') or s.get('discount') or 0.0),
                    "taxAmount": float(s.get('taxAmount') or s.get('tax') or 0.0),
                    "grandTotal": amt,
                    "paymentMode": s.get('paymentMode') or 'Cash',
                    "paymentStatus": s.get('paymentStatus') or 'PAID',
                    "doctor": s.get('doctor') or ''
                })

        cust_sales.sort(key=lambda x: x['saleDate'], reverse=True)

        # Filter payments
        cust_payments = []
        for p in payments_raw:
            if p.get('customerId') in match_keys:
                cust_payments.append(p)

        cust_payments.sort(key=lambda x: x.get('paymentDate') or '', reverse=True)

        return {
            "customer": c_dict,
            "salesHistory": cust_sales,
            "paymentHistory": cust_payments,
            "summary": {
                "totalBills": len(cust_sales),
                "totalSpent": round(total_spent, 2),
                "outstandingBalance": round(c_obj.outstandingBalance, 2),
                "creditLimit": round(c_obj.creditLimit, 2),
                "lastVisitDate": cust_sales[0]['saleDate'] if cust_sales else c_obj.createdAt
            }
        }

    @staticmethod
    def record_payment(
        db: JSONDatabase,
        customer_id: str,
        amount: float,
        payment_mode: str = 'Cash',
        reference_number: str = '',
        notes: str = '',
        invoice_number: str = 'ON-ACCOUNT',
        recorded_by: str = 'System Administrator'
    ) -> Dict[str, Any]:
        """Record customer payment, update balance, and log transaction."""
        if amount <= 0:
            raise ValueError("Payment amount must be greater than zero.")

        db.load()
        with db._lock:
            customers_raw = db._data['tables'].setdefault('customers', [])
            payments_raw = db._data['tables'].setdefault('customer_payments', [])

            target_idx = -1
            target_doc = None
            for idx, doc in enumerate(customers_raw):
                if doc.get('customerId') == customer_id or doc.get('_id') == customer_id or doc.get('id') == customer_id:
                    target_idx = idx
                    target_doc = doc
                    break

            if target_doc is None:
                raise ValueError(f"Customer {customer_id} not found in registry.")

            c = Customer.from_dict(target_doc)
            old_balance = c.outstandingBalance
            new_balance = max(0.0, round(old_balance - amount, 2))
            c.outstandingBalance = new_balance
            c.updatedAt = get_iso_now()

            customers_raw[target_idx] = c.to_dict()

            # Create payment receipt record
            payment_id = f"PAY-{uuid.uuid4().hex[:8].upper()}"
            pay_record = {
                "id": payment_id,
                "paymentId": payment_id,
                "customerId": c.customerId or c.id,
                "customerName": c.name,
                "customerMobile": c.mobile,
                "invoiceNumber": invoice_number,
                "amount": round(amount, 2),
                "previousBalance": round(old_balance, 2),
                "balanceAfterPayment": round(new_balance, 2),
                "paymentDate": get_iso_now(),
                "paymentMode": payment_mode,
                "referenceNumber": reference_number,
                "notes": notes,
                "status": "COMPLETED",
                "recordedBy": recorded_by
            }
            payments_raw.append(pay_record)

            db.save()

        return {
            "success": True,
            "payment": pay_record,
            "newBalance": new_balance,
            "message": f"Payment of Rs. {amount:.2f} logged successfully. New balance: Rs. {new_balance:.2f}"
        }

    @staticmethod
    def parse_preview(file_bytes: bytes, filename: str) -> Dict[str, Any]:
        """Preview customer file (CSV, XLSX, JSON) with validation and deduplication."""
        fname_lower = filename.lower()
        rows_data = []

        if fname_lower.endswith('.json'):
            try:
                data = json.loads(file_bytes.decode('utf-8'))
                if isinstance(data, list):
                    rows_data = data
                elif isinstance(data, dict):
                    rows_data = data.get('customers') or data.get('patients') or data.get('rows') or []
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

        else: # Default CSV
            try:
                # Detect UTF-8 / UTF-8-SIG / Latin-1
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
        seen_mobiles = set()
        seen_ids = set()

        for idx, raw in enumerate(rows_data):
            row_num = idx + 1
            # Field normalization
            name = (raw.get('name') or raw.get('full_name') or raw.get('customer_name') or raw.get('patient_name') or '').strip()
            first = (raw.get('first_name') or '').strip()
            last = (raw.get('last_name') or '').strip()
            if not name and (first or last):
                name = f"{first} {last}".strip()

            mobile = str(raw.get('mobile') or raw.get('mobile_number') or raw.get('phone') or '').strip()
            # clean mobile
            clean_mobile = ''.join(c for c in mobile if c.isdigit())
            if len(clean_mobile) > 10 and clean_mobile.startswith('91'):
                clean_mobile = clean_mobile[2:]

            email = (raw.get('email') or raw.get('email_address') or '').strip()
            cust_id = (raw.get('customer_id') or raw.get('id') or '').strip()
            gender = (raw.get('gender') or 'Male').capitalize()
            category = (raw.get('category') or raw.get('customer_type') or 'Regular Customer').strip()
            city = (raw.get('city') or 'Pune').strip()
            address = (raw.get('address') or raw.get('address_line1') or '').strip()
            doctor = (raw.get('doctor_name') or raw.get('preferred_doctor') or '').strip()
            allergies = (raw.get('allergies') or '').strip()
            credit_limit = float(raw.get('credit_limit') or 5000.0)

            errors = []
            if not name:
                errors.append("Customer full name is required.")
            if not clean_mobile or len(clean_mobile) != 10:
                errors.append("Valid 10-digit Indian mobile number required.")
            elif clean_mobile[0] not in ('6', '7', '8', '9'):
                errors.append("Mobile number must start with 6, 7, 8, or 9.")

            # Duplicate in file
            if clean_mobile in seen_mobiles:
                errors.append(f"Duplicate mobile {clean_mobile} inside import file.")
            else:
                seen_mobiles.add(clean_mobile)

            if cust_id:
                if cust_id in seen_ids:
                    errors.append(f"Duplicate Customer ID '{cust_id}' inside import file.")
                else:
                    seen_ids.add(cust_id)

            status = "VALID" if not errors else "INVALID"

            parsed_rows.append({
                "rowNumber": row_num,
                "selected": (status == "VALID"),
                "status": status,
                "errors": errors,
                "customerId": cust_id,
                "name": name,
                "mobile": clean_mobile,
                "email": email,
                "gender": gender,
                "category": category,
                "city": city,
                "address": address,
                "doctorName": doctor,
                "allergies": allergies,
                "creditLimit": credit_limit,
                "raw": raw
            })

        valid_count = sum(1 for r in parsed_rows if r['status'] == "VALID")
        invalid_count = len(parsed_rows) - valid_count

        return {
            "success": True,
            "filename": filename,
            "totalRows": len(parsed_rows),
            "validCount": valid_count,
            "invalidCount": invalid_count,
            "rows": parsed_rows
        }

    @staticmethod
    def commit_import(
        db: JSONDatabase,
        rows: List[Dict[str, Any]],
        update_existing: bool = False,
        performed_by: str = 'System Administrator'
    ) -> Dict[str, Any]:
        """Commit selected rows into customers database table."""
        db.load()
        imported = []
        updated = []
        skipped = []

        with db._lock:
            existing_customers = db._data['tables'].setdefault('customers', [])
            existing_by_id = {c.get('customerId'): i for i, c in enumerate(existing_customers) if c.get('customerId')}
            existing_by_mob = {c.get('mobile'): i for i, c in enumerate(existing_customers) if c.get('mobile')}

            for row in rows:
                if not row.get('selected'):
                    continue

                cust_id = row.get('customerId') or ''
                mob = row.get('mobile') or ''
                name = row.get('name') or ''

                existing_idx = None
                if cust_id and cust_id in existing_by_id:
                    existing_idx = existing_by_id[cust_id]
                elif mob and mob in existing_by_mob:
                    existing_idx = existing_by_mob[mob]

                if existing_idx is not None:
                    if not update_existing:
                        skipped.append({
                            "customerId": cust_id or mob,
                            "name": name,
                            "reason": f"Customer already exists with ID/Mobile ({cust_id or mob})"
                        })
                        continue

                    # Update record
                    target = existing_customers[existing_idx]
                    target['name'] = name
                    target['email'] = row.get('email') or target.get('email', '')
                    target['category'] = row.get('category') or target.get('category', 'Regular Customer')
                    target['city'] = row.get('city') or target.get('city', 'Pune')
                    target['address'] = row.get('address') or target.get('address', '')
                    target['doctorName'] = row.get('doctorName') or target.get('doctorName', '')
                    target['allergies'] = row.get('allergies') or target.get('allergies', '')
                    target['updatedAt'] = get_iso_now()
                    updated.append({"customerId": target.get('customerId'), "name": name, "action": "UPDATED"})
                else:
                    # Insert new record
                    seq = db.get_next_sequence('customer_id')
                    new_id = cust_id or f"CUST-{seq:04d}"
                    c_new = Customer(
                        id=str(uuid.uuid4()),
                        customerId=new_id,
                        patientId=new_id,
                        name=name,
                        mobile=mob,
                        email=row.get('email') or '',
                        gender=row.get('gender') or 'Male',
                        category=row.get('category') or 'Regular Customer',
                        customerType=row.get('category') or 'Regular',
                        city=row.get('city') or 'Pune',
                        address=row.get('address') or '',
                        doctorName=row.get('doctorName') or '',
                        allergies=row.get('allergies') or '',
                        creditLimit=float(row.get('creditLimit') or 5000.0),
                        status='ACTIVE',
                        registeredBy=performed_by,
                        createdAt=get_iso_now(),
                        updatedAt=get_iso_now()
                    )
                    existing_customers.append(c_new.to_dict())
                    imported.append({"customerId": new_id, "name": name, "action": "IMPORTED"})

            db.save()

        return {
            "success": True,
            "totalSelected": len([r for r in rows if r.get('selected')]),
            "importedCount": len(imported),
            "updatedCount": len(updated),
            "skippedCount": len(skipped),
            "importedCustomers": imported + updated,
            "skippedCustomers": skipped
        }

    @staticmethod
    def export_csv(customers: List[Dict[str, Any]], include_medical: bool = False) -> bytes:
        """Export customer registry in Excel-compliant CSV with UTF-8 BOM."""
        output = io.StringIO()
        # Columns
        cols = [
            ("customerId", "Customer ID"),
            ("name", "Customer Name"),
            ("mobile", "Mobile Number"),
            ("gender", "Gender"),
            ("age", "Age"),
            ("category", "Customer Category"),
            ("city", "City"),
            ("address", "Address"),
            ("totalPurchases", "Total Purchases (Rs)"),
            ("outstandingBalance", "Outstanding Due (Rs)"),
            ("creditLimit", "Credit Limit (Rs)"),
            ("status", "Status"),
            ("createdAt", "Registration Date")
        ]
        if include_medical:
            cols.extend([
                ("doctorName", "Preferred Doctor"),
                ("allergies", "Known Allergies"),
                ("medicalConditions", "Medical Conditions")
            ])

        writer = csv.writer(output, lineterminator='\r\n')
        writer.writerow([c[1] for c in cols])

        for c in customers:
            row = []
            for field, _ in cols:
                val = c.get(field, "")
                if field in ("totalPurchases", "outstandingBalance", "creditLimit"):
                    try:
                        val = f"{float(val):.2f}"
                    except Exception:
                        val = "0.00"
                row.append(sanitize_csv_cell(val))
            writer.writerow(row)

        return output.getvalue().encode('utf-8-sig')

    @staticmethod
    def export_xlsx(customers: List[Dict[str, Any]], include_medical: bool = False) -> bytes:
        """Export customer registry as styled Excel Workbook."""
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Customer Directory"
        ws.views.sheetView[0].showGridLines = True

        # Header Title Banner
        ws.merge_cells("A1:M1")
        title_cell = ws["A1"]
        title_cell.value = "AAROGYAM PHARMACY ERP - CUSTOMER & PATIENT REGISTRY"
        title_cell.font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
        title_cell.fill = PatternFill(start_color="0F766E", end_color="0F766E", fill_type="solid")
        title_cell.alignment = Alignment(horizontal="center", vertical="center")
        ws.row_dimensions[1].height = 34

        cols = [
            ("customerId", "Customer ID", 15),
            ("name", "Customer Name", 26),
            ("mobile", "Mobile Number", 16),
            ("gender", "Gender", 10),
            ("age", "Age", 8),
            ("category", "Category", 20),
            ("city", "City", 14),
            ("address", "Address", 28),
            ("totalPurchases", "Total Purchases (Rs)", 20),
            ("outstandingBalance", "Outstanding Due (Rs)", 20),
            ("creditLimit", "Credit Limit (Rs)", 18),
            ("status", "Status", 12),
            ("createdAt", "Registration Date", 18)
        ]
        if include_medical:
            cols.extend([
                ("doctorName", "Preferred Doctor", 22),
                ("allergies", "Known Allergies", 22),
                ("medicalConditions", "Medical Conditions", 24)
            ])

        # Table Column Headers
        ws.row_dimensions[2].height = 24
        header_fill = PatternFill(start_color="115E59", end_color="115E59", fill_type="solid")
        header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        thin_border = Border(
            left=Side(style='thin', color='CBD5E1'),
            right=Side(style='thin', color='CBD5E1'),
            top=Side(style='thin', color='CBD5E1'),
            bottom=Side(style='thin', color='CBD5E1')
        )

        for col_idx, (_, label, width) in enumerate(cols, start=1):
            cell = ws.cell(row=2, column=col_idx, value=label)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = thin_border
            col_letter = get_column_letter(col_idx)
            ws.column_dimensions[col_letter].width = width

        # Data Rows
        zebra_fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
        white_fill = PatternFill(start_color="FFFFFF", end_color="FFFFFF", fill_type="solid")
        body_font = Font(name="Calibri", size=10)

        for r_idx, c in enumerate(customers, start=3):
            fill = zebra_fill if r_idx % 2 == 0 else white_fill
            ws.row_dimensions[r_idx].height = 20

            for col_idx, (field, _, _) in enumerate(cols, start=1):
                val = c.get(field, "")
                cell = ws.cell(row=r_idx, column=col_idx)

                if field in ("totalPurchases", "outstandingBalance", "creditLimit"):
                    try:
                        cell.value = float(val or 0.0)
                        cell.number_format = '₹#,##0.00'
                        cell.alignment = Alignment(horizontal="right", vertical="center")
                    except Exception:
                        cell.value = 0.0
                else:
                    cell.value = str(val or "")
                    cell.alignment = Alignment(horizontal="left", vertical="center")

                cell.font = body_font
                cell.fill = fill
                cell.border = thin_border

        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()

    @staticmethod
    def export_pdf(
        customers: List[Dict[str, Any]],
        report_title: str = "OFFICIAL CUSTOMER & PATIENT DIRECTORY",
        include_medical: bool = False
    ) -> bytes:
        """Export customer directory as formal ReportLab PDF."""
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=landscape(A4),
            leftMargin=36,
            rightMargin=36,
            topMargin=36,
            bottomMargin=45
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=16,
            leading=20,
            textColor=colors.HexColor('#0f766e'),
            alignment=TA_CENTER
        )
        subtitle_style = ParagraphStyle(
            'SubStyle',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=9,
            leading=12,
            textColor=colors.HexColor('#64748b'),
            alignment=TA_CENTER
        )
        cell_style = ParagraphStyle(
            'CellStyle',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=10,
            textColor=colors.HexColor('#0f172a')
        )
        header_cell_style = ParagraphStyle(
            'HeaderCellStyle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=8,
            leading=10,
            textColor=colors.white,
            alignment=TA_CENTER
        )

        elements = []
        elements.append(Paragraph("AAROGYAM RETAIL PHARMACY & DISPENSARY", title_style))
        elements.append(Paragraph(f"{report_title} • Generated on: {datetime.now().strftime('%d-%b-%Y %I:%M %p')}", subtitle_style))
        elements.append(Spacer(1, 14))

        # Table data
        headers = ["ID", "Customer Name", "Mobile", "Gender", "Category", "City", "Purchases", "Due Balance", "Status"]
        if include_medical:
            headers.extend(["Doctor", "Allergies"])

        col_widths = [65, 120, 80, 50, 95, 75, 75, 75, 55]
        if include_medical:
            col_widths = [55, 100, 75, 45, 80, 65, 65, 65, 45, 85, 90]

        table_data = [[Paragraph(h, header_cell_style) for h in headers]]

        for c in customers:
            due = float(c.get('outstandingBalance') or 0.0)
            purchases = float(c.get('totalPurchases') or 0.0)

            row = [
                Paragraph(str(c.get('customerId') or ''), cell_style),
                Paragraph(str(c.get('name') or ''), cell_style),
                Paragraph(str(c.get('mobile') or ''), cell_style),
                Paragraph(str(c.get('gender') or ''), cell_style),
                Paragraph(str(c.get('category') or ''), cell_style),
                Paragraph(str(c.get('city') or ''), cell_style),
                Paragraph(f"Rs. {purchases:.2f}", cell_style),
                Paragraph(f"Rs. {due:.2f}", cell_style),
                Paragraph(str(c.get('status') or 'ACTIVE'), cell_style)
            ]
            if include_medical:
                row.extend([
                    Paragraph(str(c.get('doctorName') or '—'), cell_style),
                    Paragraph(str(c.get('allergies') or 'None'), cell_style)
                ])
            table_data.append(row)

        table = Table(table_data, colWidths=col_widths, repeatRows=1)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0f766e')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ]))

        elements.append(table)
        doc.build(elements, canvasmaker=NumberedCanvas)
        return buffer.getvalue()

    @staticmethod
    def export_statement_pdf(customer: Dict[str, Any], sales: List[Dict[str, Any]], payments: List[Dict[str, Any]]) -> bytes:
        """Generate patient billing statement PDF."""
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=36,
            rightMargin=36,
            topMargin=36,
            bottomMargin=45
        )

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'StmtTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=16,
            leading=20,
            textColor=colors.HexColor('#0f766e')
        )
        normal_style = ParagraphStyle('StmtNorm', parent=styles['Normal'], fontName='Helvetica', fontSize=9, leading=13)
        bold_style = ParagraphStyle('StmtBold', parent=styles['Normal'], fontName='Helvetica-Bold', fontSize=9, leading=13)

        elements = []
        elements.append(Paragraph("AAROGYAM PHARMACY & DISPENSARY", title_style))
        elements.append(Paragraph("Customer Account & Ledger Statement", bold_style))
        elements.append(Paragraph(f"Date: {datetime.now().strftime('%d-%b-%Y')}", normal_style))
        elements.append(Spacer(1, 12))

        # Customer Meta Card Table
        meta_data = [
            [Paragraph("<b>Customer Name:</b>", normal_style), Paragraph(customer.get('name', ''), bold_style),
             Paragraph("<b>Customer ID:</b>", normal_style), Paragraph(customer.get('customerId', ''), bold_style)],
            [Paragraph("<b>Mobile:</b>", normal_style), Paragraph(customer.get('mobile', ''), normal_style),
             Paragraph("<b>Category:</b>", normal_style), Paragraph(customer.get('category', 'Regular'), normal_style)],
            [Paragraph("<b>Address:</b>", normal_style), Paragraph(customer.get('address', 'Pune'), normal_style),
             Paragraph("<b>Outstanding Due:</b>", normal_style), Paragraph(f"<font color='#b91c1c'><b>Rs. {float(customer.get('outstandingBalance') or 0.0):.2f}</b></font>", bold_style)],
        ]
        meta_table = Table(meta_data, colWidths=[100, 160, 100, 160])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#f8fafc')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e2e8f0')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(meta_table)
        elements.append(Spacer(1, 14))

        # Invoices Table
        elements.append(Paragraph("<b>Billing History & Invoices</b>", bold_style))
        elements.append(Spacer(1, 6))

        inv_headers = ["Invoice #", "Date", "Items", "Subtotal", "Tax", "Grand Total", "Mode"]
        inv_data = [[Paragraph(f"<b>{h}</b>", normal_style) for h in inv_headers]]

        for s in sales[:25]:
            inv_data.append([
                Paragraph(s.get('invoiceNumber', ''), normal_style),
                Paragraph(s.get('saleDate', '')[:10], normal_style),
                Paragraph(str(s.get('itemsCount', 1)), normal_style),
                Paragraph(f"Rs. {s.get('subtotal', 0):.2f}", normal_style),
                Paragraph(f"Rs. {s.get('taxAmount', 0):.2f}", normal_style),
                Paragraph(f"<b>Rs. {s.get('grandTotal', 0):.2f}</b>", bold_style),
                Paragraph(s.get('paymentMode', 'Cash'), normal_style)
            ])

        if len(inv_data) == 1:
            inv_data.append([Paragraph("No past invoice records found.", normal_style)] + [Paragraph("", normal_style)] * 6)

        inv_table = Table(inv_data, colWidths=[90, 75, 45, 75, 65, 95, 75])
        inv_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#e2e8f0')),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(inv_table)
        elements.append(Spacer(1, 14))

        # Payments Table
        if payments:
            elements.append(Paragraph("<b>Recent Payment Receipts</b>", bold_style))
            elements.append(Spacer(1, 6))
            pay_headers = ["Receipt #", "Date", "Mode", "Reference", "Amount Paid"]
            pay_data = [[Paragraph(f"<b>{h}</b>", normal_style) for h in pay_headers]]
            for p in payments[:15]:
                pay_data.append([
                    Paragraph(p.get('paymentId', ''), normal_style),
                    Paragraph(p.get('paymentDate', '')[:10], normal_style),
                    Paragraph(p.get('paymentMode', 'Cash'), normal_style),
                    Paragraph(p.get('referenceNumber', '—') or '—', normal_style),
                    Paragraph(f"<font color='#047857'><b>Rs. {float(p.get('amount') or 0):.2f}</b></font>", bold_style)
                ])
            pay_table = Table(pay_data, colWidths=[100, 90, 80, 130, 120])
            pay_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f1f5f9')),
                ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
                ('TOPPADDING', (0, 0), (-1, -1), 4),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
            ]))
            elements.append(pay_table)

        doc.build(elements, canvasmaker=NumberedCanvas)
        return buffer.getvalue()

    @staticmethod
    def generate_template(format_type: str = 'csv') -> bytes:
        """Generate sample import template."""
        sample_rows = [
            {
                "customer_id": "CUST-1001",
                "name": "Ramesh Verma",
                "gender": "Male",
                "date_of_birth": "1985-06-15",
                "category": "Regular Customer",
                "mobile": "9890012345",
                "email": "ramesh.verma@example.com",
                "city": "Pune",
                "address": "Flat 402, Shivajinagar",
                "doctor_name": "Dr. Arvind Joshi",
                "allergies": "Penicillin",
                "credit_limit": 5000.0,
                "status": "Active"
            },
            {
                "customer_id": "CUST-1002",
                "name": "Sunita Joshi",
                "gender": "Female",
                "date_of_birth": "1990-11-20",
                "category": "Senior Citizen",
                "mobile": "9890056789",
                "email": "sunita.joshi@example.com",
                "city": "Mumbai",
                "address": "12 Dadar West",
                "doctor_name": "Dr. Sneha Patil",
                "allergies": "None",
                "credit_limit": 10000.0,
                "status": "Active"
            }
        ]

        if format_type == 'json':
            return json.dumps({"customers": sample_rows}, indent=2).encode('utf-8')
        elif format_type == 'xlsx':
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = "Customer Template"
            headers = [col[1] for col in CUSTOMER_COLUMNS]
            ws.append(headers)
            for r in sample_rows:
                ws.append([r.get(col[0], '') for col in CUSTOMER_COLUMNS])
            out = io.BytesIO()
            wb.save(out)
            return out.getvalue()
        else:
            out = io.StringIO()
            writer = csv.writer(out, lineterminator='\r\n')
            writer.writerow([col[1] for col in CUSTOMER_COLUMNS])
            for r in sample_rows:
                writer.writerow([r.get(col[0], '') for col in CUSTOMER_COLUMNS])
            return out.getvalue().encode('utf-8-sig')


def seed_default_customers_if_empty(db: JSONDatabase) -> int:
    """Ensure baseline registered customers exist to back existing sales."""
    db.load()
    with db._lock:
        customers_table = db._data['tables'].setdefault('customers', [])
        if len(customers_table) > 0:
            return len(customers_table)

        # Baseline realistic Maharashtra patients matching existing sales
        seed_data = [
            {
                "customerId": "CUST000001",
                "name": "Ramesh Verma",
                "firstName": "Ramesh",
                "lastName": "Verma",
                "gender": "Male",
                "dateOfBirth": "1982-04-12",
                "age": 44,
                "bloodGroup": "B+",
                "customerType": "Regular",
                "category": "Regular Customer",
                "mobile": "9890012345",
                "email": "ramesh.verma@example.com",
                "city": "Pune",
                "district": "Pune",
                "state": "Maharashtra",
                "address": "Flat 402, Shivajinagar, Near FC College",
                "doctorName": "Dr. Arvind Joshi",
                "allergies": "Penicillin",
                "medicalConditions": "Hypertension",
                "creditLimit": 10000.0,
                "outstandingBalance": 1250.0,
                "totalPurchases": 18500.0,
                "status": "ACTIVE"
            },
            {
                "customerId": "CUST000002",
                "name": "Sunita Joshi",
                "firstName": "Sunita",
                "lastName": "Joshi",
                "gender": "Female",
                "dateOfBirth": "1960-08-25",
                "age": 66,
                "bloodGroup": "O+",
                "customerType": "Senior Citizen",
                "category": "Senior Citizen",
                "mobile": "9890056789",
                "email": "sunita.joshi@example.com",
                "city": "Mumbai",
                "district": "Mumbai City",
                "state": "Maharashtra",
                "address": "B-12, Dadar West, Mumbai",
                "doctorName": "Dr. Sneha Patil",
                "allergies": "Sulfa drugs",
                "medicalConditions": "Type 2 Diabetes",
                "creditLimit": 15000.0,
                "outstandingBalance": 450.0,
                "totalPurchases": 24200.0,
                "status": "ACTIVE"
            },
            {
                "customerId": "CUST000003",
                "name": "Anil Kulkarni",
                "firstName": "Anil",
                "lastName": "Kulkarni",
                "gender": "Male",
                "dateOfBirth": "1975-01-14",
                "age": 51,
                "bloodGroup": "A+",
                "customerType": "Corporate",
                "category": "Corporate / TPA Patient",
                "mobile": "9822012345",
                "email": "anil.kulkarni@example.com",
                "city": "Nashik",
                "district": "Nashik",
                "state": "Maharashtra",
                "address": "College Road, Gangapur",
                "doctorName": "Dr. Rajesh Kulkarni",
                "allergies": "None",
                "medicalConditions": "Asthma",
                "creditLimit": 25000.0,
                "outstandingBalance": 0.0,
                "totalPurchases": 32000.0,
                "status": "ACTIVE"
            },
            {
                "customerId": "CUST000004",
                "name": "Pooja Deshmukh",
                "firstName": "Pooja",
                "lastName": "Deshmukh",
                "gender": "Female",
                "dateOfBirth": "1994-10-05",
                "age": 32,
                "bloodGroup": "AB+",
                "customerType": "Regular",
                "category": "Regular Customer",
                "mobile": "9822054321",
                "email": "pooja.deshmukh@example.com",
                "city": "Nagpur",
                "district": "Nagpur",
                "state": "Maharashtra",
                "address": "Dharampeth, Nagpur",
                "doctorName": "Dr. Sneha Patil",
                "allergies": "Aspirin",
                "medicalConditions": "None",
                "creditLimit": 5000.0,
                "outstandingBalance": 320.0,
                "totalPurchases": 11400.0,
                "status": "ACTIVE"
            },
            {
                "customerId": "CUST000005",
                "name": "Vikram Malhotra",
                "firstName": "Vikram",
                "lastName": "Malhotra",
                "gender": "Male",
                "dateOfBirth": "1988-12-30",
                "age": 38,
                "bloodGroup": "O-",
                "customerType": "VIP",
                "category": "VIP / Preferred Patron",
                "mobile": "9876543219",
                "email": "vikram.m@example.com",
                "city": "Pune",
                "district": "Pune",
                "state": "Maharashtra",
                "address": "Koregaon Park, Lane 5, Pune",
                "doctorName": "Dr. Arvind Joshi",
                "allergies": "None",
                "medicalConditions": "Mild Migraine",
                "creditLimit": 20000.0,
                "outstandingBalance": 0.0,
                "totalPurchases": 45000.0,
                "status": "ACTIVE"
            },
            {
                "customerId": "CUST000006",
                "name": "Kavita Patil",
                "firstName": "Kavita",
                "lastName": "Patil",
                "gender": "Female",
                "dateOfBirth": "1970-03-18",
                "age": 56,
                "bloodGroup": "B-",
                "customerType": "Regular",
                "category": "Monthly Chronic Care",
                "mobile": "9823456781",
                "email": "kavita.patil@example.com",
                "city": "Kolhapur",
                "district": "Kolhapur",
                "state": "Maharashtra",
                "address": "Rajarampuri 5th Lane",
                "doctorName": "Dr. Arvind Joshi",
                "allergies": "Ciprofloxacin",
                "medicalConditions": "Arthritis",
                "creditLimit": 8000.0,
                "outstandingBalance": 850.0,
                "totalPurchases": 15800.0,
                "status": "ACTIVE"
            },
            {
                "customerId": "CUST000007",
                "name": "Deepak Jadhav",
                "firstName": "Deepak",
                "lastName": "Jadhav",
                "gender": "Male",
                "dateOfBirth": "1998-07-22",
                "age": 28,
                "bloodGroup": "A-",
                "customerType": "Walk-in",
                "category": "Walk-in Customer",
                "mobile": "9867123456",
                "email": "deepak.jadhav@example.com",
                "city": "Aurangabad",
                "district": "Chhatrapati Sambhajinagar",
                "state": "Maharashtra",
                "address": "CIDCO N-4, Jalna Road",
                "doctorName": "Dr. Sneha Patil",
                "allergies": "None",
                "medicalConditions": "None",
                "creditLimit": 0.0,
                "outstandingBalance": 0.0,
                "totalPurchases": 2400.0,
                "status": "ACTIVE"
            }
        ]

        now_iso = get_iso_now()
        for c in seed_data:
            cust_obj = Customer(
                id=str(uuid.uuid4()),
                customerId=c['customerId'],
                patientId=c['customerId'],
                name=c['name'],
                firstName=c['firstName'],
                lastName=c['lastName'],
                gender=c['gender'],
                dateOfBirth=c['dateOfBirth'],
                age=c['age'],
                bloodGroup=c['bloodGroup'],
                customerType=c['customerType'],
                category=c['category'],
                mobile=c['mobile'],
                phone=c['mobile'],
                email=c['email'],
                city=c['city'],
                district=c['district'],
                state=c['state'],
                address=c['address'],
                addressLine1=c['address'],
                doctorName=c['doctorName'],
                allergies=c['allergies'],
                medicalConditions=c['medicalConditions'],
                creditLimit=c['creditLimit'],
                outstandingBalance=c['outstandingBalance'],
                totalPurchases=c['totalPurchases'],
                status=c['status'],
                registeredBy="System Administrator",
                createdAt=now_iso,
                updatedAt=now_iso
            )
            customers_table.append(cust_obj.to_dict())

        db.save()
        return len(customers_table)
