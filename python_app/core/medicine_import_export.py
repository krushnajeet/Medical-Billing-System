# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Medicine Management Core Engine
Provides full import/export, Excel (.xlsx), CSV, and PDF reporting capabilities,
dynamic KPI analytics, and batch-wise inventory audit tracking.
"""

import io
import csv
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

from python_app.core.models import Medicine, MedicineBatch
from python_app.core.database import JSONDatabase, get_iso_now

# Supported Medicine Import/Export Header Spec
MEDICINE_COLUMNS = [
    ("medicine_id", "Medicine ID", "MED000001", False),
    ("medicine_name", "Medicine Name", "Dolo 650 Tablet", True),
    ("generic_name", "Generic Name", "Paracetamol", False),
    ("brand_name", "Brand Name", "Dolo", False),
    ("category", "Category", "Painkillers & Analgesics", True),
    ("medicine_type", "Medicine Type", "Tablet", False),
    ("manufacturer", "Manufacturer", "Micro Labs Ltd", False),
    ("composition", "Composition", "Paracetamol IP 650mg", False),
    ("strength", "Strength", "650 mg", False),
    ("description", "Description", "Antipyretic & analgesic for fever/pain", False),
    ("batch_number", "Batch Number", "BAT-DOL-2026", True),
    ("barcode", "Barcode / QR", "8901234567890", False),
    ("purchase_price", "Purchase Price (Rs)", "25.00", True),
    ("selling_price", "Selling Price (Rs)", "30.00", True),
    ("mrp", "MRP (Rs)", "35.00", True),
    ("available_quantity", "Available Quantity", "100", True),
    ("minimum_stock", "Min Stock Level", "20", False),
    ("unit", "Unit of Measure", "Strip", False),
    ("rack_shelf", "Rack / Shelf", "Rack A1", False),
    ("supplier_name", "Supplier Name", "Apex Pharma Distributors", False),
    ("manufacturing_date", "Mfg Date (YYYY-MM-DD)", "2026-01-15", False),
    ("expiry_date", "Expiry Date (YYYY-MM-DD)", "2027-12-31", True),
    ("prescription_required", "Prescription Req (Yes/No)", "No", False),
    ("gst_rate", "GST Percent (%)", "12", False),
    ("hsn_code", "HSN Code", "30049060", False),
    ("status", "Status (Active/Inactive)", "Active", False)
]

STANDARD_CATEGORIES = [
    "Antibiotics",
    "Painkillers & Analgesics",
    "Vitamins & Supplements",
    "Antacids & Gastrointestinal",
    "Antidiabetic",
    "Antihypertensive & Cardiovascular",
    "Cough & Cold / Respiratory",
    "Dermatology & Skin",
    "Eye & Ear Drops",
    "Dental Care",
    "First Aid & Antiseptics",
    "Other"
]

def sanitize_csv_cell(val: Any) -> str:
    """Protect against spreadsheet formula injection attacks (=, +, -, @)."""
    if val is None:
        return ""
    s = str(val).strip()
    if s and s[0] in ("=", "+", "-", "@"):
        return "'" + s
    return s

def clean_input_cell(val: Any) -> str:
    """Strip leading single quote used for formula protection and whitespace."""
    if val is None:
        return ""
    s = str(val).strip()
    if s.startswith("'") and len(s) > 1 and s[1] in ("=", "+", "-", "@"):
        return s[1:]
    return s

class NumberedCanvas(canvas.Canvas):
    """Two-pass canvas to compute total page count dynamically."""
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
            canvas.Canvas.showPage(self)
        canvas.Canvas.save(self)

    def draw_page_number(self, page_count: int):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(colors.HexColor('#64748B'))
        
        # Horizontal footer line
        self.setStrokeColor(colors.HexColor('#CBD5E1'))
        self.setLineWidth(0.5)
        self.line(36, 32, self._pagesize[0] - 36, 32)
        
        # Left branding
        self.drawString(36, 20, "Aarogyam Pharmacy ERP • Official Clinical Inventory Document")
        
        # Right page number
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawRightString(self._pagesize[0] - 36, 20, page_str)
        self.restoreState()


class MedicineImportExportManager:
    """Manages CSV/Excel parsing, validation, duplicate detection, and PDF generation."""

    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Dynamically calculates all medicine dashboard statistics from DB."""
        db.load()
        with db._lock:
            med_docs = db._data['tables'].get('medicines', [])
            batch_docs = db._data['tables'].get('medicine_batches', [])
            
            # Map batch quantities and values
            stock_map = {}
            val_purchase = 0.0
            val_mrp = 0.0
            expired_batches = []
            expiring_soon_30 = []
            expiring_soon_60 = []
            expiring_soon_90 = []
            active_batch_count = 0
            
            now = datetime.now()
            
            for b in batch_docs:
                qty = int(b.get('quantity') or 0)
                if qty <= 0:
                    continue
                active_batch_count += 1
                med_id = b.get('medicineId', '')
                stock_map[med_id] = stock_map.get(med_id, 0) + qty
                
                # Prices
                p_price = float(b.get('purchasePrice') or 0.0)
                mrp_price = float(b.get('mrp') or b.get('sellingPrice') or 0.0)
                val_purchase += (qty * p_price)
                val_mrp += (qty * mrp_price)
                
                # Expiry check
                exp_str = (b.get('expiryDate') or '').split('T')[0]
                if exp_str:
                    try:
                        exp_dt = datetime.strptime(exp_str, '%Y-%m-%d')
                        delta_days = (exp_dt - now).days
                        if delta_days < 0:
                            expired_batches.append(b)
                        elif delta_days <= 30:
                            expiring_soon_30.append(b)
                        elif delta_days <= 60:
                            expiring_soon_60.append(b)
                        elif delta_days <= 90:
                            expiring_soon_90.append(b)
                    except Exception:
                        pass

            total_meds = len(med_docs)
            available_meds = 0
            low_stock_meds = 0
            out_of_stock_meds = 0
            
            for m in med_docs:
                m_id = m.get('_id') or m.get('medicineId') or ''
                alt_id = m.get('medicineId') or ''
                stock = stock_map.get(m_id, 0) + (stock_map.get(alt_id, 0) if alt_id != m_id else 0)
                min_stock = int(m.get('minimumStock') or 10)
                
                if stock > min_stock:
                    available_meds += 1
                elif stock > 0:
                    low_stock_meds += 1
                else:
                    out_of_stock_meds += 1

            return {
                "totalMedicines": total_meds,
                "availableMedicines": available_meds,
                "lowStockMedicines": low_stock_meds,
                "outOfStockMedicines": out_of_stock_meds,
                "expiredBatchesCount": len(expired_batches),
                "expiringSoon30Count": len(expiring_soon_30),
                "expiringSoon60Count": len(expiring_soon_60),
                "expiringSoon90Count": len(expiring_soon_90),
                "totalStockValue": round(val_purchase, 2),
                "totalMrpValue": round(val_mrp, 2),
                "activeBatchesCount": active_batch_count
            }

    @staticmethod
    def generate_csv_template() -> bytes:
        """Generates downloadable Excel-safe CSV import template with sample row."""
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Header row
        writer.writerow([col[0] for col in MEDICINE_COLUMNS])
        
        # Example 1: Dolo 650
        writer.writerow([col[2] for col in MEDICINE_COLUMNS])
        
        # Example 2: Augmentin 625 Duo
        writer.writerow([
            "MED000002", "Augmentin 625 Duo", "Amoxicillin + Clavulanic Acid", "Augmentin",
            "Antibiotics", "Tablet", "GlaxoSmithKline Pharmaceuticals", "Amoxicillin 500mg + Clavulanic 125mg",
            "625 mg", "Broad-spectrum antibacterial therapy", "BAT-AUG-9912", "8901234567891",
            "160.00", "190.00", "223.50", "50", "15", "Strip", "Cold Storage B1",
            "MediSource Healthcare", "2026-02-01", "2027-10-31", "Yes", "12", "30041000", "Active"
        ])
        
        return output.getvalue().encode('utf-8-sig')

    @staticmethod
    def generate_excel_template() -> bytes:
        """Generates formatted Excel (.xlsx) template with color-coded headers & dropdowns."""
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Medicines Import Template"
        
        # Styling
        header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
        header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        req_fill = PatternFill(start_color="B91C1C", end_color="B91C1C", fill_type="solid")
        
        # Write Headers
        headers = [col[0] for col in MEDICINE_COLUMNS]
        ws.append(headers)
        
        for col_idx, col_spec in enumerate(MEDICINE_COLUMNS, 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.fill = req_fill if col_spec[3] else header_fill
        
        # Example Row
        ws.append([col[2] for col in MEDICINE_COLUMNS])
        ws.append([
            "MED000002", "Augmentin 625 Duo", "Amoxicillin + Clavulanic Acid", "Augmentin",
            "Antibiotics", "Tablet", "GlaxoSmithKline Pharmaceuticals", "Amoxicillin 500mg + Clavulanic 125mg",
            "625 mg", "Broad-spectrum antibacterial therapy", "BAT-AUG-9912", "8901234567891",
            "160.00", "190.00", "223.50", "50", "15", "Strip", "Cold Storage B1",
            "MediSource Healthcare", "2026-02-01", "2027-10-31", "Yes", "12", "30041000", "Active"
        ])
        
        # Auto-adjust column widths
        for col in ws.columns:
            max_len = max(len(str(cell.value or '')) for cell in col)
            col_letter = get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 4, 14)
            
        output = io.BytesIO()
        wb.save(output)
        return output.getvalue()

    @staticmethod
    def parse_file(content_bytes: bytes, filename: str) -> List[Dict[str, Any]]:
        """Parses CSV or Excel file bytes into a list of row dictionaries."""
        lower_name = filename.lower()
        rows = []
        
        if lower_name.endswith('.csv'):
            # Detect UTF-8 / UTF-8-SIG / Latin-1
            for enc in ('utf-8-sig', 'utf-8', 'latin-1'):
                try:
                    text = content_bytes.decode(enc)
                    break
                except UnicodeDecodeError:
                    continue
            else:
                text = content_bytes.decode('utf-8', errors='ignore')
                
            reader = csv.DictReader(io.StringIO(text))
            for r in reader:
                cleaned = {k.strip().lower(): clean_input_cell(v) for k, v in r.items() if k}
                rows.append(cleaned)
                
        elif lower_name.endswith(('.xlsx', '.xlsm', '.xltx')):
            wb = openpyxl.load_workbook(io.BytesIO(content_bytes), data_only=True)
            ws = wb.active
            headers = []
            for cell in ws[1]:
                h = clean_input_cell(cell.value).lower()
                headers.append(h)
                
            for row in ws.iter_rows(min_row=2, values_only=True):
                if not any(row):
                    continue
                row_dict = {}
                for idx, h in enumerate(headers):
                    if h:
                        val = row[idx] if idx < len(row) else ""
                        if isinstance(val, datetime):
                            val = val.strftime('%Y-%m-%d')
                        row_dict[h] = clean_input_cell(val)
                rows.append(row_dict)
        else:
            raise ValueError("Unsupported file format. Please upload a .csv or .xlsx file.")
            
        return rows

    @staticmethod
    def validate_and_preview(raw_rows: List[Dict[str, Any]], db: JSONDatabase) -> Dict[str, Any]:
        """Validates all rows, detects duplicate IDs and batches, and outputs preview."""
        db.load()
        with db._lock:
            existing_meds = db._data['tables'].get('medicines', [])
            existing_batches = db._data['tables'].get('medicine_batches', [])
            
        existing_med_ids = set()
        existing_med_names = set()
        for m in existing_meds:
            if m.get('medicineId'): existing_med_ids.add(m.get('medicineId').strip().upper())
            if m.get('_id'): existing_med_ids.add(m.get('_id').strip().upper())
            if m.get('name'): existing_med_names.add(m.get('name').strip().lower())
            
        existing_batch_keys = set()
        for b in existing_batches:
            med_ref = (b.get('medicineId') or '').strip().upper()
            batch_no = (b.get('batchNumber') or '').strip().upper()
            if med_ref and batch_no:
                existing_batch_keys.add(f"{med_ref}:{batch_no}")

        seen_med_ids = set()
        seen_batch_keys = set()
        
        parsed_records = []
        valid_count = 0
        duplicate_count = 0
        invalid_count = 0
        
        for idx, row in enumerate(raw_rows, 1):
            # Extract fields with multiple header aliases
            med_id = (row.get('medicine_id') or row.get('id') or '').strip().upper()
            med_name = (row.get('medicine_name') or row.get('name') or '').strip()
            generic_name = (row.get('generic_name') or row.get('generic') or '').strip()
            brand_name = (row.get('brand_name') or row.get('brand') or '').strip()
            category = (row.get('category') or 'Other').strip()
            med_type = (row.get('medicine_type') or row.get('type') or 'Tablet').strip()
            manufacturer = (row.get('manufacturer') or '').strip()
            composition = (row.get('composition') or '').strip()
            strength = (row.get('strength') or '').strip()
            description = (row.get('description') or '').strip()
            batch_number = (row.get('batch_number') or row.get('batch') or '').strip()
            barcode = (row.get('barcode') or '').strip()
            
            p_price_raw = row.get('purchase_price') or row.get('cost_price') or '0'
            s_price_raw = row.get('selling_price') or '0'
            mrp_raw = row.get('mrp') or '0'
            qty_raw = row.get('available_quantity') or row.get('quantity') or row.get('stock') or '0'
            min_stock_raw = row.get('minimum_stock') or row.get('min_stock') or '10'
            unit = (row.get('unit') or row.get('unit_of_measure') or 'Strip').strip()
            rack_shelf = (row.get('rack_shelf') or row.get('rack') or row.get('storage_location') or '').strip()
            supplier_name = (row.get('supplier_name') or '').strip()
            mfg_date = (row.get('manufacturing_date') or '').strip()
            exp_date = (row.get('expiry_date') or '').strip()
            rx_req_raw = (row.get('prescription_required') or 'no').strip().lower()
            gst_rate_raw = row.get('gst_rate') or '12'
            hsn_code = (row.get('hsn_code') or '3004').strip()
            status = (row.get('status') or 'Active').strip().capitalize()
            
            errors = []
            
            # Validation 1: Required Name
            if not med_name:
                errors.append("Medicine Name is required.")
                
            # Validation 2: Required Batch Number
            if not batch_number:
                errors.append("Batch Number is required for inventory tracking.")
                
            # Validation 3: Required Expiry Date
            if not exp_date:
                errors.append("Expiry Date (YYYY-MM-DD) is required.")
            else:
                try:
                    datetime.strptime(exp_date, '%Y-%m-%d')
                except ValueError:
                    errors.append(f"Invalid Expiry Date '{exp_date}'. Use YYYY-MM-DD.")
                    
            if mfg_date:
                try:
                    datetime.strptime(mfg_date, '%Y-%m-%d')
                except ValueError:
                    errors.append(f"Invalid Mfg Date '{mfg_date}'. Use YYYY-MM-DD.")

            # Validation 4: Numeric Prices & Quantities
            try:
                p_price = float(p_price_raw)
                if p_price < 0: errors.append("Purchase Price cannot be negative.")
            except ValueError:
                errors.append("Purchase Price must be a valid number.")
                p_price = 0.0

            try:
                mrp = float(mrp_raw)
                if mrp < 0: errors.append("MRP cannot be negative.")
            except ValueError:
                errors.append("MRP must be a valid number.")
                mrp = 0.0

            try:
                s_price = float(s_price_raw) if float(s_price_raw) > 0 else mrp
                if s_price < 0: errors.append("Selling Price cannot be negative.")
                if mrp > 0 and s_price > mrp:
                    errors.append(f"Selling Price (Rs. {s_price}) cannot exceed MRP (Rs. {mrp}).")
            except ValueError:
                errors.append("Selling Price must be a valid number.")
                s_price = mrp

            try:
                qty = int(float(qty_raw))
                if qty < 0: errors.append("Quantity cannot be negative.")
            except ValueError:
                errors.append("Quantity must be an integer.")
                qty = 0

            try:
                min_stock = int(float(min_stock_raw))
            except ValueError:
                min_stock = 10

            try:
                gst_rate = float(gst_rate_raw)
            except ValueError:
                gst_rate = 12.0

            # Duplicate Checks
            is_duplicate = False
            dup_reasons = []
            
            # Intra-file collisions
            batch_key = f"{med_id or med_name.lower()}:{batch_number.upper()}"
            if batch_key in seen_batch_keys:
                is_duplicate = True
                dup_reasons.append(f"Duplicate batch '{batch_number}' for this medicine appears multiple times in file.")
            seen_batch_keys.add(batch_key)
            
            if med_id:
                if med_id in seen_med_ids:
                    is_duplicate = True
                    dup_reasons.append(f"Duplicate Medicine ID '{med_id}' appears multiple times in file.")
                seen_med_ids.add(med_id)
                
                if med_id in existing_med_ids:
                    is_duplicate = True
                    dup_reasons.append(f"Medicine ID '{med_id}' already exists in database.")
                    
            if batch_key in existing_batch_keys:
                is_duplicate = True
                dup_reasons.append(f"Batch '{batch_number}' already exists in database.")

            # Determine Row Status
            if errors:
                status_code = "INVALID"
                reason_text = " | ".join(errors)
                invalid_count += 1
                selected = False
            elif is_duplicate:
                status_code = "DUPLICATE"
                reason_text = " | ".join(dup_reasons)
                duplicate_count += 1
                selected = False
            else:
                status_code = "VALID"
                reason_text = "Verified valid record"
                valid_count += 1
                selected = True

            parsed_records.append({
                "row_index": idx,
                "status": status_code,
                "reason": reason_text,
                "selected": selected,
                "medicine_id": med_id,
                "medicine_name": med_name,
                "generic_name": generic_name,
                "brand_name": brand_name,
                "category": category,
                "medicine_type": med_type,
                "manufacturer": manufacturer,
                "composition": composition,
                "strength": strength,
                "description": description,
                "batch_number": batch_number,
                "barcode": barcode,
                "purchase_price": p_price,
                "selling_price": s_price,
                "mrp": mrp,
                "available_quantity": qty,
                "minimum_stock": min_stock,
                "unit": unit,
                "rack_shelf": rack_shelf,
                "supplier_name": supplier_name,
                "manufacturing_date": mfg_date,
                "expiry_date": exp_date,
                "prescription_required": rx_req_raw in ('yes', 'true', '1'),
                "gst_rate": gst_rate,
                "hsn_code": hsn_code,
                "status_val": status
            })

        return {
            "total_rows": len(raw_rows),
            "valid_count": valid_count,
            "duplicate_count": duplicate_count,
            "invalid_count": invalid_count,
            "rows": parsed_records
        }

    @staticmethod
    def commit_records(
        records: List[Dict[str, Any]],
        update_existing: bool,
        performed_by: str,
        db: JSONDatabase
    ) -> Dict[str, Any]:
        """Commits selected records into database with audit transactions."""
        imported_count = 0
        updated_count = 0
        skipped_count = 0
        
        db.load()
        with db._lock:
            med_docs = db._data['tables'].setdefault('medicines', [])
            batch_docs = db._data['tables'].setdefault('medicine_batches', [])
            tx_docs = db._data['tables'].setdefault('inventory_transactions', [])
            audit_docs = db._data['tables'].setdefault('audit_logs', [])
            
            now_iso = get_iso_now()
            
            for r in records:
                if not r.get('selected'):
                    skipped_count += 1
                    continue
                    
                med_name = r['medicine_name'].strip()
                med_id = r.get('medicine_id', '').strip()
                batch_no = r['batch_number'].strip()
                
                # Look up existing medicine by ID or exact name
                existing_med = None
                for m in med_docs:
                    if med_id and (m.get('medicineId') == med_id or m.get('_id') == med_id):
                        existing_med = m
                        break
                    elif m.get('name', '').strip().lower() == med_name.lower():
                        existing_med = m
                        break
                        
                if existing_med and not update_existing:
                    skipped_count += 1
                    continue
                    
                if existing_med:
                    # Update medicine metadata
                    assigned_med_id = existing_med.get('medicineId') or existing_med.get('_id')
                    existing_med['genericName'] = r['generic_name'] or existing_med.get('genericName', '')
                    existing_med['brandName'] = r['brand_name'] or existing_med.get('brandName', '')
                    existing_med['category'] = r['category'] or existing_med.get('category', 'Tablet')
                    existing_med['manufacturer'] = r['manufacturer'] or existing_med.get('manufacturer', '')
                    existing_med['medicineType'] = r['medicine_type']
                    existing_med['composition'] = r['composition']
                    existing_med['strength'] = r['strength']
                    existing_med['description'] = r['description']
                    existing_med['rack'] = r['rack_shelf']
                    existing_med['storageLocation'] = r['rack_shelf']
                    existing_med['unit'] = r['unit']
                    existing_med['gstRate'] = f"{r['gst_rate']:.2f}"
                    existing_med['hsnCode'] = r['hsn_code']
                    existing_med['prescriptionRequired'] = 'true' if r['prescription_required'] else 'false'
                    existing_med['minimumStock'] = str(r['minimum_stock'])
                    existing_med['updatedAt'] = now_iso
                    updated_count += 1
                else:
                    # Create new Medicine record
                    if not med_id:
                        seq = db.get_next_sequence('medicines')
                        assigned_med_id = f"MED{seq:06d}"
                    else:
                        assigned_med_id = med_id
                        
                    new_med = {
                        "_id": str(uuid.uuid4()),
                        "medicineId": assigned_med_id,
                        "name": med_name,
                        "genericName": r['generic_name'],
                        "brandName": r['brand_name'],
                        "category": r['category'],
                        "manufacturer": r['manufacturer'],
                        "barcode": r['barcode'],
                        "hsnCode": r['hsn_code'],
                        "packSize": "10s",
                        "purchasePack": "1 Box",
                        "unit": r['unit'],
                        "volumeMl": "0.0",
                        "gstRate": f"{r['gst_rate']:.2f}",
                        "minimumStock": str(r['minimum_stock']),
                        "maximumStock": "500",
                        "prescriptionRequired": 'true' if r['prescription_required'] else 'false',
                        "scheduleCategory": "OTC",
                        "storageLocation": r['rack_shelf'],
                        "medicineType": r['medicine_type'],
                        "composition": r['composition'],
                        "strength": r['strength'],
                        "description": r['description'],
                        "rack": r['rack_shelf'],
                        "shelfNumber": "",
                        "supplierName": r['supplier_name'],
                        "supplierId": "",
                        "status": r.get('status_val', 'Active').upper(),
                        "createdAt": now_iso,
                        "updatedAt": now_iso
                    }
                    med_docs.append(new_med)
                    imported_count += 1

                # Look up existing Batch
                existing_batch = None
                for b in batch_docs:
                    if b.get('medicineId') == assigned_med_id and b.get('batchNumber') == batch_no:
                        existing_batch = b
                        break

                qty = r['available_quantity']
                p_price = r['purchase_price']
                s_price = r['selling_price']
                mrp = r['mrp']
                exp_date = r['expiry_date']
                mfg_date = r['manufacturing_date']

                if existing_batch:
                    if update_existing:
                        old_qty = int(existing_batch.get('quantity') or 0)
                        existing_batch['quantity'] = str(qty)
                        existing_batch['purchasePrice'] = str(int(p_price * 100)) if p_price < 1000 else str(int(p_price))
                        existing_batch['sellingPrice'] = str(int(s_price * 100)) if s_price < 1000 else str(int(s_price))
                        existing_batch['mrp'] = str(int(mrp * 100)) if mrp < 1000 else str(int(mrp))
                        existing_batch['expiryDate'] = f"{exp_date}T00:00:00Z" if 'T' not in exp_date else exp_date
                        existing_batch['updatedAt'] = now_iso
                        
                        # Inventory Audit
                        tx_docs.append({
                            "_id": str(uuid.uuid4()),
                            "transactionId": str(uuid.uuid4()),
                            "type": "IMPORT_UPDATE",
                            "medicineId": assigned_med_id,
                            "medicineName": med_name,
                            "batchNumber": batch_no,
                            "batchId": existing_batch.get('_id', ''),
                            "quantityDelta": f"{qty - old_qty}",
                            "stockBefore": str(old_qty),
                            "stockAfter": str(qty),
                            "reason": f"Import update by {performed_by}",
                            "timestamp": now_iso,
                            "user": performed_by
                        })
                else:
                    batch_id = str(uuid.uuid4())
                    new_batch = {
                        "_id": batch_id,
                        "medicineId": assigned_med_id,
                        "batchNumber": batch_no,
                        "barcode": r['barcode'],
                        "expiryDate": f"{exp_date}T00:00:00Z" if 'T' not in exp_date else exp_date,
                        "manufacturingDate": f"{mfg_date}T00:00:00Z" if mfg_date and 'T' not in mfg_date else mfg_date,
                        "purchasePrice": str(int(p_price * 100)) if p_price < 1000 else str(int(p_price)),
                        "mrp": str(int(mrp * 100)) if mrp < 1000 else str(int(mrp)),
                        "sellingPrice": str(int(s_price * 100)) if s_price < 1000 else str(int(s_price)),
                        "quantity": str(qty),
                        "initialQuantity": str(qty),
                        "supplierId": "",
                        "purchaseInvoiceNumber": "",
                        "status": "ACTIVE",
                        "createdAt": now_iso,
                        "updatedAt": now_iso
                    }
                    batch_docs.append(new_batch)
                    
                    tx_docs.append({
                        "_id": str(uuid.uuid4()),
                        "transactionId": str(uuid.uuid4()),
                        "type": "INITIAL_STOCK",
                        "medicineId": assigned_med_id,
                        "medicineName": med_name,
                        "batchNumber": batch_no,
                        "batchId": batch_id,
                        "quantityDelta": f"+{qty}",
                        "stockBefore": "0",
                        "stockAfter": str(qty),
                        "reason": f"Initial import by {performed_by}",
                        "timestamp": now_iso,
                        "user": performed_by
                    })

            # Audit log
            audit_docs.append({
                "_id": str(uuid.uuid4()),
                "timestamp": now_iso,
                "userId": performed_by,
                "userName": performed_by,
                "action": "MEDICINE_IMPORT",
                "entityType": "MEDICINE",
                "entityId": "BATCH",
                "oldValue": "",
                "newValue": f"Imported: {imported_count}, Updated: {updated_count}, Skipped: {skipped_count}"
            })
            
            db.save()
            
        return {
            "success": True,
            "imported_count": imported_count,
            "updated_count": updated_count,
            "skipped_count": skipped_count,
            "total_processed": len(records)
        }

    @staticmethod
    def export_csv(medicines: List[Dict[str, Any]]) -> bytes:
        """Exports medicines dataset to Excel-compatible CSV with UTF-8-SIG BOM."""
        output = io.StringIO()
        writer = csv.writer(output)
        
        # Headers
        writer.writerow([
            "Medicine ID", "Medicine Name", "Generic Name", "Category", "Type",
            "Manufacturer", "Available Stock", "Min Stock", "Rack / Shelf",
            "Batch Number", "Expiry Date", "Purchase Price (Rs)", "Selling Price (Rs)",
            "MRP (Rs)", "GST Rate (%)", "Prescription Required", "Status"
        ])
        
        for m in medicines:
            batch = m.get('activeBatch') or {}
            writer.writerow([
                sanitize_csv_cell(m.get('medicineId') or m.get('id')),
                sanitize_csv_cell(m.get('name')),
                sanitize_csv_cell(m.get('genericName')),
                sanitize_csv_cell(m.get('category')),
                sanitize_csv_cell(m.get('medicineType') or 'Tablet'),
                sanitize_csv_cell(m.get('manufacturer')),
                m.get('totalStock', 0),
                m.get('minimumStock', 10),
                sanitize_csv_cell(m.get('rack') or m.get('storageLocation')),
                sanitize_csv_cell(batch.get('batchNumber', '—')),
                sanitize_csv_cell((batch.get('expiryDate') or '—').split('T')[0]),
                f"{float(batch.get('purchasePrice') or 0.0):.2f}",
                f"{float(batch.get('sellingPrice') or 0.0):.2f}",
                f"{float(batch.get('mrp') or 0.0):.2f}",
                f"{float(m.get('gstRate') or 12.0):.1f}%",
                "Yes" if m.get('prescriptionRequired') else "No",
                m.get('status', 'ACTIVE')
            ])
            
        return output.getvalue().encode('utf-8-sig')

    @staticmethod
    def export_excel(medicines: List[Dict[str, Any]], title: str = "Aarogyam Medicine Inventory") -> bytes:
        """Exports medicines to professional styled Excel (.xlsx) workbook."""
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Medicine Inventory"
        
        # Title Block
        ws.merge_cells("A1:Q1")
        title_cell = ws["A1"]
        title_cell.value = f"AAROGYAM CLINICAL ERP — {title.upper()}"
        title_cell.font = Font(name="Calibri", size=14, bold=True, color="1E3A8A")
        title_cell.alignment = Alignment(horizontal="center", vertical="center")
        
        ws.merge_cells("A2:Q2")
        sub_cell = ws["A2"]
        sub_cell.value = f"Generated on {datetime.now().strftime('%d %b %Y, %I:%M %p')} | Total Records: {len(medicines)}"
        sub_cell.font = Font(name="Calibri", size=9, italic=True, color="64748B")
        sub_cell.alignment = Alignment(horizontal="center", vertical="center")
        
        # Table Headers
        headers = [
            "Medicine ID", "Medicine Name", "Generic Name", "Category", "Type",
            "Manufacturer", "Stock Qty", "Min Stock", "Rack / Location",
            "Batch Number", "Expiry Date", "Purchase Price (Rs)", "Selling Price (Rs)",
            "MRP (Rs)", "GST (%)", "Rx Required", "Status"
        ]
        ws.append([]) # row 3 blank
        ws.append(headers) # row 4
        
        header_fill = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
        header_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
        
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=4, column=col_idx)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")
            
        # Data Rows
        thin_border = Border(
            left=Side(style='thin', color='E2E8F0'),
            right=Side(style='thin', color='E2E8F0'),
            top=Side(style='thin', color='E2E8F0'),
            bottom=Side(style='thin', color='E2E8F0')
        )
        
        for row_idx, m in enumerate(medicines, 5):
            batch = m.get('activeBatch') or {}
            ws.append([
                m.get('medicineId') or m.get('id'),
                m.get('name'),
                m.get('genericName', ''),
                m.get('category', 'Tablet'),
                m.get('medicineType', 'Tablet'),
                m.get('manufacturer', ''),
                int(m.get('totalStock', 0)),
                int(m.get('minimumStock', 10)),
                m.get('rack') or m.get('storageLocation', ''),
                batch.get('batchNumber', '—'),
                (batch.get('expiryDate') or '—').split('T')[0],
                float(batch.get('purchasePrice') or 0.0),
                float(batch.get('sellingPrice') or 0.0),
                float(batch.get('mrp') or 0.0),
                float(m.get('gstRate') or 12.0),
                "Yes" if m.get('prescriptionRequired') else "No",
                m.get('status', 'ACTIVE')
            ])
            
            for col_idx in range(1, len(headers) + 1):
                c = ws.cell(row=row_idx, column=col_idx)
                c.border = thin_border
                c.font = Font(name="Calibri", size=9)
                if col_idx in (7, 8):
                    c.alignment = Alignment(horizontal="center")
                elif col_idx in (12, 13, 14):
                    c.alignment = Alignment(horizontal="right")
                    c.number_format = 'Rs #,##0.00'

        for col in ws.columns:
            max_len = max(len(str(cell.value or '')) for cell in col)
            col_letter = get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 3, 11)

        output = io.BytesIO()
        wb.save(output)
        return output.getvalue()

    @staticmethod
    def export_pdf(
        medicines: List[Dict[str, Any]],
        report_type: str = "inventory",
        title: str = "OFFICIAL MEDICINE INVENTORY DIRECTORY"
    ) -> bytes:
        """Generates publication-quality landscape ReportLab PDF report."""
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=landscape(A4),
            leftMargin=28,
            rightMargin=28,
            topMargin=32,
            bottomMargin=38
        )
        
        styles = getSampleStyleSheet()
        
        header_title = ParagraphStyle(
            'HeaderTitle',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=15,
            leading=18,
            textColor=colors.HexColor('#1E3A8A'),
            alignment=TA_LEFT
        )
        
        header_sub = ParagraphStyle(
            'HeaderSub',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=11,
            textColor=colors.HexColor('#64748B'),
            alignment=TA_LEFT
        )
        
        meta_right = ParagraphStyle(
            'MetaRight',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=8,
            leading=11,
            textColor=colors.HexColor('#475569'),
            alignment=TA_RIGHT
        )
        
        th_style = ParagraphStyle(
            'TH',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7.5,
            leading=9,
            textColor=colors.white,
            alignment=TA_CENTER
        )
        
        td_style = ParagraphStyle(
            'TD',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=7,
            leading=8.5,
            textColor=colors.HexColor('#0F172A'),
            alignment=TA_LEFT
        )
        
        td_bold = ParagraphStyle(
            'TDBold',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7,
            leading=8.5,
            textColor=colors.HexColor('#0F172A'),
            alignment=TA_LEFT
        )
        
        td_center = ParagraphStyle(
            'TDCenter',
            parent=styles['Normal'],
            fontName='Helvetica',
            fontSize=7,
            leading=8.5,
            textColor=colors.HexColor('#0F172A'),
            alignment=TA_CENTER
        )
        
        td_right = ParagraphStyle(
            'TDRight',
            parent=styles['Normal'],
            fontName='Helvetica-Bold',
            fontSize=7,
            leading=8.5,
            textColor=colors.HexColor('#059669'),
            alignment=TA_RIGHT
        )

        elements = []
        
        # 1. Header Box
        header_table = Table([
            [
                Paragraph("<b>AAROGYAM HEALTHCARE &amp; PHARMACY POS</b><br/>"
                          f"<font size=11><b>{title}</b></font><br/>"
                          "Enterprise Drug Formulation, Batch Tracking, &amp; Valuation Registry", header_title),
                Paragraph(f"<b>Report Run Date:</b> {datetime.now().strftime('%d %b %Y, %I:%M %p')}<br/>"
                          f"<b>Scope:</b> {len(medicines)} Item Records<br/>"
                          "<b>Compliance:</b> Schedule H/H1/X &amp; GST Ready", meta_right)
            ]
        ], colWidths=[520, 260])
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(header_table)
        elements.append(Spacer(1, 6))
        elements.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#1E3A8A'), spaceBefore=2, spaceAfter=8))

        # 2. Key Metrics Summary Strip
        total_qty = sum(int(m.get('totalStock', 0)) for m in medicines)
        total_val = sum(int(m.get('totalStock', 0)) * float((m.get('activeBatch') or {}).get('purchasePrice') or 0.0) for m in medicines)
        low_count = sum(1 for m in medicines if int(m.get('totalStock', 0)) <= int(m.get('minimumStock', 10)))
        
        kpi_table = Table([
            [
                Paragraph(f"<b>Total Catalog Items:</b> {len(medicines)}", td_style),
                Paragraph(f"<b>Total Units in Stock:</b> {total_qty:,}", td_style),
                Paragraph(f"<b>Stock Valuation (Cost):</b> Rs. {total_val:,.2f}", td_bold),
                Paragraph(f"<b>Low Stock Alerts:</b> <font color='#DC2626'>{low_count} Items</font>", td_bold)
            ]
        ], colWidths=[195, 195, 200, 190])
        kpi_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor('#F1F5F9')),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor('#CBD5E1')),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        elements.append(kpi_table)
        elements.append(Spacer(1, 10))

        # 3. Main Data Table
        table_headers = [
            Paragraph("Item ID", th_style),
            Paragraph("Medicine Name &amp; Generic", th_style),
            Paragraph("Category", th_style),
            Paragraph("Manufacturer", th_style),
            Paragraph("Rack", th_style),
            Paragraph("Stock", th_style),
            Paragraph("Active Batch", th_style),
            Paragraph("Expiry", th_style),
            Paragraph("Purchase", th_style),
            Paragraph("MRP", th_style),
            Paragraph("Selling", th_style)
        ]
        
        table_data = [table_headers]
        
        for m in medicines:
            batch = m.get('activeBatch') or {}
            med_id = m.get('medicineId') or m.get('id', '')
            name_txt = f"<b>{m.get('name', '')}</b>"
            if m.get('genericName'):
                name_txt += f"<br/><font color='#64748B' size=6>{m.get('genericName')}</font>"
                
            qty = int(m.get('totalStock', 0))
            min_s = int(m.get('minimumStock', 10))
            if qty == 0:
                stock_p = Paragraph("<font color='#DC2626'><b>0 (Out)</b></font>", td_center)
            elif qty <= min_s:
                stock_p = Paragraph(f"<font color='#D97706'><b>{qty} (Low)</b></font>", td_center)
            else:
                stock_p = Paragraph(f"<font color='#059669'><b>{qty}</b></font>", td_center)
                
            exp_str = (batch.get('expiryDate') or '—').split('T')[0]
            
            p_price = float(batch.get('purchasePrice') or 0.0)
            mrp_val = float(batch.get('mrp') or 0.0)
            s_price = float(batch.get('sellingPrice') or 0.0)

            table_data.append([
                Paragraph(f"<font size=6.5><b>{med_id}</b></font>", td_center),
                Paragraph(name_txt, td_style),
                Paragraph(m.get('category', 'Tablet'), td_style),
                Paragraph(m.get('manufacturer', '—'), td_style),
                Paragraph(m.get('rack') or m.get('storageLocation', '—'), td_center),
                stock_p,
                Paragraph(f"<font size=6.5>{batch.get('batchNumber', '—')}</font>", td_center),
                Paragraph(f"<font size=6.5>{exp_str}</font>", td_center),
                Paragraph(f"Rs. {p_price:.2f}", td_right),
                Paragraph(f"Rs. {mrp_val:.2f}", td_right),
                Paragraph(f"Rs. {s_price:.2f}", td_right)
            ])

        col_widths = [60, 160, 85, 95, 55, 45, 65, 55, 55, 50, 55]
        med_table = Table(table_data, colWidths=col_widths, repeatRows=1)
        med_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#1E3A8A')),
            ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#F8FAFC')]),
            ('GRID', (0, 0), (-1, -1), 0.3, colors.HexColor('#CBD5E1')),
            ('TOPPADDING', (0, 0), (-1, -1), 3),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
            ('LEFTPADDING', (0, 0), (-1, -1), 4),
            ('RIGHTPADDING', (0, 0), (-1, -1), 4),
        ]))
        
        elements.append(med_table)
        doc.build(elements, canvasmaker=NumberedCanvas)
        return buffer.getvalue()
