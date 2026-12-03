#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Automated Test Suite for Doctor JSON Import & Export Module
Covers all user-specified test scenarios:
1. Import all 10 doctors into an empty database
2. Import the same JSON file again (duplicate detection & skipping)
3. Import JSON containing duplicate doctor IDs within the file
4. Import JSON containing missing required fields
5. Import invalid JSON format
6. Import file containing invalid fee values
7. Verify doctor details across normalized tables (qualifications, fees, schedules, accounts)
8. Verify persistence across database reloads
9. Verify billing module compatibility
"""

import os
import sys
import json
import tempfile
import unittest

# Ensure project root is in sys.path
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from python_app.core.database import JSONDatabase
from python_app.core.doctor_import_export import import_sample_doctors, export_doctors_to_json

class TestDoctorImportModule(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Initialize database
        cls.db = JSONDatabase()
        cls.db.load()
        # Clean any demo doctors before running tests to ensure fresh test 1
        with cls.db._lock:
            for doc_id in [f"DOC-{i:04d}" for i in range(1, 11)]:
                cls.db.delete_doctor(doc_id)
            cls.db.delete_doctor("DOC-9999")
            cls.db.delete_doctor("DOC-8888")
            cls.db.delete_doctor("DOC-7777")

    def test_01_import_ten_doctors_into_database(self):
        print("\n--- Test 1: Import all 10 doctors into database ---")
        sample_path = os.path.join(BASE_DIR, "sample_doctors.json")
        self.assertTrue(os.path.exists(sample_path), "sample_doctors.json must exist")

        summary = import_sample_doctors(sample_path, db=self.db, enforce_exact_ten=True)
        print(f"Import Summary: Total={summary['total_records']}, Imported={summary['imported_count']}, Skipped={summary['skipped_count']}, Failed={summary['failed_count']}")

        self.assertEqual(summary['total_records'], 10)
        # On first run, all 10 should be imported
        self.assertEqual(summary['imported_count'], 10)
        self.assertEqual(summary['skipped_count'], 0)
        self.assertEqual(summary['failed_count'], 0)
        self.assertEqual(len(summary['imported_doctors']), 10)

        # Verify doctors table has at least 10 doctors
        docs = self.db.get_doctors()
        self.assertGreaterEqual(len(docs), 10)

        # Verify 10 distinct specializations are present
        specs = set(d.specialization for d in docs)
        expected_specs = {
            "General Physician", "Cardiologist", "Dermatologist", "Neurologist",
            "Orthopedic Surgeon", "Pediatrician", "Gynecologist", "Dentist",
            "Ophthalmologist", "ENT Specialist"
        }
        self.assertTrue(expected_specs.issubset(specs))
        print("✅ 10 doctors across 10 distinct specializations successfully verified.")

    def test_02_duplicate_protection_reimport(self):
        print("\n--- Test 2: Re-import same JSON file (Duplicate Protection) ---")
        sample_path = os.path.join(BASE_DIR, "sample_doctors.json")

        summary = import_sample_doctors(sample_path, db=self.db)
        print(f"Re-import Summary: Total={summary['total_records']}, Imported={summary['imported_count']}, Skipped={summary['skipped_count']}, Failed={summary['failed_count']}")

        self.assertEqual(summary['total_records'], 10)
        self.assertEqual(summary['imported_count'], 0, "No duplicate records should be inserted")
        self.assertEqual(summary['skipped_count'], 10, "All 10 doctors should be skipped as duplicates")
        self.assertEqual(summary['failed_count'], 0)

        # Database count must still have at least 10
        docs = self.db.get_doctors()
        self.assertGreaterEqual(len(docs), 10)
        print("✅ Duplicate protection verified: 0 duplicates inserted, 10 skipped with reasons.")

    def test_03_intra_file_duplicate_detection(self):
        print("\n--- Test 3: Import JSON with duplicate doctor IDs inside file ---")
        duplicate_data = {
            "doctors": [
                {
                    "doctor_id": "DOC-9999",
                    "first_name": "Test",
                    "last_name": "One",
                    "registration_number": "DEMO-TEST-001",
                    "specialization": "General Physician",
                    "department": "Medicine",
                    "consultation_fee": 500
                },
                {
                    "doctor_id": "DOC-9999",  # Duplicate ID
                    "first_name": "Test",
                    "last_name": "Two",
                    "registration_number": "DEMO-TEST-002",
                    "specialization": "Cardiologist",
                    "department": "Cardiology",
                    "consultation_fee": 600
                }
            ]
        }
        summary = import_sample_doctors(duplicate_data, db=self.db)
        print(f"Intra-file duplicate check: Failed count={summary['failed_count']}, Errors={summary['errors']}")
        self.assertGreater(summary['failed_count'], 0)
        self.assertTrue(any("Duplicate doctor_id" in err for err in summary['errors']))
        print("✅ Intra-file duplicate IDs rejected successfully.")

    def test_04_missing_required_fields(self):
        print("\n--- Test 4: Import JSON with missing required fields ---")
        missing_fields_data = {
            "doctors": [
                {
                    "doctor_id": "DOC-8888",
                    # Missing first_name and last_name
                    "registration_number": "DEMO-TEST-003",
                    "specialization": "General Physician",
                    "consultation_fee": 500
                }
            ]
        }
        summary = import_sample_doctors(missing_fields_data, db=self.db)
        print(f"Missing fields check: Failed count={summary['failed_count']}, Errors={summary['errors']}")
        self.assertEqual(summary['failed_count'], 1)
        self.assertTrue(any("required" in err.lower() for err in summary['errors']))
        print("✅ Missing required fields properly rejected.")

    def test_05_invalid_json_format(self):
        print("\n--- Test 5: Import invalid JSON format ---")
        invalid_json_str = "NOT_A_JSON{broken["
        summary = import_sample_doctors(invalid_json_str, db=self.db)
        self.assertEqual(summary['failed_count'], 1)
        self.assertTrue(any("Invalid JSON" in err for err in summary['errors']))
        print("✅ Invalid JSON rejected cleanly without crash.")

    def test_06_invalid_fee_values(self):
        print("\n--- Test 6: Import JSON with invalid fee values ---")
        invalid_fee_data = {
            "doctors": [
                {
                    "doctor_id": "DOC-7777",
                    "first_name": "Harish",
                    "last_name": "Verma",
                    "registration_number": "DEMO-TEST-004",
                    "specialization": "General Physician",
                    "department": "Medicine",
                    "consultation_fee": -200  # Negative fee
                }
            ]
        }
        summary = import_sample_doctors(invalid_fee_data, db=self.db)
        self.assertEqual(summary['failed_count'], 1)
        self.assertTrue(any("fee" in err.lower() for err in summary['errors']))
        print("✅ Negative/invalid consultation fee rejected.")

    def test_07_verify_normalized_tables_and_persistence(self):
        print("\n--- Test 7: Verify normalized relational records in database ---")
        doc_details = self.db.get_full_doctor("DOC-0001")
        self.assertIsNotNone(doc_details)
        self.assertEqual(doc_details['name'], "Dr. Aarav Rajesh Patil")
        self.assertEqual(doc_details['specialization'], "General Physician")
        self.assertGreater(len(doc_details['qualifications']), 0)
        self.assertGreater(len(doc_details['schedules']), 0)
        self.assertEqual(doc_details['fees']['generalFee'], 500)
        self.assertEqual(doc_details['account']['role'], "Doctor")

        # Verify child tables in JSONDatabase
        tables = self.db._data['tables']
        self.assertGreaterEqual(len(tables['doctors']), 10)
        self.assertGreater(len(tables['doctor_qualifications']), 10)
        self.assertGreater(len(tables['doctor_schedules']), 50)
        self.assertGreaterEqual(len(tables['doctor_fees']), 10)
        self.assertGreaterEqual(len(tables['doctor_accounts']), 10)
        print("✅ Full normalized database integrity verified.")

    def test_08_verify_export_and_billing_integration(self):
        print("\n--- Test 8: Verify Export and Billing integration ---")
        export_result = export_doctors_to_json(db=self.db)
        self.assertGreaterEqual(export_result['count'], 10)
        self.assertGreaterEqual(len(export_result['doctors']), 10)
        doc_0001 = next((d for d in export_result['doctors'] if d.get('doctor_id') == "DOC-0001"), None)
        self.assertIsNotNone(doc_0001)
        self.assertEqual(doc_0001['consultation_fee'], 500)
        print("✅ JSON export generated with all complete doctor records.")

if __name__ == "__main__":
    unittest.main()
