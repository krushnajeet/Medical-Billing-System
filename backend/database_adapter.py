# -*- coding: utf-8 -*-
from typing import Dict, Any, List, Optional
from python_app.core.database import JSONDatabase
from python_app.core.models import (
    Medicine, MedicineBatch, Sale, SaleItem, Customer, Supplier,
    Doctor, Purchase, PurchaseReturn, SaleReturn, Settings, User, parse_money
)

def get_db() -> JSONDatabase:
    return JSONDatabase()

def medicine_to_dict(med: Medicine) -> Dict[str, Any]:
    return {
        "id": med.id or med.medicineId,
        "medicineId": med.medicineId,
        "name": med.name,
        "genericName": med.genericName,
        "brandName": med.brandName,
        "category": med.category,
        "manufacturer": med.manufacturer,
        "barcode": med.barcode,
        "hsnCode": med.hsnCode,
        "packSize": med.packSize,
        "purchasePack": med.purchasePack,
        "unit": med.unit,
        "volumeMl": float(med.volumeMl),
        "gstRate": float(med.gstRate),
        "minimumStock": int(med.minimumStock),
        "maximumStock": int(med.maximumStock),
        "prescriptionRequired": bool(med.prescriptionRequired),
        "scheduleCategory": med.scheduleCategory,
        "storageLocation": med.storageLocation or getattr(med, "rack", ""),
        "medicineType": getattr(med, "medicineType", "Tablet") or "Tablet",
        "composition": getattr(med, "composition", "") or "",
        "strength": getattr(med, "strength", "") or "",
        "description": getattr(med, "description", "") or "",
        "rack": getattr(med, "rack", "") or med.storageLocation or "",
        "shelfNumber": getattr(med, "shelfNumber", "") or "",
        "supplierName": getattr(med, "supplierName", "") or "",
        "supplierId": getattr(med, "supplierId", "") or "",
        "status": med.status,
        "totalStock": int(med.totalStock),
        "createdAt": med.createdAt,
        "updatedAt": med.updatedAt,
        "customFields": getattr(med, "customFields", {}) or {},
        "custom_fields": getattr(med, "customFields", {}) or {}
    }

def batch_to_dict(b: MedicineBatch) -> Dict[str, Any]:
    return {
        "id": b.id,
        "medicineId": b.medicineId,
        "batchNumber": b.batchNumber,
        "barcode": b.barcode,
        "expiryDate": b.expiryDate,
        "manufacturingDate": b.manufacturingDate,
        "purchasePrice": float(b.purchasePrice),
        "mrp": float(b.mrp),
        "sellingPrice": float(b.sellingPrice),
        "quantity": int(b.quantity),
        "initialQuantity": int(b.initialQuantity),
        "supplierId": b.supplierId,
        "purchaseInvoiceNumber": b.purchaseInvoiceNumber,
        "status": b.status,
        "isExpired": b.is_expired,
        "daysUntilExpiry": b.days_until_expiry(),
        "createdAt": b.createdAt,
        "updatedAt": b.updatedAt
    }

def sale_item_to_dict(item: SaleItem) -> Dict[str, Any]:
    return {
        "medicineId": item.medicineId,
        "medicineName": item.medicineName,
        "genericName": item.genericName,
        "batchNumber": item.batchNumber,
        "batchId": item.batchId,
        "expiryDate": item.expiryDate,
        "quantity": int(item.quantity),
        "unitPrice": float(item.unitPrice),
        "mrp": float(item.mrp),
        "discountPercent": float(item.discountPercent),
        "discountAmount": float(item.discountAmount),
        "gstRate": float(item.gstRate),
        "cgstAmount": float(item.cgstAmount),
        "sgstAmount": float(item.sgstAmount),
        "igstAmount": float(item.igstAmount),
        "totalAmount": float(item.totalAmount),
        "packSize": item.packSize,
        "unit": item.unit,
        "volumeMl": float(item.volumeMl),
        "scheduleCategory": item.scheduleCategory,
        "isH1": bool(item.isH1),
        "isNRx": bool(item.isNRx)
    }

def sale_to_dict(s: Sale) -> Dict[str, Any]:
    cid = getattr(s, "customerId", "") or ""
    pid = getattr(s, "patientId", "") or cid
    ptype = getattr(s, "patientType", "") or ("REGISTERED" if cid else "WALK_IN")
    pstatus = getattr(s, "paymentStatus", "") or ("PAID" if float(s.paidAmount) >= float(s.grandTotal) else ("PARTIAL" if float(s.paidAmount) > 0 else "UNPAID"))
    out_amt = getattr(s, "outstandingAmount", 0.0)
    if not out_amt and float(s.grandTotal) > float(s.paidAmount):
        out_amt = round(max(0.0, float(s.grandTotal) - float(s.paidAmount)), 2)

    return {
        "id": s.id,
        "_id": s.id,
        "invoiceNumber": s.invoiceNumber,
        "saleDate": s.saleDate,
        "customerId": cid,
        "patientId": pid,
        "customerName": s.customerName,
        "patientName": s.customerName,
        "customerPhone": s.customerPhone,
        "patientType": ptype,
        "patientGender": getattr(s, "patientGender", ""),
        "patientAge": int(getattr(s, "patientAge", 0) or 0),
        "doctorName": s.doctorName,
        "doctorRegNo": s.doctorRegNo,
        "prescriptionRef": getattr(s, "prescriptionRef", ""),
        "pharmacistName": getattr(s, "pharmacistName", ""),
        "branchName": getattr(s, "branchName", "Main Counter"),
        "patientAddress": s.patientAddress,
        "patientPhone": s.patientPhone or s.customerPhone,
        "isCounterCustomer": bool(getattr(s, "isCounterCustomer", not bool(cid))),
        "hasH1Drugs": bool(s.hasH1Drugs),
        "hasNRxDrugs": bool(s.hasNRxDrugs),
        "revertReason": getattr(s, "revertReason", "") or getattr(s, "cancelledReason", ""),
        "revertedAt": getattr(s, "revertedAt", "") or getattr(s, "cancelledAt", ""),
        "cancelledReason": getattr(s, "cancelledReason", "") or getattr(s, "revertReason", ""),
        "cancelledAt": getattr(s, "cancelledAt", "") or getattr(s, "revertedAt", ""),
        "cancelledBy": getattr(s, "cancelledBy", ""),
        "paymentMode": s.paymentMode,
        "paymentStatus": pstatus,
        "subtotal": float(s.subtotal),
        "itemDiscountTotal": float(s.itemDiscountTotal),
        "billDiscountPercent": float(s.billDiscountPercent),
        "billDiscountAmount": float(s.billDiscountAmount),
        "totalDiscount": float(s.totalDiscount),
        "taxableAmount": float(s.taxableAmount),
        "cgstAmount": float(s.cgstAmount),
        "sgstAmount": float(s.sgstAmount),
        "igstAmount": float(s.igstAmount),
        "totalTax": float(s.totalTax),
        "roundOff": float(s.roundOff),
        "grandTotal": float(s.grandTotal),
        "paidAmount": float(s.paidAmount),
        "changeReturned": float(s.changeReturned),
        "outstandingAmount": float(out_amt),
        "payments": getattr(s, "payments", []) or [],
        "cashierId": s.cashierId,
        "cashierName": s.cashierName,
        "notes": s.notes,
        "status": s.status,
        "pdfPath": getattr(s, "pdfPath", ""),
        "items": [sale_item_to_dict(i) for i in s.items],
        "createdAt": s.createdAt,
        "updatedAt": s.updatedAt
    }

def customer_to_dict(c: Customer) -> Dict[str, Any]:
    return {
        "id": getattr(c, "id", "") or getattr(c, "customerId", ""),
        "customerId": getattr(c, "customerId", ""),
        "patientId": getattr(c, "patientId", getattr(c, "customerId", "")),
        "name": getattr(c, "name", ""),
        "firstName": getattr(c, "firstName", ""),
        "middleName": getattr(c, "middleName", ""),
        "lastName": getattr(c, "lastName", ""),
        "gender": getattr(c, "gender", "Male"),
        "dateOfBirth": getattr(c, "dateOfBirth", ""),
        "age": int(getattr(c, "age", 0) or 0),
        "bloodGroup": getattr(c, "bloodGroup", ""),
        "customerType": getattr(c, "customerType", "Regular"),
        "category": getattr(c, "category", getattr(c, "customerType", "Regular Customer")),
        "avatar": getattr(c, "avatar", ""),
        "mobile": getattr(c, "mobile", ""),
        "phone": getattr(c, "mobile", "") or getattr(c, "phone", ""),
        "altMobile": getattr(c, "altMobile", ""),
        "whatsapp": getattr(c, "whatsapp", getattr(c, "mobile", "")),
        "email": getattr(c, "email", ""),
        "address": getattr(c, "address", ""),
        "addressLine1": getattr(c, "addressLine1", getattr(c, "address", "")),
        "addressLine2": getattr(c, "addressLine2", ""),
        "city": getattr(c, "city", "Pune"),
        "district": getattr(c, "district", getattr(c, "city", "Pune")),
        "state": getattr(c, "state", "Maharashtra"),
        "country": getattr(c, "country", "India"),
        "pincode": getattr(c, "pincode", ""),
        "doctorName": getattr(c, "doctorName", ""),
        "preferredHospital": getattr(c, "preferredHospital", ""),
        "allergies": getattr(c, "allergies", ""),
        "medicalConditions": getattr(c, "medicalConditions", ""),
        "currentMedications": getattr(c, "currentMedications", ""),
        "medicalNotes": getattr(c, "medicalNotes", ""),
        "emergencyContactName": getattr(c, "emergencyContactName", ""),
        "emergencyRelationship": getattr(c, "emergencyRelationship", ""),
        "emergencyMobile": getattr(c, "emergencyMobile", ""),
        "emergencyAddress": getattr(c, "emergencyAddress", ""),
        "notes": getattr(c, "notes", ""),
        "gstin": getattr(c, "gstin", ""),
        "drugLicenseNumber": getattr(c, "drugLicenseNumber", ""),
        "creditLimit": float(getattr(c, "creditLimit", 5000.0) or 0.0),
        "openingBalance": float(getattr(c, "openingBalance", 0.0) or 0.0),
        "outstandingBalance": float(getattr(c, "outstandingBalance", 0.0) or 0.0),
        "currentCredit": float(getattr(c, "outstandingBalance", 0.0) or 0.0),
        "totalPurchases": float(getattr(c, "totalPurchases", 0.0) or 0.0),
        "paymentPreference": getattr(c, "paymentPreference", "Cash"),
        "discountPercent": float(getattr(c, "discountPercent", 0.0) or 0.0),
        "billingAddress": getattr(c, "billingAddress", getattr(c, "address", "")),
        "shippingAddress": getattr(c, "shippingAddress", getattr(c, "address", "")),
        "registeredBy": getattr(c, "registeredBy", "System Administrator"),
        "status": getattr(c, "status", "ACTIVE"),
        "createdAt": getattr(c, "createdAt", ""),
        "updatedAt": getattr(c, "updatedAt", ""),
        "customFields": getattr(c, "customFields", {}) or {},
        "custom_fields": getattr(c, "customFields", {}) or {}
    }

def supplier_to_dict(s: Supplier) -> Dict[str, Any]:
    company_name = getattr(s, "companyName", "") or getattr(s, "name", "")
    gstin = getattr(s, "gstin", "")
    pan = getattr(s, "panNumber", "")
    if not pan and len(gstin) >= 12:
        pan = gstin[2:12]

    return {
        "id": getattr(s, "id", "") or getattr(s, "supplierId", ""),
        "supplierId": getattr(s, "supplierId", "") or getattr(s, "id", ""),
        "companyName": company_name,
        "name": company_name,
        "supplierType": getattr(s, "supplierType", "Distributor"),
        "contactPerson": getattr(s, "contactPerson", ""),
        "businessRegNumber": getattr(s, "businessRegNumber", ""),
        "category": getattr(s, "category", "Pharmaceutical"),
        "status": getattr(s, "status", "ACTIVE"),
        "phone": getattr(s, "phone", "") or getattr(s, "mobile", ""),
        "mobile": getattr(s, "phone", "") or getattr(s, "mobile", ""),
        "altPhone": getattr(s, "altPhone", ""),
        "whatsapp": getattr(s, "whatsapp", ""),
        "email": getattr(s, "email", ""),
        "website": getattr(s, "website", ""),
        "officePhone": getattr(s, "officePhone", ""),
        "address": getattr(s, "address", ""),
        "addressLine1": getattr(s, "addressLine1", "") or getattr(s, "address", ""),
        "addressLine2": getattr(s, "addressLine2", ""),
        "city": getattr(s, "city", "Pune"),
        "district": getattr(s, "district", "Pune"),
        "state": getattr(s, "state", "Maharashtra"),
        "country": getattr(s, "country", "India"),
        "pincode": getattr(s, "pincode", ""),
        "gstin": gstin,
        "panNumber": pan,
        "gstRegistrationType": getattr(s, "gstRegistrationType", "Regular"),
        "stateCode": getattr(s, "stateCode", "27"),
        "dlNumber": getattr(s, "drugLicense", getattr(s, "dlNumber", "")),
        "drugLicense": getattr(s, "drugLicense", getattr(s, "dlNumber", "")),
        "wholesaleLicense": getattr(s, "wholesaleLicense", ""),
        "licenseExpiryDate": getattr(s, "licenseExpiryDate", ""),
        "businessType": getattr(s, "businessType", "Private Limited"),
        "openingBalance": float(getattr(s, "openingBalance", 0.0) or 0.0),
        "creditLimit": float(getattr(s, "creditLimit", 500000.0) or 500000.0),
        "paymentTermsDays": int(getattr(s, "paymentTermsDays", 30) or 30),
        "paymentTerms": str(getattr(s, "paymentTerms", f"Net {getattr(s, 'paymentTermsDays', 30)}")),
        "outstandingBalance": float(getattr(s, "outstandingBalance", 0.0) or 0.0),
        "totalPurchases": float(getattr(s, "totalPurchases", 0.0) or 0.0),
        "totalPaid": float(getattr(s, "totalPaid", 0.0) or 0.0),
        "bankName": getattr(s, "bankName", ""),
        "accountHolderName": getattr(s, "accountHolderName", "") or company_name,
        "accountNumber": getattr(s, "accountNumber", ""),
        "ifscCode": getattr(s, "ifscCode", ""),
        "upiId": getattr(s, "upiId", ""),
        "registrationDate": getattr(s, "registrationDate", ""),
        "notes": getattr(s, "notes", ""),
        "documents": getattr(s, "documents", []) if isinstance(getattr(s, "documents", None), list) else [],
        "createdBy": getattr(s, "createdBy", "System Administrator"),
        "createdAt": getattr(s, "createdAt", ""),
        "updatedAt": getattr(s, "updatedAt", "")
    }

def doctor_to_dict(d: Doctor, db: Optional[JSONDatabase] = None) -> Dict[str, Any]:
    doc_id = getattr(d, "id", "") or getattr(d, "doctorId", "")
    p_id = getattr(d, "doctorId", "") or doc_id

    # Try to fetch fee if database is accessible
    general_fee = 500.0
    follow_up_fee = 300.0
    emergency_fee = 1000.0
    video_fee = 600.0
    if db is None:
        try:
            db = get_db()
        except:
            db = None
    if db:
        for f in db._data.get('tables', {}).get('doctor_fees', []):
            if f.get('doctor_id') in (p_id, doc_id):
                general_fee = float(f.get('generalFee') or 500.0)
                follow_up_fee = float(f.get('followUpFee') or 300.0)
                emergency_fee = float(f.get('emergencyFee') or 1000.0)
                video_fee = float(f.get('videoFee') or 600.0)
                break

    return {
        "id": doc_id,
        "doctorId": getattr(d, "doctorId", ""),
        "firstName": getattr(d, "firstName", ""),
        "middleName": getattr(d, "middleName", ""),
        "lastName": getattr(d, "lastName", ""),
        "name": getattr(d, "name", ""),
        "gender": getattr(d, "gender", "Male"),
        "dob": getattr(d, "dob", ""),
        "bloodGroup": getattr(d, "bloodGroup", ""),
        "photoUrl": getattr(d, "photoUrl", ""),
        "specialization": getattr(d, "specialization", "General Physician"),
        "subSpecialization": getattr(d, "subSpecialization", ""),
        "qualification": getattr(d, "qualification", "MBBS"),
        "experienceYears": int(getattr(d, "experienceYears", 0) or 0),
        "previousHospital": getattr(d, "previousHospital", ""),
        "designation": getattr(d, "designation", "Consultant"),
        "biography": getattr(d, "biography", ""),
        "clinicHospitalName": getattr(d, "clinicHospitalName", getattr(d, "clinicName", "")),
        "clinicName": getattr(d, "clinicName", getattr(d, "clinicHospitalName", "")),
        "department": getattr(d, "department", "General Medicine"),
        "branch": getattr(d, "branch", "Main Branch"),
        "roomNumber": getattr(d, "roomNumber", ""),
        "employmentType": getattr(d, "employmentType", "Full-time"),
        "joiningDate": getattr(d, "joiningDate", ""),
        "availabilityStatus": getattr(d, "availabilityStatus", "Available"),
        "mobile": getattr(d, "mobile", getattr(d, "phone", "")),
        "phone": getattr(d, "phone", getattr(d, "mobile", "")),
        "alternateMobile": getattr(d, "alternateMobile", ""),
        "email": getattr(d, "email", ""),
        "registrationNumber": getattr(d, "registrationNumber", ""),
        "medicalCouncil": getattr(d, "medicalCouncil", ""),
        "registrationState": getattr(d, "registrationState", ""),
        "address": getattr(d, "addressLine1", getattr(d, "clinicAddress", "")),
        "addressLine1": getattr(d, "addressLine1", getattr(d, "clinicAddress", "")),
        "addressLine2": getattr(d, "addressLine2", ""),
        "city": getattr(d, "city", ""),
        "district": getattr(d, "district", ""),
        "state": getattr(d, "state", ""),
        "pincode": getattr(d, "pincode", ""),
        "country": getattr(d, "country", "India"),
        "generalFee": general_fee,
        "followUpFee": follow_up_fee,
        "emergencyFee": emergency_fee,
        "videoFee": video_fee,
        "notes": getattr(d, "notes", ""),
        "status": getattr(d, "status", "ACTIVE"),
        "createdAt": getattr(d, "createdAt", ""),
        "updatedAt": getattr(d, "updatedAt", "")
    }

def purchase_to_dict(p: Purchase) -> Dict[str, Any]:
    return {
        "id": getattr(p, "id", "") or getattr(p, "purchaseInvoiceNumber", ""),
        "purchaseId": getattr(p, "purchaseId", "") or getattr(p, "purchaseInvoiceNumber", "") or getattr(p, "id", ""),
        "purchaseInvoiceNumber": getattr(p, "purchaseInvoiceNumber", ""),
        "supplierInvoiceNumber": getattr(p, "supplierInvoiceNumber", "") or getattr(p, "purchaseInvoiceNumber", ""),
        "poNumber": getattr(p, "poNumber", ""),
        "supplierId": getattr(p, "supplierId", ""),
        "supplierName": getattr(p, "supplierName", ""),
        "supplierGstin": getattr(p, "supplierGstin", ""),
        "supplierState": getattr(p, "supplierState", "Maharashtra"),
        "supplierStateCode": getattr(p, "supplierStateCode", "27"),
        "purchaseDate": getattr(p, "purchaseDate", ""),
        "invoiceDate": getattr(p, "invoiceDate", "") or getattr(p, "purchaseDate", ""),
        "dueDate": getattr(p, "dueDate", ""),
        "purchaseType": getattr(p, "purchaseType", "CREDIT"),
        "paymentMode": getattr(p, "paymentMode", "BANK_TRANSFER"),
        "paymentStatus": getattr(p, "paymentStatus", "PAID"),
        "paymentTerms": getattr(p, "paymentTerms", "Net 30"),
        "referenceNumber": getattr(p, "referenceNumber", ""),
        "subtotal": float(getattr(p, "subtotal", 0.0) or 0.0),
        "itemDiscountTotal": float(getattr(p, "itemDiscountTotal", 0.0) or 0.0),
        "additionalDiscount": float(getattr(p, "additionalDiscount", 0.0) or 0.0),
        "taxableAmount": float(getattr(p, "taxableAmount", 0.0) or getattr(p, "subtotal", 0.0) or 0.0),
        "cgstAmount": float(getattr(p, "cgstAmount", 0.0) or 0.0),
        "sgstAmount": float(getattr(p, "sgstAmount", 0.0) or 0.0),
        "igstAmount": float(getattr(p, "igstAmount", 0.0) or 0.0),
        "taxAmount": float(getattr(p, "taxAmount", 0.0) or 0.0),
        "transportCharges": float(getattr(p, "transportCharges", 0.0) or 0.0),
        "additionalCharges": float(getattr(p, "additionalCharges", 0.0) or 0.0),
        "roundOff": float(getattr(p, "roundOff", 0.0) or 0.0),
        "totalAmount": float(getattr(p, "totalAmount", 0.0) or 0.0),
        "paidAmount": float(getattr(p, "paidAmount", 0.0) or 0.0),
        "outstandingAmount": float(getattr(p, "outstandingAmount", 0.0) or 0.0),
        "status": getattr(p, "status", "RECEIVED"),
        "attachments": getattr(p, "attachments", []) or [],
        "notes": getattr(p, "notes", ""),
        "cancelledReason": getattr(p, "cancelledReason", ""),
        "cancelledAt": getattr(p, "cancelledAt", ""),
        "receivedBy": getattr(p, "receivedBy", "System Administrator"),
        "items": [
            {
                "medicineId": getattr(item, "medicineId", ""),
                "medicineName": getattr(item, "medicineName", ""),
                "genericName": getattr(item, "genericName", ""),
                "category": getattr(item, "category", ""),
                "manufacturer": getattr(item, "manufacturer", ""),
                "batchNumber": getattr(item, "batchNumber", ""),
                "expiryDate": getattr(item, "expiryDate", ""),
                "manufacturingDate": getattr(item, "manufacturingDate", ""),
                "quantity": int(getattr(item, "quantity", 0) or 0),
                "freeQuantity": int(getattr(item, "freeQuantity", 0) or 0),
                "unit": getattr(item, "unit", "Box"),
                "hsnCode": getattr(item, "hsnCode", ""),
                "barcode": getattr(item, "barcode", ""),
                "purchasePrice": float(getattr(item, "purchasePrice", 0.0) or 0.0),
                "mrp": float(getattr(item, "mrp", 0.0) or 0.0),
                "sellingPrice": float(getattr(item, "sellingPrice", 0.0) or 0.0),
                "discountPercent": float(getattr(item, "discountPercent", 0.0) or 0.0),
                "discountAmount": float(getattr(item, "discountAmount", 0.0) or 0.0),
                "gstRate": float(getattr(item, "gstRate", 12.0) or 0.0),
                "taxableAmount": float(getattr(item, "taxableAmount", 0.0) or 0.0),
                "cgstAmount": float(getattr(item, "cgstAmount", 0.0) or 0.0),
                "sgstAmount": float(getattr(item, "sgstAmount", 0.0) or 0.0),
                "igstAmount": float(getattr(item, "igstAmount", 0.0) or 0.0),
                "taxAmount": float(getattr(item, "taxAmount", 0.0) or 0.0),
                "totalAmount": float(getattr(item, "totalAmount", 0.0) or 0.0),
                "isInclusiveGst": getattr(item, "isInclusiveGst", False)
            }
            for item in getattr(p, "items", [])
        ],
        "createdAt": getattr(p, "createdAt", ""),
        "updatedAt": getattr(p, "updatedAt", "")
    }

def settings_to_dict(s: Settings) -> Dict[str, Any]:
    return {
        "id": getattr(s, "id", "SET000001"),
        "shopName": getattr(s, "shopName", "Aarogyam Pharmacy"),
        "shopAddress": getattr(s, "shopAddress", ""),
        "shopPhone": getattr(s, "shopPhone", ""),
        "shopEmail": getattr(s, "shopEmail", ""),
        "shopGstin": getattr(s, "shopGstin", ""),
        "shopDrugLicense": getattr(s, "shopDrugLicense", ""),
        "defaultGstRate": float(getattr(s, "defaultGstRate", 12.0)),
        "invoicePrefix": getattr(s, "invoicePrefix", "INV-"),
        "thermalPrinterWidth": getattr(s, "paperSize", "80mm"),
        "printHeader": getattr(s, "shopName", ""),
        "printFooter": getattr(s, "receiptFooter", "Thank you for visiting! Get well soon."),
        "autoBackupEnabled": bool(getattr(s, "autoBackupEnabled", True)),
        "backupDirectory": getattr(s, "backupDirectory", "backups"),
        "lowStockThreshold": int(getattr(s, "lowStockAlertThreshold", 15)),
        "expiryAlertDays": int(getattr(s, "expiryWarningDaysTier2", 60)),
        "currencySymbol": "₹"
    }

def user_to_dict(u: User) -> Dict[str, Any]:
    full_name = getattr(u, "fullName", "")
    first_name = getattr(u, "firstName", "")
    middle_name = getattr(u, "middleName", "")
    last_name = getattr(u, "lastName", "")
    if not full_name and (first_name or last_name):
        full_name = " ".join([p for p in [first_name, middle_name, last_name] if p]).strip()

    phone_val = getattr(u, "mobile", "") or getattr(u, "phone", "") or ""
    staff_id = getattr(u, "staffId", "") or getattr(u, "id", "")
    emp_id = getattr(u, "employeeId", "") or getattr(u, "staffId", "") or getattr(u, "id", "")

    return {
        "id": getattr(u, "id", ""),
        "staffId": staff_id,
        "employeeId": emp_id,
        "username": getattr(u, "username", ""),
        "firstName": first_name,
        "middleName": middle_name,
        "lastName": last_name,
        "fullName": full_name or getattr(u, "username", ""),
        "gender": getattr(u, "gender", ""),
        "dateOfBirth": getattr(u, "dateOfBirth", ""),
        "mobile": phone_val,
        "alternateMobile": getattr(u, "alternateMobile", ""),
        "phone": phone_val,
        "email": getattr(u, "email", ""),
        "residentialAddress": getattr(u, "residentialAddress", "") or getattr(u, "address", ""),
        "address": getattr(u, "residentialAddress", "") or getattr(u, "address", ""),
        "city": getattr(u, "city", ""),
        "state": getattr(u, "state", ""),
        "country": getattr(u, "country", "India"),
        "pinCode": getattr(u, "pinCode", ""),
        "profilePhoto": getattr(u, "profilePhoto", ""),
        "department": getattr(u, "department", "Pharmacy"),
        "designation": getattr(u, "designation", "Staff"),
        "joiningDate": getattr(u, "joiningDate", ""),
        "employmentType": getattr(u, "employmentType", "Full Time"),
        "employmentStatus": getattr(u, "employmentStatus", "Active" if getattr(u, "isActive", True) else "Inactive"),
        "reportingManager": getattr(u, "reportingManager", ""),
        "branch": getattr(u, "branch", "Main Store"),
        "employeeNotes": getattr(u, "employeeNotes", "") or getattr(u, "notes", ""),
        "role": getattr(u, "role", "CASHIER"),
        "accountStatus": getattr(u, "accountStatus", "Active" if getattr(u, "isActive", True) else "Inactive"),
        "accountExpiryDate": getattr(u, "accountExpiryDate", ""),
        "passwordChangeRequired": bool(getattr(u, "passwordChangeRequired", False)),
        "isActive": bool(getattr(u, "isActive", True)),
        "lastLogin": getattr(u, "lastLogin", ""),
        "lastActivity": getattr(u, "lastActivity", ""),
        "createdBy": getattr(u, "createdBy", "Admin"),
        "updatedBy": getattr(u, "updatedBy", ""),
        "createdAt": getattr(u, "createdAt", ""),
        "updatedAt": getattr(u, "updatedAt", "")
    }

staff_to_dict = user_to_dict

def sale_return_to_dict(r: Any) -> Dict[str, Any]:
    if isinstance(r, dict):
        r_obj = SaleReturn.from_dict(r)
    else:
        r_obj = r

    items_list = []
    for it in (getattr(r_obj, "items", []) or []):
        it_dict = it if isinstance(it, dict) else (it.to_dict() if hasattr(it, "to_dict") else dict(it))
        items_list.append({
            "medicineId": it_dict.get("medicineId", ""),
            "medicineName": it_dict.get("medicineName", ""),
            "genericName": it_dict.get("genericName", ""),
            "batchNumber": it_dict.get("batchNumber", ""),
            "expiryDate": it_dict.get("expiryDate", ""),
            "soldQuantity": int(it_dict.get("soldQuantity", 0) or 0),
            "returnQuantity": int(it_dict.get("returnQuantity", 0) or it_dict.get("quantity", 0) or 0),
            "unitPrice": float(it_dict.get("unitPrice", 0.0) or 0.0),
            "mrp": float(it_dict.get("mrp", 0.0) or it_dict.get("unitPrice", 0.0) or 0.0),
            "discountPercent": float(it_dict.get("discountPercent", 0.0) or 0.0),
            "discountAmount": float(it_dict.get("discountAmount", 0.0) or 0.0),
            "gstRate": float(it_dict.get("gstRate", 12.0) or 0.0),
            "taxableAmount": float(it_dict.get("taxableAmount", 0.0) or 0.0),
            "taxAmount": float(it_dict.get("taxAmount", 0.0) or 0.0),
            "returnAmount": float(it_dict.get("returnAmount", 0.0) or it_dict.get("totalAmount", 0.0) or 0.0),
            "condition": it_dict.get("condition", "SALEABLE"),
            "returnReason": it_dict.get("returnReason", ""),
            "physicalCondition": it_dict.get("physicalCondition", "INTACT"),
            "packagingCondition": it_dict.get("packagingCondition", "ORIGINAL_SEALED"),
            "sealCondition": it_dict.get("sealCondition", "INTACT"),
            "inspectionResult": it_dict.get("inspectionResult") or it_dict.get("condition") or "SALEABLE",
            "inspectionNotes": it_dict.get("inspectionNotes", ""),
            "inspectedBy": it_dict.get("inspectedBy", ""),
            "inspectedAt": it_dict.get("inspectedAt", "")
        })

    return {
        "id": getattr(r_obj, "id", ""),
        "returnNumber": getattr(r_obj, "returnNumber", ""),
        "returnType": getattr(r_obj, "returnType", "PARTIAL_BILL_RETURN"),
        "originalInvoiceNumber": getattr(r_obj, "originalInvoiceNumber", ""),
        "saleId": getattr(r_obj, "saleId", ""),
        "customerId": getattr(r_obj, "customerId", ""),
        "customerName": getattr(r_obj, "customerName", "Walk-in Customer"),
        "customerMobile": getattr(r_obj, "customerMobile", ""),
        "returnDate": getattr(r_obj, "returnDate", ""),
        "items": items_list,
        "subtotal": float(getattr(r_obj, "subtotal", 0.0) or 0.0),
        "taxAmount": float(getattr(r_obj, "taxAmount", 0.0) or 0.0),
        "discountAmount": float(getattr(r_obj, "discountAmount", 0.0) or 0.0),
        "totalReturnAmount": float(getattr(r_obj, "totalReturnAmount", 0.0) or 0.0),
        "refundAmount": float(getattr(r_obj, "refundAmount", 0.0) or 0.0),
        "refundMethod": getattr(r_obj, "refundMethod", "CASH"),
        "refundStatus": getattr(r_obj, "refundStatus", "REFUNDED"),
        "refundReference": getattr(r_obj, "refundReference", ""),
        "returnReason": getattr(r_obj, "returnReason", "Customer Return"),
        "condition": getattr(r_obj, "condition", "SALEABLE"),
        "isOriginalInvoiceVerified": getattr(r_obj, "isOriginalInvoiceVerified", True),
        "approvalStatus": getattr(r_obj, "approvalStatus", "APPROVED"),
        "approvedBy": getattr(r_obj, "approvedBy", ""),
        "approvedAt": getattr(r_obj, "approvedAt", ""),
        "rejectionReason": getattr(r_obj, "rejectionReason", ""),
        "verificationNotes": getattr(r_obj, "verificationNotes", ""),
        "supportingProof": getattr(r_obj, "supportingProof", ""),
        "inspectionStatus": getattr(r_obj, "inspectionStatus", "COMPLETED"),
        "inspectedBy": getattr(r_obj, "inspectedBy", ""),
        "inspectedAt": getattr(r_obj, "inspectedAt", ""),
        "authorizedBy": getattr(r_obj, "authorizedBy", "Administrator"),
        "status": getattr(r_obj, "status", "COMPLETED"),
        "notes": getattr(r_obj, "notes", ""),
        "cancelledReason": getattr(r_obj, "cancelledReason", ""),
        "cancelledAt": getattr(r_obj, "cancelledAt", ""),
        "createdAt": getattr(r_obj, "createdAt", ""),
        "updatedAt": getattr(r_obj, "updatedAt", "")
    }

def purchase_return_to_dict(pr: Any) -> Dict[str, Any]:
    if isinstance(pr, dict):
        pr_obj = PurchaseReturn.from_dict(pr)
    else:
        pr_obj = pr

    items_list = []
    for it in (getattr(pr_obj, "items", []) or []):
        it_dict = it if isinstance(it, dict) else (it.to_dict() if hasattr(it, "to_dict") else dict(it))
        items_list.append({
            "medicineId": it_dict.get("medicineId", ""),
            "medicineName": it_dict.get("medicineName", ""),
            "batchNumber": it_dict.get("batchNumber", ""),
            "purchasedQuantity": int(it_dict.get("purchasedQuantity", 0) or 0),
            "returnQuantity": int(it_dict.get("returnQuantity", 0) or it_dict.get("quantity", 0) or 0),
            "purchasePrice": float(it_dict.get("purchasePrice", 0.0) or 0.0),
            "mrp": float(it_dict.get("mrp", 0.0) or 0.0),
            "discountPercent": float(it_dict.get("discountPercent", 0.0) or 0.0),
            "gstRate": float(it_dict.get("gstRate", 12.0) or 0.0),
            "taxableAmount": float(it_dict.get("taxableAmount", 0.0) or 0.0),
            "taxAmount": float(it_dict.get("taxAmount", 0.0) or 0.0),
            "returnAmount": float(it_dict.get("returnAmount", 0.0) or it_dict.get("totalAmount", 0.0) or 0.0),
            "returnReason": it_dict.get("returnReason", ""),
            "packagingCondition": it_dict.get("packagingCondition", "ORIGINAL_SEALED"),
            "physicalCondition": it_dict.get("physicalCondition", "INTACT"),
            "inspectionResult": it_dict.get("inspectionResult", "APPROVED_FOR_RETURN"),
            "inspectionNotes": it_dict.get("inspectionNotes", "")
        })

    return {
        "id": getattr(pr_obj, "id", ""),
        "returnNumber": getattr(pr_obj, "returnNumber", ""),
        "returnType": getattr(pr_obj, "returnType", "PARTIAL_PURCHASE_BILL_RETURN"),
        "purchaseId": getattr(pr_obj, "purchaseId", ""),
        "purchaseInvoiceNumber": getattr(pr_obj, "purchaseInvoiceNumber", ""),
        "supplierInvoiceNumber": getattr(pr_obj, "supplierInvoiceNumber", ""),
        "supplierId": getattr(pr_obj, "supplierId", ""),
        "supplierName": getattr(pr_obj, "supplierName", ""),
        "returnDate": getattr(pr_obj, "returnDate", ""),
        "items": items_list,
        "totalReturnAmount": float(getattr(pr_obj, "totalReturnAmount", 0.0) or 0.0),
        "taxAmount": float(getattr(pr_obj, "taxAmount", 0.0) or 0.0),
        "creditNoteNumber": getattr(pr_obj, "creditNoteNumber", ""),
        "creditNoteDate": getattr(pr_obj, "creditNoteDate", ""),
        "creditNoteAmount": float(getattr(pr_obj, "creditNoteAmount", 0.0) or 0.0),
        "refundAmount": float(getattr(pr_obj, "refundAmount", 0.0) or 0.0),
        "adjustmentAmount": float(getattr(pr_obj, "adjustmentAmount", 0.0) or 0.0),
        "returnReason": getattr(pr_obj, "returnReason", "Damaged Medicine"),
        "settlementMethod": getattr(pr_obj, "settlementMethod", "CREDIT_NOTE"),
        "settlementStatus": getattr(pr_obj, "settlementStatus", "SETTLED"),
        "settlementReference": getattr(pr_obj, "settlementReference", ""),
        "isOriginalPurchaseVerified": getattr(pr_obj, "isOriginalPurchaseVerified", True),
        "approvalStatus": getattr(pr_obj, "approvalStatus", "APPROVED"),
        "approvedBy": getattr(pr_obj, "approvedBy", ""),
        "approvedAt": getattr(pr_obj, "approvedAt", ""),
        "rejectionReason": getattr(pr_obj, "rejectionReason", ""),
        "verificationNotes": getattr(pr_obj, "verificationNotes", ""),
        "supportingProof": getattr(pr_obj, "supportingProof", ""),
        "inspectionStatus": getattr(pr_obj, "inspectionStatus", "APPROVED_FOR_RETURN"),
        "inspectedBy": getattr(pr_obj, "inspectedBy", ""),
        "inspectedAt": getattr(pr_obj, "inspectedAt", ""),
        "packagingCondition": getattr(pr_obj, "packagingCondition", "ORIGINAL_SEALED"),
        "physicalCondition": getattr(pr_obj, "physicalCondition", "INTACT"),
        "inspectionResult": getattr(pr_obj, "inspectionResult", "APPROVED_FOR_RETURN"),
        "inspectionNotes": getattr(pr_obj, "inspectionNotes", ""),
        "authorizedBy": getattr(pr_obj, "authorizedBy", "Store Manager"),
        "status": getattr(pr_obj, "status", "COMPLETED"),
        "notes": getattr(pr_obj, "notes", ""),
        "attachments": getattr(pr_obj, "attachments", []),
        "cancelledReason": getattr(pr_obj, "cancelledReason", ""),
        "cancelledAt": getattr(pr_obj, "cancelledAt", ""),
        "createdAt": getattr(pr_obj, "createdAt", ""),
        "updatedAt": getattr(pr_obj, "updatedAt", "")
    }
