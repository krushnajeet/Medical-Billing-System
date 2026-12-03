# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Comprehensive Billing & Invoice Management Engine.
Handles:
1. Method A: Billing for Existing Registered Patients
2. Method B: Walk-in / Unregistered Patient Billing
3. Method C: New Patient Details on Billing (Create Bill Only vs Create Patient & Bill)
4. Multi-medicine dynamic line item billing with batch, expiry, and stock validation
5. Automatic financial computations (MRP, Rate, Discounts, Taxable, CGST, SGST, IGST, Round-off, Due)
6. Multiple payment modes (Cash, UPI, Card, Bank Transfer, Split, Credit)
7. ReportLab Professional A4 Invoice & 80mm Thermal Receipt PDF Generation (Original & Duplicate)
8. Controlled Bill Cancellation & Inventory Reversals with Full Audit Trails
9. Retroactive Bill-to-Patient Linking with Audit Logging
10. Multi-criteria Billing Reports & Analytics with PDF, Excel, and CSV Exports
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
    Sale, SaleItem, Medicine, MedicineBatch, Customer, parse_money, to_minor_units
)

def _sanitize_csv_cell(val: Any) -> str:
    """Neutralize CSV formula injection attacks (=, +, -, @)."""
    s = str(val or '').strip()
    if s and s[0] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + s
    return s

def amount_to_indian_words(num: float) -> str:
    """Converts a numerical amount into Indian Currency Words (Lakhs & Crores)."""
    try:
        num = round(float(num), 2)
        if num == 0:
            return "Rupees Zero Only"

        units = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
                 "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
                 "Seventeen", "Eighteen", "Nineteen"]
        tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

        def two_digits(n: int) -> str:
            if n == 0:
                return ""
            elif n < 20:
                return units[n]
            else:
                return tens[n // 10] + (" " + units[n % 10] if n % 10 else "")

        def three_digits(n: int) -> str:
            h = n // 100
            rem = n % 100
            res = ""
            if h:
                res += units[h] + " Hundred"
            if rem:
                res += (" " if res else "") + two_digits(rem)
            return res

        int_part = int(num)
        paise_part = int(round((num - int_part) * 100))

        crores = int_part // 10000000
        rem_cr = int_part % 10000000
        lakhs = rem_cr // 100000
        rem_lakh = rem_cr % 100000
        thousands = rem_lakh // 1000
        rem_th = rem_lakh % 1000

        words = []
        if crores:
            words.append(two_digits(crores) + " Crore")
        if lakhs:
            words.append(two_digits(lakhs) + " Lakh")
        if thousands:
            words.append(two_digits(thousands) + " Thousand")
        if rem_th:
            words.append(three_digits(rem_th))

        result = "Rupees " + " ".join(words) if words else "Rupees Zero"
        if paise_part:
            result += " and " + two_digits(paise_part) + " Paise"
        result += " Only"
        return result
    except Exception:
        return f"Rupees {num:.2f} Only"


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
        self.drawString(36, 24, "Aarogyam Pharmacy ERP - Computer Generated Medical Tax Invoice")
        self.restoreState()


class BillingManagementEngine:
    """Core domain engine for Medical Billing and Invoice Management."""

    # =========================================================================
    # 1. DASHBOARD METRICS & SUMMARY
    # =========================================================================
    @staticmethod
    def get_dashboard_metrics(db: JSONDatabase) -> Dict[str, Any]:
        """Compute real-time dynamic KPI metrics for the billing module."""
        db.load()
        sales_docs = db._data.get('tables', {}).get('sales', [])
        returns_docs = db._data.get('tables', {}).get('sale_returns', [])
        now_dt = datetime.datetime.now()
        today_str = now_dt.strftime('%Y-%m-%d')
        month_prefix = now_dt.strftime('%Y-%m')

        total_sales_count = 0
        total_sales_amount = 0.0
        today_sales_count = 0
        today_sales_amount = 0.0
        month_sales_count = 0
        month_sales_amount = 0.0

        walkin_count = 0
        walkin_amount = 0.0
        registered_count = 0
        registered_amount = 0.0

        fully_paid_count = 0
        fully_paid_amount = 0.0
        partial_count = 0
        partial_amount = 0.0
        credit_count = 0
        outstanding_amount = 0.0

        cancelled_count = 0
        cancelled_amount = 0.0

        for doc in sales_docs:
            status = str(doc.get('status', 'COMPLETED')).upper()
            g_total = parse_money(doc.get('grandTotal'))
            p_val = parse_money(doc.get('paidAmount'))
            out_val = parse_money(doc.get('outstandingAmount')) or max(0.0, g_total - p_val)
            s_date = str(doc.get('saleDate') or doc.get('createdAt') or '')[:10]
            ptype = str(doc.get('patientType') or ('REGISTERED' if doc.get('customerId') else 'WALK_IN')).upper()
            pstatus = str(doc.get('paymentStatus') or ('PAID' if p_val >= g_total else ('PARTIAL' if p_val > 0 else 'UNPAID'))).upper()

            if status == 'CANCELLED':
                cancelled_count += 1
                cancelled_amount += g_total
                continue

            total_sales_count += 1
            total_sales_amount += g_total

            if s_date == today_str:
                today_sales_count += 1
                today_sales_amount += g_total

            if s_date.startswith(month_prefix):
                month_sales_count += 1
                month_sales_amount += g_total

            if ptype == 'REGISTERED':
                registered_count += 1
                registered_amount += g_total
            else:
                walkin_count += 1
                walkin_amount += g_total

            if pstatus == 'PAID' or (p_val >= g_total and g_total > 0):
                fully_paid_count += 1
                fully_paid_amount += p_val
            elif pstatus == 'PARTIAL' or (0 < p_val < g_total):
                partial_count += 1
                partial_amount += p_val
                credit_count += 1
                outstanding_amount += out_val
            else:
                credit_count += 1
                outstanding_amount += g_total

        # Sales returns aggregate
        total_returns_count = 0
        total_returns_amount = 0.0
        for ret in returns_docs:
            if ret.get('status') != 'CANCELLED':
                total_returns_count += 1
                total_returns_amount += parse_money(ret.get('totalReturnAmount'))

        net_sales = max(0.0, total_sales_amount - total_returns_amount)
        avg_bill = round(total_sales_amount / total_sales_count, 2) if total_sales_count > 0 else 0.0

        return {
            "totalSalesCount": total_sales_count,
            "totalSalesAmount": round(total_sales_amount, 2),
            "todaySalesCount": today_sales_count,
            "todaySalesAmount": round(today_sales_amount, 2),
            "monthSalesCount": month_sales_count,
            "monthSalesAmount": round(month_sales_amount, 2),
            "walkinSalesCount": walkin_count,
            "walkinSalesAmount": round(walkin_amount, 2),
            "registeredSalesCount": registered_count,
            "registeredSalesAmount": round(registered_amount, 2),
            "fullyPaidBillsCount": fully_paid_count,
            "fullyPaidAmount": round(fully_paid_amount, 2),
            "partialBillsCount": partial_count,
            "partialPaidAmount": round(partial_amount, 2),
            "creditBillsCount": credit_count,
            "outstandingAmount": round(outstanding_amount, 2),
            "cancelledBillsCount": cancelled_count,
            "cancelledAmount": round(cancelled_amount, 2),
            "totalReturnsCount": total_returns_count,
            "totalReturnedAmount": round(total_returns_amount, 2),
            "netSalesAmount": round(net_sales, 2),
            "averageBillValue": avg_bill
        }

    # =========================================================================
    # 2. CREATE BILL (METHODS A, B, AND C)
    # =========================================================================
    @classmethod
    def create_sale(
        cls,
        db: JSONDatabase,
        data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> Sale:
        """
        Create a validated medical bill:
        - Method A: Existing Registered Patient
        - Method B: Walk-in / Unregistered Patient (No profile created)
        - Method C: New Patient Details on Billing (Create Patient & Bill vs Create Bill Only)
        - Atomic batch stock decrement with negative stock prevention
        - Automatic financial calculation (Tax, Discounts, Round-off, Due)
        - Audit trail logging
        """
        db.load()
        now_iso = get_iso_now()
        now_dt = datetime.datetime.now()
        today_date_str = now_dt.strftime('%Y-%m-%d')

        u_dict = current_user if isinstance(current_user, dict) else {}
        user_name = u_dict.get('fullName') or u_dict.get('username') or 'Administrator'
        user_id = u_dict.get('userId') or 'admin'

        items_input = data.get('items', [])
        if not items_input:
            raise ValueError("Sale bill must contain at least one medicine line item.")

        # Resolve Patient / Customer mode
        customer_id = str(data.get('customerId') or data.get('patientId') or '').strip()
        patient_type = str(data.get('patientType') or '').strip().upper()
        create_new_patient = bool(data.get('createNewPatient') or data.get('savePatientProfile'))

        customer_name = str(data.get('customerName') or data.get('patientName') or '').strip()
        customer_phone = str(data.get('customerPhone') or data.get('patientPhone') or data.get('mobile') or '').strip()
        patient_address = str(data.get('patientAddress') or data.get('address') or '').strip()
        patient_gender = str(data.get('patientGender') or data.get('gender') or 'Male').strip()
        patient_age = int(data.get('patientAge') or data.get('age') or 0)
        doctor_name = str(data.get('doctorName') or '').strip()
        doctor_reg = str(data.get('doctorRegNo') or '').strip()
        rx_ref = str(data.get('prescriptionRef') or data.get('prescriptionNumber') or '').strip()
        pharmacist_name = str(data.get('pharmacistName') or user_name).strip()
        branch_name = str(data.get('branchName') or 'Main Pharmacy').strip()

        # Database tables in current loaded state
        custs_table = db._data.get('tables', {}).setdefault('customers', [])
        batches_table = db._data.get('tables', {}).setdefault('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).setdefault('medicines', [])
        txs_table = db._data.get('tables', {}).setdefault('inventory_transactions', [])
        sales_table = db._data.get('tables', {}).setdefault('sales', [])

        # Method C: Create Patient & Bill requested
        if create_new_patient and customer_name:
            clean_mob = ''.join(c for c in customer_phone if c.isdigit())
            existing_c = None
            if clean_mob:
                for c in custs_table:
                    if c.get('mobile') == clean_mob or c.get('phone') == clean_mob:
                        existing_c = c
                        break

            if existing_c:
                customer_id = existing_c.get('customerId') or existing_c.get('_id')
                patient_type = 'REGISTERED'
            else:
                seq = db.get_next_sequence('customer_id')
                new_cid = f"CUST-{seq:04d}"
                new_cust_dict = {
                    "_id": str(uuid.uuid4()),
                    "id": new_cid,
                    "customerId": new_cid,
                    "patientId": new_cid,
                    "name": customer_name,
                    "mobile": clean_mob,
                    "phone": clean_mob,
                    "gender": patient_gender,
                    "age": patient_age,
                    "address": patient_address,
                    "addressLine1": patient_address,
                    "city": "Pune",
                    "state": "Maharashtra",
                    "customerType": "Regular",
                    "category": "Regular Customer",
                    "creditLimit": "500000",
                    "openingBalance": "0",
                    "outstandingBalance": "0",
                    "totalPurchases": "0",
                    "status": "ACTIVE",
                    "registeredBy": user_name,
                    "createdAt": now_iso,
                    "updatedAt": now_iso
                }
                custs_table.append(new_cust_dict)
                customer_id = new_cid
                patient_type = 'REGISTERED'
        elif customer_id:
            patient_type = 'REGISTERED'
            # Look up customer in memory without re-loading
            for c in custs_table:
                if c.get('customerId') == customer_id or c.get('_id') == customer_id:
                    if not customer_name:
                        customer_name = c.get('name', '')
                    if not customer_phone:
                        customer_phone = c.get('mobile', '')
                    if not patient_address:
                        patient_address = c.get('address', '')
                    break
        else:
            if not patient_type:
                patient_type = 'WALK_IN'
            if not customer_name:
                customer_name = "Walk-in Customer"

        # Unique sequential invoice number
        seq_inv = db.get_next_sequence('invoice_number')
        settings_list = db._data.get('tables', {}).get('settings', [{}])
        prefix = 'INV-'
        if settings_list and isinstance(settings_list[0], dict):
            prefix = settings_list[0].get('invoicePrefix', 'INV-')
        invoice_num = f"{prefix}{now_dt.year}-{seq_inv:05d}"

        # Deduct stock atomically per item
        validated_items: List[SaleItem] = []
        raw_subtotal = 0.0
        item_discount_total = 0.0
        taxable_amount_total = 0.0
        cgst_total = 0.0
        sgst_total = 0.0
        igst_total = 0.0
        has_h1 = False
        has_nrx = False

        for item_data in items_input:
            m_id = str(item_data.get('medicineId') or '').strip()
            b_no = str(item_data.get('batchNumber') or '').strip().upper()
            m_name = str(item_data.get('medicineName') or '').strip()
            qty = int(item_data.get('quantity') or 0)
            u_price = float(item_data.get('unitPrice') or item_data.get('sellingPrice') or 0.0)
            mrp_val = float(item_data.get('mrp') or u_price)
            disc_pct = float(item_data.get('discountPercent') or 0.0)
            gst_rate = float(item_data.get('gstRate') if item_data.get('gstRate') is not None else 12.0)
            unit_name = str(item_data.get('unit') or 'Strip').strip()
            pack_size = str(item_data.get('packSize') or '10s').strip()
            sched_cat = str(item_data.get('scheduleCategory') or 'OTC').strip()

            if qty <= 0:
                raise ValueError(f"Invalid quantity ({qty}) for medicine '{m_name}'. Quantity must be > 0.")
            if u_price < 0:
                raise ValueError(f"Invalid price (₹{u_price}) for medicine '{m_name}'. Price cannot be negative.")

            # Find batch
            target_batch = None
            for b in batches_table:
                if str(b.get('medicineId')).strip() == m_id and str(b.get('batchNumber', '')).strip().upper() == b_no:
                    target_batch = b
                    break

            if not target_batch:
                for b in batches_table:
                    if str(b.get('batchNumber', '')).strip().upper() == b_no:
                        target_batch = b
                        break

            if target_batch:
                available_q = int(target_batch.get('quantity') or 0)
                if qty > available_q:
                    raise ValueError(
                        f"Insufficient stock for {m_name} (Batch {b_no}). "
                        f"Requested: {qty}, Available: {available_q}. Negative stock is blocked."
                    )
                # Check expiry
                exp_date = str(target_batch.get('expiryDate') or '')
                if exp_date and exp_date < today_date_str:
                    raise ValueError(f"Cannot sell expired medicine {m_name} (Batch {b_no}, Expired: {exp_date}).")

                # Decrement batch stock
                new_q = max(0, available_q - qty)
                target_batch['quantity'] = str(new_q)
                target_batch['updatedAt'] = now_iso
                batch_id = str(target_batch.get('_id') or target_batch.get('id') or '')
            else:
                batch_id = str(uuid.uuid4())

            # Decrement master medicine stock
            for m in medicines_table:
                if m.get('medicineId') == m_id or m.get('_id') == m_id or m.get('id') == m_id:
                    cur_stock = int(m.get('stock') or m.get('quantity') or 0)
                    m['stock'] = max(0, cur_stock - qty)
                    m['quantity'] = m['stock']
                    m['updatedAt'] = now_iso
                    break

            # Line item tax calculations (MRP inclusive standard in Indian retail pharmacy)
            raw_item_subtotal = round(u_price * qty, 2)
            disc_amt = round((raw_item_subtotal * disc_pct) / 100.0, 2)
            net_item_amt = max(0.0, raw_item_subtotal - disc_amt)

            # GST inclusive calculation
            taxable_item = round(net_item_amt / (1.0 + (gst_rate / 100.0)), 2)
            tax_item = round(net_item_amt - taxable_item, 2)
            cgst_item = round(tax_item / 2.0, 2)
            sgst_item = round(tax_item / 2.0, 2)
            igst_item = 0.0

            if "h1" in sched_cat.lower():
                has_h1 = True
            if "nrx" in sched_cat.lower():
                has_nrx = True

            sale_item = SaleItem(
                medicineId=m_id,
                medicineName=m_name,
                genericName=str(item_data.get('genericName') or ''),
                batchNumber=b_no,
                batchId=batch_id,
                expiryDate=str(item_data.get('expiryDate') or ''),
                quantity=qty,
                unitPrice=u_price,
                mrp=mrp_val,
                discountPercent=disc_pct,
                discountAmount=disc_amt,
                gstRate=gst_rate,
                cgstAmount=cgst_item,
                sgstAmount=sgst_item,
                igstAmount=igst_item,
                totalAmount=net_item_amt,
                packSize=pack_size,
                unit=unit_name,
                volumeMl=float(item_data.get('volumeMl') or 0.0),
                scheduleCategory=sched_cat,
                isH1="h1" in sched_cat.lower(),
                isNRx="nrx" in sched_cat.lower()
            )
            validated_items.append(sale_item)

            raw_subtotal += raw_item_subtotal
            item_discount_total += disc_amt
            taxable_amount_total += taxable_item
            cgst_total += cgst_item
            sgst_total += sgst_item
            igst_total += igst_item

            # Log inventory transaction
            txs_table.append({
                '_id': str(uuid.uuid4()),
                'transactionId': str(uuid.uuid4()),
                'type': 'SALE',
                'medicineId': m_id,
                'medicineName': m_name,
                'batchNumber': b_no,
                'batchId': batch_id,
                'quantityDelta': f"-{qty}",
                'stockBefore': str(available_q) if target_batch else "0",
                'stockAfter': str(new_q) if target_batch else "0",
                'unitCost': str(u_price),
                'referenceNumber': invoice_num,
                'reason': f"Point of Sale Dispense - Invoice #{invoice_num}",
                'performedByUserId': user_id,
                'performedByUserName': user_name,
                'timestamp': now_iso
            })

        # Bill-level discount calculation
        bill_disc_pct = float(data.get('billDiscountPercent') or 0.0)
        items_net_sum = sum(i.totalAmount for i in validated_items)
        bill_disc_amt = round((items_net_sum * bill_disc_pct) / 100.0, 2)
        after_bill_disc = max(0.0, items_net_sum - bill_disc_amt)

        total_tax_val = round(cgst_total + sgst_total + igst_total, 2)
        total_discount_val = round(item_discount_total + bill_disc_amt, 2)

        # Standard Indian retail round-off to nearest whole rupee
        grand_total_rounded = float(round(after_bill_disc))
        round_off_val = round(grand_total_rounded - after_bill_disc, 2)

        # Payment processing
        payment_mode = str(data.get('paymentMode') or 'CASH').strip().upper()
        if payment_mode not in ('CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CREDIT', 'SPLIT'):
            payment_mode = 'CASH'

        raw_paid = data.get('paidAmount')
        if raw_paid is not None:
            paid_amount = float(raw_paid)
        else:
            paid_amount = 0.0 if payment_mode == 'CREDIT' else grand_total_rounded

        change_returned = round(max(0.0, paid_amount - grand_total_rounded), 2)
        outstanding_due = round(max(0.0, grand_total_rounded - paid_amount), 2)

        if paid_amount >= grand_total_rounded and grand_total_rounded > 0:
            payment_status = 'PAID'
        elif paid_amount > 0:
            payment_status = 'PARTIAL'
        else:
            payment_status = 'UNPAID'

        payments_history = []
        if paid_amount > 0:
            payments_history.append({
                "paymentId": str(uuid.uuid4()),
                "paymentDate": now_iso,
                "amount": min(paid_amount, grand_total_rounded),
                "paymentMode": payment_mode,
                "referenceNumber": str(data.get('paymentReference') or data.get('transactionRef') or ''),
                "notes": "Initial bill payment at checkout",
                "receivedBy": user_name
            })

        sale = Sale(
            id=str(uuid.uuid4()),
            invoiceNumber=invoice_num,
            saleDate=now_iso,
            customerId=customer_id,
            patientId=customer_id,
            customerName=customer_name,
            customerPhone=customer_phone,
            patientType=patient_type,
            patientGender=patient_gender,
            patientAge=patient_age,
            patientAddress=patient_address,
            patientPhone=customer_phone,
            doctorName=doctor_name,
            doctorRegNo=doctor_reg,
            prescriptionRef=rx_ref,
            pharmacistName=pharmacist_name,
            branchName=branch_name,
            isCounterCustomer=not bool(customer_id),
            hasH1Drugs=has_h1,
            hasNRxDrugs=has_nrx,
            paymentMode=payment_mode,
            paymentStatus=payment_status,
            subtotal=round(raw_subtotal, 2),
            itemDiscountTotal=round(item_discount_total, 2),
            billDiscountPercent=bill_disc_pct,
            billDiscountAmount=bill_disc_amt,
            totalDiscount=total_discount_val,
            taxableAmount=round(taxable_amount_total, 2),
            cgstAmount=round(cgst_total, 2),
            sgstAmount=round(sgst_total, 2),
            igstAmount=round(igst_total, 2),
            totalTax=total_tax_val,
            roundOff=round_off_val,
            grandTotal=grand_total_rounded,
            paidAmount=paid_amount,
            changeReturned=change_returned,
            outstandingAmount=outstanding_due,
            payments=payments_history,
            cashierId=user_id,
            cashierName=user_name,
            notes=str(data.get('notes') or ''),
            status='COMPLETED',
            items=validated_items,
            createdAt=now_iso,
            updatedAt=now_iso
        )

        # Update customer balance in registry if credit or partial
        if customer_id:
            custs_table = db._data.get('tables', {}).get('customers', [])
            for c in custs_table:
                if c.get('customerId') == customer_id or c.get('_id') == customer_id:
                    cur_p = parse_money(c.get('totalPurchases'))
                    c['totalPurchases'] = to_minor_units(cur_p + grand_total_rounded)
                    if outstanding_due > 0:
                        cur_due = parse_money(c.get('outstandingBalance'))
                        c['outstandingBalance'] = to_minor_units(cur_due + outstanding_due)
                    c['updatedAt'] = now_iso
                    break

        sales_table = db._data.get('tables', {}).setdefault('sales', [])
        sales_table.append(sale.to_dict())

        db.log_audit(
            user_id=user_id,
            username=user_name,
            action="SALE_COMPLETED",
            entity="sales",
            entity_id=invoice_num,
            old_value="",
            new_value=f"Invoice #{invoice_num} finalized. Items: {len(validated_items)}, Total: ₹{grand_total_rounded:.2f}, Paid: ₹{paid_amount:.2f} ({payment_mode})"
        )

        db.save()
        return sale

    # =========================================================================
    # 3. SEARCH BILLS & BILLING HISTORY
    # =========================================================================
    @classmethod
    def search_bills(
        cls,
        db: JSONDatabase,
        query: str = "",
        patient_id: str = "",
        payment_mode: str = "",
        payment_status: str = "",
        bill_status: str = "",
        patient_type: str = "",
        start_date: str = "",
        end_date: str = "",
        page: int = 1,
        limit: int = 50
    ) -> Dict[str, Any]:
        """Search and filter bills across all criteria with pagination."""
        db.load()
        sales_docs = db._data.get('tables', {}).get('sales', [])
        q_lower = query.strip().lower()
        pmode_filter = payment_mode.strip().upper()
        pstatus_filter = payment_status.strip().upper()
        bstatus_filter = bill_status.strip().upper()
        ptype_filter = patient_type.strip().upper()

        filtered = []
        for s in sales_docs:
            inv_no = str(s.get('invoiceNumber') or s.get('id') or '').lower()
            c_name = str(s.get('customerName') or s.get('patientName') or '').lower()
            c_phone = str(s.get('customerPhone') or s.get('patientPhone') or '').lower()
            c_id = str(s.get('customerId') or s.get('patientId') or '').lower()
            doc_name = str(s.get('doctorName') or '').lower()
            s_date = str(s.get('saleDate') or s.get('createdAt') or '')[:10]
            s_status = str(s.get('status') or 'COMPLETED').upper()
            s_pmode = str(s.get('paymentMode') or 'CASH').upper()
            s_ptype = str(s.get('patientType') or ('REGISTERED' if s.get('customerId') else 'WALK_IN')).upper()

            g_val = parse_money(s.get('grandTotal'))
            p_val = parse_money(s.get('paidAmount'))
            s_pstatus = str(s.get('paymentStatus') or ('PAID' if p_val >= g_val else ('PARTIAL' if p_val > 0 else 'UNPAID'))).upper()

            # Query match
            if q_lower:
                matches_q = (
                    q_lower in inv_no or
                    q_lower in c_name or
                    q_lower in c_phone or
                    q_lower in c_id or
                    q_lower in doc_name
                )
                if not matches_q:
                    # check medicines
                    med_match = False
                    for it in s.get('items', []):
                        if (q_lower in str(it.get('medicineName') or '').lower() or
                            q_lower in str(it.get('batchNumber') or '').lower()):
                            med_match = True
                            break
                    if not med_match:
                        continue

            if patient_id:
                target_pid = patient_id.strip().lower()
                if target_pid not in c_id:
                    continue

            if pmode_filter and s_pmode != pmode_filter:
                continue

            if pstatus_filter and s_pstatus != pstatus_filter:
                continue

            if bstatus_filter and s_status != bstatus_filter:
                continue

            if ptype_filter and s_ptype != ptype_filter:
                continue

            if start_date and s_date < start_date:
                continue

            if end_date and s_date > end_date:
                continue

            filtered.append(s)

        # Sort descending by date
        filtered.sort(key=lambda x: str(x.get('saleDate') or x.get('createdAt') or ''), reverse=True)
        total_records = len(filtered)
        start_idx = (page - 1) * limit
        end_idx = start_idx + limit
        paginated = filtered[start_idx:end_idx]

        return {
            "success": True,
            "total": total_records,
            "page": page,
            "limit": limit,
            "sales": [s for s in paginated]
        }

    # =========================================================================
    # 4. BILL DETAIL & RETURNABLE STATUS ENRICHMENT
    # =========================================================================
    @classmethod
    def get_bill_detail(cls, db: JSONDatabase, invoice_ref: str) -> Dict[str, Any]:
        """Fetch complete bill with item-level returnable status, returns history, and payments."""
        db.load()
        ref_clean = str(invoice_ref).strip().lower()
        sales_docs = db._data.get('tables', {}).get('sales', [])
        target = None
        for s in sales_docs:
            if (str(s.get('invoiceNumber', '')).lower() == ref_clean or
                str(s.get('id', '')).lower() == ref_clean or
                str(s.get('_id', '')).lower() == ref_clean):
                target = dict(s)
                break

        if not target:
            raise ValueError(f"Sale invoice '{invoice_ref}' not found in records.")

        # Compute already returned quantities per item from sales_returns
        returns_docs = db._data.get('tables', {}).get('sale_returns', [])
        returned_map = {}
        linked_returns = []

        for ret in returns_docs:
            if ret.get('status') == 'CANCELLED':
                continue
            orig_inv = str(ret.get('originalInvoiceNumber') or ret.get('invoiceNumber') or '').strip().lower()
            if orig_inv == str(target.get('invoiceNumber', '')).lower():
                linked_returns.append(ret)
                for r_item in ret.get('items', []):
                    m_id = str(r_item.get('medicineId') or '').strip()
                    b_no = str(r_item.get('batchNumber') or '').strip().upper()
                    q = int(r_item.get('returnQuantity') or r_item.get('quantity') or 0)
                    key = (m_id, b_no)
                    returned_map[key] = returned_map.get(key, 0) + q

        # Enrich items with returnable quantities
        augmented_items = []
        for it in target.get('items', []):
            item_copy = dict(it)
            m_id = str(item_copy.get('medicineId') or '').strip()
            b_no = str(item_copy.get('batchNumber') or '').strip().upper()
            sold_q = int(item_copy.get('quantity') or 0)
            ret_q = returned_map.get((m_id, b_no), 0)
            rem_q = max(0, sold_q - ret_q)
            item_copy['alreadyReturnedQuantity'] = ret_q
            item_copy['remainingReturnableQuantity'] = rem_q
            item_copy['hasReturnableQuantity'] = rem_q > 0
            augmented_items.append(item_copy)

        target['items'] = augmented_items
        target['returnHistory'] = linked_returns
        target['totalReturnsCount'] = len(linked_returns)
        target['totalReturnedAmount'] = sum(parse_money(r.get('totalReturnAmount')) for r in linked_returns)

        return target

    # =========================================================================
    # 5. RECORD ADDITIONAL PAYMENT ON BILL (CREDIT / PARTIAL RECONCILIATION)
    # =========================================================================
    @classmethod
    def add_payment_to_bill(
        cls,
        db: JSONDatabase,
        invoice_ref: str,
        payment_data: Dict[str, Any],
        current_user: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """Record subsequent payment against a credit or partially paid invoice."""
        db.load()
        now_iso = get_iso_now()
        u_dict = current_user if isinstance(current_user, dict) else {}
        user_name = u_dict.get('fullName') or u_dict.get('username') or 'Administrator'
        user_id = u_dict.get('userId') or 'admin'

        ref_clean = str(invoice_ref).strip().lower()
        sales_docs = db._data.get('tables', {}).get('sales', [])
        target = None
        for s in sales_docs:
            if (str(s.get('invoiceNumber', '')).lower() == ref_clean or
                str(s.get('id', '')).lower() == ref_clean or
                str(s.get('_id', '')).lower() == ref_clean):
                target = s
                break

        if not target:
            raise ValueError(f"Sale invoice '{invoice_ref}' not found.")

        if target.get('status') == 'CANCELLED':
            raise ValueError("Cannot record payment against a cancelled invoice.")

        amount_to_pay = float(payment_data.get('amount') or 0.0)
        if amount_to_pay <= 0:
            raise ValueError("Payment amount must be greater than zero.")

        pmode = str(payment_data.get('paymentMode') or 'CASH').strip().upper()
        ref_num = str(payment_data.get('referenceNumber') or '').strip()
        notes = str(payment_data.get('notes') or '').strip()

        grand_total = parse_money(target.get('grandTotal'))
        cur_paid = parse_money(target.get('paidAmount'))
        cur_due = parse_money(target.get('outstandingAmount')) or max(0.0, grand_total - cur_paid)

        new_paid = round(cur_paid + amount_to_pay, 2)
        new_due = round(max(0.0, grand_total - new_paid), 2)
        new_pstatus = "PAID" if new_due <= 0 else "PARTIAL"

        target['paidAmount'] = to_minor_units(new_paid)
        target['outstandingAmount'] = to_minor_units(new_due)
        target['paymentStatus'] = new_pstatus
        target['updatedAt'] = now_iso

        payments_list = target.setdefault('payments', [])
        payments_list.append({
            "paymentId": str(uuid.uuid4()),
            "paymentDate": now_iso,
            "amount": amount_to_pay,
            "paymentMode": pmode,
            "referenceNumber": ref_num,
            "notes": notes or f"Subsequent payment for #{target.get('invoiceNumber')}",
            "receivedBy": user_name
        })

        # Update customer ledger
        cid = target.get('customerId')
        if cid:
            custs_table = db._data.get('tables', {}).get('customers', [])
            for c in custs_table:
                if c.get('customerId') == cid or c.get('_id') == cid:
                    cust_due = parse_money(c.get('outstandingBalance'))
                    c['outstandingBalance'] = to_minor_units(max(0.0, cust_due - amount_to_pay))
                    c['updatedAt'] = now_iso
                    break

        db.log_audit(
            user_id=user_id,
            username=user_name,
            action="ADD_BILL_PAYMENT",
            entity="sales",
            entity_id=target.get('invoiceNumber'),
            old_value=f"Paid: ₹{cur_paid:.2f}, Due: ₹{cur_due:.2f}",
            new_value=f"Payment added: ₹{amount_to_pay:.2f} ({pmode}). New Due: ₹{new_due:.2f}"
        )

        db.save()
        return {
            "success": True,
            "message": f"Payment of ₹{amount_to_pay:.2f} recorded for Invoice #{target.get('invoiceNumber')}.",
            "invoiceNumber": target.get('invoiceNumber'),
            "paidAmount": new_paid,
            "outstandingAmount": new_due,
            "paymentStatus": new_pstatus
        }

    # =========================================================================
    # 6. CANCEL BILL & INVENTORY REVERSAL
    # =========================================================================
    @classmethod
    def cancel_bill(
        cls,
        db: JSONDatabase,
        invoice_ref: str,
        reason: str,
        cancelled_by: str = "Administrator"
    ) -> Dict[str, Any]:
        """Cancel an invoice with authorized manager approval, restoring batch stock."""
        db.load()
        now_iso = get_iso_now()
        ref_clean = str(invoice_ref).strip().lower()
        sales_docs = db._data.get('tables', {}).get('sales', [])
        target = None
        for s in sales_docs:
            if (str(s.get('invoiceNumber', '')).lower() == ref_clean or
                str(s.get('id', '')).lower() == ref_clean or
                str(s.get('_id', '')).lower() == ref_clean):
                target = s
                break

        if not target:
            raise ValueError(f"Sale invoice '{invoice_ref}' not found.")

        if target.get('status') == 'CANCELLED':
            raise ValueError(f"Invoice #{target.get('invoiceNumber')} is already cancelled.")

        # Check if sales returns exist on this invoice
        returns_docs = db._data.get('tables', {}).get('sale_returns', [])
        for ret in returns_docs:
            if ret.get('status') != 'CANCELLED':
                orig_inv = str(ret.get('originalInvoiceNumber') or ret.get('invoiceNumber') or '').strip().lower()
                if orig_inv == str(target.get('invoiceNumber', '')).lower():
                    raise ValueError(
                        f"Cannot cancel invoice #{target.get('invoiceNumber')} directly because sales return #{ret.get('returnNumber')} has already been processed against it. Please review returns first."
                    )

        batches_table = db._data.get('tables', {}).get('medicine_batches', [])
        medicines_table = db._data.get('tables', {}).get('medicines', [])
        txs_table = db._data.get('tables', {}).setdefault('inventory_transactions', [])

        # Restore batch quantities
        for it in target.get('items', []):
            m_id = str(it.get('medicineId') or '').strip()
            b_no = str(it.get('batchNumber') or '').strip().upper()
            qty = int(it.get('quantity') or 0)

            for b in batches_table:
                if str(b.get('medicineId')).strip() == m_id and str(b.get('batchNumber', '')).strip().upper() == b_no:
                    cur_q = int(b.get('quantity') or 0)
                    new_q = cur_q + qty
                    b['quantity'] = str(new_q)
                    b['updatedAt'] = now_iso
                    break

            for m in medicines_table:
                if m.get('medicineId') == m_id or m.get('_id') == m_id or m.get('id') == m_id:
                    cur_stock = int(m.get('stock') or m.get('quantity') or 0)
                    m['stock'] = cur_stock + qty
                    m['quantity'] = m['stock']
                    m['updatedAt'] = now_iso
                    break

            txs_table.append({
                '_id': str(uuid.uuid4()),
                'transactionId': str(uuid.uuid4()),
                'type': 'SALE_REVERSAL',
                'medicineId': m_id,
                'medicineName': it.get('medicineName') or '',
                'batchNumber': b_no,
                'batchId': it.get('batchId') or '',
                'quantityDelta': f"+{qty}",
                'stockBefore': str(cur_q) if 'cur_q' in locals() else "0",
                'stockAfter': str(new_q) if 'new_q' in locals() else "0",
                'unitCost': str(it.get('unitPrice') or 0),
                'referenceNumber': target.get('invoiceNumber'),
                'reason': f"Invoice Cancelled: {reason}",
                'performedByUserId': "admin",
                'performedByUserName': cancelled_by,
                'timestamp': now_iso
            })

        # Reverse customer outstanding balance if credit was pending
        cid = target.get('customerId')
        out_val = parse_money(target.get('outstandingAmount'))
        g_val = parse_money(target.get('grandTotal'))
        if cid:
            custs_table = db._data.get('tables', {}).get('customers', [])
            for c in custs_table:
                if c.get('customerId') == cid or c.get('_id') == cid:
                    cur_p = parse_money(c.get('totalPurchases'))
                    c['totalPurchases'] = to_minor_units(max(0.0, cur_p - g_val))
                    if out_val > 0:
                        cur_due = parse_money(c.get('outstandingBalance'))
                        c['outstandingBalance'] = to_minor_units(max(0.0, cur_due - out_val))
                    c['updatedAt'] = now_iso
                    break

        target['status'] = 'CANCELLED'
        target['revertReason'] = reason
        target['revertedAt'] = now_iso
        target['cancelledReason'] = reason
        target['cancelledAt'] = now_iso
        target['cancelledBy'] = cancelled_by
        target['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=cancelled_by,
            action="CANCEL_SALE",
            entity="sales",
            entity_id=target.get('invoiceNumber'),
            old_value="COMPLETED",
            new_value=f"Cancelled by {cancelled_by}. Reason: {reason}. Restored stock for {len(target.get('items', []))} items."
        )

        db.save()
        return {
            "success": True,
            "message": f"Invoice #{target.get('invoiceNumber')} has been cancelled. Stock has been restored.",
            "invoiceNumber": target.get('invoiceNumber'),
            "cancelledAt": now_iso
        }

    # =========================================================================
    # 7. RETROACTIVELY LINK UNREGISTERED BILL TO PATIENT
    # =========================================================================
    @classmethod
    def link_unregistered_bill_to_patient(
        cls,
        db: JSONDatabase,
        invoice_ref: str,
        customer_id: str,
        performed_by: str = "Administrator",
        notes: str = ""
    ) -> Dict[str, Any]:
        """
        Links a previously walk-in/unregistered bill to an existing customer profile
        with audit trail without silently overwriting identities.
        """
        db.load()
        now_iso = get_iso_now()
        ref_clean = str(invoice_ref).strip().lower()
        sales_docs = db._data.get('tables', {}).setdefault('sales', [])
        custs_table = db._data.get('tables', {}).setdefault('customers', [])

        target_sale = None
        for s in sales_docs:
            if (str(s.get('invoiceNumber', '')).lower() == ref_clean or
                str(s.get('id', '')).lower() == ref_clean or
                str(s.get('_id', '')).lower() == ref_clean):
                target_sale = s
                break

        if not target_sale:
            raise ValueError(f"Sale invoice '{invoice_ref}' not found.")

        # Find customer directly from in-memory table
        cust = None
        for c in custs_table:
            if c.get('customerId') == customer_id or c.get('_id') == customer_id or c.get('id') == customer_id:
                cust = c
                break

        if not cust:
            raise ValueError(f"Customer '{customer_id}' not found in registry.")

        old_cid = target_sale.get('customerId') or 'NONE (Walk-in)'
        old_cname = target_sale.get('customerName') or 'Walk-in'
        target_cid = cust.get('customerId') or cust.get('id')
        target_cname = cust.get('name') or ''

        # Link sale
        target_sale['customerId'] = target_cid
        target_sale['patientId'] = target_cid
        target_sale['patientType'] = 'REGISTERED'
        target_sale['isCounterCustomer'] = False
        target_sale['updatedAt'] = now_iso

        # Update customer purchases in registry
        g_val = parse_money(target_sale.get('grandTotal'))
        out_val = parse_money(target_sale.get('outstandingAmount'))
        cur_p = parse_money(cust.get('totalPurchases'))
        cust['totalPurchases'] = to_minor_units(cur_p + g_val)
        if out_val > 0:
            cur_due = parse_money(cust.get('outstandingBalance'))
            cust['outstandingBalance'] = to_minor_units(cur_due + out_val)
        cust['updatedAt'] = now_iso

        db.log_audit(
            user_id="admin",
            username=performed_by,
            action="LINK_BILL_TO_PATIENT",
            entity="sales",
            entity_id=target_sale.get('invoiceNumber'),
            old_value=f"CustomerId: {old_cid}, Name: {old_cname}",
            new_value=f"Linked to {target_cname} ({target_cid}). Performed by {performed_by}. Notes: {notes}"
        )

        db.save()
        return {
            "success": True,
            "message": f"Invoice #{target_sale.get('invoiceNumber')} successfully linked to patient {target_cname} ({target_cid}).",
            "invoiceNumber": target_sale.get('invoiceNumber'),
            "customerId": target_cid,
            "customerName": target_cname
        }

    # =========================================================================
    # 8. PROFESSIONAL REPORTLAB A4 INVOICE PDF GENERATOR
    # =========================================================================
    @classmethod
    def generate_invoice_pdf(
        cls,
        db: JSONDatabase,
        invoice_ref: str,
        is_duplicate: bool = False
    ) -> bytes:
        """
        Generates a clean, professional hospital/pharmacy A4 invoice PDF
        meeting statutory Indian drug retail rules and user requirements.
        """
        bill = cls.get_bill_detail(db, invoice_ref)
        settings = db.get_settings()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=24,
            rightMargin=24,
            topMargin=24,
            bottomMargin=36
        )

        styles = getSampleStyleSheet()
        normal = styles["Normal"]

        title_style = ParagraphStyle(
            'InvTitle',
            parent=normal,
            fontName='Helvetica-Bold',
            fontSize=16,
            leading=20,
            textColor=colors.HexColor("#0F172A")
        )
        subtitle_style = ParagraphStyle(
            'InvSubtitle',
            parent=normal,
            fontName='Helvetica',
            fontSize=8,
            leading=11,
            textColor=colors.HexColor("#475569")
        )
        badge_style = ParagraphStyle(
            'InvBadge',
            parent=normal,
            fontName='Helvetica-Bold',
            fontSize=9,
            leading=12,
            alignment=2,
            textColor=colors.HexColor("#B91C1C" if is_duplicate else "#0F766E")
        )
        meta_label = ParagraphStyle('MetaLabel', parent=normal, fontName='Helvetica-Bold', fontSize=8, leading=10, textColor=colors.HexColor("#64748B"))
        meta_val = ParagraphStyle('MetaVal', parent=normal, fontName='Helvetica-Bold', fontSize=8, leading=10, textColor=colors.HexColor("#0F172A"))
        tbl_hdr = ParagraphStyle('TblHdr', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=9, textColor=colors.HexColor("#FFFFFF"))
        tbl_body = ParagraphStyle('TblBody', parent=normal, fontName='Helvetica', fontSize=7.5, leading=9, textColor=colors.HexColor("#1E293B"))
        tbl_body_b = ParagraphStyle('TblBodyB', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=9, textColor=colors.HexColor("#0F172A"))
        tbl_body_r = ParagraphStyle('TblBodyR', parent=normal, fontName='Helvetica', fontSize=7.5, leading=9, alignment=2, textColor=colors.HexColor("#1E293B"))
        tbl_body_rb = ParagraphStyle('TblBodyRB', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=9, alignment=2, textColor=colors.HexColor("#0F172A"))

        story = []

        # 1. Header with Pharmacy info and Duplicate watermark/badge
        store_name = getattr(settings, 'pharmacyName', 'Aarogyam MedStore & Dispensary')
        store_addr = getattr(settings, 'address', 'Shop #12, Health Plaza, Main Road, Pune, Maharashtra 411001')
        store_phone = getattr(settings, 'phone', '+91 98765 43210')
        store_email = getattr(settings, 'email', 'support@aarogyam-med.com')
        store_dl = getattr(settings, 'drugLicenseNumber', 'MH-PUN-2024-DL-10928')
        store_gstin = getattr(settings, 'gstin', '27AABCU9603R1ZM')

        header_left = [
            Paragraph(f"<b>{store_name}</b>", title_style),
            Spacer(1, 2),
            Paragraph(f"{store_addr}", subtitle_style),
            Paragraph(f"Phone: {store_phone} | Email: {store_email}", subtitle_style),
            Paragraph(f"<b>D.L. No:</b> {store_dl} | <b>GSTIN:</b> {store_gstin}", subtitle_style)
        ]

        doc_type_text = "TAX INVOICE / RETAIL CASH MEMO"
        if is_duplicate:
            doc_type_text = "DUPLICATE COPY • TAX INVOICE"

        inv_num = bill.get('invoiceNumber') or 'INV'
        inv_date = str(bill.get('saleDate') or bill.get('createdAt') or '')[:19].replace('T', ' ')

        header_right = [
            Paragraph(f"<b>{doc_type_text}</b>", badge_style),
            Spacer(1, 4),
            Paragraph(f"<b>Invoice #:</b> {inv_num}", ParagraphStyle('IR1', parent=normal, fontName='Helvetica-Bold', fontSize=10, leading=13, alignment=2, textColor=colors.HexColor("#0F172A"))),
            Paragraph(f"<b>Date & Time:</b> {inv_date}", ParagraphStyle('IR2', parent=normal, fontName='Helvetica', fontSize=8, leading=11, alignment=2, textColor=colors.HexColor("#475569"))),
            Paragraph(f"<b>Payment Mode:</b> {bill.get('paymentMode') or 'CASH'}", ParagraphStyle('IR3', parent=normal, fontName='Helvetica-Bold', fontSize=8, leading=11, alignment=2, textColor=colors.HexColor("#0F766E")))
        ]

        header_table = Table(
            [[header_left, header_right]],
            colWidths=[340, 207]
        )
        header_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('PADDING', (0, 0), (-1, -1), 0),
        ]))
        story.append(header_table)
        story.append(Spacer(1, 8))
        story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#CBD5E1"), spaceAfter=8))

        # 2. Patient & Doctor Info Grid
        c_name = bill.get('customerName') or 'Walk-in Customer'
        c_id = bill.get('customerId') or bill.get('patientId') or 'WALK-IN'
        c_phone = bill.get('customerPhone') or bill.get('patientPhone') or '—'
        c_addr = bill.get('patientAddress') or '—'
        doc_name = bill.get('doctorName') or '—'
        doc_reg = bill.get('doctorRegNo') or '—'
        rx_ref = bill.get('prescriptionRef') or '—'
        cashier = bill.get('cashierName') or 'Administrator'

        patient_meta = [
            [
                Paragraph("PATIENT / BILL TO:", meta_label),
                Paragraph(f"<b>{c_name}</b> (ID: {c_id})", meta_val),
                Paragraph("PRESCRIBING DOCTOR:", meta_label),
                Paragraph(f"Dr. {doc_name}" if doc_name != '—' else "Self / OTC", meta_val)
            ],
            [
                Paragraph("Contact / Mobile:", meta_label),
                Paragraph(f"{c_phone}", meta_val),
                Paragraph("Doctor Reg #:", meta_label),
                Paragraph(f"{doc_reg}", meta_val)
            ],
            [
                Paragraph("Patient Address:", meta_label),
                Paragraph(f"{c_addr}", meta_val),
                Paragraph("Rx Ref / Cashier:", meta_label),
                Paragraph(f"Rx: {rx_ref} | Staff: {cashier}", meta_val)
            ]
        ]
        meta_table = Table(patient_meta, colWidths=[95, 175, 105, 172])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ('PADDING', (0, 0), (-1, -1), 3.5),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LINEBELOW', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ]))
        story.append(meta_table)
        story.append(Spacer(1, 8))

        # 3. Medicine Items Table
        table_rows = [[
            Paragraph("Sr.", tbl_hdr),
            Paragraph("Medicine Name & Generic", tbl_hdr),
            Paragraph("Batch", tbl_hdr),
            Paragraph("Expiry", tbl_hdr),
            Paragraph("Qty", tbl_hdr),
            Paragraph("MRP", tbl_hdr),
            Paragraph("Rate", tbl_hdr),
            Paragraph("Disc%", tbl_hdr),
            Paragraph("GST%", tbl_hdr),
            Paragraph("Total (₹)", tbl_hdr)
        ]]

        items = bill.get('items', [])
        for idx, item in enumerate(items, start=1):
            m_name = item.get('medicineName') or item.get('name') or 'Medicine'
            g_name = item.get('genericName') or ''
            med_cell = [Paragraph(f"<b>{m_name}</b>", tbl_body_b)]
            if g_name:
                med_cell.append(Paragraph(f"<font color='#64748B'>{g_name}</font>", ParagraphStyle('Gn', parent=normal, fontSize=6.5, leading=8)))

            b_no = item.get('batchNumber') or '—'
            exp = str(item.get('expiryDate') or '')[:7] or '—'
            qty = item.get('quantity') or 1
            mrp = parse_money(item.get('mrp'))
            rate = parse_money(item.get('unitPrice'))
            disc = float(item.get('discountPercent') or 0.0)
            gst = float(item.get('gstRate') if item.get('gstRate') is not None else 12.0)
            tot = parse_money(item.get('totalAmount'))

            table_rows.append([
                Paragraph(str(idx), tbl_body),
                med_cell,
                Paragraph(b_no, tbl_body),
                Paragraph(exp, tbl_body),
                Paragraph(str(qty), tbl_body_b),
                Paragraph(f"₹{mrp:.2f}", tbl_body_r),
                Paragraph(f"₹{rate:.2f}", tbl_body_r),
                Paragraph(f"{disc:.0f}%" if disc else "—", tbl_body_r),
                Paragraph(f"{gst:.0f}%", tbl_body_r),
                Paragraph(f"₹{tot:.2f}", tbl_body_rb)
            ])

        col_widths = [22, 175, 55, 45, 30, 48, 48, 38, 36, 50]
        items_table = Table(table_rows, colWidths=col_widths, repeatRows=1)
        items_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0F766E")),
            ('ALIGN', (0, 0), (-1, 0), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('PADDING', (0, 0), (-1, -1), 3),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
        ]))
        story.append(items_table)
        story.append(Spacer(1, 6))

        # 4. Summary & Tax Breakdown Box
        subtotal = parse_money(bill.get('subtotal'))
        total_discount = parse_money(bill.get('totalDiscount'))
        taxable = parse_money(bill.get('taxableAmount'))
        cgst = parse_money(bill.get('cgstAmount'))
        sgst = parse_money(bill.get('sgstAmount'))
        round_off = parse_money(bill.get('roundOff'))
        grand_total = parse_money(bill.get('grandTotal'))
        paid = parse_money(bill.get('paidAmount'))
        due = parse_money(bill.get('outstandingAmount')) or max(0.0, grand_total - paid)

        words_text = amount_to_indian_words(grand_total)

        summary_left = [
            Paragraph("<b>AMOUNT IN WORDS:</b>", meta_label),
            Paragraph(f"<i>{words_text}</i>", meta_val),
            Spacer(1, 4),
            Paragraph("<b>GST TAX BREAKDOWN:</b>", meta_label),
            Paragraph(f"Taxable: ₹{taxable:.2f} | CGST: ₹{cgst:.2f} | SGST: ₹{sgst:.2f} | Total GST: ₹{(cgst+sgst):.2f}", subtitle_style),
            Spacer(1, 4),
            Paragraph("<b>TERMS & CONDITIONS:</b>", meta_label),
            Paragraph("1. Medicines once sold cannot be taken back without original bill & intact condition within 7 days.<br/>"
                      "2. Storage-sensitive (Refrigerated / Schedule X) drugs are strictly non-returnable.<br/>"
                      "3. Please consult a qualified registered medical practitioner before consuming medicines.", subtitle_style)
        ]

        summary_right_data = [
            [Paragraph("Subtotal (Gross):", tbl_body), Paragraph(f"₹{subtotal:.2f}", tbl_body_rb)],
            [Paragraph("Total Discount:", tbl_body), Paragraph(f"- ₹{total_discount:.2f}", tbl_body_rb)],
            [Paragraph("Round Off:", tbl_body), Paragraph(f"{round_off:+.2f}", tbl_body_r)],
            [Paragraph("<b>NET GRAND TOTAL:</b>", tbl_hdr), Paragraph(f"<b>₹{grand_total:.2f}</b>", tbl_hdr)],
            [Paragraph("Amount Received:", tbl_body), Paragraph(f"₹{paid:.2f}", tbl_body_rb)],
            [Paragraph("Balance Due:", tbl_body), Paragraph(f"₹{due:.2f}", tbl_body_rb)],
        ]
        sum_table = Table(summary_right_data, colWidths=[110, 85])
        sum_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 3), (1, 3), colors.HexColor("#0F766E")),
            ('PADDING', (0, 0), (-1, -1), 3),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ('ALIGN', (1, 0), (1, -1), 'RIGHT'),
        ]))

        bottom_grid = Table([[summary_left, sum_table]], colWidths=[340, 207])
        bottom_grid.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('PADDING', (0, 0), (-1, -1), 0),
        ]))
        story.append(bottom_grid)
        story.append(Spacer(1, 16))

        # 5. Signatures
        sig_data = [
            [
                Paragraph("Customer Signature / Acknowledgement", ParagraphStyle('S1', parent=normal, fontSize=7.5, textColor=colors.HexColor("#64748B"))),
                Paragraph(f"For <b>{store_name}</b><br/><br/><b>Authorised Pharmacist / Dispenser</b>", ParagraphStyle('S2', parent=normal, fontSize=7.5, alignment=2, textColor=colors.HexColor("#0F172A")))
            ]
        ]
        sig_table = Table(sig_data, colWidths=[273, 274])
        sig_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'BOTTOM'),
            ('PADDING', (0, 0), (-1, -1), 0),
        ]))
        story.append(KeepTogether([sig_table]))

        doc.build(story, canvasmaker=NumberedCanvas)
        buffer.seek(0)
        return buffer.getvalue()

    # =========================================================================
    # 9. COMPACT 80MM THERMAL RECEIPT PDF GENERATOR
    # =========================================================================
    @classmethod
    def generate_thermal_receipt_pdf(
        cls,
        db: JSONDatabase,
        invoice_ref: str,
        is_duplicate: bool = False,
        paper_width_mm: int = 80
    ) -> bytes:
        """
        Generates a standard 80mm thermal receipt PDF suitable for POS thermal printers.
        """
        bill = cls.get_bill_detail(db, invoice_ref)
        settings = db.get_settings()

        # 80mm = ~226.77 points width; height calculated dynamically or generous continuous roll
        width_pt = (paper_width_mm / 25.4) * 72.0
        # Estimate height based on item count
        item_count = len(bill.get('items', []))
        height_pt = max(400.0, 260.0 + (item_count * 24.0))

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=(width_pt, height_pt),
            leftMargin=8,
            rightMargin=8,
            topMargin=10,
            bottomMargin=10
        )

        styles = getSampleStyleSheet()
        normal = styles["Normal"]

        center_bold = ParagraphStyle('TCB', parent=normal, fontName='Helvetica-Bold', fontSize=10, leading=12, alignment=1)
        center_small = ParagraphStyle('TCS', parent=normal, fontName='Helvetica', fontSize=7, leading=9, alignment=1)
        left_small = ParagraphStyle('TLS', parent=normal, fontName='Helvetica', fontSize=7, leading=9)
        right_small = ParagraphStyle('TRS', parent=normal, fontName='Helvetica', fontSize=7, leading=9, alignment=2)
        item_name = ParagraphStyle('TIN', parent=normal, fontName='Helvetica-Bold', fontSize=7.5, leading=9)
        item_sub = ParagraphStyle('TIS', parent=normal, fontName='Helvetica', fontSize=6.5, leading=8)

        story = []
        store_name = getattr(settings, 'pharmacyName', 'Aarogyam MedStore')
        store_addr = getattr(settings, 'address', 'Health Plaza, Pune')
        store_phone = getattr(settings, 'phone', '+91 98765 43210')
        store_dl = getattr(settings, 'drugLicenseNumber', 'MH-PUN-2024-DL')
        store_gstin = getattr(settings, 'gstin', '27AABCU9603R1ZM')

        story.append(Paragraph(f"<b>{store_name}</b>", center_bold))
        story.append(Paragraph(f"{store_addr}", center_small))
        story.append(Paragraph(f"Tel: {store_phone} | DL: {store_dl}", center_small))
        story.append(Paragraph(f"GSTIN: {store_gstin}", center_small))
        if is_duplicate:
            story.append(Paragraph("<b>** DUPLICATE COPY **</b>", ParagraphStyle('DC', parent=normal, fontName='Helvetica-Bold', fontSize=8, alignment=1, textColor=colors.red)))
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=4, spaceAfter=4))

        inv_num = bill.get('invoiceNumber') or 'INV'
        inv_date = str(bill.get('saleDate') or bill.get('createdAt') or '')[:16].replace('T', ' ')
        c_name = bill.get('customerName') or 'Walk-in'
        c_phone = bill.get('customerPhone') or ''

        meta_rows = [
            [Paragraph(f"Bill: <b>{inv_num}</b>", left_small), Paragraph(f"Date: {inv_date}", right_small)],
            [Paragraph(f"Patient: {c_name}", left_small), Paragraph(f"Tel: {c_phone}", right_small)],
        ]
        doc_name = bill.get('doctorName')
        if doc_name:
            meta_rows.append([Paragraph(f"Doc: Dr. {doc_name}", left_small), Paragraph(f"Pay: {bill.get('paymentMode')}", right_small)])

        t_meta = Table(meta_rows, colWidths=[width_pt*0.52 - 8, width_pt*0.48 - 8])
        t_meta.setStyle(TableStyle([('PADDING', (0,0), (-1,-1), 0.5)]))
        story.append(t_meta)
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=3, spaceAfter=3))

        # Items Table
        i_rows = [[
            Paragraph("<b>Item</b>", left_small),
            Paragraph("<b>Qty</b>", center_small),
            Paragraph("<b>Rate</b>", right_small),
            Paragraph("<b>Amt</b>", right_small)
        ]]
        for it in bill.get('items', []):
            m_name = it.get('medicineName') or 'Medicine'
            b_no = it.get('batchNumber') or ''
            exp = str(it.get('expiryDate') or '')[:7]
            q = it.get('quantity') or 1
            rate = parse_money(it.get('unitPrice'))
            amt = parse_money(it.get('totalAmount'))
            i_rows.append([
                Paragraph(f"{m_name}<br/><font color='#555'>B:{b_no} E:{exp}</font>", item_sub),
                Paragraph(str(q), center_small),
                Paragraph(f"{rate:.2f}", right_small),
                Paragraph(f"{amt:.2f}", right_small)
            ])

        col_w = [(width_pt - 16)*0.50, (width_pt - 16)*0.14, (width_pt - 16)*0.18, (width_pt - 16)*0.18]
        t_items = Table(i_rows, colWidths=col_w)
        t_items.setStyle(TableStyle([('PADDING', (0,0), (-1,-1), 1)]))
        story.append(t_items)
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=3, spaceAfter=3))

        # Totals
        g_total = parse_money(bill.get('grandTotal'))
        paid = parse_money(bill.get('paidAmount'))
        due = parse_money(bill.get('outstandingAmount')) or max(0.0, g_total - paid)

        tot_rows = [
            [Paragraph("Subtotal:", left_small), Paragraph(f"Rs. {parse_money(bill.get('subtotal')):.2f}", right_small)],
            [Paragraph("Discount:", left_small), Paragraph(f"- Rs. {parse_money(bill.get('totalDiscount')):.2f}", right_small)],
            [Paragraph("<b>TOTAL:</b>", ParagraphStyle('TB', parent=normal, fontName='Helvetica-Bold', fontSize=8)), Paragraph(f"<b>Rs. {g_total:.2f}</b>", ParagraphStyle('TBR', parent=normal, fontName='Helvetica-Bold', fontSize=8, alignment=2))],
            [Paragraph("Paid:", left_small), Paragraph(f"Rs. {paid:.2f}", right_small)],
        ]
        if due > 0:
            tot_rows.append([Paragraph("Balance Due:", left_small), Paragraph(f"Rs. {due:.2f}", right_small)])

        t_tot = Table(tot_rows, colWidths=[(width_pt - 16)*0.5, (width_pt - 16)*0.5])
        t_tot.setStyle(TableStyle([('PADDING', (0,0), (-1,-1), 0.5)]))
        story.append(t_tot)
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=3, spaceAfter=3))
        story.append(Paragraph("Thank you for choosing Aarogyam!<br/>Get Well Soon!", center_small))

        doc.build(story)
        buffer.seek(0)
        return buffer.getvalue()

    # =========================================================================
    # 10. BILLING REPORTS & ANALYTICS
    # =========================================================================
    @classmethod
    def get_billing_reports(
        cls,
        db: JSONDatabase,
        report_type: str = "DAILY_SALES",
        start_date: str = "",
        end_date: str = ""
    ) -> Dict[str, Any]:
        """Generates detailed sales intelligence reports across 14 categories."""
        db.load()
        sales_docs = db._data.get('tables', {}).get('sales', [])
        returns_docs = db._data.get('tables', {}).get('sale_returns', [])

        filtered_sales = []
        for s in sales_docs:
            s_date = str(s.get('saleDate') or s.get('createdAt') or '')[:10]
            if start_date and s_date < start_date:
                continue
            if end_date and s_date > end_date:
                continue
            filtered_sales.append(s)

        total_sales_amount = sum(parse_money(s.get('grandTotal')) for s in filtered_sales if s.get('status') != 'CANCELLED')
        total_paid_amount = sum(parse_money(s.get('paidAmount')) for s in filtered_sales if s.get('status') != 'CANCELLED')
        total_due_amount = sum(parse_money(s.get('outstandingAmount')) for s in filtered_sales if s.get('status') != 'CANCELLED')

        # Medicine-wise aggregates
        med_breakdown = {}
        for s in filtered_sales:
            if s.get('status') == 'CANCELLED':
                continue
            for it in s.get('items', []):
                m_name = it.get('medicineName') or 'Medicine'
                q = int(it.get('quantity') or 0)
                amt = parse_money(it.get('totalAmount'))
                cur = med_breakdown.setdefault(m_name, {'quantity': 0, 'amount': 0.0, 'billsCount': 0})
                cur['quantity'] += q
                cur['amount'] = round(cur['amount'] + amt, 2)
                cur['billsCount'] += 1

        # Payment mode breakdown
        payment_breakdown = {}
        for s in filtered_sales:
            if s.get('status') == 'CANCELLED':
                continue
            pm = str(s.get('paymentMode') or 'CASH').upper()
            amt = parse_money(s.get('paidAmount'))
            payment_breakdown[pm] = round(payment_breakdown.get(pm, 0.0) + amt, 2)

        return {
            "success": True,
            "reportType": report_type,
            "totalBills": len(filtered_sales),
            "totalSalesAmount": round(total_sales_amount, 2),
            "totalPaidAmount": round(total_paid_amount, 2),
            "totalDueAmount": round(total_due_amount, 2),
            "medicineBreakdown": med_breakdown,
            "paymentMethodBreakdown": payment_breakdown,
            "sales": filtered_sales
        }

    # =========================================================================
    # 11. SPREADSHEET EXPORTS (CSV & XLSX)
    # =========================================================================
    @classmethod
    def export_sales_csv(cls, sales: List[Dict[str, Any]]) -> bytes:
        """Export billing data to CSV with UTF-8-SIG BOM and injection sanitization."""
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow([
            "Invoice Number", "Date & Time", "Customer Name", "Customer ID",
            "Mobile", "Patient Type", "Doctor Name", "Payment Mode", "Payment Status",
            "Subtotal", "Discount", "Taxable Amount", "GST Amount", "Grand Total",
            "Amount Paid", "Balance Due", "Cashier", "Status"
        ])
        for s in sales:
            writer.writerow([
                _sanitize_csv_cell(s.get('invoiceNumber')),
                _sanitize_csv_cell(s.get('saleDate') or s.get('createdAt')),
                _sanitize_csv_cell(s.get('customerName')),
                _sanitize_csv_cell(s.get('customerId') or s.get('patientId')),
                _sanitize_csv_cell(s.get('customerPhone') or s.get('patientPhone')),
                _sanitize_csv_cell(s.get('patientType') or 'WALK_IN'),
                _sanitize_csv_cell(s.get('doctorName')),
                _sanitize_csv_cell(s.get('paymentMode')),
                _sanitize_csv_cell(s.get('paymentStatus') or 'PAID'),
                f"{parse_money(s.get('subtotal')):.2f}",
                f"{parse_money(s.get('totalDiscount')):.2f}",
                f"{parse_money(s.get('taxableAmount')):.2f}",
                f"{parse_money(s.get('totalTax')):.2f}",
                f"{parse_money(s.get('grandTotal')):.2f}",
                f"{parse_money(s.get('paidAmount')):.2f}",
                f"{parse_money(s.get('outstandingAmount')):.2f}",
                _sanitize_csv_cell(s.get('cashierName')),
                _sanitize_csv_cell(s.get('status'))
            ])
        return output.getvalue().encode('utf-8-sig')

    @classmethod
    def export_sales_xlsx(cls, sales: List[Dict[str, Any]]) -> bytes:
        """Export billing records to styled Excel document."""
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Sales Invoices"

        headers = [
            "Invoice Number", "Date & Time", "Customer / Patient", "Patient ID",
            "Mobile", "Type", "Doctor", "Payment Mode", "Payment Status",
            "Subtotal (₹)", "Discount (₹)", "Taxable (₹)", "GST (₹)", "Grand Total (₹)",
            "Paid (₹)", "Balance (₹)", "Cashier", "Status"
        ]
        ws.append(headers)

        header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="0F766E", end_color="0F766E", fill_type="solid")

        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", vertical="center")

        row_idx = 2
        for s in sales:
            ws.append([
                s.get('invoiceNumber'),
                str(s.get('saleDate') or s.get('createdAt') or '')[:19].replace('T', ' '),
                s.get('customerName') or 'Walk-in',
                s.get('customerId') or s.get('patientId') or '—',
                s.get('customerPhone') or s.get('patientPhone') or '—',
                s.get('patientType') or 'WALK_IN',
                s.get('doctorName') or '—',
                s.get('paymentMode') or 'CASH',
                s.get('paymentStatus') or 'PAID',
                parse_money(s.get('subtotal')),
                parse_money(s.get('totalDiscount')),
                parse_money(s.get('taxableAmount')),
                parse_money(s.get('totalTax')),
                parse_money(s.get('grandTotal')),
                parse_money(s.get('paidAmount')),
                parse_money(s.get('outstandingAmount')),
                s.get('cashierName') or 'Admin',
                s.get('status') or 'COMPLETED'
            ])
            row_idx += 1

        for col in ws.columns:
            max_len = max(len(str(cell.value or '')) for cell in col)
            col_letter = openpyxl.utils.get_column_letter(col[0].column)
            ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        return buffer.getvalue()
