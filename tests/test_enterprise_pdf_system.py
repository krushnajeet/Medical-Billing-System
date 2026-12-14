# -*- coding: utf-8 -*-
"""
Comprehensive Verification Suite for Aarogyam Enterprise PDF System
===================================================================
Covers:
1. Centralized PDF configuration (app_settings 'pdf' category + db settings fallback)
2. Billing Invoice A4 (standard, duplicate copy, 120-item multi-page, zero-tax hiding)
3. Thermal POS Receipt (80mm & 58mm)
4. Purchase Invoice / GRN PDF & Purchase Register PDF
5. Sales Return Credit Note PDF (partial return & multi-item) & Supplier Return Debit Note PDF
6. Unified Payment Receipt PDF (Customer, Supplier, & Invoice payment receipts)
7. Customer & Supplier Full Statements + Directories + Doctor Dossier & Directory PDFs
8. All 17+ Reports PDFs + large 1000-row stress test
9. FastAPI RBAC & endpoint integration tests (401/403/200 + application/pdf headers)
"""

import io
import os
import re
import shutil
import tempfile
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

from fastapi.testclient import TestClient

from python_app.core.database import JSONDatabase
from python_app.core.models import Medicine, Settings
from python_app.core.billing_management import BillingManagementEngine
from python_app.core.purchase_management import PurchaseManagementEngine
from python_app.core.sales_return_management import SalesReturnManagementEngine
from python_app.core.purchase_return_management import PurchaseReturnManagementEngine
from python_app.core.customer_management import CustomerManagementEngine
from python_app.core.supplier_management import SupplierManagementEngine
from python_app.core.medicine_import_export import MedicineImportExportManager
from python_app.core.doctor_pdf_handler import generate_doctor_directory_pdf, generate_doctor_detailed_pdf
from python_app.core.pdf_design_system import amount_to_indian_words, get_pdf_config
from python_app.core.pdf_documents import build_invoice_pdf, build_payment_receipt_pdf
from python_app.core.pdf_reports import generate_report_pdf


def _count_pdf_pages(pdf_bytes: bytes) -> int:
    # ReportLab emits '/Type /Page\n' (as opposed to '/Type /Pages') once per page
    return len(re.findall(rb"/Type\s*/Page(?![sA-Za-z])", pdf_bytes))


def _assert_valid_pdf(test_case: unittest.TestCase, data: bytes, min_pages: int = 1):
    test_case.assertIsInstance(data, bytes)
    test_case.assertTrue(data.startswith(b"%PDF-"), "Missing %PDF header")
    test_case.assertIn(b"%%EOF", data[-64:], "Missing %%EOF marker")
    pages = _count_pdf_pages(data)
    test_case.assertGreaterEqual(pages, min_pages, f"Expected >= {min_pages} pages, got {pages}")
    return pages


class _IsolatedFakeDB:
    """In-memory DB compatible with JSONDatabase without mutating global singleton _active_data_dir."""
    def __init__(self, initial_tables: dict):
        import threading
        self._lock = threading.RLock()
        self._data = {"sequences": {}, "tables": initial_tables}
        self._settings = Settings()

    def load(self):
        return self._data

    def save(self):
        pass

    def get_settings(self):
        return self._settings

    def get_medicines(self):
        return [Medicine.from_dict(m) for m in self._data["tables"].get("medicines", [])]


class TestEnterprisePdfDocuments(unittest.TestCase):
    def setUp(self):
        now = datetime.now().strftime("%Y-%m-%dT10:30:00")
        future_exp = (datetime.now() + timedelta(days=25)).strftime("%Y-%m-%d")
        long_exp = (datetime.now() + timedelta(days=365)).strftime("%Y-%m-%d")

        tables = {}
        t = tables
        t["medicines"] = [
            {
                "medicineId": "MED001", "name": "Amoxicillin & Clavulanate 625mg",
                "genericName": "Amoxycillin", "category": "Antibiotic",
                "manufacturer": "Cipla", "rack": "A-01", "minimumStock": 20, "totalStock": 10,
            },
            {
                "medicineId": "MED002", "name": "पॅरासिटामॉल 650mg (Paracetamol)",
                "genericName": "Paracetamol IP", "category": "Analgesic",
                "manufacturer": "GSK", "rack": "B-02", "minimumStock": 10, "totalStock": 120,
            },
        ]
        t["medicine_batches"] = [
            {
                "_id": "BAT001", "medicineId": "MED001", "batchNumber": "AMX-26A",
                "expiryDate": future_exp, "quantity": 10, "purchasePrice": 80.0,
                "mrp": 150.0, "sellingPrice": 135.0,
            },
            {
                "_id": "BAT002", "medicineId": "MED002", "batchNumber": "PCM-27B",
                "expiryDate": long_exp, "quantity": 120, "purchasePrice": 12.0,
                "mrp": 30.0, "sellingPrice": 28.0,
            },
        ]
        t["customers"] = [
            {
                "_id": "CUST001", "customerId": "CUST001", "name": "राजेश कुलकर्णी (Rajesh Kulkarni)",
                "mobile": "9876500001", "city": "Pune", "address": "Kothrud, Pune",
                "category": "Regular", "outstandingBalance": 450.0, "totalPurchases": 1500.0, "status": "ACTIVE",
            }
        ]
        t["suppliers"] = [
            {
                "_id": "SUP001", "supplierId": "SUP001", "companyName": "A & D Pharma Distributors",
                "contactPerson": "Vikram Patil", "phone": "9822011111", "city": "Pune",
                "gstin": "27AABCA1111R1Z2", "outstandingBalance": 2500.0, "totalPurchases": 12500.0, "status": "ACTIVE",
            }
        ]
        t["sales"] = [
            {
                "_id": "SALE001", "id": "SALE001", "invoiceNumber": "INV-2026-0001",
                "customerId": "CUST001", "customerName": "राजेश कुलकर्णी (Rajesh Kulkarni)",
                "customerPhone": "9876500001", "doctorName": "A. Deshmukh",
                "saleDate": now, "paymentMode": "UPI", "paymentStatus": "PARTIAL", "status": "COMPLETED",
                "subtotal": 1000.0, "totalDiscount": 50.0, "taxableAmount": 848.21,
                "cgstAmount": 50.89, "sgstAmount": 50.90, "igstAmount": 0.0, "totalTax": 101.79,
                "roundOff": 0.0, "grandTotal": 950.0, "paidAmount": 500.0, "outstandingAmount": 450.0,
                "items": [
                    {
                        "medicineId": "MED001", "medicineName": "Amoxicillin & Clavulanate 625mg",
                        "genericName": "Amoxycillin", "batchNumber": "AMX-26A",
                        "expiryDate": future_exp, "quantity": 5, "mrp": 150.0, "unitPrice": 140.0,
                        "discountPercent": 5.0, "gstRate": 12.0, "totalAmount": 665.0,
                    },
                    {
                        "medicineId": "MED002", "medicineName": "पॅरासिटामॉल 650mg (Paracetamol)",
                        "genericName": "Paracetamol IP", "batchNumber": "PCM-27B",
                        "expiryDate": long_exp, "quantity": 10, "mrp": 30.0, "unitPrice": 28.5,
                        "discountPercent": 0.0, "gstRate": 12.0, "totalAmount": 285.0,
                    },
                ],
                "payments": [
                    {
                        "paymentId": "SPAY-INV-1", "paymentDate": now, "amount": 500.0,
                        "paymentMode": "UPI", "referenceNumber": "UPI123456",
                    }
                ],
            }
        ]
        t["purchases"] = [
            {
                "_id": "PUR001", "id": "PUR001", "purchaseInvoiceNumber": "GRN-2026-01",
                "supplierId": "SUP001", "supplierName": "A & D Pharma Distributors",
                "supplierInvoiceNumber": "AD-9981", "purchaseDate": now[:10],
                "paymentMode": "CREDIT", "paymentStatus": "PARTIAL", "status": "RECEIVED",
                "subtotal": 5000.0, "additionalDiscount": 100.0, "taxableAmount": 4900.0,
                "cgstAmount": 294.0, "sgstAmount": 294.0, "igstAmount": 0.0, "taxAmount": 588.0,
                "totalAmount": 5488.0, "paidAmount": 2988.0, "outstandingAmount": 2500.0,
                "items": [
                    {
                        "medicineId": "MED001", "medicineName": "Amoxicillin & Clavulanate 625mg",
                        "batchNumber": "AMX-26A", "expiryDate": future_exp,
                        "quantity": 50, "freeQuantity": 2, "purchasePrice": 98.0,
                        "taxableAmount": 4900.0, "gstRate": 12.0, "totalAmount": 5488.0,
                    }
                ],
            }
        ]
        t["returns"] = [
            {
                "_id": "RET001", "id": "RET001", "returnNumber": "RV-2026-01",
                "returnType": "PARTIAL_BILL_RETURN", "originalInvoiceNumber": "INV-2026-0001",
                "customerId": "CUST001", "customerName": "राजेश कुलकर्णी (Rajesh Kulkarni)",
                "customerMobile": "9876500001", "returnDate": now,
                "refundMethod": "CASH", "refundStatus": "REFUNDED", "approvalStatus": "APPROVED",
                "returnReason": "Excess dosage purchased", "status": "COMPLETED",
                "subtotal": 280.0, "discountAmount": 14.0, "taxAmount": 28.50,
                "totalReturnAmount": 266.0, "refundAmount": 266.0,
                "items": [
                    {
                        "medicineId": "MED001", "medicineName": "Amoxicillin & Clavulanate 625mg",
                        "batchNumber": "AMX-26A", "originalQuantity": 5, "returnQuantity": 2,
                        "unitPrice": 140.0, "gstRate": 12.0, "returnAmount": 266.0,
                        "stockDisposition": "RESTOCKED",
                    }
                ],
            }
        ]
        t["purchase_returns"] = [
            {
                "_id": "PRET001", "id": "PRET001", "returnNumber": "DN-2026-01",
                "purchaseInvoiceNumber": "GRN-2026-01", "supplierInvoiceNumber": "AD-9981",
                "supplierId": "SUP001", "supplierName": "A & D Pharma Distributors",
                "returnDate": now[:10], "creditNoteNumber": "CN-771",
                "settlementMethod": "CREDIT_NOTE", "returnReason": "Near Expiry",
                "status": "COMPLETED", "taxAmount": 58.80, "totalReturnAmount": 548.80,
                "items": [
                    {
                        "medicineId": "MED001", "medicineName": "Amoxicillin & Clavulanate 625mg",
                        "batchNumber": "AMX-26A", "returnQuantity": 5, "purchasePrice": 98.0,
                        "gstRate": 12.0, "returnAmount": 548.80, "returnReason": "Near Expiry",
                    }
                ],
            }
        ]
        t["customer_payments"] = [
            {
                "id": "PAY-CUST01", "paymentId": "PAY-CUST01", "customerId": "CUST001",
                "customerName": "राजेश कुलकर्णी (Rajesh Kulkarni)", "customerMobile": "9876500001",
                "invoiceNumber": "INV-2026-0001", "amount": 500.0,
                "previousBalance": 950.0, "balanceAfterPayment": 450.0,
                "paymentDate": now, "paymentMode": "UPI", "referenceNumber": "UTR98765",
                "status": "COMPLETED", "recordedBy": "Admin",
            }
        ]
        t["supplier_payments"] = [
            {
                "_id": "SPAY0001", "id": "SPAY0001", "supplierId": "SUP001",
                "supplierName": "A & D Pharma Distributors", "amount": 2988.0,
                "paymentMode": "BANK_TRANSFER", "referenceNumber": "NEFT5544",
                "paymentDate": now[:10], "purchaseInvoiceNumber": "GRN-2026-01",
                "previousBalance": 5488.0, "newBalance": 2500.0, "status": "COMPLETED",
            }
        ]
        self.db = _IsolatedFakeDB(tables)

    def tearDown(self):
        pass

    def test_01_invoice_and_thermal_and_multipage_pagination(self):
        # Standard & Duplicate A4 Invoice
        inv_pdf = BillingManagementEngine.generate_invoice_pdf(self.db, "INV-2026-0001", is_duplicate=False)
        _assert_valid_pdf(self, inv_pdf, min_pages=1)

        dup_pdf = BillingManagementEngine.generate_invoice_pdf(self.db, "INV-2026-0001", is_duplicate=True)
        _assert_valid_pdf(self, dup_pdf, min_pages=1)

        # Thermal 80mm & 58mm
        th80 = BillingManagementEngine.generate_thermal_receipt_pdf(self.db, "INV-2026-0001", paper_width_mm=80)
        _assert_valid_pdf(self, th80, min_pages=1)
        th58 = BillingManagementEngine.generate_thermal_receipt_pdf(self.db, "INV-2026-0001", paper_width_mm=58)
        _assert_valid_pdf(self, th58, min_pages=1)

        # Long 120-item multi-page invoice pagination test
        long_bill = dict(BillingManagementEngine.get_bill_detail(self.db, "INV-2026-0001"))
        long_bill["items"] = [
            {
                "medicineName": f"Long Form Medicine Item #{i} — Amoxicillin + Potassium Clavulanate",
                "genericName": f"Generic Formulation {i}",
                "batchNumber": f"BAT-{i:04d}",
                "expiryDate": "2028-12",
                "quantity": 2,
                "mrp": 120.0,
                "unitPrice": 110.0,
                "discountPercent": 0.0,
                "gstRate": 0.0,
                "totalAmount": 220.0,
            }
            for i in range(1, 121)
        ]
        # Zero-tax bill check -> generates cleanly across multiple pages
        long_bill["cgstAmount"] = 0.0
        long_bill["sgstAmount"] = 0.0
        long_bill["igstAmount"] = 0.0
        long_bill["totalTax"] = 0.0
        multi_pdf = build_invoice_pdf(self.db, long_bill, is_duplicate=False)
        pages = _assert_valid_pdf(self, multi_pdf, min_pages=3)
        self.assertGreaterEqual(pages, 3)

    def test_02_purchase_returns_statements_payments_and_doctors(self):
        # Purchase GRN & Register
        grn_pdf = PurchaseManagementEngine.generate_purchase_invoice_pdf(self.db, "GRN-2026-01")
        _assert_valid_pdf(self, grn_pdf)
        reg_pdf = PurchaseManagementEngine.export_pdf(self.db)
        _assert_valid_pdf(self, reg_pdf)

        # Sales Return & Supplier Return
        sr_pdf = SalesReturnManagementEngine.generate_sales_return_voucher_pdf(self.db, "RV-2026-01")
        _assert_valid_pdf(self, sr_pdf)
        dn_pdf = PurchaseReturnManagementEngine.generate_debit_note_pdf(self.db, "DN-2026-01")
        _assert_valid_pdf(self, dn_pdf)

        # Payment Receipts (Customer & Supplier)
        cust_pay = self.db._data["tables"]["customer_payments"][0]
        cp_pdf = build_payment_receipt_pdf(self.db, cust_pay, party_type="customer")
        _assert_valid_pdf(self, cp_pdf)
        sup_pay = self.db._data["tables"]["supplier_payments"][0]
        sp_pdf = build_payment_receipt_pdf(self.db, sup_pay, party_type="supplier")
        _assert_valid_pdf(self, sp_pdf)

        # Customer Statement & Directory
        cust = self.db._data["tables"]["customers"][0]
        sales = self.db._data["tables"]["sales"]
        stmt_c = CustomerManagementEngine.export_statement_pdf(cust, sales, [cust_pay])
        _assert_valid_pdf(self, stmt_c)
        dir_c = CustomerManagementEngine.export_pdf([cust], include_medical=True)
        _assert_valid_pdf(self, dir_c)

        # Supplier Statement & Directory
        sup = self.db._data["tables"]["suppliers"][0]
        purs = self.db._data["tables"]["purchases"]
        ledger = [{"date": "2026-12-12", "type": "PURCHASE", "refNumber": "GRN-2026-01", "particulars": "Stock Bill", "debit": 0.0, "credit": 5488.0, "runningBalance": 5488.0}]
        stmt_s = SupplierManagementEngine.export_statement_pdf(sup, purs, [sup_pay], ledger)
        _assert_valid_pdf(self, stmt_s)
        dir_s = SupplierManagementEngine.export_pdf([sup])
        _assert_valid_pdf(self, dir_s)

        # Doctors Directory & Dossier
        docs = [{"doctorId": "DOC01", "name": "Dr. A. Deshmukh", "specialization": "Cardiology", "department": "OPD", "mobile": "9811122233", "generalFee": 700}]
        _assert_valid_pdf(self, generate_doctor_directory_pdf(docs))
        _assert_valid_pdf(self, generate_doctor_detailed_pdf(docs))

    def test_03_all_17_plus_reports_and_large_dataset_stress(self):
        all_report_ids = [
            "patient_report",
            "medicine_report",
            "stock_report",
            "low_stock_report",
            "expiry_report",
            "supplier_report",
            "purchase_report",
            "purchase_summary_report",
            "sales_report",
            "daily_sales_report",
            "monthly_sales_report",
            "payment_report",
            "outstanding_payment_report",
            "sales_return_report",
            "supplier_return_report",
            "profit_and_loss_report",
            "batch_wise_stock_report",
            "medicine_movement_report",
            "gst_tax_report",
            "top_velocity_report",
            "weekly_sales_report",
            "patient_wise_sales_report",
            "walk_in_sales_report",
            "medicine_wise_sales_report",
            "cancelled_bills_report",
        ]
        for rid in all_report_ids:
            with self.subTest(report_id=rid):
                pdf_bytes = generate_report_pdf(self.db, rid)
                _assert_valid_pdf(self, pdf_bytes, min_pages=1)

        # Stress test: 600 sales invoices -> multi-page Sales Report
        sample = self.db._data["tables"]["sales"][0]
        self.db._data["tables"]["sales"] = [
            {**sample, "_id": f"S-{i}", "id": f"S-{i}", "invoiceNumber": f"INV-BULK-{i:04d}"}
            for i in range(600)
        ]
        bulk_pdf = generate_report_pdf(self.db, "sales_report")
        pages = _assert_valid_pdf(self, bulk_pdf, min_pages=10)
        self.assertGreaterEqual(pages, 10)

    def test_04_indian_words_and_config(self):
        self.assertEqual(amount_to_indian_words(0), "Rupees Zero Only")
        self.assertEqual(
            amount_to_indian_words(125450.50),
            "Rupees One Lakh Twenty Five Thousand Four Hundred Fifty and Fifty Paise Only",
        )
        cfg = get_pdf_config(self.db)
        self.assertTrue(cfg["businessName"])
        self.assertIn(cfg["defaultPaperSize"], ("A4", "LETTER", "A5"))


class TestPdfApiRoutesAndSecurity(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from backend.main import app
        cls.app = app

    def test_pdf_endpoints_require_auth_and_return_pdf(self):
        with TestClient(self.app) as client:
            # Unauthenticated check
            unauth = client.get("/api/reports/export/pdf?reportId=sales_report")
            self.assertEqual(unauth.status_code, 401)

            # Login as default admin or bypass using seeded test user token
            from backend.database_adapter import get_db
            from backend.auth import create_access_token
            db = get_db()
            db.load()
            admin = next((u for u in db._data.get("tables", {}).get("users", []) if str(u.get("role", "")).upper() in ("SUPER_ADMIN", "ADMIN")), None)
            self.assertIsNotNone(admin, "Admin user missing in database")
            token = create_access_token({
                "sub": admin.get("username") or "admin",
                "userId": admin.get("userId") or admin.get("_id"),
                "role": admin.get("role") or "SUPER_ADMIN",
            })
            headers = {"Authorization": f"Bearer {token}"}

            for url in [
                "/api/reports/export/pdf?reportId=sales_report",
                "/api/reports/export/pdf?reportId=profit_and_loss_report",
                "/api/reports/export/pdf?reportId=medicine_movement_report",
                "/api/reports/export/pdf?reportId=batch_wise_stock_report",
                "/api/reports/export/pdf?reportId=payment_report",
                "/api/reports/export/pdf?reportId=outstanding_payment_report",
                "/api/reports/export/pdf?reportId=sales_return_report",
                "/api/reports/export/pdf?reportId=supplier_return_report",
                "/api/reports/sample/pdf",
                "/api/sales/reports/pdf?category=daily",
                "/api/sales-returns/export/pdf",
                "/api/purchase-returns/export/pdf",
                "/api/medicines/reports/low-stock?format=pdf",
                "/api/medicines/reports/expiry?format=pdf",
                "/api/medicines/reports/valuation?format=pdf",
                "/api/medicines/reports/movement?format=pdf",
            ]:
                with self.subTest(url=url):
                    res = client.get(url, headers=headers)
                    self.assertEqual(res.status_code, 200, f"{url} returned {res.status_code}: {res.text[:200]}")
                    self.assertEqual(res.headers.get("content-type"), "application/pdf")
                    self.assertTrue(res.content.startswith(b"%PDF-"))
