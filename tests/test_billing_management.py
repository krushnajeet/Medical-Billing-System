# -*- coding: utf-8 -*-
import unittest
import os
import shutil
import tempfile
import json
from python_app.core.database import JSONDatabase
from python_app.core.billing_management import BillingManagementEngine
from python_app.core.models import Sale, Customer, Medicine, MedicineBatch, to_minor_units

class TestBillingManagement(unittest.TestCase):
    def setUp(self):
        self.test_dir = tempfile.mkdtemp()
        self.data_dir = os.path.join(self.test_dir, 'data')
        os.makedirs(self.data_dir, exist_ok=True)
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = self.data_dir
        self.db = JSONDatabase()

        # Seed existing customer
        self.cust = {
            "id": "CUST001",
            "customerId": "CUST001",
            "name": "Rajesh Kumar Sharma",
            "mobile": "9823012345",
            "phone": "9823012345",
            "address": "Flat 402, Sai Vihar, Pune",
            "totalPurchases": "0",
            "outstandingBalance": "0",
            "status": "ACTIVE"
        }

        # Seed medicines
        self.med1 = {
            "id": "MED001",
            "medicineId": "MED001",
            "name": "Paracetamol 650mg",
            "stock": 100,
            "quantity": 100
        }
        self.batch1 = {
            "id": "BAT001",
            "medicineId": "MED001",
            "batchNumber": "PCM-2026-A",
            "quantity": "100",
            "expiryDate": "2027-12-31",
            "sellingPrice": "3000", # 30.00 INR
            "mrp": "3500"
        }

        self.med2 = {
            "id": "MED002",
            "medicineId": "MED002",
            "name": "Amoxicillin 500mg",
            "stock": 50,
            "quantity": 50
        }
        self.batch2 = {
            "id": "BAT002",
            "medicineId": "MED002",
            "batchNumber": "AMX-88",
            "quantity": "50",
            "expiryDate": "2027-10-31",
            "sellingPrice": "8000", # 80.00 INR
            "mrp": "9500"
        }

        self.med3 = {
            "id": "MED003",
            "medicineId": "MED003",
            "name": "Cetirizine 10mg",
            "stock": 60,
            "quantity": 60
        }
        self.batch3 = {
            "id": "BAT003",
            "medicineId": "MED003",
            "batchNumber": "CTZ-55",
            "quantity": "60",
            "expiryDate": "2028-05-31",
            "sellingPrice": "1500", # 15.00 INR
            "mrp": "2000"
        }

        self.db._data['tables']['customers'] = [self.cust]
        self.db._data['tables']['medicines'] = [self.med1, self.med2, self.med3]
        self.db._data['tables']['medicine_batches'] = [self.batch1, self.batch2, self.batch3]
        self.db._data['tables']['sales'] = []
        self.db._data['tables']['sale_returns'] = []
        self.db._data['tables']['inventory_transactions'] = []
        self.db.save()

    def tearDown(self):
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = 'data'
        shutil.rmtree(self.test_dir, ignore_errors=True)

    def test_01_method_a_existing_patient_billing(self):
        """Test Method A: Create bill using existing registered patient."""
        bill_data = {
            "customerId": "CUST001",
            "customerName": "Rajesh Kumar Sharma",
            "customerPhone": "9823012345",
            "patientAddress": "Temporary Pune Clinic Address",
            "paymentMode": "CASH",
            "paidAmount": 60.0,
            "items": [
                {
                    "medicineId": "MED001",
                    "medicineName": "Paracetamol 650mg",
                    "batchNumber": "PCM-2026-A",
                    "quantity": 2,
                    "unitPrice": 30.0,
                    "mrp": 35.0,
                    "discountPercent": 0.0,
                    "gstRate": 12.0
                }
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        self.assertTrue(sale.invoiceNumber.startswith("INV-"))
        self.assertEqual(sale.patientType, "REGISTERED")
        self.assertEqual(sale.customerId, "CUST001")
        self.assertEqual(sale.grandTotal, 60.0)
        self.assertEqual(sale.paidAmount, 60.0)
        self.assertEqual(sale.paymentStatus, "PAID")

        # Verify stock decremented: 100 - 2 = 98
        self.db.load()
        med = self.db._data['tables']['medicines'][0]
        batch = self.db._data['tables']['medicine_batches'][0]
        self.assertEqual(med['stock'], 98)
        self.assertEqual(batch['quantity'], "98")

        # Verify customer purchase total updated
        cust = self.db._data['tables']['customers'][0]
        self.assertEqual(cust['totalPurchases'], "6000")  # 60.00 in minor units
        # Permanent address should NOT be silently changed
        self.assertEqual(cust['address'], "Flat 402, Sai Vihar, Pune")

    def test_02_method_b_walkin_unregistered_patient_billing(self):
        """Test Method B: Walk-in / Unregistered patient billing without saving profile."""
        bill_data = {
            "patientType": "WALK_IN",
            "customerName": "Walk-in Patient Sneha",
            "customerPhone": "9123456780",
            "paymentMode": "UPI",
            "items": [
                {
                    "medicineId": "MED003",
                    "medicineName": "Cetirizine 10mg",
                    "batchNumber": "CTZ-55",
                    "quantity": 4,
                    "unitPrice": 15.0,
                    "mrp": 20.0
                }
            ]
        }
        initial_cust_count = len(self.db._data['tables']['customers'])
        sale = BillingManagementEngine.create_sale(self.db, bill_data)

        self.assertEqual(sale.patientType, "WALK_IN")
        self.assertEqual(sale.customerId, "")
        self.assertEqual(sale.grandTotal, 60.0)
        self.assertEqual(sale.customerName, "Walk-in Patient Sneha")

        # Verify NO new customer record created
        self.db.load()
        self.assertEqual(len(self.db._data['tables']['customers']), initial_cust_count)

    def test_03_method_c_create_patient_and_bill(self):
        """Test Method C: Create new patient and bill together."""
        bill_data = {
            "createNewPatient": True,
            "customerName": "Vikram Adhikari",
            "customerPhone": "9881122334",
            "patientAddress": "Kothrud, Pune",
            "patientGender": "Male",
            "patientAge": 38,
            "paymentMode": "CARD",
            "items": [
                {
                    "medicineId": "MED002",
                    "medicineName": "Amoxicillin 500mg",
                    "batchNumber": "AMX-88",
                    "quantity": 1,
                    "unitPrice": 80.0,
                    "mrp": 95.0
                }
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        self.assertEqual(sale.patientType, "REGISTERED")
        self.assertTrue(sale.customerId.startswith("CUST-"))

        # Verify customer was created
        self.db.load()
        created_cust = None
        for c in self.db._data['tables']['customers']:
            if c.get('customerId') == sale.customerId:
                created_cust = c
                break
        self.assertIsNotNone(created_cust)
        self.assertEqual(created_cust['name'], "Vikram Adhikari")
        self.assertEqual(created_cust['mobile'], "9881122334")
        self.assertEqual(created_cust['totalPurchases'], "8000")

    def test_04_multi_medicine_cart_and_calculations(self):
        """Test bill containing multiple medicines with line item discounts and GST."""
        bill_data = {
            "customerName": "Multi Medicine Patient",
            "paymentMode": "CASH",
            "billDiscountPercent": 5.0,  # 5% overall bill discount
            "items": [
                {
                    "medicineId": "MED001",
                    "medicineName": "Paracetamol 650mg",
                    "batchNumber": "PCM-2026-A",
                    "quantity": 10,
                    "unitPrice": 30.0,
                    "mrp": 35.0,
                    "discountPercent": 10.0,  # 10% item discount
                    "gstRate": 12.0
                },
                {
                    "medicineId": "MED002",
                    "medicineName": "Amoxicillin 500mg",
                    "batchNumber": "AMX-88",
                    "quantity": 2,
                    "unitPrice": 80.0,
                    "mrp": 95.0,
                    "discountPercent": 0.0,
                    "gstRate": 18.0
                },
                {
                    "medicineId": "MED003",
                    "medicineName": "Cetirizine 10mg",
                    "batchNumber": "CTZ-55",
                    "quantity": 5,
                    "unitPrice": 15.0,
                    "mrp": 20.0,
                    "discountPercent": 0.0,
                    "gstRate": 5.0
                }
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        self.assertEqual(len(sale.items), 3)

        # Item 1: 10 * 30 = 300 - 10% (30) = 270.0
        # Item 2: 2 * 80 = 160.0
        # Item 3: 5 * 15 = 75.0
        # Sum before bill discount = 270 + 160 + 75 = 505.0
        # Bill discount 5%: 505 * 0.05 = 25.25 -> 479.75 -> round to 480.0
        self.assertEqual(sale.grandTotal, 480.0)
        self.assertEqual(sale.subtotal, 535.0)  # 300 + 160 + 75

    def test_05_insufficient_stock_prevented(self):
        """Test that selling more than available stock is strictly blocked."""
        bill_data = {
            "customerName": "Overstock Patient",
            "items": [
                {
                    "medicineId": "MED002",
                    "medicineName": "Amoxicillin 500mg",
                    "batchNumber": "AMX-88",
                    "quantity": 999,  # only 50 available
                    "unitPrice": 80.0
                }
            ]
        }
        with self.assertRaises(ValueError) as ctx:
            BillingManagementEngine.create_sale(self.db, bill_data)
        self.assertIn("Insufficient stock", str(ctx.exception))

    def test_06_reportlab_a4_invoice_and_duplicate_pdf(self):
        """Test professional ReportLab A4 invoice PDF and duplicate generation."""
        bill_data = {
            "customerName": "A4 PDF Patient",
            "paymentMode": "UPI",
            "items": [
                {
                    "medicineId": "MED001",
                    "medicineName": "Paracetamol 650mg",
                    "batchNumber": "PCM-2026-A",
                    "quantity": 2,
                    "unitPrice": 30.0
                }
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)

        # Original A4 PDF
        pdf_bytes = BillingManagementEngine.generate_invoice_pdf(self.db, sale.invoiceNumber, is_duplicate=False)
        self.assertTrue(pdf_bytes.startswith(b'%PDF'))
        self.assertGreater(len(pdf_bytes), 2000)

        # Duplicate A4 PDF
        dup_bytes = BillingManagementEngine.generate_invoice_pdf(self.db, sale.invoiceNumber, is_duplicate=True)
        self.assertTrue(dup_bytes.startswith(b'%PDF'))
        self.assertGreater(len(dup_bytes), 2000)

    def test_07_compact_80mm_thermal_receipt_pdf(self):
        """Test compact 80mm thermal receipt PDF generation."""
        bill_data = {
            "customerName": "Thermal Patient",
            "paymentMode": "CASH",
            "items": [
                {
                    "medicineId": "MED003",
                    "medicineName": "Cetirizine 10mg",
                    "batchNumber": "CTZ-55",
                    "quantity": 3,
                    "unitPrice": 15.0
                }
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        thermal_pdf = BillingManagementEngine.generate_thermal_receipt_pdf(self.db, sale.invoiceNumber, paper_width_mm=80)
        self.assertTrue(thermal_pdf.startswith(b'%PDF'))
        self.assertGreater(len(thermal_pdf), 1500)

    def test_08_search_bills_and_filters(self):
        """Test multi-criteria bill searching."""
        # Create 2 sales
        s1 = BillingManagementEngine.create_sale(self.db, {
            "customerId": "CUST001",
            "customerName": "Rajesh Kumar Sharma",
            "paymentMode": "CASH",
            "items": [{"medicineId": "MED001", "batchNumber": "PCM-2026-A", "quantity": 1, "unitPrice": 30.0}]
        })
        s2 = BillingManagementEngine.create_sale(self.db, {
            "customerName": "Pooja Deshmukh",
            "paymentMode": "CARD",
            "items": [{"medicineId": "MED002", "batchNumber": "AMX-88", "quantity": 1, "unitPrice": 80.0}]
        })

        res_name = BillingManagementEngine.search_bills(self.db, query="Rajesh")
        self.assertEqual(res_name['total'], 1)
        self.assertEqual(res_name['sales'][0]['invoiceNumber'], s1.invoiceNumber)

        res_pmode = BillingManagementEngine.search_bills(self.db, payment_mode="CARD")
        self.assertEqual(res_pmode['total'], 1)
        self.assertEqual(res_pmode['sales'][0]['invoiceNumber'], s2.invoiceNumber)

    def test_09_subsequent_payment_on_credit_bill(self):
        """Test recording additional payment against a credit/partially paid bill."""
        bill_data = {
            "customerName": "Credit Patient",
            "paymentMode": "CREDIT",
            "paidAmount": 20.0,  # Total will be 60.0, paid 20.0, balance due 40.0
            "items": [
                {"medicineId": "MED001", "batchNumber": "PCM-2026-A", "quantity": 2, "unitPrice": 30.0}
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        self.assertEqual(sale.paymentStatus, "PARTIAL")
        self.assertEqual(sale.outstandingAmount, 40.0)

        # Pay remaining 40.0
        pay_res = BillingManagementEngine.add_payment_to_bill(
            self.db,
            invoice_ref=sale.invoiceNumber,
            payment_data={"amount": 40.0, "paymentMode": "UPI", "referenceNumber": "UPI-TXN-999"}
        )
        self.assertTrue(pay_res['success'])
        self.assertEqual(pay_res['paymentStatus'], "PAID")
        self.assertEqual(pay_res['outstandingAmount'], 0.0)

    def test_10_cancel_bill_and_stock_restoration(self):
        """Test bill cancellation restores stock and records audit."""
        bill_data = {
            "customerName": "Cancel Test Patient",
            "paymentMode": "CASH",
            "items": [
                {"medicineId": "MED001", "batchNumber": "PCM-2026-A", "quantity": 5, "unitPrice": 30.0}
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 95)

        # Cancel bill
        cancel_res = BillingManagementEngine.cancel_bill(
            self.db,
            invoice_ref=sale.invoiceNumber,
            reason="Customer cancelled order at counter",
            cancelled_by="Manager Amit"
        )
        self.assertTrue(cancel_res['success'])

        # Verify stock restored to 100
        self.db.load()
        self.assertEqual(self.db._data['tables']['medicines'][0]['stock'], 100)
        self.assertEqual(self.db._data['tables']['medicine_batches'][0]['quantity'], "100")

    def test_11_link_unregistered_bill_to_patient(self):
        """Test retroactively linking a walk-in bill to an existing patient."""
        bill_data = {
            "patientType": "WALK_IN",
            "customerName": "Walk-in Cash Customer",
            "paymentMode": "CASH",
            "items": [
                {"medicineId": "MED001", "batchNumber": "PCM-2026-A", "quantity": 1, "unitPrice": 30.0}
            ]
        }
        sale = BillingManagementEngine.create_sale(self.db, bill_data)
        self.assertEqual(sale.customerId, "")

        # Link to Rajesh (CUST001)
        link_res = BillingManagementEngine.link_unregistered_bill_to_patient(
            self.db,
            invoice_ref=sale.invoiceNumber,
            customer_id="CUST001",
            performed_by="Cashier",
            notes="Customer showed loyalty card after invoice generation"
        )
        self.assertTrue(link_res['success'])

        # Verify bill now linked to CUST001
        detail = BillingManagementEngine.get_bill_detail(self.db, sale.invoiceNumber)
        self.assertEqual(detail['customerId'], "CUST001")
        self.assertEqual(detail['patientType'], "REGISTERED")

    def test_12_dashboard_kpis_and_reports(self):
        """Test calculation of billing dashboard KPIs and report generation."""
        BillingManagementEngine.create_sale(self.db, {
            "customerName": "Report Patient 1",
            "paymentMode": "CASH",
            "items": [{"medicineId": "MED001", "batchNumber": "PCM-2026-A", "quantity": 1, "unitPrice": 30.0}]
        })
        BillingManagementEngine.create_sale(self.db, {
            "customerName": "Report Patient 2",
            "paymentMode": "UPI",
            "items": [{"medicineId": "MED002", "batchNumber": "AMX-88", "quantity": 1, "unitPrice": 80.0}]
        })

        metrics = BillingManagementEngine.get_dashboard_metrics(self.db)
        self.assertEqual(metrics['totalSalesCount'], 2)
        self.assertEqual(metrics['totalSalesAmount'], 110.0)

        rep = BillingManagementEngine.get_billing_reports(self.db, "DAILY_SALES")
        self.assertEqual(rep['totalBills'], 2)
        self.assertEqual(rep['totalSalesAmount'], 110.0)

        # Export test
        csv_bytes = BillingManagementEngine.export_sales_csv(rep['sales'])
        self.assertIn(b"Report Patient 1", csv_bytes)

        xlsx_bytes = BillingManagementEngine.export_sales_xlsx(rep['sales'])
        self.assertGreater(len(xlsx_bytes), 1000)

if __name__ == '__main__':
    unittest.main()
