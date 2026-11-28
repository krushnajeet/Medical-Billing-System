# -*- coding: utf-8 -*-
import unittest
import os
import shutil
import json
from python_app.core.database import JSONDatabase
from python_app.core.models import Purchase, PurchaseItem, Supplier, Medicine, MedicineBatch
from python_app.core.purchase_management import PurchaseManagementEngine

class TestPurchaseManagement(unittest.TestCase):
    def setUp(self):
        self.test_dir = os.path.join(os.path.dirname(__file__), "test_data_dir_purchase")
        os.makedirs(self.test_dir, exist_ok=True)
        store_file = os.path.join(self.test_dir, "medical_shop_store.json")

        initial_data = {
            "sequences": {"purchases": 5, "suppliers": 3, "medicines": 10},
            "tables": {
                "settings": [
                    {
                        "shopName": "Aarogyam Pharmacy",
                        "shopGstin": "27AAAAA0000A1Z5",
                        "state": "Maharashtra"
                    }
                ],
                "suppliers": [
                    {
                        "id": "sup-mh-01",
                        "supplierId": "SUP000001",
                        "companyName": "Cipla Logistics Pune",
                        "gstin": "27AAACC2345K1Z8",
                        "state": "Maharashtra",
                        "stateCode": "27",
                        "openingBalance": 0,
                        "outstandingBalance": 0,
                        "currentBalance": 0,
                        "totalPurchases": 0,
                        "totalPaid": 0,
                        "status": "ACTIVE"
                    },
                    {
                        "id": "sup-gj-02",
                        "supplierId": "SUP000002",
                        "companyName": "Zydus Healthcare Gujarat",
                        "gstin": "24AAACZ4321L1Z9",
                        "state": "Gujarat",
                        "stateCode": "24",
                        "openingBalance": 0,
                        "outstandingBalance": 0,
                        "currentBalance": 0,
                        "totalPurchases": 0,
                        "totalPaid": 0,
                        "status": "ACTIVE"
                    }
                ],
                "medicines": [
                    {
                        "id": "med-001",
                        "medicineId": "MED000001",
                        "name": "Paracetamol 650mg Tablet",
                        "category": "Tablet",
                        "stock": 100,
                        "quantity": 100,
                        "costPrice": 1500, # 15.00
                        "mrp": 3000,
                        "sellingPrice": 2500
                    }
                ],
                "medicine_batches": [
                    {
                        "id": "bat-001",
                        "medicineId": "med-001",
                        "batchNumber": "PARA-B1",
                        "expiryDate": "2027-12-31",
                        "quantity": "100",
                        "purchasePrice": "1500",
                        "mrp": "3000",
                        "sellingPrice": "2500"
                    }
                ],
                "purchases": [],
                "purchase_returns": [],
                "purchase_orders": [],
                "supplier_payments": [],
                "inventory_transactions": []
            }
        }

        with open(store_file, "w", encoding="utf-8") as f:
            json.dump(initial_data, f)
        self.db = JSONDatabase(self.test_dir)
        self.db.load()

    def tearDown(self):
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = 'data'
        if os.path.exists(self.test_dir):
            try:
                shutil.rmtree(self.test_dir)
            except Exception:
                pass

    def test_gst_intra_state_vs_inter_state_calculation(self):
        # 1. Intra-State test (Cipla Pune: MH -> MH, 27 == 27)
        items = [
            {
                "medicineId": "med-001",
                "medicineName": "Paracetamol 650mg Tablet",
                "quantity": 10,
                "freeQuantity": 2,
                "purchasePrice": 20.0,
                "discountPercent": 10.0, # 10% disc = Rs. 20 -> taxable = Rs. 180
                "gstRate": 12.0
            }
        ]
        calc_intra = PurchaseManagementEngine.calculate_bill(self.db, "sup-mh-01", items)
        self.assertFalse(calc_intra["isInterState"])
        self.assertEqual(calc_intra["taxableAmount"], 180.0)
        self.assertEqual(calc_intra["cgstAmount"], 10.8) # 6%
        self.assertEqual(calc_intra["sgstAmount"], 10.8) # 6%
        self.assertEqual(calc_intra["igstAmount"], 0.0)
        self.assertEqual(calc_intra["taxAmount"], 21.6)
        self.assertEqual(calc_intra["grandTotal"], 202.0) # 180 + 21.6 = 201.6 -> rounded 202.0

        # 2. Inter-State test (Zydus Gujarat: GJ -> MH, 24 != 27)
        calc_inter = PurchaseManagementEngine.calculate_bill(self.db, "sup-gj-02", items)
        self.assertTrue(calc_inter["isInterState"])
        self.assertEqual(calc_inter["taxableAmount"], 180.0)
        self.assertEqual(calc_inter["cgstAmount"], 0.0)
        self.assertEqual(calc_inter["sgstAmount"], 0.0)
        self.assertEqual(calc_inter["igstAmount"], 21.6)
        self.assertEqual(calc_inter["taxAmount"], 21.6)
        self.assertEqual(calc_inter["grandTotal"], 202.0)

    def test_create_purchase_and_inventory_synchronization(self):
        # Create Inward Purchase with status RECEIVED
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "CIPLA-INV-8801",
            "purchaseDate": "2026-11-20",
            "purchaseType": "CREDIT",
            "status": "RECEIVED",
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "PARA-B2",
                    "expiryDate": "2028-06-30",
                    "manufacturingDate": "2026-06-01",
                    "quantity": 50,
                    "freeQuantity": 5,
                    "purchasePrice": 18.0,
                    "mrp": 35.0,
                    "sellingPrice": 30.0,
                    "gstRate": 12.0
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)
        self.assertIsNotNone(purchase)
        self.assertEqual(purchase.supplierInvoiceNumber, "CIPLA-INV-8801")
        self.assertEqual(purchase.status, "RECEIVED")

        # Verify new batch created with 50 + 5 = 55 units
        batches = self.db._data['tables']['medicine_batches']
        b2 = next((b for b in batches if b.get('batchNumber') == 'PARA-B2'), None)
        self.assertIsNotNone(b2)
        self.assertEqual(b2['quantity'], "55")

        # Verify medicine master stock incremented from 100 to 155
        med = next((m for m in self.db._data['tables']['medicines'] if m.get('id') == 'med-001'), None)
        self.assertEqual(med['stock'], 155)

        # Verify supplier payable balance increased
        sup = next((s for s in self.db._data['tables']['suppliers'] if s.get('id') == 'sup-mh-01'), None)
        self.assertGreater(int(sup['outstandingBalance']), 0)
        self.assertGreater(int(sup['totalPurchases']), 0)

    def test_draft_purchase_does_not_affect_inventory(self):
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "DRAFT-INV-001",
            "purchaseType": "CREDIT",
            "status": "DRAFT", # Draft must NOT update stock
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "PARA-DRAFT-BATCH",
                    "expiryDate": "2028-12-31",
                    "quantity": 40,
                    "purchasePrice": 20.0
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)
        self.assertEqual(purchase.status, "DRAFT")

        # Verify batch was NOT added
        batches = self.db._data['tables']['medicine_batches']
        b = next((b for b in batches if b.get('batchNumber') == 'PARA-DRAFT-BATCH'), None)
        self.assertIsNone(b)

        # Medicine stock must remain unchanged (100)
        med = next((m for m in self.db._data['tables']['medicines'] if m.get('id') == 'med-001'), None)
        self.assertEqual(med['stock'], 100)

    def test_purchase_cancellation_and_reversal(self):
        # 1. Post purchase
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "INV-TO-CANCEL",
            "purchaseType": "CREDIT",
            "status": "RECEIVED",
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "PARA-CANCEL-B",
                    "expiryDate": "2028-01-01",
                    "quantity": 30,
                    "freeQuantity": 0,
                    "purchasePrice": 20.0,
                    "gstRate": 12.0
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)

        # Verify stock increased to 130
        med = next((m for m in self.db._data['tables']['medicines'] if m.get('id') == 'med-001'), None)
        self.assertEqual(med['stock'], 130)

        # 2. Cancel purchase
        res = PurchaseManagementEngine.cancel_purchase(self.db, purchase.id, reason="Wrong consignment delivered")
        self.assertTrue(res["success"])
        self.assertEqual(res["purchase"]["status"], "CANCELLED")

        # Verify stock reversed back to 100
        med = next((m for m in self.db._data['tables']['medicines'] if m.get('id') == 'med-001'), None)
        self.assertEqual(med['stock'], 100)

        # Batch quantity reversed to 0
        batch = next((b for b in self.db._data['tables']['medicine_batches'] if b.get('batchNumber') == 'PARA-CANCEL-B'), None)
        self.assertEqual(batch['quantity'], "0")

    def test_record_purchase_payment(self):
        # Create purchase with Rs. 1000 due
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "PAY-TEST-INV",
            "purchaseType": "CREDIT",
            "status": "RECEIVED",
            "paidAmount": 0,
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "PARA-PAY-B",
                    "expiryDate": "2028-01-01",
                    "quantity": 10,
                    "purchasePrice": 100.0,
                    "gstRate": 0.0 # Total = Rs. 1000.00
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)
        self.assertEqual(purchase.outstandingAmount, 1000.0)

        # Disburse Rs. 400 payment
        pay_res = PurchaseManagementEngine.record_purchase_payment(
            self.db,
            purchase.id,
            amount=400.0,
            payment_mode="BANK_TRANSFER",
            reference_number="NEFT998877",
            notes="Part payment"
        )
        self.assertTrue(pay_res["success"])
        self.assertEqual(pay_res["newOutstanding"], 600.0)
        self.assertEqual(pay_res["paymentStatus"], "PARTIAL")

        # Disburse remaining Rs. 600
        pay_res2 = PurchaseManagementEngine.record_purchase_payment(
            self.db,
            purchase.id,
            amount=600.0,
            payment_mode="UPI",
            reference_number="UPI001122"
        )
        self.assertEqual(pay_res2["newOutstanding"], 0.0)
        self.assertEqual(pay_res2["paymentStatus"], "PAID")

    def test_purchase_return_and_debit_note(self):
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "RET-TEST-INV",
            "purchaseType": "CREDIT",
            "status": "RECEIVED",
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "PARA-RET-B",
                    "expiryDate": "2028-01-01",
                    "quantity": 50,
                    "purchasePrice": 10.0,
                    "gstRate": 12.0
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)

        # Return 15 units due to damage
        ret_data = {
            "purchaseId": purchase.id,
            "returnReason": "Damaged / Broken Medicine",
            "creditNoteNumber": "CN-TEST-001",
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "PARA-RET-B",
                    "quantity": 15,
                    "purchasePrice": 10.0,
                    "gstRate": 12.0
                }
            ]
        }
        ret = PurchaseManagementEngine.create_purchase_return(self.db, ret_data)
        self.assertIsNotNone(ret)
        self.assertEqual(ret.creditNoteNumber, "CN-TEST-001")
        self.assertEqual(ret.totalReturnAmount, 168.0) # 15*10 = 150 + 12% = 168.0

        # Batch quantity decremented from 50 to 35
        batch = next((b for b in self.db._data['tables']['medicine_batches'] if b.get('batchNumber') == 'PARA-RET-B'), None)
        self.assertEqual(batch['quantity'], "35")

    def test_attachment_upload_and_retrieval(self):
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "ATT-INV-001",
            "purchaseType": "CASH",
            "status": "RECEIVED",
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "BAT-ATT",
                    "expiryDate": "2028-01-01",
                    "quantity": 5,
                    "purchasePrice": 10.0
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)

        # Save sample invoice PDF bytes
        dummy_pdf_bytes = b"%PDF-1.4 sample supplier invoice content"
        att = PurchaseManagementEngine.save_attachment(self.db, purchase.id, dummy_pdf_bytes, "supplier_bill_99.pdf")
        self.assertIsNotNone(att)
        self.assertEqual(att["filename"], "supplier_bill_99.pdf")

        # Retrieve attachment
        read_bytes, filename = PurchaseManagementEngine.get_attachment(self.db, purchase.id, att["id"])
        self.assertEqual(read_bytes, dummy_pdf_bytes)
        self.assertEqual(filename, "supplier_bill_99.pdf")

    def test_exports_and_invoice_pdf(self):
        p_data = {
            "supplierId": "sup-mh-01",
            "supplierInvoiceNumber": "EXP-INV-001",
            "purchaseType": "CREDIT",
            "status": "RECEIVED",
            "items": [
                {
                    "medicineId": "med-001",
                    "medicineName": "Paracetamol 650mg Tablet",
                    "batchNumber": "BAT-EXP",
                    "expiryDate": "2028-01-01",
                    "quantity": 10,
                    "purchasePrice": 20.0,
                    "gstRate": 12.0
                }
            ]
        }
        purchase = PurchaseManagementEngine.create_or_update_purchase(self.db, p_data)

        # CSV export
        csv_bytes = PurchaseManagementEngine.export_csv(self.db)
        self.assertTrue(csv_bytes.startswith(b"\xef\xbb\xbf"))
        self.assertIn(b"EXP-INV-001", csv_bytes)

        # XLSX export
        xlsx_bytes = PurchaseManagementEngine.export_xlsx(self.db)
        self.assertEqual(xlsx_bytes[:4], b"PK\x03\x04")

        # Register PDF export
        pdf_bytes = PurchaseManagementEngine.export_pdf(self.db)
        self.assertTrue(pdf_bytes.startswith(b"%PDF"))

        # Individual GRN Invoice PDF
        grn_pdf = PurchaseManagementEngine.generate_purchase_invoice_pdf(self.db, purchase.id)
        self.assertTrue(grn_pdf.startswith(b"%PDF"))

if __name__ == "__main__":
    unittest.main()
