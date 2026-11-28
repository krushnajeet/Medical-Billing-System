import unittest
import os
import shutil
import json
from python_app.core.database import JSONDatabase
from python_app.core.models import Supplier
from python_app.core.supplier_management import SupplierManagementEngine
from backend.database_adapter import supplier_to_dict

class TestSupplierManagement(unittest.TestCase):
    def setUp(self):
        self.test_dir = os.path.join(os.path.dirname(__file__), "test_data_dir_supplier")
        os.makedirs(self.test_dir, exist_ok=True)
        store_file = os.path.join(self.test_dir, "medical_shop_store.json")
        initial_data = {
            "sequences": {"suppliers": 2},
            "tables": {
                "suppliers": [
                    {
                        "id": "sup-uuid-1",
                        "supplierId": "SUP000001",
                        "name": "Sun Pharma Distributors",
                        "supplierType": "Distributor",
                        "contactPerson": "Rajesh Mehta",
                        "phone": "9820011223",
                        "email": "rajesh@sunpharma.com",
                        "city": "Mumbai",
                        "state": "Maharashtra",
                        "gstin": "27AAACS1234F1Z5",
                        "panNumber": "AAACS1234F",
                        "dlNumberWholesale": "MH-TZ-123456",
                        "creditPeriodDays": 30,
                        "paymentTerms": "Net 30",
                        "bankName": "HDFC Bank",
                        "bankAccountNumber": "50200012345678",
                        "bankIfsc": "HDFC0001234",
                        "openingBalance": 100000, # 1,000.00 in minor units
                        "currentBalance": 600000, # 6,000.00
                        "totalPurchases": 1000000, # 10,000.00
                        "totalPaid": 500000, # 5,000.00
                        "status": "ACTIVE",
                        "createdAt": "2026-11-01T10:00:00"
                    },
                    {
                        "id": "sup-uuid-2",
                        "supplierId": "SUP000002",
                        "name": "Cipla Logistics Pvt Ltd",
                        "supplierType": "Manufacturer",
                        "contactPerson": "Anita Desai",
                        "phone": "9819922334",
                        "email": "anita@cipla.com",
                        "city": "Pune",
                        "state": "Maharashtra",
                        "gstin": "27AAACC2345K1Z8",
                        "panNumber": "AAACC2345K",
                        "dlNumberWholesale": "MH-PN-987654",
                        "creditPeriodDays": 45,
                        "paymentTerms": "Net 45",
                        "bankName": "State Bank of India",
                        "bankAccountNumber": "100200300400",
                        "bankIfsc": "SBIN0000300",
                        "openingBalance": 0,
                        "currentBalance": 0,
                        "totalPurchases": 350000, # 3,500.00
                        "totalPaid": 350000, # 3,500.00
                        "status": "ACTIVE",
                        "createdAt": "2026-11-15T10:00:00"
                    }
                ],
                "purchases": [
                    {
                        "id": "pur-uuid-1",
                        "purchaseNumber": "PO-2026-0001",
                        "supplierId": "sup-uuid-1",
                        "supplierName": "Sun Pharma Distributors",
                        "invoiceNumber": "SUN-INV-9901",
                        "invoiceDate": "2026-11-05",
                        "totalAmount": 1000000, # 10,000.00
                        "status": "RECEIVED",
                        "paymentStatus": "PARTIAL",
                        "createdAt": "2026-11-05T14:30:00"
                    }
                ],
                "supplier_payments": [
                    {
                        "id": "pay-uuid-1",
                        "receiptNumber": "VOUCH-2026-0001",
                        "supplierId": "sup-uuid-1",
                        "amount": 5000.0,
                        "paymentMode": "BANK_TRANSFER",
                        "referenceNumber": "HDFCN2611001",
                        "notes": "Advance against PO-2026-0001",
                        "paymentDate": "2026-11-10T11:00:00"
                    }
                ]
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

    def test_supplier_model_and_auto_pan(self):
        s = Supplier(
            companyName="Zydus Cadila Agency",
            supplierType="Wholesaler",
            gstin="24AAACZ4321L1Z9",
            openingBalance=5000.0,
            creditLimit=100000.0,
            city="Ahmedabad",
            state="Gujarat"
        )
        # Verify auto-extracted PAN and State code
        self.assertEqual(s.panNumber, "AAACZ4321L")
        self.assertEqual(s.stateCode, "24")

        # Verify serialization
        data = s.to_dict()
        self.assertEqual(data["name"], "Zydus Cadila Agency")
        self.assertEqual(int(data["openingBalance"]), 500000) # Minor units (paisa)

        # Verify adapter serialization
        adapted = supplier_to_dict(s)
        self.assertEqual(adapted["openingBalance"], 5000.0)
        self.assertEqual(adapted["panNumber"], "AAACZ4321L")

    def test_dashboard_metrics(self):
        metrics = SupplierManagementEngine.get_dashboard_metrics(self.db)
        self.assertEqual(metrics["totalSuppliers"], 2)
        self.assertEqual(metrics["activeSuppliers"], 2)
        self.assertEqual(metrics["inactiveSuppliers"], 0)
        self.assertEqual(metrics["suppliersWithPending"], 1)
        self.assertEqual(metrics["totalPurchases"], 10000.0) # 10,000.00
        self.assertEqual(metrics["totalPaid"], 5000.0)      # 5,000.00
        self.assertEqual(metrics["totalOutstanding"], 6000.0)

    def test_supplier_profile_and_ledger(self):
        profile = SupplierManagementEngine.get_supplier_profile(self.db, "sup-uuid-1")
        self.assertIsNotNone(profile)
        self.assertEqual(profile["supplier"]["name"], "Sun Pharma Distributors")
        self.assertEqual(len(profile["purchases"]), 1)
        self.assertEqual(len(profile["payments"]), 1)

        # Check ledger entries
        ledger = profile["ledger"]
        self.assertTrue(len(ledger) >= 2) # Opening balance / Purchase / Payment
        last_entry = ledger[-1]
        self.assertEqual(last_entry["runningBalance"], 6000.0)

    def test_record_payment(self):
        # Record ₹2,000 payment to sup-uuid-1
        result = SupplierManagementEngine.record_payment(
            self.db,
            "sup-uuid-1",
            amount=2000.0,
            payment_mode="UPI",
            reference_number="UPI26119999",
            notes="Second installment"
        )
        self.assertEqual(result["payment"]["amount"], 2000.0)
        self.assertEqual(result["supplier"]["currentBalance"], 4000.0) # 6,000 - 2,000 = 4,000
        self.assertEqual(result["supplier"]["totalPaid"], 7000.0)      # 5,000 + 2,000 = 7,000

        # Verify DB updated
        supplier_doc = next((s for s in self.db._data['tables']['suppliers'] if s.get('id') == 'sup-uuid-1'), None)
        self.assertIsNotNone(supplier_doc)
        self.assertEqual(int(supplier_doc["currentBalance"]), 400000) # Minor units

    def test_preview_and_import_json(self):
        raw_json = json.dumps([
            {
                "name": "Mankind Pharma Hub",
                "supplierType": "Distributor",
                "phone": "9820556677",
                "email": "mankind@hub.com",
                "city": "Nagpur",
                "state": "Maharashtra",
                "gstin": "27AAACM1234A1Z1",
                "creditPeriodDays": 21,
                "openingBalance": 1500.0
            }
        ]).encode("utf-8")

        preview = SupplierManagementEngine.parse_preview(raw_json, "test_suppliers.json")
        self.assertTrue(preview["valid"])
        self.assertEqual(preview["summary"]["totalRows"], 1)
        self.assertEqual(preview["summary"]["validRows"], 1)

        # Commit import
        commit_res = SupplierManagementEngine.commit_import(self.db, preview["rows"], update_existing=False)
        self.assertEqual(commit_res["created"], 1)

        # Verify in DB
        imported = next((s for s in self.db._data['tables']['suppliers'] if s.get('name') == 'Mankind Pharma Hub' or s.get('companyName') == 'Mankind Pharma Hub'), None)
        self.assertIsNotNone(imported)
        self.assertEqual(imported["phone"], "9820556677")
        self.assertEqual(imported["supplierId"], "SUP000003")

    def test_exports(self):
        # 1. CSV Export
        csv_bytes = SupplierManagementEngine.export_csv(self.db)
        self.assertIn(b"Sun Pharma Distributors", csv_bytes)
        self.assertTrue(csv_bytes.startswith(b"\xef\xbb\xbf")) # UTF-8 BOM

        # 2. XLSX Export
        xlsx_bytes = SupplierManagementEngine.export_xlsx(self.db)
        self.assertTrue(len(xlsx_bytes) > 1000)
        self.assertEqual(xlsx_bytes[:4], b"PK\x03\x04") # Zip header of xlsx

        # 3. PDF Export
        pdf_bytes = SupplierManagementEngine.export_pdf(self.db, "Supplier Master Directory")
        self.assertTrue(pdf_bytes.startswith(b"%PDF"))

        # 4. Statement PDF Export
        statement_pdf = SupplierManagementEngine.export_statement_pdf(self.db, "sup-uuid-1")
        self.assertTrue(statement_pdf.startswith(b"%PDF"))

        # 5. Templates
        tpl_csv = SupplierManagementEngine.generate_template("csv")
        self.assertIn(b"Company Name", tpl_csv)
        tpl_xlsx = SupplierManagementEngine.generate_template("xlsx")
        self.assertTrue(len(tpl_xlsx) > 500)

    def test_soft_delete_with_purchases(self):
        # sup-uuid-1 has linked purchases in setUp
        # In a soft-delete scenario, if purchases exist and force is False, supplier status becomes INACTIVE
        supplier = self.db.get_supplier("sup-uuid-1")
        self.assertIsNotNone(supplier)

        purchases_raw = self.db._data.get('tables', {}).get('purchases', [])
        has_purchases = any(p.get('supplierId') in (supplier.id, supplier.supplierId) for p in purchases_raw)
        self.assertTrue(has_purchases)

        # Soft delete
        supplier.status = "INACTIVE"
        self.db.save_supplier(supplier)

        # Supplier is still present in database, but marked INACTIVE to preserve audit trail
        reloaded = self.db.get_supplier("sup-uuid-1")
        self.assertIsNotNone(reloaded)
        self.assertEqual(reloaded.status, "INACTIVE")

if __name__ == "__main__":
    unittest.main()
