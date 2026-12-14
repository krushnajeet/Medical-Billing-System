# -*- coding: utf-8 -*-
"""
Form Builder, Submodule Access & Field-Level Access Control Engine for Aarogyam Pharmacy ERP.
Provides administrative controls for:
  - Form layout customization and section management
  - Dynamic field creation (21 supported types) and custom options
  - Role-based and individual staff-based field permissions (visible, read-only, restricted, required)
  - Submodule-level granular access control
  - Backend record sanitization (masking sensitive/restricted fields from API responses)
  - Backend write validation (rejecting modifications to read-only or restricted fields)
"""
import re
import uuid
import json
import copy
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional, Tuple

from python_app.core.models import (
    SubmoduleDefinition,
    RoleSubmoduleAccess,
    StaffSubmoduleAccess,
    FormDefinition,
    FormSection,
    FormField,
    FieldPermission,
    FormConfigurationHistory,
    get_iso_now
)

SUPPORTED_FIELD_TYPES = [
    "short_text", "long_text", "integer", "decimal", "currency",
    "date", "time", "datetime", "email", "phone",
    "single_select", "multi_select", "radio", "checkbox", "toggle",
    "file_attachment", "image_upload", "url", "auto_number",
    "calculated", "reference"
]

# Standard Submodules per Module
DEFAULT_SUBMODULES: List[Dict[str, Any]] = [
    # Patient Management (customers)
    {"moduleId": "customers", "code": "patient_registration", "name": "Patient Registration", "description": "Add new patient records", "displayOrder": 1},
    {"moduleId": "customers", "code": "patient_list", "name": "Patient List", "description": "View and search patient directory", "displayOrder": 2},
    {"moduleId": "customers", "code": "patient_profile", "name": "Patient Profile", "description": "Detailed view of patient demographics", "displayOrder": 3},
    {"moduleId": "customers", "code": "patient_medical_history", "name": "Medical History", "description": "Diagnoses, chronic conditions and allergies", "displayOrder": 4},
    {"moduleId": "customers", "code": "patient_prescriptions", "name": "Prescriptions", "description": "Patient prescription archive", "displayOrder": 5},
    {"moduleId": "customers", "code": "patient_billing_history", "name": "Billing History", "description": "Past invoices and purchase transactions", "displayOrder": 6},
    {"moduleId": "customers", "code": "patient_payments", "name": "Payments & Khata", "description": "Credit khata ledgers and receipts", "displayOrder": 7},
    {"moduleId": "customers", "code": "patient_reports", "name": "Patient Reports", "description": "Patient analytics and statements", "displayOrder": 8},
    {"moduleId": "customers", "code": "patient_documents", "name": "Patient Documents", "description": "Clinical uploads and ID proofs", "displayOrder": 9},
    {"moduleId": "customers", "code": "patient_export", "name": "Patient Export", "description": "Export patient data to CSV/Excel", "displayOrder": 10},

    # Medicine Management (medicines)
    {"moduleId": "medicines", "code": "medicine_catalog", "name": "Medicine Catalog", "description": "Formulation inventory list and search", "displayOrder": 1},
    {"moduleId": "medicines", "code": "medicine_add", "name": "Add Medicine", "description": "Register new medicine formulations", "displayOrder": 2},
    {"moduleId": "medicines", "code": "medicine_batches", "name": "Batch Inventory", "description": "Batch tracking, prices and stock levels", "displayOrder": 3},
    {"moduleId": "medicines", "code": "stock_adjustments", "name": "Stock Adjustments", "description": "Manual inventory reconciliations", "displayOrder": 4},
    {"moduleId": "medicines", "code": "price_history", "name": "Price & Margin History", "description": "Cost, MRP, and selling price telemetry", "displayOrder": 5},
    {"moduleId": "medicines", "code": "medicine_export", "name": "Medicine Export", "description": "Export medicine catalog to CSV/Excel", "displayOrder": 6},

    # Sales Billing (billing)
    {"moduleId": "billing", "code": "pos_counter", "name": "POS Billing Counter", "description": "Issue retail and prescription bills", "displayOrder": 1},
    {"moduleId": "billing", "code": "invoice_list", "name": "Invoice Archive", "description": "View historical sales bills", "displayOrder": 2},
    {"moduleId": "billing", "code": "held_bills", "name": "Held Bills", "description": "Park and recall active draft bills", "displayOrder": 3},
    {"moduleId": "billing", "code": "day_end_summary", "name": "Day-End Cash Reconciliation", "description": "Daily register closing summary", "displayOrder": 4},

    # Purchases (purchases)
    {"moduleId": "purchases", "code": "purchase_bills", "name": "Distributor Invoices", "description": "Inward GRN and purchase invoices", "displayOrder": 1},
    {"moduleId": "purchases", "code": "grn_entry", "name": "GRN Entry", "description": "Record physical goods received", "displayOrder": 2},
    {"moduleId": "purchases", "code": "purchase_orders", "name": "Purchase Orders", "description": "Draft distributor orders", "displayOrder": 3},
    {"moduleId": "purchases", "code": "debit_notes", "name": "Debit Notes", "description": "Purchase returns and distributor claims", "displayOrder": 4},

    # Suppliers (suppliers)
    {"moduleId": "suppliers", "code": "supplier_list", "name": "Supplier Directory", "description": "Distributor and pharma vendor list", "displayOrder": 1},
    {"moduleId": "suppliers", "code": "supplier_ledger", "name": "Vendor Ledgers", "description": "Outstanding balance and khata statements", "displayOrder": 2},
    {"moduleId": "suppliers", "code": "supplier_payouts", "name": "Payout Processing", "description": "Disburse payments to distributors", "displayOrder": 3},

    # Returns (patient_returns & supplier_returns)
    {"moduleId": "patient_returns", "code": "patient_return_entry", "name": "Customer Returns", "description": "Process patient drug returns", "displayOrder": 1},
    {"moduleId": "patient_returns", "code": "credit_notes", "name": "Credit Notes", "description": "Issue credit vouchers to customers", "displayOrder": 2},
    {"moduleId": "supplier_returns", "code": "supplier_return_entry", "name": "Distributor Returns", "description": "Return expired/damaged stock", "displayOrder": 1},
    {"moduleId": "supplier_returns", "code": "debit_notes", "name": "Debit Notes", "description": "Distributor debit notes", "displayOrder": 2},

    # Inventory & Expiry
    {"moduleId": "inventory", "code": "stock_status", "name": "Stock Valuation", "description": "Current stock valuation and counts", "displayOrder": 1},
    {"moduleId": "inventory", "code": "batch_details", "name": "Batch Surveillance", "description": "Detailed batch-level inventory", "displayOrder": 2},
    {"moduleId": "inventory", "code": "low_stock_alerts", "name": "Low Stock Alerts", "description": "Reorder levels and warnings", "displayOrder": 3},
    {"moduleId": "expiry", "code": "near_expiry", "name": "Near Expiry Alerts", "description": "FEFO 30/60/90 day warnings", "displayOrder": 1},
    {"moduleId": "expiry", "code": "quarantine", "name": "Expired Quarantine", "description": "Quarantined expired stock", "displayOrder": 2},

    # Users & Staff Management
    {"moduleId": "users", "code": "staff_directory", "name": "Staff Directory", "description": "Manage employee user accounts", "displayOrder": 1},
    {"moduleId": "users", "code": "role_management", "name": "Role Management", "description": "Configure roles and permissions", "displayOrder": 2},
    {"moduleId": "users", "code": "permission_matrix", "name": "Permission Matrix", "description": "Role-action permission editor", "displayOrder": 3},
    {"moduleId": "users", "code": "audit_logs", "name": "Security Audit Logs", "description": "Authorization audit trails", "displayOrder": 4},

    # Settings
    {"moduleId": "settings", "code": "general_settings", "name": "General Settings", "description": "Store info, tax and invoice setup", "displayOrder": 1},
    {"moduleId": "settings", "code": "appearance_settings", "name": "Appearance & UI", "description": "Color shades, fonts and themes", "displayOrder": 2},
    {"moduleId": "settings", "code": "backup_settings", "name": "Backup & Restore", "description": "Local JSON backups and schedule", "displayOrder": 3},
    {"moduleId": "settings", "code": "module_field_access", "name": "Module & Field Access Control", "description": "Granular feature and field permissions", "displayOrder": 4},
    {"moduleId": "settings", "code": "form_builder", "name": "Form Builder", "description": "Custom forms, sections and fields", "displayOrder": 5}
]

# Factory Standard Form Definitions
FACTORY_FORMS: List[Dict[str, Any]] = [
    {
        "formCode": "patient_form",
        "moduleCode": "customers",
        "formName": "Patient Registration Form",
        "description": "Patient demographic, clinical, khata and emergency contact information",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_patient_basic",
                "sectionName": "Basic Patient Information",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "patientId", "fieldLabel": "Patient ID", "fieldType": "auto_number", "isLocked": True, "isPrimaryKey": True, "isReadOnly": True, "lockReason": "Primary Key: Automatically generated database record identifier", "displayOrder": 1, "columnWidth": "half"},
                    {"fieldKey": "name", "fieldLabel": "Full Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 2, "columnWidth": "full"},
                    {"fieldKey": "gender", "fieldLabel": "Gender", "fieldType": "single_select", "isRequired": True, "displayOrder": 3, "options": [{"label": "Male", "value": "Male"}, {"label": "Female", "value": "Female"}, {"label": "Other", "value": "Other"}]},
                    {"fieldKey": "dateOfBirth", "fieldLabel": "Date of Birth", "fieldType": "date", "displayOrder": 4},
                    {"fieldKey": "age", "fieldLabel": "Age", "fieldType": "integer", "displayOrder": 5},
                    {"fieldKey": "bloodGroup", "fieldLabel": "Blood Group", "fieldType": "single_select", "displayOrder": 6, "options": [{"label": "A+", "value": "A+"}, {"label": "A-", "value": "A-"}, {"label": "B+", "value": "B+"}, {"label": "B-", "value": "B-"}, {"label": "AB+", "value": "AB+"}, {"label": "AB-", "value": "AB-"}, {"label": "O+", "value": "O+"}, {"label": "O-", "value": "O-"}]},
                    {"fieldKey": "customerType", "fieldLabel": "Patient Category", "fieldType": "single_select", "displayOrder": 7, "options": [{"label": "Regular Customer", "value": "Regular Customer"}, {"label": "Chronic Patient", "value": "Chronic Patient"}, {"label": "Credit Account", "value": "Credit Account"}, {"label": "Senior Citizen", "value": "Senior Citizen"}]}
                ]
            },
            {
                "sectionCode": "sec_patient_contact",
                "sectionName": "Contact & Address",
                "displayOrder": 2,
                "fields": [
                    {"fieldKey": "mobile", "fieldLabel": "Mobile Number", "fieldType": "phone", "isRequired": True, "displayOrder": 1},
                    {"fieldKey": "altMobile", "fieldLabel": "Alternate Phone", "fieldType": "phone", "displayOrder": 2},
                    {"fieldKey": "email", "fieldLabel": "Email Address", "fieldType": "email", "displayOrder": 3},
                    {"fieldKey": "address", "fieldLabel": "Residential Address", "fieldType": "long_text", "displayOrder": 4, "columnWidth": "full"},
                    {"fieldKey": "city", "fieldLabel": "City", "fieldType": "short_text", "displayOrder": 5, "defaultValue": "Pune"},
                    {"fieldKey": "pincode", "fieldLabel": "PIN Code", "fieldType": "short_text", "displayOrder": 6}
                ]
            },
            {
                "sectionCode": "sec_patient_clinical",
                "sectionName": "Clinical & Medical History",
                "displayOrder": 3,
                "fields": [
                    {"fieldKey": "allergies", "fieldLabel": "Known Drug Allergies", "fieldType": "long_text", "displayOrder": 1, "columnWidth": "full"},
                    {"fieldKey": "medicalConditions", "fieldLabel": "Chronic Illnesses / Conditions", "fieldType": "long_text", "displayOrder": 2, "columnWidth": "full"},
                    {"fieldKey": "currentMedications", "fieldLabel": "Ongoing Regular Medications", "fieldType": "long_text", "displayOrder": 3, "columnWidth": "full"},
                    {"fieldKey": "medicalNotes", "fieldLabel": "Physician Clinical Notes", "fieldType": "long_text", "displayOrder": 4, "columnWidth": "full"}
                ]
            },
            {
                "sectionCode": "sec_patient_billing",
                "sectionName": "Financial & Credit Settings",
                "displayOrder": 4,
                "fields": [
                    {"fieldKey": "creditLimit", "fieldLabel": "Credit Limit (₹)", "fieldType": "currency", "displayOrder": 1, "defaultValue": 5000},
                    {"fieldKey": "openingBalance", "fieldLabel": "Opening Balance (₹)", "fieldType": "currency", "displayOrder": 2, "defaultValue": 0},
                    {"fieldKey": "outstandingBalance", "fieldLabel": "Current Balance (₹)", "fieldType": "currency", "displayOrder": 3, "isReadOnly": True},
                    {"fieldKey": "discountPercent", "fieldLabel": "Default Discount (%)", "fieldType": "decimal", "displayOrder": 4, "defaultValue": 0.0}
                ]
            },
            {
                "sectionCode": "sec_patient_internal",
                "sectionName": "Internal Notes & Governance",
                "displayOrder": 5,
                "fields": [
                    {"fieldKey": "notes", "fieldLabel": "Internal Administrative Notes", "fieldType": "long_text", "displayOrder": 1, "columnWidth": "full", "isRestricted": True}
                ]
            }
        ]
    },
    {
        "formCode": "medicine_form",
        "moduleCode": "medicines",
        "formName": "Medicine Form",
        "description": "Formulation details, clinical composition, batch pricing, and stock thresholds",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_med_general",
                "sectionName": "General Product Details",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "name", "fieldLabel": "Medicine Brand Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 1, "columnWidth": "full"},
                    {"fieldKey": "genericName", "fieldLabel": "Generic Salt / Molecule", "fieldType": "short_text", "displayOrder": 2, "columnWidth": "full"},
                    {"fieldKey": "category", "fieldLabel": "Dosage Category", "fieldType": "single_select", "isRequired": True, "displayOrder": 3, "options": [{"label": "Tablet", "value": "Tablet"}, {"label": "Capsule", "value": "Capsule"}, {"label": "Syrup", "value": "Syrup"}, {"label": "Injection", "value": "Injection"}, {"label": "Ointment", "value": "Ointment"}, {"label": "Drops", "value": "Drops"}, {"label": "Inhaler", "value": "Inhaler"}, {"label": "Other", "value": "Other"}]},
                    {"fieldKey": "manufacturer", "fieldLabel": "Manufacturer / Pharma Co.", "fieldType": "short_text", "displayOrder": 4},
                    {"fieldKey": "composition", "fieldLabel": "Composition & Strength", "fieldType": "short_text", "displayOrder": 5},
                    {"fieldKey": "barcode", "fieldLabel": "Product Barcode / EAN", "fieldType": "short_text", "displayOrder": 6},
                    {"fieldKey": "hsnCode", "fieldLabel": "GST HSN Code", "fieldType": "short_text", "displayOrder": 7, "defaultValue": "3004"}
                ]
            },
            {
                "sectionCode": "sec_med_pricing",
                "sectionName": "Pricing, Taxes & Costing",
                "displayOrder": 2,
                "fields": [
                    {"fieldKey": "purchasePrice", "fieldLabel": "Purchase Price (Cost) (₹)", "fieldType": "currency", "displayOrder": 1, "isRestricted": True},
                    {"fieldKey": "mrp", "fieldLabel": "Maximum Retail Price (MRP) (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "sellingPrice", "fieldLabel": "Retail Selling Price (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 3},
                    {"fieldKey": "gstRate", "fieldLabel": "GST Rate (%)", "fieldType": "decimal", "displayOrder": 4, "defaultValue": 12.0}
                ]
            },
            {
                "sectionCode": "sec_med_inventory",
                "sectionName": "Stock Thresholds & Storage",
                "displayOrder": 3,
                "fields": [
                    {"fieldKey": "totalStock", "fieldLabel": "Available Physical Stock", "fieldType": "integer", "displayOrder": 1, "isReadOnly": True},
                    {"fieldKey": "minimumStock", "fieldLabel": "Reorder Level (Min Stock)", "fieldType": "integer", "displayOrder": 2, "defaultValue": 10},
                    {"fieldKey": "maximumStock", "fieldLabel": "Max Stock Capacity", "fieldType": "integer", "displayOrder": 3, "defaultValue": 500},
                    {"fieldKey": "packSize", "fieldLabel": "Package Unit Size", "fieldType": "short_text", "displayOrder": 4, "defaultValue": "10s"},
                    {"fieldKey": "rack", "fieldLabel": "Rack / Shelf Location", "fieldType": "short_text", "displayOrder": 5}
                ]
            },
            {
                "sectionCode": "sec_med_compliance",
                "sectionName": "Schedule & Regulatory",
                "displayOrder": 4,
                "fields": [
                    {"fieldKey": "prescriptionRequired", "fieldLabel": "Rx Required (Prescription)", "fieldType": "checkbox", "displayOrder": 1},
                    {"fieldKey": "scheduleCategory", "fieldLabel": "Drug Schedule Classification", "fieldType": "single_select", "displayOrder": 2, "options": [{"label": "OTC (Over The Counter)", "value": "OTC"}, {"label": "Schedule H", "value": "Schedule H"}, {"label": "Schedule H1", "value": "Schedule H1"}, {"label": "Schedule X", "value": "Schedule X"}, {"label": "NRx (Narcotics)", "value": "NRx"}]}
                ]
            }
        ]
    },
    {
        "formCode": "sales_form",
        "moduleCode": "billing",
        "formName": "Sales Billing Form",
        "description": "Counter checkout, customer selection, payment details, and price verification",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_sale_patient",
                "sectionName": "Patient / Customer Identification",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "patientName", "fieldLabel": "Patient Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 1},
                    {"fieldKey": "patientPhone", "fieldLabel": "Mobile Number", "fieldType": "phone", "displayOrder": 2},
                    {"fieldKey": "patientType", "fieldLabel": "Billing Mode", "fieldType": "single_select", "displayOrder": 3, "options": [{"label": "Existing Patient", "value": "REGISTERED"}, {"label": "Walk-in Unregistered", "value": "WALK_IN"}, {"label": "New Patient", "value": "UNREGISTERED"}]},
                    {"fieldKey": "doctorName", "fieldLabel": "Prescribing Doctor", "fieldType": "short_text", "displayOrder": 4},
                    {"fieldKey": "doctorRegNo", "fieldLabel": "Doctor Medical Reg. No.", "fieldType": "short_text", "displayOrder": 5}
                ]
            },
            {
                "sectionCode": "sec_sale_pricing",
                "sectionName": "Invoice Summary & Calculations",
                "displayOrder": 2,
                "fields": [
                    {"fieldKey": "subtotal", "fieldLabel": "Items Subtotal (₹)", "fieldType": "currency", "displayOrder": 1, "isReadOnly": True},
                    {"fieldKey": "purchasePrice", "fieldLabel": "Internal Cost (Purchase Price) (₹)", "fieldType": "currency", "displayOrder": 2, "isRestricted": True},
                    {"fieldKey": "discountPercent", "fieldLabel": "Bill Discount (%)", "fieldType": "decimal", "displayOrder": 3, "defaultValue": 0.0},
                    {"fieldKey": "discountAmount", "fieldLabel": "Discount Amount (₹)", "fieldType": "currency", "displayOrder": 4, "defaultValue": 0.0},
                    {"fieldKey": "totalTax", "fieldLabel": "Total GST (₹)", "fieldType": "currency", "displayOrder": 5, "isReadOnly": True},
                    {"fieldKey": "roundOff", "fieldLabel": "Round Off (₹)", "fieldType": "currency", "displayOrder": 6, "isReadOnly": True},
                    {"fieldKey": "grandTotal", "fieldLabel": "Net Payable Amount (₹)", "fieldType": "currency", "displayOrder": 7, "isReadOnly": True},
                    {"fieldKey": "paidAmount", "fieldLabel": "Amount Paid (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 8},
                    {"fieldKey": "paymentMode", "fieldLabel": "Payment Method", "fieldType": "single_select", "isRequired": True, "displayOrder": 9, "options": [{"label": "Cash", "value": "CASH"}, {"label": "UPI / QR", "value": "UPI"}, {"label": "Card (Debit/Credit)", "value": "CARD"}, {"label": "Credit Khata", "value": "CREDIT"}, {"label": "Bank Transfer", "value": "BANK_TRANSFER"}, {"label": "Split Payment", "value": "SPLIT"}]},
                    {"fieldKey": "outstandingAmount", "fieldLabel": "Balance Khata Due (₹)", "fieldType": "currency", "displayOrder": 10, "isReadOnly": True},
                    {"fieldKey": "notes", "fieldLabel": "Invoice Footnote", "fieldType": "short_text", "displayOrder": 11}
                ]
            }
        ]
    },
    {
        "formCode": "supplier_form",
        "moduleCode": "suppliers",
        "formName": "Supplier Form",
        "description": "Distributor master record, drug license, tax identifiers and payment terms",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_supp_basic",
                "sectionName": "Distributor Profile",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "companyName", "fieldLabel": "Distributor / Agency Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 1, "columnWidth": "full"},
                    {"fieldKey": "contactPerson", "fieldLabel": "Representative / Contact Person", "fieldType": "short_text", "displayOrder": 2},
                    {"fieldKey": "phone", "fieldLabel": "Mobile / Landline", "fieldType": "phone", "isRequired": True, "displayOrder": 3},
                    {"fieldKey": "email", "fieldLabel": "Official Email", "fieldType": "email", "displayOrder": 4},
                    {"fieldKey": "gstin", "fieldLabel": "GSTIN Identifier", "fieldType": "short_text", "displayOrder": 5},
                    {"fieldKey": "drugLicense", "fieldLabel": "Drug Wholesale License No.", "fieldType": "short_text", "displayOrder": 6},
                    {"fieldKey": "address", "fieldLabel": "Warehouse / Office Address", "fieldType": "long_text", "displayOrder": 7, "columnWidth": "full"}
                ]
            },
            {
                "sectionCode": "sec_supp_finance",
                "sectionName": "Commercial & Credit Terms",
                "displayOrder": 2,
                "fields": [
                    {"fieldKey": "creditLimit", "fieldLabel": "Credit Limit (₹)", "fieldType": "currency", "displayOrder": 1, "defaultValue": 500000},
                    {"fieldKey": "paymentTermsDays", "fieldLabel": "Credit Terms (Days)", "fieldType": "integer", "displayOrder": 2, "defaultValue": 30},
                    {"fieldKey": "outstandingBalance", "fieldLabel": "Current Outstanding Payable (₹)", "fieldType": "currency", "displayOrder": 3, "isReadOnly": True}
                ]
            }
        ]
    },
    {
        "formCode": "purchase_form",
        "moduleCode": "purchases",
        "formName": "Purchase Inward Form",
        "description": "Inward distributor bill, GRN verification and payment status",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_purch_invoice",
                "sectionName": "Distributor Inward Details",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "supplierName", "fieldLabel": "Supplier / Distributor", "fieldType": "short_text", "isRequired": True, "displayOrder": 1},
                    {"fieldKey": "invoiceNumber", "fieldLabel": "Supplier Invoice No.", "fieldType": "short_text", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "purchaseDate", "fieldLabel": "Invoice Date", "fieldType": "date", "isRequired": True, "displayOrder": 3},
                    {"fieldKey": "totalAmount", "fieldLabel": "Invoice Gross Amount (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 4},
                    {"fieldKey": "taxAmount", "fieldLabel": "Total Tax (GST) (₹)", "fieldType": "currency", "displayOrder": 5},
                    {"fieldKey": "paymentStatus", "fieldLabel": "Settlement Status", "fieldType": "single_select", "displayOrder": 6, "options": [{"label": "Fully Paid", "value": "PAID"}, {"label": "Partially Paid", "value": "PARTIAL"}, {"label": "Credit / Unpaid", "value": "UNPAID"}]}
                ]
            }
        ]
    },
    {
        "formCode": "patient_return_form",
        "moduleCode": "patient_returns",
        "formName": "Patient Sales Return Form",
        "description": "Customer return entry, reason validation and credit note creation",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_return_info",
                "sectionName": "Return Information",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "originalInvoiceNumber", "fieldLabel": "Original Invoice No.", "fieldType": "short_text", "isRequired": True, "displayOrder": 1},
                    {"fieldKey": "patientName", "fieldLabel": "Customer / Patient", "fieldType": "short_text", "displayOrder": 2, "isReadOnly": True},
                    {"fieldKey": "returnReason", "fieldLabel": "Reason for Return", "fieldType": "single_select", "isRequired": True, "displayOrder": 3, "options": [
                        {"label": "Defective / Damaged Package", "value": "Defective / Damaged Package"},
                        {"label": "Wrong Formulation Dispensed", "value": "Wrong Formulation Dispensed"},
                        {"label": "Adverse Reaction / Allergy", "value": "Adverse Reaction / Allergy"},
                        {"label": "Doctor Changed Prescription", "value": "Doctor Changed Prescription"},
                        {"label": "Patient Did Not Use", "value": "Patient Did Not Use"},
                        {"label": "Near Expiry / Expired", "value": "Near Expiry / Expired"},
                        {"label": "Other Reason", "value": "Other Reason"}
                    ]},
                    {"fieldKey": "refundMode", "fieldLabel": "Refund Mode", "fieldType": "single_select", "isRequired": True, "displayOrder": 4, "options": [{"label": "Store Credit Note", "value": "CREDIT_NOTE"}, {"label": "Cash Payout", "value": "CASH"}, {"label": "Bank Transfer", "value": "BANK_TRANSFER"}]},
                    {"fieldKey": "refundAmount", "fieldLabel": "Refund Amount (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 5}
                ]
            }
        ]
    },
    {
        "formCode": "supplier_return_form",
        "moduleCode": "supplier_returns",
        "formName": "Supplier Return Form",
        "description": "Distributor return debit note and batch return processing",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_supret_info",
                "sectionName": "Supplier Return Claim",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "supplierName", "fieldLabel": "Distributor / Agency", "fieldType": "short_text", "isRequired": True, "displayOrder": 1},
                    {"fieldKey": "originalBillNumber", "fieldLabel": "Original Purchase Bill No.", "fieldType": "short_text", "displayOrder": 2},
                    {"fieldKey": "returnReason", "fieldLabel": "Return Claim Reason", "fieldType": "single_select", "isRequired": True, "displayOrder": 3, "options": [{"label": "Expired Drugs Claim", "value": "EXPIRED"}, {"label": "Near Expiry Return (FEFO)", "value": "NEAR_EXPIRY"}, {"label": "Manufacturer Recall", "value": "RECALL"}, {"label": "Breakage / Transport Damage", "value": "DAMAGE"}]},
                    {"fieldKey": "debitNoteNumber", "fieldLabel": "Debit Note Ref.", "fieldType": "short_text", "displayOrder": 4},
                    {"fieldKey": "refundAmount", "fieldLabel": "Total Claim Amount (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 5}
                ]
            }
        ]
    },
    {
        "formCode": "staff_form",
        "moduleCode": "users",
        "formName": "Staff Registration Form",
        "description": "Employee onboarding, role assignment, login credentials and status",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_staff_personal",
                "sectionName": "Personal Details",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "firstName", "fieldLabel": "First Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 1},
                    {"fieldKey": "lastName", "fieldLabel": "Last Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "email", "fieldLabel": "Official Email", "fieldType": "email", "isRequired": True, "displayOrder": 3},
                    {"fieldKey": "mobile", "fieldLabel": "Phone Number", "fieldType": "phone", "isRequired": True, "displayOrder": 4}
                ]
            },
            {
                "sectionCode": "sec_staff_employment",
                "sectionName": "Employment & Security",
                "displayOrder": 2,
                "fields": [
                    {"fieldKey": "employeeId", "fieldLabel": "Employee ID", "fieldType": "short_text", "displayOrder": 1},
                    {"fieldKey": "department", "fieldLabel": "Department", "fieldType": "short_text", "displayOrder": 2, "defaultValue": "Operations"},
                    {"fieldKey": "designation", "fieldLabel": "Designation", "fieldType": "short_text", "displayOrder": 3},
                    {"fieldKey": "role", "fieldLabel": "Assigned System Role", "fieldType": "single_select", "isRequired": True, "displayOrder": 4},
                    {"fieldKey": "accountStatus", "fieldLabel": "Account Status", "fieldType": "single_select", "isRequired": True, "displayOrder": 5, "options": [{"label": "Active", "value": "ACTIVE"}, {"label": "Inactive", "value": "INACTIVE"}, {"label": "Suspended", "value": "SUSPENDED"}]}
                ]
            }
        ]
    },
    {
        "formCode": "patient_edit_form",
        "moduleCode": "customers",
        "formName": "Patient Edit Form",
        "description": "Patient information modification, updated clinical records and status",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_patient_edit_basic",
                "sectionName": "Basic Information",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "patientId", "fieldLabel": "Patient ID", "fieldType": "auto_number", "isLocked": True, "isPrimaryKey": True, "isReadOnly": True, "displayOrder": 1},
                    {"fieldKey": "name", "fieldLabel": "Full Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "gender", "fieldLabel": "Gender", "fieldType": "single_select", "isRequired": True, "displayOrder": 3, "options": [{"label": "Male", "value": "Male"}, {"label": "Female", "value": "Female"}, {"label": "Other", "value": "Other"}]},
                    {"fieldKey": "mobile", "fieldLabel": "Mobile Number", "fieldType": "phone", "isRequired": True, "displayOrder": 4},
                    {"fieldKey": "city", "fieldLabel": "City", "fieldType": "short_text", "displayOrder": 5, "defaultValue": "Pune"}
                ]
            }
        ]
    },
    {
        "formCode": "medicine_edit_form",
        "moduleCode": "medicines",
        "formName": "Medicine Edit Form",
        "description": "Modify drug formulation, pricing adjustments and stock reorder parameters",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_med_edit_basic",
                "sectionName": "Product Identification",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "medicineId", "fieldLabel": "Medicine ID", "fieldType": "auto_number", "isLocked": True, "isPrimaryKey": True, "isReadOnly": True, "displayOrder": 1},
                    {"fieldKey": "name", "fieldLabel": "Brand Name", "fieldType": "short_text", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "genericName", "fieldLabel": "Generic Name", "fieldType": "short_text", "displayOrder": 3},
                    {"fieldKey": "mrp", "fieldLabel": "MRP (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 4},
                    {"fieldKey": "sellingPrice", "fieldLabel": "Selling Price (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 5}
                ]
            }
        ]
    },
    {
        "formCode": "payment_form",
        "moduleCode": "billing",
        "formName": "Payment Form",
        "description": "Customer due clearance, supplier disbursements, and counter cash settlement",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_payment_details",
                "sectionName": "Payment Details",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "paymentId", "fieldLabel": "Payment ID", "fieldType": "auto_number", "isLocked": True, "isPrimaryKey": True, "isReadOnly": True, "displayOrder": 1},
                    {"fieldKey": "payerName", "fieldLabel": "Payer / Customer", "fieldType": "short_text", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "amount", "fieldLabel": "Amount Paid (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 3},
                    {"fieldKey": "paymentMode", "fieldLabel": "Payment Mode", "fieldType": "single_select", "isRequired": True, "displayOrder": 4, "options": [{"label": "Cash", "value": "Cash"}, {"label": "UPI / QR", "value": "UPI"}, {"label": "Credit/Debit Card", "value": "Card"}, {"label": "Bank Transfer", "value": "Bank Transfer"}, {"label": "Cheque", "value": "Cheque"}]},
                    {"fieldKey": "referenceNumber", "fieldLabel": "Transaction / UTR Reference", "fieldType": "short_text", "displayOrder": 5},
                    {"fieldKey": "paymentDate", "fieldLabel": "Payment Date", "fieldType": "date", "displayOrder": 6},
                    {"fieldKey": "notes", "fieldLabel": "Remarks", "fieldType": "long_text", "displayOrder": 7}
                ]
            }
        ]
    },
    {
        "formCode": "expense_form",
        "moduleCode": "settings",
        "formName": "Expense Form",
        "description": "Operational overheads, utility bills, maintenance and store expenses",
        "columns": 2,
        "sections": [
            {
                "sectionCode": "sec_expense_details",
                "sectionName": "Expense Record",
                "displayOrder": 1,
                "fields": [
                    {"fieldKey": "expenseId", "fieldLabel": "Expense ID", "fieldType": "auto_number", "isLocked": True, "isPrimaryKey": True, "isReadOnly": True, "displayOrder": 1},
                    {"fieldKey": "title", "fieldLabel": "Expense Title", "fieldType": "short_text", "isRequired": True, "displayOrder": 2},
                    {"fieldKey": "category", "fieldLabel": "Expense Category", "fieldType": "single_select", "isRequired": True, "displayOrder": 3, "options": [{"label": "Electricity & Utilities", "value": "Utilities"}, {"label": "Store Rent", "value": "Rent"}, {"label": "Staff Salary", "value": "Salary"}, {"label": "Packaging & Supplies", "value": "Packaging"}, {"label": "Repairs & Maintenance", "value": "Repairs"}, {"label": "Miscellaneous", "value": "Miscellaneous"}]},
                    {"fieldKey": "amount", "fieldLabel": "Expense Amount (₹)", "fieldType": "currency", "isRequired": True, "displayOrder": 4},
                    {"fieldKey": "paymentMode", "fieldLabel": "Payment Method", "fieldType": "single_select", "displayOrder": 5, "options": [{"label": "Cash", "value": "Cash"}, {"label": "UPI", "value": "UPI"}, {"label": "Bank Transfer", "value": "Bank Transfer"}]},
                    {"fieldKey": "expenseDate", "fieldLabel": "Date", "fieldType": "date", "displayOrder": 6},
                    {"fieldKey": "notes", "fieldLabel": "Description / Voucher Notes", "fieldType": "long_text", "displayOrder": 7}
                ]
            }
        ]
    }
]


class FormBuilderEngine:
    """
    Core engine managing Dynamic Form Builder definitions, custom fields,
    sections, role-based field permissions, and backend record sanitization.
    """

    @staticmethod
    def ensure_seeded(db) -> None:
        """Seeds default submodules, form definitions, sections, and fields if missing."""
        with db._lock:
            tables = db._data.setdefault('tables', {})

            # 1. Seed Submodules
            sub_table = tables.setdefault('submodule_definitions', [])
            existing_sub_ids = {s.get('id') for s in sub_table}
            sub_added = False
            for s in DEFAULT_SUBMODULES:
                sid = f"{s['moduleId']}.{s['code']}"
                if sid not in existing_sub_ids:
                    sub_table.append({
                        "id": sid,
                        "_id": sid,
                        "moduleId": s["moduleId"],
                        "code": s["code"],
                        "name": s["name"],
                        "description": s["description"],
                        "isEnabled": True,
                        "displayOrder": s.get("displayOrder", 0),
                        "isSystemCritical": False
                    })
                    sub_added = True

            # 2. Seed Forms, Sections, and Fields
            forms_table = tables.setdefault('form_definitions', [])
            sections_table = tables.setdefault('form_sections', [])
            fields_table = tables.setdefault('form_fields', [])

            existing_form_codes = {f.get('formCode') for f in forms_table}
            existing_section_ids = {s.get('id') for s in sections_table}
            existing_field_ids = {fld.get('id') for fld in fields_table}

            now = get_iso_now()
            changed = sub_added

            for f in FACTORY_FORMS:
                fcode = f["formCode"]
                if fcode not in existing_form_codes:
                    forms_table.append({
                        "id": fcode,
                        "_id": fcode,
                        "moduleCode": f["moduleCode"],
                        "formCode": fcode,
                        "formName": f["formName"],
                        "description": f["description"],
                        "version": 1,
                        "isActive": True,
                        "columns": f.get("columns", 2),
                        "createdAt": now,
                        "updatedAt": now,
                        "updatedBy": "SYSTEM"
                    })
                    changed = True

                for sec in f.get("sections", []):
                    sec_id = f"{fcode}_{sec['sectionCode']}"
                    if sec_id not in existing_section_ids:
                        sections_table.append({
                            "id": sec_id,
                            "_id": sec_id,
                            "formId": fcode,
                            "sectionCode": sec["sectionCode"],
                            "sectionName": sec["sectionName"],
                            "description": "",
                            "displayOrder": sec.get("displayOrder", 0),
                            "isCustom": False,
                            "isActive": True,
                            "isCollapsible": True,
                            "columns": f.get("columns", 2)
                        })
                        existing_section_ids.add(sec_id)
                        changed = True

                    for fld in sec.get("fields", []):
                        fld_id = f"{fcode}_{fld['fieldKey']}"
                        if fld_id not in existing_field_ids:
                            fields_table.append({
                                "id": fld_id,
                                "_id": fld_id,
                                "formId": fcode,
                                "sectionId": sec_id,
                                "fieldKey": fld["fieldKey"],
                                "fieldLabel": fld["fieldLabel"],
                                "fieldType": fld.get("fieldType", "short_text"),
                                "description": fld.get("description", ""),
                                "placeholder": fld.get("placeholder", ""),
                                "defaultValue": fld.get("defaultValue"),
                                "helpText": fld.get("helpText", ""),
                                "isRequired": bool(fld.get("isRequired", False)),
                                "isVisible": True,
                                "isReadOnly": bool(fld.get("isReadOnly", False)),
                                "isRestricted": bool(fld.get("isRestricted", False)),
                                "isCustom": False,
                                "isActive": True,
                                "isLocked": bool(fld.get("isLocked", False)) or fld["fieldKey"] in ("patientId", "medicineId", "supplierId", "invoiceNumber", "staffId"),
                                "isPrimaryKey": bool(fld.get("isPrimaryKey", False)) or fld["fieldKey"] in ("patientId", "medicineId", "supplierId", "invoiceNumber", "staffId"),
                                "isSystemCritical": bool(fld.get("isSystemCritical", False)),
                                "lockReason": fld.get("lockReason", "") or ("Primary Key: Automatically generated database record identifier" if fld["fieldKey"] in ("patientId", "medicineId", "supplierId", "invoiceNumber", "staffId") else ""),
                                "isInLayout": bool(fld.get("isInLayout", True)),
                                "displayOrder": fld.get("displayOrder", 0),
                                "columnWidth": fld.get("columnWidth", "half"),
                                "options": list(fld.get("options") or []),
                                "validationRules": dict(fld.get("validationRules") or {}),
                                "rolesAllowed": list(fld.get("rolesAllowed") or []),
                                "staffAllowed": list(fld.get("staffAllowed") or []),
                                "isSearchable": True,
                                "isFilterable": True,
                                "isExportable": True,
                                "isReportable": False
                            })
                            existing_field_ids.add(fld_id)
                            changed = True

            # Enforce lock and layout defaults on all existing fields
            for fld in fields_table:
                if fld.get("fieldKey") in ("patientId", "medicineId", "supplierId", "invoiceNumber", "staffId"):
                    if not fld.get("isLocked"):
                        fld["isLocked"] = True
                        changed = True
                    if not fld.get("isPrimaryKey"):
                        fld["isPrimaryKey"] = True
                        changed = True
                    if fld.get("isInLayout") is not True:
                        fld["isInLayout"] = True
                        changed = True
                    if not fld.get("lockReason"):
                        fld["lockReason"] = "Primary Key: Automatically generated database record identifier"
                        changed = True
                if "isInLayout" not in fld:
                    fld["isInLayout"] = True
                    changed = True

            if changed:
                db.save()

    # =========================================================================
    # Submodules Access Control
    # =========================================================================

    @staticmethod
    def get_submodules(db, module_id: Optional[str] = None) -> List[Dict[str, Any]]:
        FormBuilderEngine.ensure_seeded(db)
        with db._lock:
            subs = db._data.get('tables', {}).get('submodule_definitions', [])
            if module_id:
                return [s for s in subs if s.get('moduleId') == module_id]
            return list(subs)

    @staticmethod
    def set_submodule_status(db, submodule_id: str, is_enabled: bool, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        FormBuilderEngine.ensure_seeded(db)
        with db._lock:
            subs = db._data.get('tables', {}).get('submodule_definitions', [])
            target = next((s for s in subs if s.get('id') == submodule_id or s.get('code') == submodule_id), None)
            if not target:
                return False, f"Submodule '{submodule_id}' not found."
            target['isEnabled'] = bool(is_enabled)
            db.save()
            return True, f"Submodule '{target.get('name')}' {'enabled' if is_enabled else 'disabled'} successfully."

    @staticmethod
    def get_role_submodule_access(db, role_id: str) -> Dict[str, bool]:
        role_id_clean = role_id.upper().strip()
        with db._lock:
            raw = db._data.get('tables', {}).get('role_submodule_access', [])
            return {d.get('submoduleCode'): bool(d.get('isAllowed', True)) for d in raw if d.get('roleId', '').upper() == role_id_clean}

    @staticmethod
    def save_role_submodule_access(db, role_id: str, module_id: str, submodule_code: str, is_allowed: bool) -> None:
        role_id_clean = role_id.upper().strip()
        now = get_iso_now()
        with db._lock:
            table = db._data['tables'].setdefault('role_submodule_access', [])
            target = next((d for d in table if d.get('roleId', '').upper() == role_id_clean and d.get('submoduleCode') == submodule_code), None)
            if target:
                target['isAllowed'] = bool(is_allowed)
                target['updatedAt'] = now
            else:
                table.append({
                    "id": f"{role_id_clean}_{module_id}_{submodule_code}",
                    "roleId": role_id_clean,
                    "moduleId": module_id,
                    "submoduleCode": submodule_code,
                    "isAllowed": bool(is_allowed),
                    "updatedAt": now
                })
            db.save()

    @staticmethod
    def set_staff_submodule_override(db, staff_id: str, module_id: str, submodule_code: str, effect: str, reason: str = "", granted_by: str = "ADMIN") -> None:
        effect_clean = effect.upper().strip()
        if effect_clean not in ['ALLOW', 'DENY']:
            raise ValueError("Submodule override effect must be 'ALLOW' or 'DENY'")
        now = get_iso_now()
        with db._lock:
            table = db._data['tables'].setdefault('staff_submodule_access', [])
            table[:] = [d for d in table if not (d.get('staffId') == staff_id and d.get('submoduleCode') == submodule_code)]
            table.append({
                "id": f"subovr_{staff_id}_{submodule_code}",
                "staffId": staff_id,
                "moduleId": module_id,
                "submoduleCode": submodule_code,
                "effect": effect_clean,
                "reason": reason,
                "grantedBy": granted_by,
                "grantedAt": now
            })
            db.save()

    @staticmethod
    def evaluate_submodule_permission(
        db,
        user_id: Optional[str],
        user_role: Optional[str],
        is_user_active: bool,
        module_id: str,
        submodule_code: str
    ) -> Tuple[bool, str]:
        """
        Evaluates submodule access:
        1. Authenticated & active user?
        2. Module globally enabled?
        3. Submodule globally enabled?
        4. Staff-specific explicit DENY override -> REJECT
        5. Staff-specific explicit ALLOW override -> ALLOW
        6. Role permission (SUPER_ADMIN = full ALLOW; otherwise check role_submodule_access)
        """
        if not user_id or not is_user_active:
            return False, "User account is not authenticated or inactive."

        FormBuilderEngine.ensure_seeded(db)

        # 2. Check global module
        with db._lock:
            modules = db._data.get('tables', {}).get('application_modules', [])
            m = next((mod for mod in modules if mod.get('id') == module_id), None)
            if m and not m.get('isEnabled', True):
                return False, f"Module '{module_id}' is globally disabled."

            # 3. Check global submodule
            subs = db._data.get('tables', {}).get('submodule_definitions', [])
            sub = next((s for s in subs if s.get('code') == submodule_code or s.get('id') == f"{module_id}.{submodule_code}"), None)
            if sub and not sub.get('isEnabled', True):
                return False, f"Submodule '{sub.get('name')}' is globally disabled by administrator."

            # 4 & 5. Check staff overrides
            staff_overrides = db._data.get('tables', {}).get('staff_submodule_access', [])
            for ovr in staff_overrides:
                if ovr.get('staffId') == user_id and ovr.get('submoduleCode') == submodule_code:
                    if ovr.get('effect') == 'DENY':
                        return False, f"Access to section '{submodule_code}' is explicitly denied for your account."
                    if ovr.get('effect') == 'ALLOW':
                        return True, "Granted via individual staff override."

            # 6. Check role access
            role_clean = (user_role or "").upper().strip()
            if role_clean in ["SUPER_ADMIN", "ADMIN"]:
                return True, "Full administrative access."

            # Check custom or default role submodule access
            role_access_table = db._data.get('tables', {}).get('role_submodule_access', [])
            for entry in role_access_table:
                if entry.get('roleId', '').upper() == role_clean and entry.get('submoduleCode') == submodule_code:
                    if not entry.get('isAllowed', True):
                        return False, f"Role '{role_clean}' does not have access to section '{submodule_code}'."
                    return True, "Granted via role permissions."

            # Default: If no explicit restriction, allow if general role has module view permission
            return True, "Default module access permitted."

    # =========================================================================
    # Form Definitions & Dashboard
    # =========================================================================

    @staticmethod
    def get_all_forms(db) -> List[Dict[str, Any]]:
        FormBuilderEngine.ensure_seeded(db)
        with db._lock:
            forms = db._data.get('tables', {}).get('form_definitions', [])
            fields = db._data.get('tables', {}).get('form_fields', [])
            sections = db._data.get('tables', {}).get('form_sections', [])
            roles = db._data.get('tables', {}).get('roles', [])

            result = []
            for f in forms:
                fcode = f.get('formCode')
                form_fields = [fld for fld in fields if fld.get('formId') == fcode]
                form_sections = [sec for sec in sections if sec.get('formId') == fcode]

                total_default = sum(1 for fld in form_fields if not fld.get('isCustom', False))
                total_custom = sum(1 for fld in form_fields if fld.get('isCustom', False))
                active_count = sum(1 for fld in form_fields if fld.get('isActive', True) and fld.get('isInLayout', True) is not False)
                locked_count = sum(1 for fld in form_fields if fld.get('isLocked', False) or fld.get('isPrimaryKey', False))
                hidden_count = sum(1 for fld in form_fields if not fld.get('isVisible', True) or fld.get('isInLayout', True) is False)
                required_count = sum(1 for fld in form_fields if fld.get('isRequired', False))
                restricted_count = sum(1 for fld in form_fields if fld.get('isRestricted', False))

                result.append({
                    "id": fcode,
                    "formCode": fcode,
                    "moduleCode": f.get('moduleCode', ''),
                    "formName": f.get('formName', ''),
                    "description": f.get('description', ''),
                    "version": f.get('version', 1),
                    "isActive": f.get('isActive', True),
                    "columns": f.get('columns', 2),
                    "totalDefaultFields": total_default,
                    "customFields": total_custom,
                    "lockedFields": locked_count,
                    "totalFields": len(form_fields),
                    "activeFields": active_count,
                    "hiddenFields": hidden_count,
                    "requiredFields": required_count,
                    "restrictedFields": restricted_count,
                    "sectionsCount": len(form_sections),
                    "assignedRoles": [r.get('name') for r in roles[:6]],
                    "lastUpdated": f.get('updatedAt', f.get('createdAt', '')),
                    "updatedBy": f.get('updatedBy', 'ADMIN'),
                    "publishedAt": f.get('publishedAt', ''),
                    "publishedBy": f.get('publishedBy', '')
                })
            return result

    @staticmethod
    def get_form_detail(db, form_code: str) -> Optional[Dict[str, Any]]:
        FormBuilderEngine.ensure_seeded(db)
        with db._lock:
            forms = db._data.get('tables', {}).get('form_definitions', [])
            form_def = next((f for f in forms if f.get('formCode') == form_code or f.get('id') == form_code), None)
            if not form_def:
                return None

            fcode = form_def.get('formCode')
            sections_table = db._data.get('tables', {}).get('form_sections', [])
            fields_table = db._data.get('tables', {}).get('form_fields', [])

            form_sections = [s for s in sections_table if s.get('formId') == fcode and s.get('isActive', True)]
            form_sections.sort(key=lambda s: int(s.get('displayOrder', 0)))

            form_fields = [fld for fld in fields_table if fld.get('formId') == fcode and fld.get('isActive', True)]
            form_fields.sort(key=lambda fld: int(fld.get('displayOrder', 0)))

            # Active fields only (currently in layout)
            active_fields = [fld for fld in form_fields if fld.get('isInLayout', True) is not False]

            # Nest fields in sections
            structured_sections = []
            for sec in form_sections:
                sec_copy = dict(sec)
                sec_fields = [fld for fld in form_fields if fld.get('sectionId') == sec.get('id')]
                sec_copy['fields'] = sec_fields
                sec_copy['activeFields'] = [fld for fld in sec_fields if fld.get('isInLayout', True) is not False]
                structured_sections.append(sec_copy)

            # Unassigned / orphan fields into a default section
            assigned_sec_ids = {s.get('id') for s in form_sections}
            orphan_fields = [fld for fld in form_fields if fld.get('sectionId') not in assigned_sec_ids]
            if orphan_fields:
                structured_sections.append({
                    "id": f"{fcode}_sec_general",
                    "sectionCode": "general",
                    "sectionName": "General Additional Fields",
                    "displayOrder": 99,
                    "isCustom": False,
                    "isActive": True,
                    "fields": orphan_fields,
                    "activeFields": [fld for fld in orphan_fields if fld.get('isInLayout', True) is not False]
                })

            res = dict(form_def)
            res['sections'] = structured_sections
            res['allFields'] = form_fields
            res['activeFields'] = active_fields
            return res

    # =========================================================================
    # Section Management
    # =========================================================================

    @staticmethod
    def add_section(db, form_code: str, section_name: str, section_code: str = "", display_order: int = 0, changed_by: str = "ADMIN") -> Tuple[Optional[Dict[str, Any]], str]:
        FormBuilderEngine.ensure_seeded(db)
        code_clean = (section_code or section_name).strip().lower().replace(" ", "_")
        code_clean = re.sub(r'[^a-z0-9_]', '', code_clean)
        if not code_clean:
            return None, "Invalid section name or code."

        sec_id = f"{form_code}_{code_clean}"
        with db._lock:
            sections = db._data['tables'].setdefault('form_sections', [])
            if any(s.get('id') == sec_id or (s.get('formId') == form_code and s.get('sectionCode') == code_clean) for s in sections):
                return None, f"Section '{code_clean}' already exists in this form."

            new_sec = {
                "id": sec_id,
                "_id": sec_id,
                "formId": form_code,
                "sectionCode": code_clean,
                "sectionName": section_name.strip(),
                "description": "",
                "displayOrder": display_order or (len(sections) + 1),
                "isCustom": True,
                "isActive": True,
                "isCollapsible": True,
                "columns": 2
            }
            sections.append(new_sec)

            # Touch form updatedAt
            forms = db._data['tables'].setdefault('form_definitions', [])
            for f in forms:
                if f.get('formCode') == form_code:
                    f['updatedAt'] = get_iso_now()
                    f['updatedBy'] = changed_by

            db.save()
            return new_sec, f"Section '{section_name}' added successfully."

    @staticmethod
    def update_section(db, section_id: str, section_name: str, display_order: Optional[int] = None, is_active: Optional[bool] = None, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        with db._lock:
            sections = db._data.get('tables', {}).get('form_sections', [])
            target = next((s for s in sections if s.get('id') == section_id), None)
            if not target:
                return False, f"Section '{section_id}' not found."

            if section_name:
                target['sectionName'] = section_name.strip()
            if display_order is not None:
                target['displayOrder'] = int(display_order)
            if is_active is not None:
                target['isActive'] = bool(is_active)

            db.save()
            return True, "Section updated successfully."

    @staticmethod
    def delete_section(db, section_id: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """Safely deactivates or deletes section without destroying historical records."""
        with db._lock:
            sections = db._data.get('tables', {}).get('form_sections', [])
            target = next((s for s in sections if s.get('id') == section_id), None)
            if not target:
                return False, f"Section '{section_id}' not found."

            if not target.get('isCustom', False):
                return False, "Built-in sections cannot be deleted; you may deactivate them."

            # Reassign any fields inside this section to default section
            fields = db._data.get('tables', {}).get('form_fields', [])
            form_code = target.get('formId')
            default_sec = next((s for s in sections if s.get('formId') == form_code and s.get('id') != section_id), None)
            default_sec_id = default_sec.get('id') if default_sec else f"{form_code}_default"

            for fld in fields:
                if fld.get('sectionId') == section_id:
                    fld['sectionId'] = default_sec_id

            target['isActive'] = False
            db.save()
            return True, f"Section '{target.get('sectionName')}' removed successfully."

    # =========================================================================
    # Field Management & Custom Dynamic Fields (21 Types)
    # =========================================================================

    @staticmethod
    def add_field(
        db,
        form_code: str,
        section_id: str,
        field_label: str,
        field_type: str = "short_text",
        field_key: str = "",
        description: str = "",
        placeholder: str = "",
        default_value: Any = None,
        help_text: str = "",
        is_required: bool = False,
        is_visible: bool = True,
        is_read_only: bool = False,
        is_restricted: bool = False,
        column_width: str = "half",
        options: Optional[List[Dict[str, Any]]] = None,
        validation_rules: Optional[Dict[str, Any]] = None,
        roles_allowed: Optional[List[str]] = None,
        staff_allowed: Optional[List[str]] = None,
        changed_by: str = "ADMIN"
    ) -> Tuple[Optional[Dict[str, Any]], str]:
        """
        Adds a new dynamic field to a form.
        Supports 21 field types, custom options, validation rules, and role scoping.
        """
        FormBuilderEngine.ensure_seeded(db)

        # Validate field type
        ftype_clean = field_type.lower().strip()
        if ftype_clean not in SUPPORTED_FIELD_TYPES:
            return None, f"Unsupported field type '{field_type}'. Supported: {', '.join(SUPPORTED_FIELD_TYPES)}"

        # Generate unique key
        key_clean = (field_key or field_label).strip()
        key_clean = re.sub(r'[^a-zA-Z0-9_]', '', key_clean.replace(" ", "_")).lower()
        if not key_clean:
            return None, "Invalid field label or key."

        fld_id = f"{form_code}_{key_clean}"

        with db._lock:
            fields = db._data['tables'].setdefault('form_fields', [])
            if any(fld.get('id') == fld_id or (fld.get('formId') == form_code and fld.get('fieldKey') == key_clean) for fld in fields):
                return None, f"Field key '{key_clean}' already exists in form '{form_code}'."

            # Ensure section exists
            sections = db._data['tables'].setdefault('form_sections', [])
            sec = next((s for s in sections if s.get('id') == section_id or (s.get('formId') == form_code and s.get('sectionCode') == section_id)), None)
            actual_sec_id = sec.get('id') if sec else f"{form_code}_default"

            display_order = len([fld for fld in fields if fld.get('formId') == form_code]) + 1

            new_field = {
                "id": fld_id,
                "_id": fld_id,
                "formId": form_code,
                "sectionId": actual_sec_id,
                "fieldKey": key_clean,
                "fieldLabel": field_label.strip(),
                "fieldType": ftype_clean,
                "description": description.strip(),
                "placeholder": placeholder.strip(),
                "defaultValue": default_value,
                "helpText": help_text.strip(),
                "isRequired": bool(is_required),
                "isVisible": bool(is_visible),
                "isReadOnly": bool(is_read_only),
                "isRestricted": bool(is_restricted),
                "isCustom": True,
                "isActive": True,
                "displayOrder": display_order,
                "columnWidth": column_width if column_width in ['full', 'half', 'third'] else 'half',
                "options": list(options or []),
                "validationRules": dict(validation_rules or {}),
                "rolesAllowed": list(roles_allowed or []),
                "staffAllowed": list(staff_allowed or []),
                "isSearchable": True,
                "isFilterable": True,
                "isExportable": True,
                "isReportable": False
            }
            fields.append(new_field)

            # Touch form updatedAt
            forms = db._data['tables'].setdefault('form_definitions', [])
            for f in forms:
                if f.get('formCode') == form_code:
                    f['updatedAt'] = get_iso_now()
                    f['updatedBy'] = changed_by

            db.save()
            return new_field, f"Custom field '{field_label}' created successfully."

    @staticmethod
    def check_field_type_compatibility(old_type: str, new_type: str) -> Tuple[bool, str]:
        """Validates whether converting from old_type to new_type is safe and non-destructive."""
        if old_type == new_type:
            return True, "Identical type."
        SAFE_CONVERSIONS = {
            "short_text": ["long_text", "email", "phone", "url"],
            "integer": ["decimal", "currency", "short_text", "long_text"],
            "decimal": ["currency", "short_text", "long_text"],
            "date": ["datetime", "short_text"],
            "single_select": ["multi_select", "radio", "short_text"],
            "radio": ["single_select", "short_text"],
            "toggle": ["checkbox", "short_text"],
            "checkbox": ["toggle", "short_text"]
        }
        if new_type in SAFE_CONVERSIONS.get(old_type, []):
            return True, "Safe non-destructive type conversion."
        return False, f"Incompatible field type conversion from '{old_type}' to '{new_type}'. Data loss or formatting corruption may occur."

    @staticmethod
    def update_field(db, field_id: str, updates: Dict[str, Any], changed_by: str = "ADMIN") -> Tuple[bool, str]:
        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            target = next((fld for fld in fields if fld.get('id') == field_id or (fld.get('fieldKey') == field_id and fld.get('formId') == updates.get('formId'))), None)
            if not target:
                return False, f"Field '{field_id}' not found."

            # Protected system fields check
            if target.get('isLocked') or target.get('isPrimaryKey'):
                if 'fieldKey' in updates and updates['fieldKey'] != target.get('fieldKey'):
                    return False, f"Cannot rename internal key of protected system field '{target.get('fieldLabel')}'."
                if 'fieldType' in updates and updates['fieldType'] != target.get('fieldType'):
                    return False, f"Cannot change data type of protected system field '{target.get('fieldLabel')}'."
                if 'isInLayout' in updates and updates['isInLayout'] is False:
                    return False, f"Protected system field '{target.get('fieldLabel')}' cannot be removed from form layout."

            # Type compatibility check
            if 'fieldType' in updates and updates['fieldType'] != target.get('fieldType'):
                is_safe, msg = FormBuilderEngine.check_field_type_compatibility(target.get('fieldType'), updates['fieldType'])
                if not is_safe:
                    return False, msg

            # Apply permitted updates
            for k in [
                'fieldLabel', 'description', 'placeholder', 'defaultValue', 'helpText',
                'isRequired', 'isVisible', 'isReadOnly', 'isRestricted', 'columnWidth',
                'options', 'validationRules', 'rolesAllowed', 'staffAllowed', 'sectionId',
                'displayOrder', 'isActive', 'isInLayout', 'fieldType'
            ]:
                if k in updates:
                    target[k] = updates[k]

            db.save()
            return True, "Field configuration updated successfully."

    @staticmethod
    def remove_field_from_layout(db, form_code: str, field_key: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """
        Removes an eligible field from active form layout without deleting historical data.
        Primary keys and protected system fields are strictly blocked from removal.
        """
        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            target = next((fld for fld in fields if fld.get('formId') == form_code and fld.get('fieldKey') == field_key), None)
            if not target:
                return False, f"Field '{field_key}' not found in form '{form_code}'."

            # Primary Key / System Protected Check
            if target.get('isLocked') or target.get('isPrimaryKey') or field_key in ('patientId', 'medicineId', 'supplierId', 'invoiceNumber', 'staffId'):
                return False, f"Protected system field '{target.get('fieldLabel')}' cannot be removed from the form. Primary keys and database identifiers must remain intact."

            target['isInLayout'] = False
            # Touch form updatedAt
            forms = db._data['tables'].setdefault('form_definitions', [])
            for f in forms:
                if f.get('formCode') == form_code:
                    f['updatedAt'] = get_iso_now()
                    f['updatedBy'] = changed_by

            db.save()
            return True, f"Field '{target.get('fieldLabel')}' removed from form layout. Historical data remains preserved."

    @staticmethod
    def restore_field_to_layout(db, form_code: str, field_key: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """Restores a previously removed field back into the active form layout."""
        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            target = next((fld for fld in fields if fld.get('formId') == form_code and fld.get('fieldKey') == field_key), None)
            if not target:
                return False, f"Field '{field_key}' not found in form '{form_code}'."

            target['isInLayout'] = True
            target['isVisible'] = True
            db.save()
            return True, f"Field '{target.get('fieldLabel')}' restored to form layout."

    @staticmethod
    def permanently_delete_custom_field(db, form_code: str, field_key: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """
        Permanently deletes an eligible custom field.
        Protected system fields and built-in standard fields cannot be permanently deleted.
        """
        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            target = next((fld for fld in fields if fld.get('formId') == form_code and fld.get('fieldKey') == field_key), None)
            if not target:
                return False, f"Field '{field_key}' not found."

            if target.get('isLocked') or target.get('isPrimaryKey'):
                return False, "Cannot delete protected system field."

            if not target.get('isCustom', False):
                return False, "Built-in standard fields cannot be permanently deleted. You may remove them from the form layout instead."

            # Create backup snapshot before permanent deletion
            FormBuilderEngine.create_form_snapshot(db, form_code, changed_by=changed_by, summary=f"Pre-delete snapshot before deleting field {field_key}")

            # Remove from fields table
            db._data['tables']['form_fields'] = [fld for fld in fields if not (fld.get('formId') == form_code and fld.get('fieldKey') == field_key)]

            # Clean permissions
            perms = db._data.get('tables', {}).get('field_permissions', [])
            db._data['tables']['field_permissions'] = [p for p in perms if not (p.get('formId') == form_code and p.get('fieldKey') == field_key)]

            db.save()
            return True, f"Custom field '{target.get('fieldLabel')}' permanently deleted."

    @staticmethod
    def save_form_draft(db, form_code: str, draft_data: Dict[str, Any], changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """Stores uncommitted layout modifications as a draft configuration."""
        with db._lock:
            forms = db._data['tables'].setdefault('form_definitions', [])
            target = next((f for f in forms if f.get('formCode') == form_code), None)
            if not target:
                return False, f"Form '{form_code}' not found."

            target['draftSnapshot'] = draft_data
            target['updatedAt'] = get_iso_now()
            target['updatedBy'] = changed_by
            db.save()
            return True, "Draft saved successfully. Click 'Publish Changes' when ready to deploy."

    @staticmethod
    def publish_form_changes(db, form_code: str, changed_by: str = "ADMIN") -> Tuple[bool, str, Optional[Dict[str, Any]]]:
        """
        Publishes the form configuration after thorough validation:
        1. Validates that protected primary keys exist and are locked.
        2. Validates unique internal field keys.
        3. Creates an audit snapshot in form_configuration_history.
        4. Increments form version.
        5. Sets publishedAt and publishedBy.
        """
        with db._lock:
            forms = db._data['tables'].setdefault('form_definitions', [])
            target = next((f for f in forms if f.get('formCode') == form_code), None)
            if not target:
                return False, f"Form '{form_code}' not found.", None

            fields = db._data.get('tables', {}).get('form_fields', [])
            form_fields = [fld for fld in fields if fld.get('formId') == form_code and fld.get('isActive', True)]

            # 1. Primary key validation
            has_pk = any(fld.get('isPrimaryKey') or fld.get('isLocked') for fld in form_fields)
            if not has_pk and form_code in ('patient_form', 'medicine_form', 'sales_form', 'supplier_form', 'purchase_form', 'staff_form'):
                return False, "Validation Error: Form is missing protected primary key identifier.", None

            # 2. Duplicate keys check
            keys = [fld.get('fieldKey') for fld in form_fields]
            if len(keys) != len(set(keys)):
                return False, "Validation Error: Duplicate internal field keys detected in form.", None

            # Create configuration history snapshot
            now = get_iso_now()
            new_version = int(target.get('version', 1)) + 1
            FormBuilderEngine.create_form_snapshot(db, form_code, changed_by=changed_by, summary=f"Published version {new_version}")

            target['version'] = new_version
            target['publishedAt'] = now
            target['publishedBy'] = changed_by
            target['updatedAt'] = now
            target['updatedBy'] = changed_by
            target['draftSnapshot'] = {}
            db.save()

        detail = FormBuilderEngine.get_form_detail(db, form_code)
        return True, f"Form published successfully as Version {new_version}.", detail

    @staticmethod
    def restore_form_version(db, form_code: str, history_id: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """Rolls back form configuration to a specified snapshot version."""
        with db._lock:
            history = db._data.get('tables', {}).get('form_configuration_history', [])
            snap_entry = next((h for h in history if h.get('id') == history_id and h.get('formId') == form_code), None)
            if not snap_entry:
                return False, f"History snapshot '{history_id}' not found."

            snapshot = snap_entry.get('snapshot', {})
            snap_fields = snapshot.get('allFields', [])
            snap_sections = snapshot.get('sections', [])

            if not snap_fields:
                return False, "Snapshot data is empty or corrupted."

            # Create backup of current state first
            FormBuilderEngine.create_form_snapshot(db, form_code, changed_by=changed_by, summary=f"Pre-rollback snapshot before restoring {history_id}")

            # Keep any active custom fields created after snapshot
            existing_fields = db._data['tables'].setdefault('form_fields', [])
            recent_custom_fields = [f for f in existing_fields if f.get('formId') == form_code and f.get('isCustom', False)]
            snap_field_keys = {f.get('fieldKey') for f in snap_fields}

            # Replace fields
            db._data['tables']['form_fields'] = [f for f in existing_fields if f.get('formId') != form_code] + snap_fields

            # Merge any preserved custom fields not in snapshot
            for cf in recent_custom_fields:
                if cf.get('fieldKey') not in snap_field_keys:
                    db._data['tables']['form_fields'].append(cf)

            # Replace sections
            existing_sections = db._data['tables'].setdefault('form_sections', [])
            db._data['tables']['form_sections'] = [s for s in existing_sections if s.get('formId') != form_code]
            for s in snap_sections:
                sec_clean = {k: v for k, v in s.items() if k not in ('fields', 'activeFields')}
                db._data['tables']['form_sections'].append(sec_clean)

            # Update form definition
            forms = db._data['tables'].setdefault('form_definitions', [])
            for f in forms:
                if f.get('formCode') == form_code:
                    f['version'] = int(f.get('version', 1)) + 1
                    f['updatedAt'] = get_iso_now()
                    f['updatedBy'] = changed_by

            db.save()
            return True, f"Successfully restored form to Version {snap_entry.get('version', 1)}."

    @staticmethod
    def delete_field(db, field_id: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """Safely deactivates custom field while strictly preserving historical records."""
        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            target = next((fld for fld in fields if fld.get('id') == field_id), None)
            if not target:
                return False, f"Field '{field_id}' not found."

            if not target.get('isCustom', False):
                return False, "Built-in standard fields cannot be deleted. You may set visibility to Hidden instead."

            target['isActive'] = False
            db.save()
            return True, f"Custom field '{target.get('fieldLabel')}' deactivated. Historical data is preserved."

    @staticmethod
    def reorder_fields(db, form_code: str, ordered_field_ids: List[str], changed_by: str = "ADMIN") -> Tuple[bool, str]:
        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            for idx, fid in enumerate(ordered_field_ids, 1):
                fld = next((f for f in fields if f.get('id') == fid or f.get('fieldKey') == fid), None)
                if fld and fld.get('formId') == form_code:
                    fld['displayOrder'] = idx
            db.save()
            return True, "Fields reordered successfully."

    # =========================================================================
    # Role & Staff Field-Level Permissions Matrix
    # =========================================================================

    @staticmethod
    def get_field_permissions(db, form_code: str, role_id: Optional[str] = None, staff_id: Optional[str] = None) -> List[Dict[str, Any]]:
        FormBuilderEngine.ensure_seeded(db)
        with db._lock:
            perms = db._data.get('tables', {}).get('field_permissions', [])
            filtered = [p for p in perms if p.get('formId') == form_code]
            if role_id:
                role_clean = role_id.upper().strip()
                filtered = [p for p in filtered if (p.get('roleId') or '').upper() == role_clean]
            elif staff_id:
                filtered = [p for p in filtered if p.get('staffId') == staff_id]
            return filtered

    @staticmethod
    def save_field_permission(
        db,
        form_code: str,
        field_key: str,
        role_id: Optional[str] = None,
        staff_id: Optional[str] = None,
        can_view: bool = True,
        can_add: bool = True,
        can_edit: bool = True,
        can_export: bool = True,
        is_restricted: bool = False,
        isRequired: bool = False,
        changed_by: str = "ADMIN",
        save: bool = True
    ) -> None:
        target = staff_id or (role_id or "").upper().strip()
        fid = f"fldperm_{form_code}_{field_key}_{target}"
        now = get_iso_now()

        with db._lock:
            perms = db._data['tables'].setdefault('field_permissions', [])
            target_perm = next((p for p in perms if p.get('id') == fid or (
                p.get('formId') == form_code and p.get('fieldKey') == field_key and
                ((staff_id and p.get('staffId') == staff_id) or (role_id and (p.get('roleId') or '').upper() == role_id.upper().strip()))
            )), None)

            if target_perm:
                target_perm['canView'] = bool(can_view)
                target_perm['canAdd'] = bool(can_add)
                target_perm['canEdit'] = bool(can_edit)
                target_perm['canExport'] = bool(can_export)
                target_perm['isRestricted'] = bool(is_restricted)
                target_perm['isRequired'] = bool(isRequired)
                target_perm['updatedBy'] = changed_by
                target_perm['updatedAt'] = now
            else:
                perms.append({
                    "id": fid,
                    "formId": form_code,
                    "fieldKey": field_key,
                    "roleId": role_id.upper().strip() if role_id else None,
                    "staffId": staff_id or None,
                    "canView": bool(can_view),
                    "canAdd": bool(can_add),
                    "canEdit": bool(can_edit),
                    "canExport": bool(can_export),
                    "isRestricted": bool(is_restricted),
                    "isRequired": bool(isRequired),
                    "updatedBy": changed_by,
                    "updatedAt": now
                })
            if save:
                db.save()

    @staticmethod
    def get_effective_field_permissions(db, form_code: str, user_role: str, user_id: Optional[str] = None) -> Dict[str, Dict[str, Any]]:
        """
        Computes effective field access for a given user and role:
        1. Base field configuration (visible, read-only, restricted, required).
        2. Role-level field permissions.
        3. Staff-level overrides (explicit DENY takes priority).
        4. SUPER_ADMIN gets unrestricted access.
        """
        FormBuilderEngine.ensure_seeded(db)
        role_clean = (user_role or "").upper().strip()

        with db._lock:
            fields = db._data.get('tables', {}).get('form_fields', [])
            perms = db._data.get('tables', {}).get('field_permissions', [])

            form_fields = [fld for fld in fields if fld.get('formId') == form_code and fld.get('isActive', True)]
            role_perms = {p.get('fieldKey'): p for p in perms if p.get('formId') == form_code and (p.get('roleId') or '').upper() == role_clean}
            staff_perms = {p.get('fieldKey'): p for p in perms if p.get('formId') == form_code and p.get('staffId') == user_id} if user_id else {}

            effective = {}
            for fld in form_fields:
                fkey = fld.get('fieldKey')

                # Base permissions from field definition
                can_view = bool(fld.get('isVisible', True))
                can_edit = not bool(fld.get('isReadOnly', False))
                can_add = True
                can_export = bool(fld.get('isExportable', True))
                is_restricted = bool(fld.get('isRestricted', False))
                is_required = bool(fld.get('isRequired', False))

                # Role permission layer
                if role_clean in ["SUPER_ADMIN", "ADMIN"]:
                    can_view = True
                    can_edit = True
                    can_add = True
                    can_export = True
                    is_restricted = False
                elif fkey in role_perms:
                    rp = role_perms[fkey]
                    can_view = bool(rp.get('canView', True))
                    can_add = bool(rp.get('canAdd', True))
                    can_edit = bool(rp.get('canEdit', True))
                    can_export = bool(rp.get('canExport', True))
                    is_restricted = bool(rp.get('isRestricted', False))
                    is_required = bool(rp.get('isRequired', is_required))
                elif is_restricted:
                    # By default, restricted fields (like purchasePrice for non-admin) are masked
                    can_view = False
                    can_edit = False
                    can_add = False
                    can_export = False

                # Staff individual override layer (Explicit override takes precedence)
                if fkey in staff_perms:
                    sp = staff_perms[fkey]
                    if sp.get('isRestricted') or not sp.get('canView'):
                        can_view = False
                        can_edit = False
                        can_add = False
                        can_export = False
                        is_restricted = True
                    else:
                        can_view = bool(sp.get('canView', can_view))
                        can_edit = bool(sp.get('canEdit', can_edit))
                        can_add = bool(sp.get('canAdd', can_add))
                        can_export = bool(sp.get('canExport', can_export))
                        is_restricted = False
                    if 'isRequired' in sp:
                        is_required = bool(sp['isRequired'])

                effective[fkey] = {
                    "fieldKey": fkey,
                    "fieldLabel": fld.get('fieldLabel'),
                    "fieldType": fld.get('fieldType'),
                    "canView": can_view and not is_restricted,
                    "canAdd": can_add and not is_restricted,
                    "canEdit": can_edit and not is_restricted,
                    "canExport": can_export and not is_restricted,
                    "isRestricted": is_restricted or not can_view,
                    "isRequired": is_required,
                    "isReadOnly": not can_edit or bool(fld.get('isReadOnly', False)),
                    "columnWidth": fld.get('columnWidth', 'half'),
                    "sectionId": fld.get('sectionId')
                }

            return effective

    # =========================================================================
    # Backend Record Sanitization & Mutation Validation (CRITICAL SECURITY)
    # =========================================================================

    @staticmethod
    def sanitize_record_for_user(
        db,
        record: Dict[str, Any],
        form_code: str,
        user_role: str,
        user_id: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Backend Data Sanitization:
        Inspects effective field permissions for the requesting user/role.
        If a field is marked restricted or canView=False (e.g. purchasePrice for Cashier),
        the field is completely stripped or masked from the returned dictionary.
        """
        role_clean = (user_role or "").upper().strip()
        if role_clean in ["SUPER_ADMIN", "ADMIN"]:
            return record  # Admins see complete data

        effective_perms = FormBuilderEngine.get_effective_field_permissions(
            db=db,
            form_code=form_code,
            user_role=user_role,
            user_id=user_id
        )

        sanitized = copy.deepcopy(record)
        for fkey, perm in effective_perms.items():
            if perm.get("isRestricted") or not perm.get("canView"):
                # Mask or remove the restricted field
                if fkey in sanitized:
                    sanitized.pop(fkey, None)
                # Also check batch / embedded records
                if "activeBatch" in sanitized and isinstance(sanitized["activeBatch"], dict) and fkey in sanitized["activeBatch"]:
                    sanitized["activeBatch"].pop(fkey, None)
                if "batches" in sanitized and isinstance(sanitized["batches"], list):
                    for b in sanitized["batches"]:
                        if isinstance(b, dict):
                            b.pop(fkey, None)
                if "customFields" in sanitized and isinstance(sanitized["customFields"], dict) and fkey in sanitized["customFields"]:
                    sanitized["customFields"].pop(fkey, None)
                if "custom_fields" in sanitized and isinstance(sanitized["custom_fields"], dict) and fkey in sanitized["custom_fields"]:
                    sanitized["custom_fields"].pop(fkey, None)

        return sanitized

    @staticmethod
    def validate_record_mutation(
        db,
        old_record: Optional[Dict[str, Any]],
        new_payload: Dict[str, Any],
        form_code: str,
        user_role: str,
        user_id: Optional[str] = None
    ) -> Tuple[bool, str, Dict[str, Any]]:
        """
        Backend Write Security:
        1. If user cannot edit a field (read-only or restricted), prevent modifying it.
        2. If creating new record and user cannot add a field, strip/reject.
        3. Check required fields.
        Returns (is_valid, error_message, cleaned_payload).
        """
        role_clean = (user_role or "").upper().strip()
        if role_clean in ["SUPER_ADMIN", "ADMIN"]:
            return True, "", new_payload

        effective_perms = FormBuilderEngine.get_effective_field_permissions(
            db=db,
            form_code=form_code,
            user_role=user_role,
            user_id=user_id
        )

        cleaned = copy.deepcopy(new_payload)

        for fkey, perm in effective_perms.items():
            # Check required on create
            if not old_record and perm.get("isRequired") and not cleaned.get(fkey):
                return False, f"Field '{perm.get('fieldLabel', fkey)}' is required.", cleaned

            # Check unauthorized edit
            if old_record:
                old_val = old_record.get(fkey)
                new_val = cleaned.get(fkey)
                if new_val is not None and old_val != new_val:
                    if perm.get("isRestricted") or not perm.get("canEdit"):
                        return False, f"You do not have permission to modify restricted/read-only field '{perm.get('fieldLabel', fkey)}'.", cleaned
            else:
                # Check unauthorized add
                if (perm.get("isRestricted") or not perm.get("canAdd")) and fkey in cleaned:
                    cleaned.pop(fkey, None)

        return True, "", cleaned

    # =========================================================================
    # Snapshot, Versioning & Reset to Default
    # =========================================================================

    @staticmethod
    def create_form_snapshot(db, form_code: str, changed_by: str = "ADMIN", summary: str = "") -> None:
        """Captures complete form configuration snapshot for rollback history."""
        with db._lock:
            detail = FormBuilderEngine.get_form_detail(db, form_code)
            if not detail:
                return

            history_table = db._data['tables'].setdefault('form_configuration_history', [])
            version = int(detail.get('version', 1))

            history_table.append({
                "id": f"snap_{form_code}_v{version}_{uuid.uuid4().hex[:6]}",
                "formId": form_code,
                "version": version,
                "snapshot": detail,
                "changedBy": changed_by,
                "changedAt": get_iso_now(),
                "changeSummary": summary or f"Configuration snapshot version {version}"
            })
            db.save()

    @staticmethod
    def get_form_history(db, form_code: str) -> List[Dict[str, Any]]:
        with db._lock:
            history = db._data.get('tables', {}).get('form_configuration_history', [])
            return [h for h in history if h.get('formId') == form_code]

    @staticmethod
    def reset_form_to_default(db, form_code: str, changed_by: str = "ADMIN") -> Tuple[bool, str]:
        """Restores factory default sections and fields while preserving custom fields containing data."""
        factory_spec = next((f for f in FACTORY_FORMS if f["formCode"] == form_code), None)
        if not factory_spec:
            return False, f"No factory defaults found for form '{form_code}'."

        FormBuilderEngine.create_form_snapshot(db, form_code, changed_by=changed_by, summary="Pre-reset automatic snapshot")

        with db._lock:
            tables = db._data.setdefault('tables', {})
            # Keep custom fields marked isActive
            fields = tables.get('form_fields', [])
            tables['form_fields'] = [f for f in fields if f.get('formId') != form_code or f.get('isCustom', False)]

            sections = tables.get('form_sections', [])
            tables['form_sections'] = [s for s in sections if s.get('formId') != form_code or s.get('isCustom', False)]

            # Re-seed this form
            forms = tables.get('form_definitions', [])
            for f in forms:
                if f.get('formCode') == form_code:
                    f['version'] = int(f.get('version', 1)) + 1
                    f['updatedAt'] = get_iso_now()
                    f['updatedBy'] = changed_by

            db.save()

        FormBuilderEngine.ensure_seeded(db)
        return True, f"Form '{factory_spec['formName']}' reset to factory defaults successfully."
