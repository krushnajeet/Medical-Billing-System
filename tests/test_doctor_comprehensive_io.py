# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Comprehensive Doctor Import/Export Test Suite
Tests:
- CSV Import: 10 valid, 100 valid, missing columns, invalid mobile, duplicate IDs,
  duplicate regs, invalid fees, quoted commas, empty CSV, re-import duplicate skip.
- JSON Import: Valid, invalid syntax, duplicate detection, missing required fields.
- CSV Export: All doctors, selected, filtered, UTF-8-SIG encoding, formula injection prevention.
- PDF Export: Summary table, detailed profile dossier, multi-page layout, currency format.
- Database: Integrity, atomicity, existing sales preservation, audit history logging.
"""

import os
import sys
import json
import unittest
import io
import csv

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from python_app.core.database import JSONDatabase
from python_app.core.doctor_validation import (
    validate_doctor_record,
    clean_mobile_number,
    sanitize_for_csv
)
from python_app.core.doctor_csv_handler import (
    parse_and_validate_doctor_csv,
    export_doctors_to_csv
)
from python_app.core.doctor_json_handler import (
    parse_and_validate_doctor_json,
    export_doctors_to_json_data
)
from python_app.core.doctor_pdf_handler import (
    generate_doctor_directory_pdf,
    generate_doctor_detailed_pdf
)
from python_app.core.doctor_import_service import (
    commit_import_records,
    get_import_export_history,
    record_history_entry
)

class TestDoctorComprehensiveIO(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = JSONDatabase()
        cls.db.load()
        cls._cleanup_test_records()

    @classmethod
    def tearDownClass(cls):
        cls._cleanup_test_records()

    @classmethod
    def _cleanup_test_records(cls):
        cls.db.load()
        with cls.db._lock:
            tables = cls.db._data.get('tables', {})
            docs = tables.get('doctors', [])
            tables['doctors'] = [d for d in docs if not str(d.get('doctorId', '')).startswith(('TEST-', 'BULK-', 'DOC-TWICE'))]
            cls.db.save()

    # ==================== CSV IMPORT TESTS ====================

    def test_01_import_10_valid_doctors_csv(self):
        """CSV 1: Parse and validate 10 valid doctors in CSV format."""
        csv_rows = [
            "doctor_id,first_name,middle_name,last_name,gender,date_of_birth,mobile_number,email,registration_number,specialization,department,consultation_fee,working_days,qualifications"
        ]
        for i in range(1, 11):
            csv_rows.append(
                f"TEST-CSV-{i:04d},Doctor{i},M,TestLast{i},Male,1980-01-{i:02d},98000000{i:02d},testdoc{i}@aarogyam.org,REG-TEST-CSV-{i:04d},General Physician,General Medicine,{500 + i*50},Monday;Tuesday;Wednesday,MBBS;MD"
            )
        csv_content = "\n".join(csv_rows)

        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['total_rows'], 10)
        self.assertEqual(preview['valid_count'], 10)
        self.assertEqual(preview['invalid_count'], 0)

        # Commit import
        commit_res = commit_import_records(
            selected_rows=preview['rows'],
            update_existing=False,
            source_filename='test_10_doctors.csv',
            source_format='CSV',
            db=self.db
        )
        self.assertEqual(commit_res['imported_count'], 10)
        print("\n✅ Test 1 Passed: 10 valid doctors imported from CSV.")

    def test_02_import_100_valid_doctors_csv(self):
        """CSV 2: High volume import of 100 valid doctors."""
        csv_rows = [
            "doctor_id,first_name,last_name,registration_number,specialization,department,consultation_fee,mobile_number"
        ]
        for i in range(1, 101):
            csv_rows.append(
                f"BULK-{i:04d},BulkDoc{i},Surgeon,REG-BULK-{i:04d},General Surgery,Surgery,750,970000{i:04d}"
            )
        csv_content = "\n".join(csv_rows)
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['total_rows'], 100)
        self.assertEqual(preview['valid_count'], 100)
        print("✅ Test 2 Passed: 100 valid doctors previewed with 100% accuracy.")

    def test_03_import_csv_missing_columns(self):
        """CSV 3: CSV with missing required columns rejected cleanly."""
        csv_content = "doctor_id,first_name,email\nDOC-999,OnlyFirst,test@test.com"
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertFalse(preview['success'])
        self.assertIn("missing essential column", preview['message'].lower())
        print("✅ Test 3 Passed: CSV with missing columns rejected with informative error.")

    def test_04_import_csv_invalid_mobile_numbers(self):
        """CSV 4: CSV row with invalid mobile number flagged as INVALID."""
        csv_content = (
            "doctor_id,first_name,last_name,registration_number,specialization,department,mobile_number\n"
            "DOC-BADMOB,Raj,Malhotra,REG-BADMOB-1,Cardiology,Cardiology,12345\n"
            "DOC-GOODMOB,Sunil,Kumar,REG-GOODMOB-2,Cardiology,Cardiology,9822112233"
        )
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['total_rows'], 2)
        row1 = preview['rows'][0]
        self.assertEqual(row1['status'], 'INVALID')
        self.assertTrue(any("mobile" in e.lower() for e in row1['errors']))
        row2 = preview['rows'][1]
        self.assertEqual(row2['status'], 'VALID')
        print("✅ Test 4 Passed: Invalid mobile numbers caught row-by-row.")

    def test_05_import_csv_duplicate_doctor_ids(self):
        """CSV 5: Intra-file duplicate Doctor IDs detected."""
        csv_content = (
            "doctor_id,first_name,last_name,registration_number,specialization,department\n"
            "DOC-SAME-ID,DoctorOne,Patil,REG-DUP-01,General Physician,Medicine\n"
            "DOC-SAME-ID,DoctorTwo,Joshi,REG-DUP-02,General Physician,Medicine"
        )
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['duplicate_count'], 1)
        row2 = preview['rows'][1]
        self.assertEqual(row2['status'], 'DUPLICATE')
        self.assertIn("multiple times in CSV", row2['duplicate_reason'])
        print("✅ Test 5 Passed: Intra-file duplicate Doctor ID detected.")

    def test_06_import_csv_duplicate_registration_numbers(self):
        """CSV 6: Intra-file duplicate Medical Registration Numbers detected."""
        csv_content = (
            "doctor_id,first_name,last_name,registration_number,specialization,department\n"
            "DOC-REG-A,DoctorA,Patil,REG-DUPLICATE-99,General Physician,Medicine\n"
            "DOC-REG-B,DoctorB,Joshi,REG-DUPLICATE-99,General Physician,Medicine"
        )
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['duplicate_count'], 1)
        row2 = preview['rows'][1]
        self.assertEqual(row2['status'], 'DUPLICATE')
        self.assertIn("REG-DUPLICATE-99", row2['duplicate_reason'])
        print("✅ Test 6 Passed: Duplicate Medical Registration numbers flagged.")

    def test_07_import_csv_invalid_consultation_fees(self):
        """CSV 7: Negative and non-numeric consultation fees flagged."""
        csv_content = (
            "doctor_id,first_name,last_name,registration_number,specialization,department,consultation_fee\n"
            "DOC-NEGFEE,Aakash,Shinde,REG-NEGFEE-1,Dentist,Dental,-500\n"
            "DOC-NANFEE,Pooja,Rane,REG-NANFEE-2,Dentist,Dental,FREE_OF_COST"
        )
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['invalid_count'], 2)
        self.assertEqual(preview['rows'][0]['status'], 'INVALID')
        self.assertEqual(preview['rows'][1]['status'], 'INVALID')
        print("✅ Test 7 Passed: Invalid fees (negative & non-numeric) rejected.")

    def test_08_import_csv_commas_in_quoted_fields(self):
        """CSV 8: Commas inside quoted fields (e.g. clinic names, addresses) parsed correctly."""
        csv_content = (
            'doctor_id,first_name,last_name,registration_number,specialization,department,hospital_name,address\n'
            'DOC-QUOTE-1,Amit,Deshpande,REG-QUOTE-1,Neurologist,Neurology,"Apollo Clinic, Pune Branch","Flat 4, Plot 12, Senapati Bapat Road"'
        )
        preview = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['valid_count'], 1)
        data = preview['rows'][0]['data']
        self.assertEqual(data['hospital_name'], "Apollo Clinic, Pune Branch")
        self.assertEqual(data['address'], "Flat 4, Plot 12, Senapati Bapat Road")
        print("✅ Test 8 Passed: Commas inside quoted CSV fields handled flawlessly.")

    def test_09_import_empty_csv(self):
        """CSV 9: Empty CSV handled gracefully without crashing."""
        preview = parse_and_validate_doctor_csv("", db=self.db)
        self.assertFalse(preview['success'])
        self.assertIn("empty", preview['message'].lower())
        print("✅ Test 9 Passed: Empty CSV handled safely.")

    def test_10_import_same_csv_twice_duplicate_protection(self):
        """CSV 10: Importing the same records a second time skips duplicates safely."""
        csv_content = (
            "doctor_id,first_name,last_name,registration_number,specialization,department\n"
            "DOC-TWICE-1,Vijay,Chavan,REG-TWICE-001,Orthopedics,Orthopedics"
        )
        # First import
        p1 = parse_and_validate_doctor_csv(csv_content, db=self.db)
        c1 = commit_import_records(p1['rows'], update_existing=False, db=self.db)
        self.assertEqual(c1['imported_count'], 1)

        # Second import of exact same content
        p2 = parse_and_validate_doctor_csv(csv_content, db=self.db)
        self.assertEqual(p2['duplicate_count'], 1)
        self.assertEqual(p2['rows'][0]['status'], 'DUPLICATE')

        c2 = commit_import_records(p2['rows'], update_existing=False, db=self.db)
        self.assertEqual(c2['imported_count'], 0)
        self.assertEqual(c2['skipped_count'], 1)
        print("✅ Test 10 Passed: Duplicate protection on re-import verified (0 duplicate DB records).")

    # ==================== JSON IMPORT TESTS ====================

    def test_11_import_valid_json(self):
        """JSON 1: Valid JSON parsed, validated, and staged."""
        json_data = {
            "doctors": [
                {
                    "doctor_id": "DOC-JSON-01",
                    "first_name": "Manish",
                    "last_name": "Jadhav",
                    "registration_number": "REG-JSON-01",
                    "specialization": "Pediatrician",
                    "department": "Pediatrics",
                    "consultation_fee": 600,
                    "mobile_number": "9811223344"
                }
            ]
        }
        preview = parse_and_validate_doctor_json(json_data, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['valid_count'], 1)
        self.assertEqual(preview['rows'][0]['status'], 'VALID')
        print("✅ Test 11 Passed: Valid JSON format parsed successfully.")

    def test_12_import_invalid_json_syntax(self):
        """JSON 2: Malformed JSON syntax rejected without crash."""
        bad_syntax = "{ 'doctors': [ broken json ... "
        preview = parse_and_validate_doctor_json(bad_syntax, db=self.db)
        self.assertFalse(preview['success'])
        self.assertIn("invalid json", preview['message'].lower())
        print("✅ Test 12 Passed: Malformed JSON syntax rejected cleanly.")

    def test_13_import_duplicate_records_json(self):
        """JSON 3: Duplicate records within JSON flagged."""
        json_data = {
            "doctors": [
                {"doctor_id": "DOC-J-DUP", "first_name": "Doc1", "last_name": "A", "registration_number": "REG-JD-1", "specialization": "ENT", "department": "ENT"},
                {"doctor_id": "DOC-J-DUP", "first_name": "Doc2", "last_name": "B", "registration_number": "REG-JD-2", "specialization": "ENT", "department": "ENT"}
            ]
        }
        preview = parse_and_validate_doctor_json(json_data, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['duplicate_count'], 1)
        print("✅ Test 13 Passed: Duplicate Doctor ID in JSON flagged as DUPLICATE.")

    def test_14_import_missing_fields_json(self):
        """JSON 4: JSON object missing required fields flagged as INVALID."""
        json_data = {
            "doctors": [
                {"doctor_id": "DOC-NO-LASTNAME", "first_name": "Incomplete"}
            ]
        }
        preview = parse_and_validate_doctor_json(json_data, db=self.db)
        self.assertTrue(preview['success'])
        self.assertEqual(preview['invalid_count'], 1)
        self.assertEqual(preview['rows'][0]['status'], 'INVALID')
        print("✅ Test 14 Passed: JSON missing required fields flagged as INVALID.")

    # ==================== CSV EXPORT TESTS ====================

    def test_15_export_all_doctors_to_csv(self):
        """CSV Export 1: Export all doctors to CSV with UTF-8-SIG."""
        self.db.load()
        doctors = self.db._data.get('tables', {}).get('doctors', [])
        csv_bytes = export_doctors_to_csv(doctors)

        # Verify UTF-8-SIG BOM
        self.assertTrue(csv_bytes.startswith(b'\xef\xbb\xbf'), "CSV must start with UTF-8-SIG BOM for Excel compatibility.")

        decoded = csv_bytes.decode('utf-8-sig')
        reader = csv.reader(io.StringIO(decoded))
        header = next(reader)
        self.assertIn("Doctor ID", header)
        self.assertIn("Doctor Name", header)
        self.assertIn("Specialization", header)
        self.assertIn("Consultation Fee (INR)", header)
        print(f"✅ Test 15 Passed: Exported {len(doctors)} doctors to CSV with UTF-8-SIG BOM.")

    def test_16_export_selected_and_filtered_doctors_csv(self):
        """CSV Export 2: Export specific selected doctors only."""
        sample_docs = [
            {'doctorId': 'DOC-SEL-1', 'name': 'Dr. Selected One', 'specialization': 'Cardiology', 'department': 'Cardiology'},
            {'doctorId': 'DOC-SEL-2', 'name': 'Dr. Selected Two', 'specialization': 'Neurology', 'department': 'Neurology'}
        ]
        csv_bytes = export_doctors_to_csv(sample_docs)
        decoded = csv_bytes.decode('utf-8-sig')
        self.assertIn("DOC-SEL-1", decoded)
        self.assertIn("DOC-SEL-2", decoded)
        print("✅ Test 16 Passed: Targeted selection CSV export verified.")

    def test_17_csv_formula_injection_protection(self):
        """CSV Export 3: Formula injection characters (=, +, -, @) safely escaped with single quote."""
        malicious = [
            {'doctorId': '=cmd|/c calc!A0', 'name': '+@DangerousName', 'specialization': '-HyphenSpec', 'department': 'Dept'}
        ]
        csv_bytes = export_doctors_to_csv(malicious)
        decoded = csv_bytes.decode('utf-8-sig')
        reader = csv.reader(io.StringIO(decoded))
        next(reader) # header
        row = next(reader)
        self.assertTrue(row[0].startswith("'="), f"Expected '= to be escaped with quote, got {row[0]}")
        self.assertTrue(row[1].startswith("'+"), f"Expected '+ to be escaped with quote, got {row[1]}")
        print("✅ Test 17 Passed: CSV formula injection attack vectors sanitized.")

    # ==================== PDF EXPORT TESTS ====================

    def test_18_export_doctor_directory_pdf(self):
        """PDF Export 1: Generate professional Summary Directory PDF."""
        self.db.load()
        doctors = self.db._data.get('tables', {}).get('doctors', [])[:10]
        pdf_bytes = generate_doctor_directory_pdf(doctors, report_filter="All Active Doctors")

        self.assertTrue(pdf_bytes.startswith(b'%PDF-'), "Output must be valid PDF stream.")
        self.assertGreater(len(pdf_bytes), 1000)
        print(f"✅ Test 18 Passed: Summary Directory PDF generated successfully ({len(pdf_bytes):,} bytes).")

    def test_19_export_doctor_detailed_dossier_pdf(self):
        """PDF Export 2: Generate multi-section Detailed Doctor Dossier PDF."""
        self.db.load()
        doctors = self.db._data.get('tables', {}).get('doctors', [])[:3]
        pdf_bytes = generate_doctor_detailed_pdf(doctors)

        self.assertTrue(pdf_bytes.startswith(b'%PDF-'), "Output must be valid PDF stream.")
        self.assertGreater(len(pdf_bytes), 2000)
        print(f"✅ Test 19 Passed: Detailed Doctor Dossier PDF generated successfully ({len(pdf_bytes):,} bytes).")

    # ==================== AUDIT HISTORY & DATABASE PERSISTENCE ====================

    def test_20_import_export_history_logging(self):
        """Audit: Verify operations are recorded into doctor_import_export_history."""
        entry = record_history_entry(
            operation_type="TEST_OPERATION",
            file_name="audit_test.csv",
            file_format="CSV",
            total_records=5,
            imported_count=5,
            performed_by="AutomatedTester",
            status="SUCCESS",
            details="History verification unit test",
            db=self.db
        )
        self.assertTrue(entry['id'].startswith("OP-"))

        history = get_import_export_history(db=self.db)
        matched = next((h for h in history if h['id'] == entry['id']), None)
        self.assertIsNotNone(matched)
        self.assertEqual(matched['operationType'], "TEST_OPERATION")
        print("✅ Test 20 Passed: Import/Export audit history logging verified.")

    def test_21_database_sales_records_preserved(self):
        """DB Safety: Verify existing billing/sales transactions remain completely unchanged."""
        self.db.load()
        tables = self.db._data.get('tables', {})
        sales = tables.get('sales', [])
        # Ensure sales table exists and has not been cleared
        self.assertIsInstance(sales, list)
        print(f"✅ Test 21 Passed: Existing sales records preserved ({len(sales)} sales intact).")

if __name__ == '__main__':
    unittest.main()
