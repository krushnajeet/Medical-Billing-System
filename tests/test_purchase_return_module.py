# -*- coding: utf-8 -*-
import unittest
import os
import shutil
import tempfile
import json
from python_app.core.database import JSONDatabase
from python_app.core.purchase_return_management import PurchaseReturnManagementEngine
from python_app.core.models import Purchase, Supplier, Medicine, MedicineBatch, to_minor_units

class TestPurchaseReturnModule(unittest.TestCase):
    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        self.data_dir = os.path.join(self.test_dir, 'data')
        os.makedirs(self.data_dir, exist_ok=True)
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = self.data_dir
        self.db = JSONDatabase()

        # Seed supplier
        self.supplier = {
            "id": "SUP001",
            "name": "Apollo Distro Pvt Ltd",
            "companyName": "Apollo Distro Pvt Ltd",
            "outstandingBalance": "100000"  # 1000.00 INR
        }
        # Seed medicine
        self.med = {
            "id": "MED002",
            "medicineId": "MED002",
            "name": "Amoxicillin 500mg",
            "stock": 100,
            "quantity": 100
        }
        # Seed batch
        self.batch = {
            "id": "BAT002",
            "medicineId": "MED002",
            "batchNumber": "AMX-99",
            "quantity": "100"
        }
        # Inward Purchase Bill: 20 units @ 10.00 INR each (1000 minor units) + 12% GST = 224.00 INR (22400 minor units)
        self.purchase = {
            "id": "PUR001",
            "purchaseInvoiceNumber": "PUR-2026-0001",
            "supplierInvoiceNumber": "SUP-INV-88",
            "purchaseDate": "2026-11-21T10:00:00Z",
            "supplierId": "SUP001",
            "supplierName": "Apollo Distro Pvt Ltd",
            "status": "RECEIVED",
            "totalAmount": "22400",
            "items": [
                {
                    "medicineId": "MED002",
                    "medicineName": "Amoxicillin 500mg",
                    "batchNumber": "AMX-99",
                    "quantity": 20,
                    "purchasePrice": "1000",
                    "discountPercent": 0.0,
                    "gstRate": 12.0,
                    "totalAmount": "22400"
                }
            ]
        }

        self.db._data['tables']['suppliers'] = [self.supplier]
        self.db._data['tables']['medicines'] = [self.med]
        self.db._data['tables']['medicine_batches'] = [self.batch]
        self.db._data['tables']['purchases'] = [self.purchase]
        self.db._data['tables']['purchase_returns'] = []
        self.db._data['tables']['inventory_transactions'] = []
        self.db.save()

    def tearDown(self):
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = 'data'
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_01_search_original_purchases(self):
        """Test search and returnable calculation for inward purchases."""
        results = PurchaseReturnManagementEngine.search_original_purchases(self.db, "PUR-2026-0001")
        self.assertEqual(len(results), 1)
        p = results[0]
        self.assertTrue(p['hasReturnableItems'])
        self.assertEqual(p['items'][0]['remainingReturnableQuantity'], 20)

    def test_02_create_purchase_return_decrements_stock_and_adjusts_supplier(self):
        """Test creating purchase return reduces inventory and adjusts supplier balance."""
        data = {
            "purchaseId": "PUR-2026-0001",
            "returnReason": "Near Expiry Received",
            "settlementMethod": "INVOICE_ADJUSTMENT",
            "items": [
                {
                    "medicineId": "MED002",
                    "batchNumber": "AMX-99",
                    "returnQuantity": 5
                }
            ]
        }
        ret = PurchaseReturnManagementEngine.create_purchase_return(self.db, data)
        self.assertTrue(ret.returnNumber.startswith("PR-"))
        self.assertEqual(ret.totalReturnAmount, 56.0)  # 5 * 10 = 50 + 12% = 56.00

        # Verify stock decremented: 100 - 5 = 95
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        batch = self.db._data['tables']['medicine_batches'][0]
        self.assertEqual(med['stock'], 95)
        self.assertEqual(batch['quantity'], "95")

        # Verify supplier balance reduced: 1000 - 56 = 944.00 (94400 minor units)
        supp = self.db._data['tables']['suppliers'][0]
        self.assertEqual(supp['outstandingBalance'], "94400")

    def test_03_excess_quantity_prevented(self):
        """Test that returning more than purchased is rejected."""
        data = {
            "purchaseId": "PUR-2026-0001",
            "items": [
                {"medicineId": "MED002", "batchNumber": "AMX-99", "returnQuantity": 25}
            ]
        }
        with self.assertRaises(ValueError) as ctx:
            PurchaseReturnManagementEngine.create_purchase_return(self.db, data)
        self.assertIn("exceeds remaining returnable quantity", str(ctx.exception))

    def test_04_cancel_purchase_return_restores_stock(self):
        """Test cancelling a purchase return restores stock and reverses supplier balance."""
        data = {
            "purchaseId": "PUR-2026-0001",
            "settlementMethod": "INVOICE_ADJUSTMENT",
            "items": [
                {"medicineId": "MED002", "batchNumber": "AMX-99", "returnQuantity": 10}
            ]
        }
        ret = PurchaseReturnManagementEngine.create_purchase_return(self.db, data)
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 90)

        # Cancel
        res = PurchaseReturnManagementEngine.cancel_purchase_return(self.db, ret.returnNumber, "Supplier agreed to replacement")
        self.assertTrue(res['success'])

        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 100)
        self.assertEqual(self.db._data['tables']['suppliers'][0]['outstandingBalance'], "100000")

    def test_05_debit_note_pdf_and_export(self):
        """Test ReportLab Debit Note PDF and spreadsheet exports."""
        data = {
            "purchaseId": "PUR-2026-0001",
            "items": [
                {"medicineId": "MED002", "batchNumber": "AMX-99", "returnQuantity": 2}
            ]
        }
        ret = PurchaseReturnManagementEngine.create_purchase_return(self.db, data)
        pdf_bytes = PurchaseReturnManagementEngine.generate_debit_note_pdf(self.db, ret.returnNumber)
        self.assertGreater(len(pdf_bytes), 1000)
        self.assertTrue(pdf_bytes.startswith(b'%PDF'))

        csv_bytes = PurchaseReturnManagementEngine.export_purchase_returns_csv([ret.to_dict()])
        self.assertIn(b"Apollo Distro", csv_bytes)

        xlsx_bytes = PurchaseReturnManagementEngine.export_purchase_returns_xlsx([ret.to_dict()])
        self.assertGreater(len(xlsx_bytes), 500)

    def test_06_option_a_full_purchase_bill_return(self):
        """Test Option A: Full Purchase Bill Return returns all medicines, reduces stock, and adjusts supplier ledger."""
        ret = PurchaseReturnManagementEngine.create_full_purchase_bill_return(
            self.db,
            purchase_reference="PUR-2026-0001",
            reason="Entire shipment recalled by manufacturer",
            settlement_method="SUPPLIER_CREDIT_NOTE",
            current_user={"username": "StoreManager"}
        )
        self.assertEqual(ret.returnType, "FULL_PURCHASE_BILL_RETURN")
        self.assertEqual(ret.totalReturnedQuantity, 20)
        self.assertEqual(ret.totalReturnAmount, 224.0)
        self.assertTrue(ret.isOriginalPurchaseVerified)
        self.assertEqual(ret.approvalStatus, "APPROVED")

        # Verify stock decremented by 20: 100 - 20 = 80
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 80)
        self.assertEqual(self.db._data['tables']['medicine_batches'][0]['quantity'], "80")

        # Verify second attempt to full return fails because 0 returnable items remain
        with self.assertRaises(ValueError) as ctx:
            PurchaseReturnManagementEngine.create_full_purchase_bill_return(
                self.db,
                purchase_reference="PUR-2026-0001",
                reason="Attempt second return"
            )
        self.assertIn("already been returned", str(ctx.exception))

    def test_07_option_b_partial_purchase_bill_return(self):
        """Test Option B: Partial Purchase Bill Return returns selected medicines & allows repeated partial returns."""
        # First partial return: 5 units
        ret1 = PurchaseReturnManagementEngine.create_partial_purchase_bill_return(
            self.db,
            data={
                "purchaseReference": "PUR-2026-0001",
                "reason": "Damaged strip packaging",
                "items": [
                    {
                        "medicineId": "MED002",
                        "batchNumber": "AMX-99",
                        "returnQuantity": 5,
                        "packagingCondition": "DAMAGED",
                        "physicalCondition": "LEAKAGE",
                        "disposition": "DEFECTIVE"
                    }
                ]
            },
            current_user={"username": "StoreManager"}
        )
        self.assertEqual(ret1.returnType, "PARTIAL_PURCHASE_BILL_RETURN")
        self.assertEqual(ret1.totalReturnedQuantity, 5)

        # Second partial return: 10 units (out of 15 remaining)
        ret2 = PurchaseReturnManagementEngine.create_partial_purchase_bill_return(
            self.db,
            data={
                "purchaseReference": "PUR-2026-0001",
                "reason": "Excess quantity",
                "items": [
                    {
                        "medicineId": "MED002",
                        "batchNumber": "AMX-99",
                        "returnQuantity": 10,
                        "disposition": "APPROVED_FOR_RETURN"
                    }
                ]
            },
            current_user={"username": "StoreManager"}
        )
        self.assertEqual(ret2.totalReturnedQuantity, 10)

        # Third partial return of 10 should fail because only 5 remain
        with self.assertRaises(ValueError) as ctx:
            PurchaseReturnManagementEngine.create_partial_purchase_bill_return(
                self.db,
                data={
                    "purchaseReference": "PUR-2026-0001",
                    "reason": "Excess quantity",
                    "items": [
                        {
                            "medicineId": "MED002",
                            "batchNumber": "AMX-99",
                            "returnQuantity": 10
                        }
                    ]
                }
            )
        self.assertIn("exceeds remaining returnable quantity", str(ctx.exception))

    def test_08_option_c_separate_supplier_return_and_approval_flow(self):
        """Test Option C: Separate Supplier Medicine Return without original purchase bill."""
        ret = PurchaseReturnManagementEngine.create_separate_supplier_medicine_return(
            self.db,
            data={
                "supplierId": "SUP001",
                "supplierName": "Apollo Distro Pvt Ltd",
                "reason": "Expired stock batch return to distributor",
                "verificationNotes": "Original paper invoice was lost during warehouse move",
                "supportingProof": "Distributor delivery challan dated June 2026",
                "items": [
                    {
                        "medicineId": "MED002",
                        "medicineName": "Amoxicillin 500mg",
                        "batchNumber": "AMX-99",
                        "returnQuantity": 4,
                        "unitCost": 10.0,
                        "gstRate": 12.0,
                        "packagingCondition": "INTACT",
                        "physicalCondition": "GOOD",
                        "disposition": "EXPIRED"
                    }
                ]
            },
            current_user={"username": "Pharmacist"}
        )

        self.assertEqual(ret.returnType, "SEPARATE_SUPPLIER_RETURN")
        self.assertFalse(ret.isOriginalPurchaseVerified)
        self.assertEqual(ret.approvalStatus, "PENDING_APPROVAL")
        self.assertEqual(ret.purchaseInvoiceNumber, "UNVERIFIED / NO ORIGINAL PURCHASE BILL")

        # Initial stock should NOT be decremented until manager approves
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 100)

        # Manager approves return
        approved_res = PurchaseReturnManagementEngine.approve_supplier_return(
            self.db,
            return_number=ret.returnNumber,
            approved_by="Operations Director",
            notes="Challan verified with Apollo Distro account manager."
        )
        self.assertTrue(approved_res['success'])
        self.assertEqual(approved_res['return']['approvalStatus'], "APPROVED")
        self.assertEqual(approved_res['return']['approvedBy'], "Operations Director")

        # After approval, stock should be decremented: 100 - 4 = 96
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 96)
        self.assertEqual(self.db._data['tables']['medicine_batches'][0]['quantity'], "96")

    def test_09_verify_previous_purchases_scanner(self):
        """Test historical purchase scanner finds previous supplier purchases by batch or medicine."""
        results = PurchaseReturnManagementEngine.verify_previous_purchases(
            self.db,
            batch_number="AMX-99",
            supplier_id="SUP001"
        )
        self.assertGreater(len(results), 0)
        top = results[0]
        self.assertEqual(top['purchaseInvoiceNumber'], "PUR-2026-0001")
        self.assertEqual(top['batchNumber'], "AMX-99")
        self.assertEqual(top['supplierName'], "Apollo Distro Pvt Ltd")
        self.assertEqual(top['purchasedQuantity'], 20)

    def test_10_settle_purchase_return(self):
        """Test financial settlement of purchase return with credit note or refund."""
        data = {
            "purchaseId": "PUR-2026-0001",
            "settlementStatus": "PENDING",
            "items": [
                {"medicineId": "MED002", "batchNumber": "AMX-99", "returnQuantity": 2}
            ]
        }
        ret = PurchaseReturnManagementEngine.create_purchase_return(self.db, data)
        self.assertEqual(ret.settlementStatus, "PENDING")

        settled_res = PurchaseReturnManagementEngine.settle_purchase_return(
            self.db,
            return_number=ret.returnNumber,
            settlement_method="SUPPLIER_CREDIT_NOTE",
            credit_note_number="CN-APOLLO-999",
            credit_note_amount=22.4,
            current_user={"username": "Finance Lead"}
        )
        self.assertTrue(settled_res['success'])
        self.assertEqual(settled_res['return']['settlementStatus'], "SETTLED")
        self.assertEqual(settled_res['return']['creditNoteNumber'], "CN-APOLLO-999")
        self.assertEqual(settled_res['return']['creditNoteAmount'], 22.4)

    def test_11_dashboard_metrics_all_12_kpis(self):
        """Test calculation of all 12 Dynamic Supplier Return Dashboard KPIs."""
        metrics = PurchaseReturnManagementEngine.get_dashboard_metrics(self.db)
        self.assertIn("totalSupplierReturns", metrics)
        self.assertIn("fullPurchaseBillReturns", metrics)
        self.assertIn("partialPurchaseBillReturns", metrics)
        self.assertIn("separateMedicineReturns", metrics)
        self.assertIn("todayReturns", metrics)
        self.assertIn("thisMonthReturns", metrics)
        self.assertIn("totalReturnedQuantity", metrics)
        self.assertIn("totalReturnAmount", metrics)
        self.assertIn("creditNotesReceivedCount", metrics)
        self.assertIn("pendingCreditNotesCount", metrics)
        self.assertIn("pendingSupplierRefundsCount", metrics)
        self.assertIn("completedSupplierReturns", metrics)

if __name__ == '__main__':
    unittest.main()
