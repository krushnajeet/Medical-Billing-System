import unittest
import os
import shutil
import json
from python_app.core.database import JSONDatabase
from python_app.core.customer_management import CustomerManagementEngine, seed_default_customers_if_empty
from python_app.core.models import Customer

class TestCustomerManagement(unittest.TestCase):
    def setUp(self):
        self.test_dir = os.path.join(os.path.dirname(__file__), "test_data_dir")
        os.makedirs(self.test_dir, exist_ok=True)
        store_file = os.path.join(self.test_dir, "medical_shop_store.json")
        initial_data = {
            "sequences": {},
            "tables": {
                "customers": [],
                "sales": [
                    {
                        "invoiceNumber": "INV-TEST-001",
                        "customerId": "CUST000001",
                        "customerName": "Ramesh Verma",
                        "grandTotal": 1250.0,
                        "status": "COMPLETED",
                        "createdAt": "2026-11-20T10:00:00"
                    },
                    {
                        "invoiceNumber": "INV-TEST-002",
                        "customerId": "CUST000001",
                        "customerName": "Ramesh Verma",
                        "grandTotal": 500.0,
                        "status": "COMPLETED",
                        "createdAt": "2026-11-22T10:00:00"
                    }
                ],
                "customer_payments": []
            }
        }
        with open(store_file, "w", encoding="utf-8") as f:
            json.dump(initial_data, f)
        self.db = JSONDatabase(self.test_dir)

    def tearDown(self):
        JSONDatabase._instance = None
        JSONDatabase._active_data_dir = 'data'
        if os.path.exists(self.test_dir):
            try:
                shutil.rmtree(self.test_dir)
            except Exception:
                pass

    def test_seed_and_metrics(self):
        count = seed_default_customers_if_empty(self.db)
        self.assertEqual(count, 7)

        metrics = CustomerManagementEngine.get_dashboard_metrics(self.db)
        self.assertEqual(metrics["totalRegistered"], 7)
        self.assertEqual(metrics["activeCustomers"], 7)
        self.assertGreater(metrics["totalRevenue"], 0)
        self.assertEqual(metrics["returningCustomers"], 1)

    def test_customer_model_serialization(self):
        c = Customer(
            id="CUST000999",
            name="Suresh Kumar",
            mobile="9876543210",
            gender="Male",
            dateOfBirth="1990-05-15",
            outstandingBalance=150.50
        )
        d = c.to_dict()
        self.assertEqual(d["customerId"], "CUST000999")
        # In JSON store, financial values are serialized to minor units string
        self.assertEqual(str(d["outstandingBalance"]), "15050")

        c2 = Customer.from_dict(d)
        self.assertEqual(c2.id, "CUST000999")
        self.assertEqual(c2.outstandingBalance, 150.50)

    def test_payment_recording(self):
        seed_default_customers_if_empty(self.db)
        profile_before = CustomerManagementEngine.get_customer_profile(self.db, "CUST000001")
        initial_due = profile_before["customer"]["outstandingBalance"]
        self.assertEqual(initial_due, 1250.0)

        # Record partial payment of 250.00
        res = CustomerManagementEngine.record_payment(
            self.db,
            customer_id="CUST000001",
            amount=250.0,
            payment_mode="UPI",
            reference_number="UPI12345678",
            notes="Partial settlement"
        )
        self.assertEqual(res["newBalance"], 1000.0)

        # Profile check
        profile_after = CustomerManagementEngine.get_customer_profile(self.db, "CUST000001")
        self.assertEqual(profile_after["customer"]["outstandingBalance"], 1000.0)
        self.assertEqual(len(profile_after["paymentHistory"]), 1)
        self.assertEqual(profile_after["paymentHistory"][0]["paymentMode"], "UPI")

    def test_import_preview_and_commit(self):
        csv_content = (
            "Customer ID,Full Name,Mobile,Gender,Age,Category,City,Outstanding Balance\n"
            "CUST900001,Test Patient One,9811122233,Male,30,Regular,Pune,0\n"
            "CUST900002,Test Patient Two,9822233344,Female,28,VIP,Mumbai,120\n"
        ).encode("utf-8")

        preview = CustomerManagementEngine.parse_preview(csv_content, "test.csv")
        self.assertEqual(preview["totalRows"], 2)
        self.assertEqual(preview["validCount"], 2)
        self.assertEqual(preview["invalidCount"], 0)

        commit_res = CustomerManagementEngine.commit_import(
            self.db,
            preview["rows"],
            update_existing=True
        )
        self.assertEqual(commit_res["importedCount"], 2)

        # Check in DB
        customers = self.db._data["tables"]["customers"]
        cust1 = next((c for c in customers if c.get("id") == "CUST900001" or c.get("customerId") == "CUST900001"), None)
        self.assertIsNotNone(cust1)
        self.assertEqual(cust1["name"], "Test Patient One")

    def test_export_generation(self):
        seed_default_customers_if_empty(self.db)
        customers = self.db._data["tables"]["customers"]

        csv_bytes = CustomerManagementEngine.export_csv(customers)
        self.assertGreater(len(csv_bytes), 100)
        self.assertTrue(csv_bytes.startswith(b'\xef\xbb\xbf')) # UTF-8 BOM

        xlsx_bytes = CustomerManagementEngine.export_xlsx(customers)
        self.assertGreater(len(xlsx_bytes), 500)

        pdf_bytes = CustomerManagementEngine.export_pdf(customers, report_title="Test Directory")
        self.assertGreater(len(pdf_bytes), 1000)
        self.assertTrue(pdf_bytes.startswith(b'%PDF'))

if __name__ == "__main__":
    unittest.main()
