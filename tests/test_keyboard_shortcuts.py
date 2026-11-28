"""
Comprehensive Test Suite for Centralized Keyboard Shortcut System
Medical Billing System (Aarogyam Pharmacy ERP)
"""

import unittest
import os
import json
import re

class TestKeyboardShortcutSystem(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        cls.registry_path = os.path.join(cls.root_dir, 'frontend', 'src', 'utils', 'shortcutRegistry.js')
        cls.manager_path = os.path.join(cls.root_dir, 'frontend', 'src', 'utils', 'shortcutManager.js')
        cls.context_path = os.path.join(cls.root_dir, 'frontend', 'src', 'context', 'ShortcutContext.jsx')
        cls.modal_path = os.path.join(cls.root_dir, 'frontend', 'src', 'components', 'ShortcutsModal.jsx')
        cls.shortcuts_md_path = os.path.join(cls.root_dir, 'SHORTCUTS.md')
        cls.readme_path = os.path.join(cls.root_dir, 'README.md')
        cls.billing_page_path = os.path.join(cls.root_dir, 'frontend', 'src', 'pages', 'BillingPage.jsx')

    def test_01_registry_and_manager_files_exist(self):
        """Test that all required core shortcut files exist in the project."""
        self.assertTrue(os.path.exists(self.registry_path), "shortcutRegistry.js must exist")
        self.assertTrue(os.path.exists(self.manager_path), "shortcutManager.js must exist")
        self.assertTrue(os.path.exists(self.context_path), "ShortcutContext.jsx must exist")
        self.assertTrue(os.path.exists(self.modal_path), "ShortcutsModal.jsx must exist")
        self.assertTrue(os.path.exists(self.shortcuts_md_path), "SHORTCUTS.md must exist in root")
        self.assertTrue(os.path.exists(self.readme_path), "README.md must exist")

    def test_02_section_3_billing_shortcuts_registered(self):
        """Test that all 12 specific billing shortcuts mandated in Section 3 are defined."""
        with open(self.registry_path, 'r', encoding='utf-8') as f:
            content = f.read()

        mandatory_billing_shortcuts = [
            ("billing.new_bill", "ctrl+n"),
            ("billing.patient_search", "f2"),
            ("billing.medicine_search", "f3"),
            ("billing.change_qty", "f4"),
            ("billing.apply_discount", "f5"),
            ("billing.open_payment", "f6"),
            ("billing.preview_bill", "f7"),
            ("billing.save_bill", "f8"),
            ("billing.save_and_print", "f9"),
            ("billing.walkin_billing", "alt+w"),
            ("billing.add_row", "alt+insert"),
            ("billing.remove_row", "alt+delete"),
        ]

        for sc_id, key in mandatory_billing_shortcuts:
            self.assertIn(f"id: '{sc_id}'", content, f"Shortcut {sc_id} must be registered")
            self.assertIn(f"defaultKey: '{key}'", content, f"Shortcut {sc_id} must be mapped to {key}")

    def test_03_all_major_modules_covered(self):
        """Test that all major application modules have defined shortcuts."""
        with open(self.registry_path, 'r', encoding='utf-8') as f:
            content = f.read()

        expected_modules = [
            'billing', 'medicines', 'inventory', 'expiry',
            'customers', 'doctors', 'suppliers', 'purchases',
            'patient_returns', 'supplier_returns', 'reports',
            'accounts', 'system_settings', 'appearance', 'users', 'ai_copilot'
        ]

        for mod in expected_modules:
            self.assertTrue(
                f"moduleId: '{mod}'" in content or f"context: '{mod}'" in content,
                f"Module {mod} must have shortcuts associated with it"
            )

    def test_04_shortcuts_md_documentation_completeness(self):
        """Test that SHORTCUTS.md contains comprehensive documentation across all sections."""
        with open(self.shortcuts_md_path, 'r', encoding='utf-8') as f:
            content = f.read()

        required_sections = [
            "Global Application & Navigation Shortcuts",
            "POS Sales Billing Shortcuts",
            "Medicine Management Shortcuts",
            "Patient & Customer Management Shortcuts",
            "Doctor Management Shortcuts",
            "Distributor & Supplier Management Shortcuts",
            "Inward Purchase & GRN Shortcuts",
            "Patient & Supplier Return Shortcuts",
            "Inventory & Expiry Surveillance",
            "GST & Financial Reports",
            "Module Management & Access Control",
            "System Settings, Appearance & User Admin",
            "Dialog & Form Keyboard Navigation",
            "Shortcut Customization & Collision Resolution"
        ]

        for section in required_sections:
            self.assertIn(section, content, f"SHORTCUTS.md must include section: {section}")

        # Verify Implemented status marks
        self.assertIn("**Implemented**", content, "SHORTCUTS.md must clearly mark implemented shortcuts")

    def test_05_readme_references_shortcuts_md(self):
        """Test that README.md references the SHORTCUTS.md documentation."""
        with open(self.readme_path, 'r', encoding='utf-8') as f:
            content = f.read()
        self.assertIn("SHORTCUTS.md", content, "README.md must reference SHORTCUTS.md")

    def test_06_billing_in_flight_double_submission_protection(self):
        """Test that BillingPage has loadingCheckout protection preventing duplicate bills."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        # Check for in-flight guard in handleQuickCashCheckout
        self.assertIn(
            "if (cartItems.length === 0 || loadingCheckout) return;",
            content,
            "handleQuickCashCheckout must guard against in-flight double submission"
        )

    def test_07_text_input_editing_safety_rules(self):
        """Test that shortcutManager.js provides text input protection rules."""
        with open(self.manager_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("function isTypingInInput", content, "Must implement isTypingInInput safety check")
        self.assertIn("nonTextTypes", content, "Must distinguish text inputs from checkboxes/buttons")

        with open(self.context_path, 'r', encoding='utf-8') as f:
            ctx_content = f.read()

        # Verify Ctrl+C, Ctrl+V, etc. are allowed through in text inputs
        self.assertIn("['c', 'v', 'x', 'a', 'z', 'y']", ctx_content, "Must allow standard clipboard keys in inputs")

    def test_08_permission_and_module_checks_in_context(self):
        """Test that ShortcutContext evaluates module activation and user permissions."""
        with open(self.context_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("isModuleEnabled", content, "Shortcut dispatcher must check isModuleEnabled")
        self.assertIn("hasPermission", content, "Shortcut dispatcher must check hasPermission")

    def test_09_conflict_detection_and_customization_support(self):
        """Test that shortcut manager implements conflict detection and persistence."""
        with open(self.manager_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("detectConflictForRebind", content, "Must implement detectConflictForRebind")
        self.assertIn("detectAllConflicts", content, "Must implement detectAllConflicts")
        self.assertIn("loadCustomShortcuts", content, "Must implement loadCustomShortcuts")
        self.assertIn("saveCustomShortcuts", content, "Must implement saveCustomShortcuts")

    def test_10_pos_independent_patient_and_medicine_search_state(self):
        """Test that BillingPage enforces mutually exclusive search dropdown state."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        # activeDropdown state ensuring patient and medicine search dropdowns never appear together
        self.assertIn("activeDropdown", content, "BillingPage must implement mutually exclusive activeDropdown state")
        self.assertIn("setActiveDropdown('patient')", content, "Must be able to set activeDropdown to patient")
        self.assertIn("setActiveDropdown('medicine')", content, "Must be able to set activeDropdown to medicine")
        self.assertIn("patientSearchContainerRef", content, "Must track patient container for click-outside detection")
        self.assertIn("medicineSearchContainerRef", content, "Must track medicine container for click-outside detection")
        self.assertIn("pointerdown", content, "Must listen to pointerdown to close dropdown on outside clicks")

    def test_11_patient_search_keyboard_navigation(self):
        """Test that Patient Search supports ArrowDown, ArrowUp, Enter, and Escape navigation."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("handlePatientSearchKeyDown", content, "Must implement handlePatientSearchKeyDown")
        self.assertIn("patientSearchIndex", content, "Must maintain patientSearchIndex state")
        self.assertIn("patientRowRefs", content, "Must maintain patientRowRefs for auto-scrolling")
        self.assertIn("handleSelectCustomer", content, "Must implement handleSelectCustomer")
        # Ensure selecting customer auto-focuses medicine search
        self.assertIn("searchInputRef.current?.focus()", content, "Selecting patient must auto-focus medicine search")

    def test_12_medicine_search_keyboard_navigation_and_fefo(self):
        """Test that Medicine Search supports ArrowDown, ArrowUp, Enter, FEFO batch, and Qty focus."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("handleMedicineSearchKeyDown", content, "Must implement handleMedicineSearchKeyDown")
        self.assertIn("handleSelectMedicine", content, "Must implement handleSelectMedicine")
        # Expiry date FEFO filtering
        self.assertIn("(!b.expiryDate || b.expiryDate >= today)", content, "FEFO must filter out expired batches")
        # Auto-focus quantity input after medicine selection
        self.assertIn("qtyInputRefs.current[newIdx].focus()", content, "Must auto-focus quantity input for zero-latency editing")

    def test_13_no_results_feedback_messages(self):
        """Test that clear feedback messages appear when patient or medicine search yields 0 matches."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("No Patients Found", content, "Must display 'No Patients Found' when 0 patients match")
        self.assertIn("No Medicines Found", content, "Must display 'No Medicines Found' when 0 medicines match")

    def test_14_cart_quantity_enter_refocuses_medicine_search(self):
        """Test that pressing Enter in Quantity input confirms and returns focus to Medicine Search."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        # In Quantity onKeyDown: Enter -> searchInputRef.current?.focus()
        self.assertIn("setActiveDropdown('medicine')", content, "Quantity Enter must set activeDropdown to medicine")
        self.assertIn("searchInputRef.current?.select()", content, "Quantity Enter must select search input for instant typing")

    def test_15_modal_dialog_shortcut_suppression_priority(self):
        """Test that ShortcutContext suppresses background page shortcuts when a modal dialog is active."""
        with open(self.context_path, 'r', encoding='utf-8') as f:
            content = f.read()

        self.assertIn("isModalActive", content, "ShortcutContext must implement isModalActive check")
        self.assertIn("data-portal-modal", content, "Must check for modal portals")
        self.assertIn("candidate.context !== 'modal'", content, "Must suppress non-modal shortcuts during modal display")

    def test_16_dropdown_z_index_stacking_contexts(self):
        """Test that Top Station Header and patient dropdown stack above the medicine search bar."""
        with open(self.billing_page_path, 'r', encoding='utf-8') as f:
            content = f.read()

        # Top Station Header must have higher z-index than the main workstation
        self.assertIn("relative z-30", content, "Top Station Header must create relative z-30 stacking context")
        self.assertIn("relative z-10", content, "Main Split Workstation must have lower z-index than header")
        self.assertIn("z-50 animate-scale-in", content, "Patient search dropdown must have high z-50 level")


if __name__ == '__main__':
    unittest.main()
