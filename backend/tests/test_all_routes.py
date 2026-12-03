# -*- coding: utf-8 -*-
"""
Comprehensive route tester for all Aarogyam FastAPI endpoints
Ensures no AttributeError, TypeError, or 500 error on any endpoint
"""
import unittest
import uuid
import random
from backend.routes.auth_routes import login, LoginRequest, get_me
from backend.routes.medicine_routes import list_medicines, get_categories, get_medicine_by_id
from backend.routes.batch_routes import list_batches, get_fefo_batches
from backend.routes.billing_routes import list_sales, create_sale, CreateSaleRequest, LineItemInput
from backend.routes.inventory_routes import (
    get_inventory_metrics, get_all_stock, get_low_stock, get_expiring_stock, get_inventory_ledger
)
from backend.routes.purchase_routes import list_purchases, create_purchase, CreatePurchaseRequest, PurchaseItemRequest
from backend.routes.customer_routes import list_customers, create_customer, CustomerCreateOrUpdateRequest
from backend.routes.supplier_routes import list_suppliers, create_supplier, SupplierCreateOrUpdateRequest
from backend.routes.doctor_routes import list_doctors, create_doctor, DoctorFullRequest
from backend.routes.report_routes import get_dashboard_summary, get_gst_tax_report, get_top_selling_medicines
from backend.routes.setting_routes import get_settings, update_settings, SettingsUpdateRequest
from backend.routes.user_routes import list_users
from backend.routes.ai_routes import query_ai, AIQueryRequest
from backend.routes.backup_routes import export_database
from backend.routes.sync_routes import sync_download

class TestAllRoutes(unittest.TestCase):
    def test_auth(self):
        res = login(LoginRequest(username="admin", password="admin123"))
        self.assertTrue(res["success"])
        token = res["token"]
        me = get_me(current_user=res["user"])
        self.assertTrue(me["success"])

    def test_medicines(self):
        res = list_medicines(search="", category="")
        self.assertTrue(res["success"])
        self.assertGreater(res["count"], 0)
        cats = get_categories()
        self.assertTrue(cats["success"])
        med_id = res["medicines"][0]["medicineId"]
        med = get_medicine_by_id(med_id)
        self.assertTrue(med["success"])

    def test_batches(self):
        res = list_batches()
        self.assertTrue(res["success"])
        meds = list_medicines()["medicines"]
        fefo = get_fefo_batches(meds[0]["medicineId"])
        self.assertTrue(fefo["success"])

    def test_customers(self):
        res = list_customers(search="")
        self.assertTrue(res["success"])
        c_rand = random.randint(10000000, 99999999)
        new_cust = create_customer(CustomerCreateOrUpdateRequest(
            name=f"Test Patient Rao {c_rand}",
            mobile=f"98{c_rand}",
            email=f"patient_{c_rand}@example.com",
            address="Kothrud, Pune",
            city="Pune",
            gstin="",
            creditLimit=5000.0
        ))
        self.assertTrue(new_cust["success"])

    def test_doctors(self):
        res = list_doctors(search="")
        self.assertTrue(res["success"])
        uid = uuid.uuid4().hex[:6]
        d_rand = random.randint(10000000, 99999999)
        new_doc = create_doctor(DoctorFullRequest(
            name=f"Dr. Sameer Joshi {uid}",
            specialization="Cardiology",
            clinicHospitalName="Joshi Heart Clinic",
            mobile=f"98{d_rand}",
            registrationNumber=f"MCI-{uid}"
        ))
        self.assertTrue(new_doc["success"])

    def test_suppliers(self):
        res = list_suppliers(search="")
        self.assertTrue(res["success"])
        sup_uid = uuid.uuid4().hex[:6]
        new_sup = create_supplier(SupplierCreateOrUpdateRequest(
            companyName=f"Sai Pharma Wholesale {sup_uid}",
            contactPerson="Vikas Patil",
            phone=f"98{sup_uid[:8]}",
            email=f"sai_{sup_uid}@pharma.com",
            address="Sadashiv Peth, Pune",
            gstin=f"27AABC{sup_uid[:5].upper()}1ZM",
            dlNumber="20B/21B-45678"
        ))
        self.assertTrue(new_sup["success"])

    def test_purchases(self):
        meds = list_medicines()["medicines"]
        med = meds[0]
        sups = list_suppliers()["suppliers"]
        sup_id = sups[0]["id"] if sups else "SUP-001"

        req = CreatePurchaseRequest(
            purchaseInvoiceNumber="INV-PUR-TEST-01",
            supplierId=sup_id,
            supplierName="Sai Pharma Wholesale",
            items=[
                PurchaseItemRequest(
                    medicineId=med["medicineId"],
                    medicineName=med["name"],
                    batchNumber="BAT-PUR-TEST-1",
                    expiryDate="2027-10-31T00:00:00Z",
                    quantity=50,
                    purchasePrice=20.0,
                    mrp=35.0,
                    sellingPrice=30.0,
                    gstRate=12.0
                )
            ]
        )
        res = create_purchase(req)
        self.assertTrue(res["success"])

        p_list = list_purchases(limit=10)
        self.assertTrue(p_list["success"])

    def test_sales_pos(self):
        meds = list_medicines()["medicines"]
        med = meds[0]
        batches = get_fefo_batches(med["medicineId"])["batches"]
        b = batches[0]
        price = b["sellingPrice"] or b["mrp"] or 50.0

        req = CreateSaleRequest(
            customerName="Direct POS Patient",
            items=[
                LineItemInput(
                    medicineId=med["medicineId"],
                    medicineName=med["name"],
                    batchNumber=b["batchNumber"],
                    batchId=b["id"],
                    expiryDate=b["expiryDate"],
                    quantity=1,
                    unitPrice=price,
                    mrp=b["mrp"] or price
                )
            ]
        )
        res = create_sale(req)
        self.assertTrue(res["success"])
        self.assertTrue(res["sale"]["invoiceNumber"].startswith("INV-"))

        sales_list = list_sales(limit=10)
        self.assertTrue(sales_list["success"])

    def test_inventory(self):
        self.assertTrue(get_inventory_metrics()["success"])
        self.assertTrue(get_all_stock()["success"])
        self.assertTrue(get_low_stock()["success"])
        self.assertTrue(get_expiring_stock()["success"])
        self.assertTrue(get_inventory_ledger()["success"])

    def test_reports(self):
        self.assertTrue(get_dashboard_summary()["success"])
        self.assertTrue(get_gst_tax_report()["success"])
        self.assertTrue(get_top_selling_medicines()["success"])

    def test_settings(self):
        s = get_settings()
        self.assertTrue(s["success"])
        up = update_settings(SettingsUpdateRequest(
            shopName="Aarogyam Med Store & Pharmacy",
            shopAddress="101 Health Avenue, Pune",
            shopPhone="+91 98765 43210",
            thermalPrinterWidth="80mm"
        ))
        self.assertTrue(up["success"])

    def test_users(self):
        u = list_users(current_user={"username": "admin", "role": "ADMIN", "permissions": ["*"]})
        self.assertTrue(u["success"])

    def test_ai(self):
        ai_res = query_ai(AIQueryRequest(query="Which medicines are running low in stock?"))
        self.assertTrue(ai_res["success"])

    def test_backup_and_sync(self):
        bk = export_database()
        self.assertTrue(bk["success"])
        syn = sync_download()
        self.assertTrue(syn["success"])

if __name__ == "__main__":
    unittest.main()
