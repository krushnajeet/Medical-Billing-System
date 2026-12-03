# -*- coding: utf-8 -*-
import unittest
import json
import os
import io

from python_app.core.database import JSONDatabase
from python_app.core.models import Medicine, MedicineBatch
from python_app.core.medicine_import_export import MedicineImportExportManager

class TestMedicineManagement(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = JSONDatabase()
        cls.db.load()

    def test_01_metrics_calculation(self):
        metrics = MedicineImportExportManager.get_dashboard_metrics(self.db)
        self.assertIn("totalMedicines", metrics)
        self.assertIn("availableMedicines", metrics)
        self.assertIn("lowStockMedicines", metrics)
        self.assertIn("outOfStockMedicines", metrics)
        self.assertIn("totalStockValue", metrics)
        self.assertGreaterEqual(metrics["totalMedicines"], 1)

    def test_02_create_medicine_and_batch(self):
        med = Medicine(
            name="Amoxicillin 500mg Capsule",
            genericName="Amoxicillin",
            category="Antibiotics",
            medicineType="Capsule",
            manufacturer="Sun Pharma",
            minimumStock=20
        )
        saved = self.db.save_medicine(med)
        self.assertTrue(saved.medicineId.startswith("MED"))
        
        batch = MedicineBatch(
            medicineId=saved.medicineId,
            batchNumber="BAT-AMX-TEST-01",
            expiryDate="2027-08-31T00:00:00Z",
            purchasePrice=45.0,
            sellingPrice=65.0,
            mrp=75.0,
            quantity=150
        )
        saved_batch = self.db.save_batch(batch)
        self.assertEqual(saved_batch.batchNumber, "BAT-AMX-TEST-01")

        # Verify stock dynamically calculated
        refreshed_meds = self.db.get_medicines(search="Amoxicillin 500mg Capsule")
        self.assertTrue(any(m.medicineId == saved.medicineId for m in refreshed_meds))
        target = next(m for m in refreshed_meds if m.medicineId == saved.medicineId)
        self.assertEqual(target.totalStock, 150)

    def test_03_template_generators(self):
        csv_bytes = MedicineImportExportManager.generate_csv_template()
        self.assertTrue(csv_bytes.startswith(b'\xef\xbb\xbf')) # UTF-8 BOM
        self.assertIn(b"Dolo 650", csv_bytes)

        xlsx_bytes = MedicineImportExportManager.generate_excel_template()
        self.assertTrue(len(xlsx_bytes) > 1000)
        self.assertTrue(xlsx_bytes.startswith(b'PK')) # Zip signature for xlsx

    def test_04_import_validation_and_duplicate_detection(self):
        raw_rows = [
            {
                "medicine_name": "Paracetamol 500mg",
                "generic_name": "Paracetamol",
                "category": "Painkillers & Analgesics",
                "batch_number": "BAT-PCM-001",
                "expiry_date": "2027-12-31",
                "purchase_price": "10.0",
                "selling_price": "15.0",
                "mrp": "20.0",
                "available_quantity": "100"
            },
            {
                # Duplicate intra-file
                "medicine_name": "Paracetamol 500mg",
                "batch_number": "BAT-PCM-001",
                "expiry_date": "2027-12-31",
                "available_quantity": "50"
            },
            {
                # Invalid: missing required medicine name and batch
                "medicine_name": "",
                "batch_number": "",
                "expiry_date": "invalid-date"
            }
        ]

        preview = MedicineImportExportManager.validate_and_preview(raw_rows, self.db)
        self.assertEqual(preview["total_rows"], 3)
        self.assertEqual(preview["valid_count"], 1)
        self.assertEqual(preview["duplicate_count"], 1)
        self.assertEqual(preview["invalid_count"], 1)
        self.assertEqual(preview["rows"][0]["status"], "VALID")
        self.assertEqual(preview["rows"][1]["status"], "DUPLICATE")
        self.assertEqual(preview["rows"][2]["status"], "INVALID")

    def test_05_export_generators(self):
        meds = [m.to_dict() for m in self.db.get_medicines()[:5]]
        
        # CSV Export
        csv_out = MedicineImportExportManager.export_csv(meds)
        self.assertTrue(csv_out.startswith(b'\xef\xbb\xbf'))
        self.assertIn(b"Medicine ID", csv_out)

        # Excel Export
        excel_out = MedicineImportExportManager.export_excel(meds, title="Test Report")
        self.assertTrue(excel_out.startswith(b'PK'))

        # PDF Export
        pdf_out = MedicineImportExportManager.export_pdf(meds, report_type="inventory")
        self.assertTrue(pdf_out.startswith(b'%PDF'))
        self.assertGreater(len(pdf_out), 2000)

    def test_06_database_integrity_preservation(self):
        # Verify sales and doctors are untouched (at least the baseline seed count)
        self.db.load()
        with self.db._lock:
            sales = self.db._data['tables'].get('sales', [])
            doctors = self.db._data['tables'].get('doctors', [])
            self.assertGreaterEqual(len(sales), 60, "Sales table corrupted or altered!")
            self.assertGreaterEqual(len(doctors), 10, "Doctor table corrupted or altered!")

if __name__ == '__main__':
    unittest.main()
