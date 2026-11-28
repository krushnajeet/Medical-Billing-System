# -*- coding: utf-8 -*-
import unittest
import os
import shutil
import tempfile
import json
from python_app.core.database import JSONDatabase
from python_app.core.sales_return_management import SalesReturnManagementEngine
from python_app.core.models import Sale, SaleItem, Medicine, MedicineBatch, Customer, to_minor_units

class TestSalesReturnManagement(unittest.TestCase):
    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        self.data_dir = os.path.join(self.test_dir, 'data')
        os.makedirs(self.data_dir, exist_ok=True)
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = self.data_dir
        self.db = JSONDatabase()

        # Seed medicine
        self.med = {
            "id": "MED001",
            "medicineId": "MED001",
            "name": "Paracetamol 500mg",
            "genericName": "Paracetamol",
            "category": "Tablet",
            "stock": 50,
            "quantity": 50,
            "mrp": "2000",
            "unitPrice": "1500",
            "gstRate": 12.0
        }
        self.batch = {
            "id": "BAT001",
            "medicineId": "MED001",
            "batchNumber": "BATCH-P10",
            "quantity": "50",
            "expiryDate": "2027-12-31",
            "mrp": "2000",
            "sellingPrice": "1500"
        }
        self.customer = {
            "id": "CUST001",
            "customerId": "CUST001",
            "name": "Ramesh Kumar",
            "phone": "9876543210",
            "creditBalance": "0"
        }
        # Original Sale: 10 units sold @ 15.00 INR each (1500 minor units)
        self.sale = {
            "id": "SALE001",
            "invoiceNumber": "INV-2026-0001",
            "saleDate": "2026-11-20T10:00:00Z",
            "customerId": "CUST001",
            "customerName": "Ramesh Kumar",
            "customerPhone": "9876543210",
            "status": "COMPLETED",
            "grandTotal": "16800",  # 150 + 18 GST = 168.00 INR
            "items": [
                {
                    "medicineId": "MED001",
                    "medicineName": "Paracetamol 500mg",
                    "batchNumber": "BATCH-P10",
                    "quantity": 10,
                    "unitPrice": "1500",
                    "mrp": "2000",
                    "discountPercent": 0.0,
                    "gstRate": 12.0,
                    "taxableAmount": "15000",
                    "taxAmount": "1800",
                    "totalAmount": "16800"
                }
            ]
        }

        self.db._data['tables']['medicines'] = [self.med]
        self.db._data['tables']['medicine_batches'] = [self.batch]
        self.db._data['tables']['customers'] = [self.customer]
        self.db._data['tables']['sales'] = [self.sale]
        self.db._data['tables']['returns'] = []
        self.db._data['tables']['inventory_transactions'] = []
        self.db.save()

    def tearDown(self):
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = 'data'
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_01_search_original_sales_and_remaining_quantity(self):
        """Test search and remaining returnable quantity calculation."""
        results = SalesReturnManagementEngine.search_original_sales(self.db, "INV-2026-0001")
        self.assertEqual(len(results), 1)
        bill = results[0]
        self.assertTrue(bill['hasReturnableItems'])
        self.assertEqual(bill['items'][0]['remainingReturnableQuantity'], 10)
        self.assertEqual(bill['items'][0]['alreadyReturnedQuantity'], 0)

    def test_02_create_saleable_return_restocks_inventory(self):
        """Test creating a SALEABLE return restocks batch and master medicine stock."""
        data = {
            "originalInvoiceNumber": "INV-2026-0001",
            "returnReason": "Customer Return",
            "condition": "SALEABLE",
            "refundMethod": "CASH",
            "items": [
                {
                    "medicineId": "MED001",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 4,
                    "condition": "SALEABLE"
                }
            ]
        }
        ret = SalesReturnManagementEngine.create_sales_return(self.db, data)
        self.assertTrue(ret.returnNumber.startswith("SR-"))
        self.assertEqual(ret.totalReturnAmount, 67.2)  # 4 * 15 = 60 + 12% = 67.20
        self.assertEqual(ret.refundStatus, "REFUNDED")

        # Verify stock incremented by 4
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        batch = self.db._data['tables']['medicine_batches'][0]
        self.assertEqual(med['stock'], 54)
        self.assertEqual(batch['quantity'], "54")

        # Check remaining returnable quantity now is 6
        sale_state = SalesReturnManagementEngine.get_original_sale_with_return_state(self.db, "INV-2026-0001")
        self.assertEqual(sale_state['items'][0]['alreadyReturnedQuantity'], 4)
        self.assertEqual(sale_state['items'][0]['remainingReturnableQuantity'], 6)

    def test_03_excess_quantity_rejected(self):
        """Test that attempting to return more than remaining returnable quantity raises an error."""
        data = {
            "originalInvoiceNumber": "INV-2026-0001",
            "items": [
                {
                    "medicineId": "MED001",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 15
                }
            ]
        }
        with self.assertRaises(ValueError) as ctx:
            SalesReturnManagementEngine.create_sales_return(self.db, data)
        self.assertIn("exceeds remaining returnable quantity", str(ctx.exception))

    def test_04_damaged_return_does_not_restock_saleable_inventory(self):
        """Test that DAMAGED or EXPIRED return does not add to saleable stock."""
        data = {
            "originalInvoiceNumber": "INV-2026-0001",
            "returnReason": "Broken Seal",
            "condition": "DAMAGED",
            "refundMethod": "STORE_CREDIT",
            "items": [
                {
                    "medicineId": "MED001",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 2,
                    "condition": "DAMAGED"
                }
            ]
        }
        ret = SalesReturnManagementEngine.create_sales_return(self.db, data)
        self.assertEqual(ret.condition, "DAMAGED")

        # Stock should remain 50
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        batch = self.db._data['tables']['medicine_batches'][0]
        self.assertEqual(med['stock'], 50)
        self.assertEqual(batch['quantity'], "50")

        # Customer credit should be credited with 2 * 16.80 = 33.60 INR (3360 minor units)
        cust = self.db._data['tables']['customers'][0]
        self.assertEqual(cust['creditBalance'], "3360")

    def test_05_cancel_sales_return_reverses_stock(self):
        """Test that cancelling a sales return properly reverses the restocked inventory."""
        data = {
            "originalInvoiceNumber": "INV-2026-0001",
            "condition": "SALEABLE",
            "items": [
                {"medicineId": "MED001", "batchNumber": "BATCH-P10", "returnQuantity": 5}
            ]
        }
        ret = SalesReturnManagementEngine.create_sales_return(self.db, data)
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 55)

        # Cancel return
        res = SalesReturnManagementEngine.cancel_sales_return(self.db, ret.returnNumber, "Customer changed mind")
        self.assertTrue(res['success'])
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 50)
        self.assertEqual(self.db._data['tables']['returns'][0]['status'], 'CANCELLED')

    def test_06_pdf_and_export_generation(self):
        """Test ReportLab PDF voucher and export functions."""
        data = {
            "originalInvoiceNumber": "INV-2026-0001",
            "condition": "SALEABLE",
            "items": [
                {"medicineId": "MED001", "batchNumber": "BATCH-P10", "returnQuantity": 2}
            ]
        }
        ret = SalesReturnManagementEngine.create_sales_return(self.db, data)
        pdf_bytes = SalesReturnManagementEngine.generate_sales_return_voucher_pdf(self.db, ret.returnNumber)
        self.assertGreater(len(pdf_bytes), 1000)
        self.assertTrue(pdf_bytes.startswith(b'%PDF'))

        # CSV and XLSX
        csv_bytes = SalesReturnManagementEngine.export_sales_returns_csv([ret.to_dict()])
        self.assertIn(b"INV-2026-0001", csv_bytes)

        xlsx_bytes = SalesReturnManagementEngine.export_sales_returns_xlsx([ret.to_dict()])
        self.assertGreater(len(xlsx_bytes), 500)

    def test_07_full_bill_return(self):
        """Test Option A: Full Original Bill Return returns all remaining items, prevents over-return."""
        # Perform full bill return on INV-2026-0001 (10 units)
        data = {
            "originalInvoiceNumber": "INV-2026-0001",
            "returnReason": "Patient Discharged Early",
            "physicalCondition": "INTACT",
            "packagingCondition": "ORIGINAL_SEALED",
            "sealCondition": "INTACT",
            "inspectionResult": "SALEABLE",
            "inspectionNotes": "Verified unopened blister packs",
            "refundMethod": "CASH",
            "refundStatus": "REFUNDED"
        }
        ret = SalesReturnManagementEngine.create_full_bill_return(self.db, data, current_user={"username": "Pharmacist Admin"})
        self.assertEqual(ret.returnType, "FULL_BILL_RETURN")
        self.assertEqual(ret.originalInvoiceNumber, "INV-2026-0001")
        self.assertEqual(ret.totalReturnAmount, 168.0)  # 10 units * (15.00 + 12% GST)
        self.assertEqual(ret.refundStatus, "REFUNDED")
        self.assertEqual(len(ret.items), 1)
        self.assertEqual(ret.items[0]['returnQuantity'], 10)

        # Inventory check: 50 + 10 = 60
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        batch = self.db._data['tables']['medicine_batches'][0]
        self.assertEqual(med['stock'], 60)
        self.assertEqual(batch['quantity'], "60")

        # Second full return attempt must fail
        with self.assertRaises(ValueError) as ctx:
            SalesReturnManagementEngine.create_full_bill_return(self.db, data, current_user={"username": "Pharmacist Admin"})
        self.assertIn("already been returned", str(ctx.exception))

    def test_08_partial_bill_return(self):
        """Test Option B: Partial Bill Return allows selecting specific items and repeated partial returns."""
        # First partial return: 3 units
        data1 = {
            "originalInvoiceNumber": "INV-2026-0001",
            "returnReason": "Excess medicine prescribed",
            "refundMethod": "UPI",
            "refundReference": "UPI-RET-12345",
            "items": [
                {
                    "medicineId": "MED001",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 3,
                    "condition": "SALEABLE",
                    "physicalCondition": "INTACT",
                    "packagingCondition": "ORIGINAL_SEALED",
                    "sealCondition": "INTACT"
                }
            ]
        }
        ret1 = SalesReturnManagementEngine.create_partial_bill_return(self.db, data1, current_user={"username": "Pharmacist"})
        self.assertEqual(ret1.returnType, "PARTIAL_BILL_RETURN")
        self.assertEqual(ret1.totalReturnAmount, 50.4)  # 3 * 16.80 = 50.40
        self.assertEqual(ret1.items[0]['returnQuantity'], 3)

        # Remaining returnable should be 7
        bill_state = SalesReturnManagementEngine.get_original_sale_with_return_state(self.db, "INV-2026-0001")
        self.assertEqual(bill_state['items'][0]['alreadyReturnedQuantity'], 3)
        self.assertEqual(bill_state['items'][0]['remainingReturnableQuantity'], 7)

        # Second partial return: 4 units
        data2 = {
            "originalInvoiceNumber": "INV-2026-0001",
            "returnReason": "Allergy to medicine",
            "refundMethod": "CASH",
            "items": [
                {
                    "medicineId": "MED001",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 4,
                    "condition": "SALEABLE",
                    "physicalCondition": "INTACT",
                    "packagingCondition": "ORIGINAL_SEALED",
                    "sealCondition": "INTACT"
                }
            ]
        }
        ret2 = SalesReturnManagementEngine.create_partial_bill_return(self.db, data2, current_user={"username": "Pharmacist"})
        self.assertEqual(ret2.totalReturnAmount, 67.2)

        # Remaining returnable should now be 3
        bill_state2 = SalesReturnManagementEngine.get_original_sale_with_return_state(self.db, "INV-2026-0001")
        self.assertEqual(bill_state2['items'][0]['alreadyReturnedQuantity'], 7)
        self.assertEqual(bill_state2['items'][0]['remainingReturnableQuantity'], 3)

        # Attempting to return 5 units now must fail (exceeds remaining 3)
        data3 = {
            "originalInvoiceNumber": "INV-2026-0001",
            "items": [
                {
                    "medicineId": "MED001",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 5
                }
            ]
        }
        with self.assertRaises(ValueError) as ctx:
            SalesReturnManagementEngine.create_partial_bill_return(self.db, data3)
        self.assertIn("exceeds remaining returnable quantity", str(ctx.exception))

    def test_09_separate_medicine_return_unverified_and_manager_approval(self):
        """Test Option C: Separate Return without bill requires manager approval before restocking."""
        data = {
            "customerMode": "manual",
            "customerName": "Anita Devi",
            "customerMobile": "9123456789",
            "returnReason": "Doctor stopped medication",
            "verificationStatus": "UNVERIFIED",
            "verificationNotes": "No bill found from last week. Manual verification by batch.",
            "physicalCondition": "INTACT",
            "packagingCondition": "ORIGINAL_SEALED",
            "sealCondition": "INTACT",
            "refundMethod": "CASH",
            "refundAmount": 45.0,
            "managerAuthorized": False,  # Not authorized upfront
            "items": [
                {
                    "medicineId": "MED001",
                    "medicineName": "Paracetamol 500mg",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 3,
                    "unitPrice": 15.0,
                    "condition": "SALEABLE",
                    "physicalCondition": "INTACT",
                    "packagingCondition": "ORIGINAL_SEALED",
                    "sealCondition": "INTACT"
                }
            ]
        }
        ret = SalesReturnManagementEngine.create_separate_medicine_return(self.db, data, current_user={"username": "Pharmacist"})
        self.assertEqual(ret.returnType, "SEPARATE_MEDICINE_RETURN")
        self.assertFalse(ret.isOriginalInvoiceVerified)
        self.assertEqual(ret.originalInvoiceNumber, "UNVERIFIED / NO ORIGINAL INVOICE")
        self.assertEqual(ret.approvalStatus, "PENDING_APPROVAL")
        self.assertEqual(ret.refundStatus, "PENDING_APPROVAL")

        # Inventory must NOT be restocked yet
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        self.assertEqual(med['stock'], 50)

        # Manager approves the return
        res = SalesReturnManagementEngine.approve_sales_return(
            self.db, ret.returnNumber, approver_name="Store Manager", notes="Approved after inspecting medicine seal"
        )
        self.assertTrue(res['success'])

        # Now inventory MUST be restocked by 3
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        self.assertEqual(med['stock'], 53)

        # Return status should be updated
        r_saved = self.db._data['tables']['returns'][-1]
        self.assertEqual(r_saved['approvalStatus'], "APPROVED")
        self.assertEqual(r_saved['approvedBy'], "Store Manager")
        self.assertEqual(r_saved['refundStatus'], "REFUNDED")

    def test_10_separate_medicine_return_manager_rejection(self):
        """Test Option C rejection: manager rejects return, no inventory restock occurs."""
        data = {
            "customerMode": "manual",
            "customerName": "Suresh Patel",
            "customerMobile": "9988776655",
            "returnReason": "Expired stock claim",
            "verificationStatus": "UNVERIFIED",
            "managerAuthorized": False,
            "items": [
                {
                    "medicineId": "MED001",
                    "medicineName": "Paracetamol 500mg",
                    "batchNumber": "BATCH-P10",
                    "returnQuantity": 2,
                    "unitPrice": 15.0,
                    "condition": "SALEABLE"
                }
            ]
        }
        ret = SalesReturnManagementEngine.create_separate_medicine_return(self.db, data, current_user={"username": "Staff"})
        res = SalesReturnManagementEngine.reject_sales_return(
            self.db, ret.returnNumber, rejector_name="Store Manager", reason="Medicine is past 15 days return window"
        )
        self.assertTrue(res['success'])

        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        self.assertEqual(med['stock'], 50)  # Stock untouched
        r_saved = self.db._data['tables']['returns'][-1]
        self.assertEqual(r_saved['approvalStatus'], "REJECTED")
        self.assertEqual(r_saved['rejectionReason'], "Medicine is past 15 days return window")

    def test_11_verify_previous_sales_tool(self):
        """Test scanning past sales by customer mobile and batch number."""
        # Find sale by customer mobile
        res = SalesReturnManagementEngine.verify_previous_sales(self.db, customer_phone="9876543210")
        self.assertGreater(len(res), 0)
        self.assertEqual(res[0]['invoiceNumber'], "INV-2026-0001")

        # Find sale by batch number
        res2 = SalesReturnManagementEngine.verify_previous_sales(self.db, batch_number="BATCH-P10")
        self.assertGreater(len(res2), 0)
        self.assertEqual(res2[0]['invoiceNumber'], "INV-2026-0001")

    def test_12_dashboard_kpis_breakdown(self):
        """Test 10 KPI summary calculations including return type breakdown."""
        # Seed 1 full bill return and 1 separate return
        data_a = {
            "originalInvoiceNumber": "INV-2026-0001",
            "returnReason": "Unused",
            "condition": "SALEABLE",
            "refundMethod": "CASH",
            "items": [{"medicineId": "MED001", "batchNumber": "BATCH-P10", "returnQuantity": 2}]
        }
        SalesReturnManagementEngine.create_full_bill_return(self.db, data_a, current_user={"username": "Admin"})

        metrics = SalesReturnManagementEngine.get_dashboard_metrics(self.db)
        self.assertEqual(metrics['totalSalesReturns'], 1)
        self.assertEqual(metrics['fullBillReturns'], 1)
        self.assertEqual(metrics['partialBillReturns'], 0)
        self.assertEqual(metrics['separateMedicineReturns'], 0)
        self.assertGreater(metrics['totalReturnAmount'], 0)

if __name__ == '__main__':
    unittest.main()
