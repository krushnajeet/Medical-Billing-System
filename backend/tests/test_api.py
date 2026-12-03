# -*- coding: utf-8 -*-
import unittest
from backend.routes.auth_routes import login, LoginRequest
from backend.routes.medicine_routes import list_medicines, get_medicine_by_id, create_medicine, MedicineCreateOrUpdateRequest
from backend.routes.batch_routes import list_batches, get_fefo_batches
from backend.routes.billing_routes import list_sales, create_sale, CreateSaleRequest, LineItemInput
from backend.routes.inventory_routes import get_inventory_metrics, get_all_stock, get_expiring_stock
from backend.routes.report_routes import get_dashboard_summary, get_gst_tax_report
from backend.routes.setting_routes import get_settings, update_settings, SettingsUpdateRequest
from backend.database_adapter import get_db

class TestBackendAPI(unittest.TestCase):
    def setUp(self):
        self.db = get_db()

    def test_01_auth_login(self):
        req = LoginRequest(username="admin", password="admin123")
        res = login(req)
        self.assertTrue(res["success"])
        self.assertIn("token", res)
        self.assertEqual(res["user"]["username"], "admin")

    def test_02_medicines_list_and_fefo(self):
        res = list_medicines()
        self.assertTrue(res["success"])
        self.assertGreater(res["count"], 0)
        first_med = res["medicines"][0]
        self.assertIn("name", first_med)

        # Test FEFO sorting
        fefo_res = get_fefo_batches(first_med["medicineId"])
        self.assertTrue(fefo_res["success"])
        if fefo_res["count"] > 1:
            batches = fefo_res["batches"]
            # Verify earliest expiry comes first
            for i in range(len(batches) - 1):
                self.assertLessEqual(batches[i]["expiryDate"], batches[i + 1]["expiryDate"])

    def test_03_pos_billing_checkout(self):
        meds = list_medicines()["medicines"]
        med = meds[0]
        batches = get_fefo_batches(med["medicineId"])["batches"]
        if batches:
            batch = batches[0]
            initial_stock = batch["quantity"]

            price = batch["sellingPrice"] if batch["sellingPrice"] > 0 else (batch["mrp"] if batch["mrp"] > 0 else 50.0)
            req = CreateSaleRequest(
                customerName="Automated Test Patient",
                items=[
                    LineItemInput(
                        medicineId=med["medicineId"],
                        medicineName=med["name"],
                        batchNumber=batch["batchNumber"],
                        batchId=batch["id"],
                        expiryDate=batch["expiryDate"],
                        quantity=1,
                        unitPrice=price,
                        mrp=batch["mrp"] or price
                    )
                ]
            )
            res = create_sale(req)
            self.assertTrue(res["success"])
            self.assertTrue(res["sale"]["invoiceNumber"].startswith("INV-"))
            self.assertGreater(res["sale"]["grandTotal"], 0)

    def test_04_reports_dashboard(self):
        res = get_dashboard_summary()
        self.assertTrue(res["success"])
        m = res["metrics"]
        self.assertIn("todaySalesTotal", m)
        self.assertIn("totalStockUnits", m)
        self.assertIn("totalRetailValue", m)
        self.assertGreaterEqual(m["totalMedicines"], 10)

    def test_05_settings(self):
        res = get_settings()
        self.assertTrue(res["success"])
        s = res["settings"]
        self.assertIn("shopName", s)
        self.assertIn("thermalPrinterWidth", s)

    def test_06_customers_routes(self):
        from backend.routes.customer_routes import list_customers, create_customer, CustomerCreateOrUpdateRequest
        res = list_customers()
        self.assertTrue(res["success"])
        self.assertGreater(res["count"], 0)
        c = res["customers"][0]
        self.assertIn("name", c)
        self.assertIn("mobile", c)

    def test_07_doctors_routes(self):
        from backend.routes.doctor_routes import list_doctors, create_doctor, DoctorFullRequest
        res = list_doctors()
        self.assertTrue(res["success"])
        self.assertGreater(res["count"], 0)
        d = res["doctors"][0]
        self.assertIn("name", d)
        self.assertIn("specialization", d)

    def test_08_suppliers_routes(self):
        import uuid
        from backend.routes.supplier_routes import list_suppliers, create_supplier, SupplierCreateOrUpdateRequest
        rand_id = uuid.uuid4().hex[:6]
        # Test creating a supplier with unique contact to avoid duplication constraint errors
        sup_req = SupplierCreateOrUpdateRequest(
            companyName=f"Astraea Pharma {rand_id}",
            contactPerson="Rajesh Sharma",
            phone=f"98{uuid.uuid4().int % 100000000:08d}",
            email=f"orders_{rand_id}@astraeapharma.com",
            address="Plot 42, MIDC Industrial Area, Pune",
            gstin=f"27ABCDE{uuid.uuid4().int % 10000:04d}F1Z5",
            dlNumber=f"MH-PUN-SUP-{rand_id}"
        )
        created = create_supplier(sup_req)
        self.assertTrue(created["success"])
        self.assertIn("Astraea Pharma", created["supplier"]["companyName"])

        # Now list suppliers
        res = list_suppliers()
        self.assertTrue(res["success"])
        self.assertGreater(res["count"], 0)

    def test_09_purchases_routes(self):
        from backend.routes.purchase_routes import list_purchases
        res = list_purchases()
        self.assertTrue(res["success"])
        self.assertIsInstance(res["purchases"], list)

    def test_10_inventory_routes(self):
        res_stock = get_all_stock()
        self.assertTrue(res_stock["success"])
        res_expiring = get_expiring_stock()
        self.assertTrue(res_expiring["success"])

if __name__ == "__main__":
    unittest.main()
