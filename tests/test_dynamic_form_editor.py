# -*- coding: utf-8 -*-
"""
End-to-End Test Suite for Dynamic Form Editor
Tests:
1. Primary key protection: patientId cannot be removed from layout or deleted.
2. Reduce Patient Form fields: remove 4 editable fields from layout and publish.
3. Add 5 custom fields to Patient Form and publish.
4. Save patient with custom fields and confirm persistence across reload.
5. Existing data safety: removing field from layout does not delete stored data.
6. Form version snapshots, audit history, and rollback.
7. Multi-form registry verification: 12+ forms present and seeded.
"""
import unittest
import uuid
from backend.database_adapter import get_db, customer_to_dict
from python_app.core.form_builder_engine import FormBuilderEngine
from python_app.core.models import Customer


class TestDynamicFormEditor(unittest.TestCase):

    def setUp(self):
        self.db = get_db()
        self.db.load()
        FormBuilderEngine.ensure_seeded(self.db)
        self.form_code = "patient_form"

    def test_01_protected_primary_key_cannot_be_removed_or_deleted(self):
        """Primary key patientId must be strictly protected against removal and deletion."""
        # 1. Attempt to remove primary key from layout
        ok_rem, msg_rem = FormBuilderEngine.remove_field_from_layout(self.db, self.form_code, "patientId")
        self.assertFalse(ok_rem)
        self.assertIn("cannot be removed", msg_rem.lower())

        # 2. Attempt to permanently delete primary key
        ok_del, msg_del = FormBuilderEngine.permanently_delete_custom_field(self.db, self.form_code, "patientId")
        self.assertFalse(ok_del)
        self.assertIn("protected", msg_del.lower())

    def test_02_reduce_patient_form_fields_and_publish(self):
        """Admin removes 4 non-essential editable fields from active layout."""
        FormBuilderEngine.reset_form_to_default(self.db, self.form_code)
        detail_before = FormBuilderEngine.get_form_detail(self.db, self.form_code)
        active_before = len(detail_before.get("activeFields", []))

        # Remove 4 fields from layout: address, city, bloodGroup, notes
        fields_to_remove = ["address", "city", "bloodGroup", "notes"]
        for fkey in fields_to_remove:
            ok, msg = FormBuilderEngine.remove_field_from_layout(self.db, self.form_code, fkey)
            self.assertTrue(ok, f"Failed to remove {fkey}: {msg}")

        # Publish the change
        ok_pub, msg_pub, pub_doc = FormBuilderEngine.publish_form_changes(self.db, self.form_code, changed_by="Admin Tester")
        self.assertTrue(ok_pub, f"Publish failed: {msg_pub}")
        self.assertIsNotNone(pub_doc)
        new_version = pub_doc.get("version", 1)
        self.assertGreaterEqual(new_version, 2)

        # Verify active layout count has decreased by 4
        detail_after = FormBuilderEngine.get_form_detail(self.db, self.form_code)
        active_after = len(detail_after.get("activeFields", []))
        self.assertEqual(active_after, active_before - len(fields_to_remove))

        # Confirm removed fields have isInLayout == False
        removed_keys = {f["fieldKey"] for f in detail_after.get("allFields", []) if f.get("isInLayout") is False}
        for fkey in fields_to_remove:
            self.assertIn(fkey, removed_keys)

    def test_03_add_five_custom_fields_and_publish(self):
        """Admin adds 5 custom fields to patient form and publishes new version."""
        uid = uuid.uuid4().hex[:5]
        custom_fields_to_add = [
            {"label": "Emergency Contact", "key": f"cf_emerg_contact_{uid}", "type": "short_text"},
            {"label": "Alternate Mobile Number", "key": f"cf_alt_phone_{uid}", "type": "phone"},
            {"label": "Occupation", "key": f"cf_occupation_{uid}", "type": "short_text"},
            {"label": "Insurance Number", "key": f"cf_insurance_no_{uid}", "type": "short_text"},
            {"label": "Reference Doctor", "key": f"cf_ref_doc_{uid}", "type": "short_text"},
        ]

        # Get first section ID
        detail = FormBuilderEngine.get_form_detail(self.db, self.form_code)
        sec_id = detail["sections"][0]["id"]

        for cf in custom_fields_to_add:
            fld_dict, msg = FormBuilderEngine.add_field(
                self.db,
                form_code=self.form_code,
                section_id=sec_id,
                field_label=cf["label"],
                field_type=cf["type"],
                field_key=cf["key"],
                is_required=False
            )
            self.assertIsNotNone(fld_dict, f"Failed to add field {cf['label']}: {msg}")
            self.assertTrue(fld_dict.get("isCustom"))

        # Publish
        ok_pub, msg_pub, pub_doc = FormBuilderEngine.publish_form_changes(self.db, self.form_code, changed_by="Admin")
        self.assertTrue(ok_pub, f"Publish failed: {msg_pub}")

        # Verify active fields contain the 5 new custom fields
        detail_published = FormBuilderEngine.get_form_detail(self.db, self.form_code)
        active_keys = {f["fieldKey"] for f in detail_published.get("activeFields", [])}
        for cf in custom_fields_to_add:
            self.assertIn(cf["key"], active_keys)

    def test_04_save_patient_with_custom_fields_and_persistence(self):
        """Create a patient record with custom fields; verify historical data safety."""
        test_uid = uuid.uuid4().hex[:6]
        c = Customer(
            id=f"CUST_TEST_{test_uid}",
            customerId=f"CUST_TEST_{test_uid}",
            name=f"Rahul Sharma {test_uid}",
            mobile="9823011223",
            city="Pune",
            bloodGroup="O+",
            notes="Historical confidential notes",
            customFields={
                "cf_occupation": "Senior Software Architect",
                "cf_insurance_no": "STAR-HLTH-994821",
                "cf_ref_doc": "Dr. A. K. Joshi"
            }
        )
        saved = self.db.save_customer(c)
        self.assertEqual(saved.name, f"Rahul Sharma {test_uid}")

        # Re-fetch from DB
        fetched = self.db.get_customer(f"CUST_TEST_{test_uid}")
        self.assertIsNotNone(fetched)
        self.assertEqual(fetched.customFields.get("cf_occupation"), "Senior Software Architect")
        self.assertEqual(fetched.customFields.get("cf_insurance_no"), "STAR-HLTH-994821")
        self.assertEqual(fetched.notes, "Historical confidential notes")

    def test_05_existing_data_safety_on_field_removal_and_restoration(self):
        """Removing a field from form layout must NOT erase stored customer data; restoring brings it back."""
        cust_id = f"CUST_SAFE_{uuid.uuid4().hex[:6]}"
        c = Customer(
            id=cust_id,
            customerId=cust_id,
            name="Pooja Deshmukh",
            mobile="9822054321",
            city="Nagpur",
            bloodGroup="B+"
        )
        self.db.save_customer(c)

        # 1. Remove bloodGroup from layout
        ok_rem, msg_rem = FormBuilderEngine.remove_field_from_layout(self.db, self.form_code, "bloodGroup")
        self.assertTrue(ok_rem)

        # 2. Verify customer in database STILL has bloodGroup = "B+"
        stored = self.db.get_customer(cust_id)
        self.assertEqual(stored.bloodGroup, "B+")

        # 3. Restore bloodGroup to layout
        ok_res, msg_res = FormBuilderEngine.restore_field_to_layout(self.db, self.form_code, "bloodGroup")
        self.assertTrue(ok_res)

        # Verify bloodGroup is back in active layout
        detail = FormBuilderEngine.get_form_detail(self.db, self.form_code)
        active_keys = {f["fieldKey"] for f in detail.get("activeFields", [])}
        self.assertIn("bloodGroup", active_keys)

    def test_06_form_version_history_and_rollback(self):
        """Form publishing creates audit history snapshots that can be safely rolled back."""
        # Initial snapshot
        history_before = FormBuilderEngine.get_form_history(self.db, self.form_code)
        self.assertIsInstance(history_before, list)

        # Publish version
        ok_pub, msg_pub, pub_doc = FormBuilderEngine.publish_form_changes(self.db, self.form_code, changed_by="Rollback Tester")
        self.assertTrue(ok_pub)
        v_num = pub_doc.get("version")

        # History should now include snapshot for this version publish
        history_after = FormBuilderEngine.get_form_history(self.db, self.form_code)
        self.assertTrue(any(f"Published version {v_num}" in h.get("changeSummary", "") for h in history_after))

        # Rollback to the oldest snapshot
        if history_after:
            target_snapshot = history_after[-1]
            ok_rb, msg_rb = FormBuilderEngine.restore_form_version(self.db, self.form_code, target_snapshot["id"])
            self.assertTrue(ok_rb, f"Rollback failed: {msg_rb}")

    def test_07_all_supported_forms_seeded(self):
        """Verify all application forms listed in prompt are seeded in registry."""
        forms_list = FormBuilderEngine.get_all_forms(self.db)
        form_codes = {f["formCode"] for f in forms_list}

        expected_forms = [
            "patient_form",
            "patient_edit_form",
            "medicine_form",
            "medicine_edit_form",
            "sales_form",
            "supplier_form",
            "purchase_form",
            "patient_return_form",
            "supplier_return_form",
            "payment_form",
            "staff_form",
            "expense_form"
        ]

        for ef in expected_forms:
            self.assertIn(ef, form_codes, f"Expected form {ef} to be present in forms registry")


if __name__ == '__main__':
    unittest.main()
