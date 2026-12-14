# -*- coding: utf-8 -*-
from fastapi import APIRouter, HTTPException, Query, UploadFile, File, Response, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import json
import re

from backend.database_adapter import get_db, supplier_to_dict, purchase_to_dict
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.database import get_iso_now
from python_app.core.models import Supplier, to_minor_units
from python_app.core.supplier_management import SupplierManagementEngine

router = APIRouter(prefix="/api/suppliers", tags=["Suppliers"])

class SupplierCreateOrUpdateRequest(BaseModel):
    companyName: str
    supplierType: Optional[str] = "Distributor"
    contactPerson: Optional[str] = ""
    businessRegNumber: Optional[str] = ""
    category: Optional[str] = "Pharmaceutical"
    status: Optional[str] = "ACTIVE"
    phone: str
    altPhone: Optional[str] = ""
    whatsapp: Optional[str] = ""
    email: Optional[str] = ""
    website: Optional[str] = ""
    officePhone: Optional[str] = ""
    address: Optional[str] = ""
    addressLine1: Optional[str] = ""
    addressLine2: Optional[str] = ""
    city: Optional[str] = "Pune"
    district: Optional[str] = "Pune"
    state: Optional[str] = "Maharashtra"
    country: Optional[str] = "India"
    pincode: Optional[str] = ""
    gstin: Optional[str] = ""
    panNumber: Optional[str] = ""
    gstRegistrationType: Optional[str] = "Regular"
    stateCode: Optional[str] = "27"
    drugLicense: Optional[str] = ""
    dlNumber: Optional[str] = ""
    wholesaleLicense: Optional[str] = ""
    licenseExpiryDate: Optional[str] = ""
    businessType: Optional[str] = "Private Limited"
    openingBalance: Optional[float] = 0.0
    creditLimit: Optional[float] = 500000.0
    paymentTermsDays: Optional[int] = 30
    paymentTerms: Optional[str] = "Net 30"
    bankName: Optional[str] = ""
    accountHolderName: Optional[str] = ""
    accountNumber: Optional[str] = ""
    ifscCode: Optional[str] = ""
    upiId: Optional[str] = ""
    registrationDate: Optional[str] = ""
    notes: Optional[str] = ""
    documents: Optional[List[Dict[str, Any]]] = []

class SupplierPaymentRequest(BaseModel):
    amount: float
    paymentMode: Optional[str] = "BANK_TRANSFER"
    referenceNumber: Optional[str] = ""
    notes: Optional[str] = ""
    purchaseInvoiceNumber: Optional[str] = ""

class SupplierImportCommitRequest(BaseModel):
    rows: List[Dict[str, Any]]
    update_existing: Optional[bool] = False


@router.get("/stats", dependencies=[Depends(require_any_module_access([("suppliers", "view"), ("purchases", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_supplier_statistics():
    """Real-time dynamic KPI metrics across all suppliers, purchases, and payments."""
    db = get_db()
    stats = SupplierManagementEngine.get_dashboard_metrics(db)
    return {"success": True, "stats": stats}


@router.get("")
def list_suppliers(
    search: str = "",
    supplier_type: str = "ALL",
    city: str = "ALL",
    status: str = "ALL",
    has_due: bool = False,
    current_user: Dict[str, Any] = Depends(require_module_access("suppliers", "view"))
):
    """Retrieve suppliers with multi-field search and categorical filters."""
    db = get_db()
    suppliers_raw = db._data.get('tables', {}).get('suppliers', [])
    purchases_raw = db._data.get('tables', {}).get('purchases', [])
    payments_raw = db._data.get('tables', {}).get('supplier_payments', [])

    # Map purchases to supplier
    sup_pur_map = {}
    for p in purchases_raw:
        s_id = str(p.get('supplierId') or '')
        s_name = str(p.get('supplierName') or '').strip().lower()
        tot = float(p.get('totalAmount') or p.get('grandTotal') or 0.0)
        if tot > 0 and isinstance(p.get('totalAmount'), int):
            tot = tot / 100.0
        for k in (s_id, s_name):
            if k:
                sup_pur_map[k] = sup_pur_map.get(k, 0.0) + tot

    # Map payments
    sup_pay_map = {}
    for pay in payments_raw:
        s_id = str(pay.get('supplierId') or '')
        amt = float(pay.get('amount') or 0.0)
        if s_id:
            sup_pay_map[s_id] = sup_pay_map.get(s_id, 0.0) + amt

    s_term = search.strip().lower() if search else ""
    results = []

    for s_doc in suppliers_raw:
        s_obj = Supplier.from_dict(s_doc)
        s_dict = supplier_to_dict(s_obj)

        s_id = s_dict.get('id') or ''
        s_code = s_dict.get('supplierId') or ''
        s_name_lower = s_dict.get('companyName', '').lower()

        # Update live totals
        tot_pur = sup_pur_map.get(s_id, 0.0) or sup_pur_map.get(s_code, 0.0) or sup_pur_map.get(s_name_lower, 0.0)
        tot_paid = sup_pay_map.get(s_id, 0.0) or sup_pay_map.get(s_code, 0.0)
        if tot_pur > 0:
            s_dict['totalPurchases'] = round(tot_pur, 2)
        if tot_paid > 0:
            s_dict['totalPaid'] = round(tot_paid, 2)

        # Filters
        if supplier_type != "ALL" and s_dict.get('supplierType') != supplier_type:
            continue
        if city != "ALL" and s_dict.get('city') != city:
            continue
        if status != "ALL" and s_dict.get('status') != status:
            continue
        if has_due and (s_dict.get('outstandingBalance') or 0.0) <= 0:
            continue

        if s_term:
            match_name = s_term in s_dict.get('companyName', '').lower()
            match_contact = s_term in s_dict.get('contactPerson', '').lower()
            match_id = s_term in str(s_dict.get('supplierId', '')).lower()
            match_phone = s_term in str(s_dict.get('phone', ''))
            match_city = s_term in str(s_dict.get('city', '')).lower()
            match_gstin = s_term in str(s_dict.get('gstin', '')).lower()
            if not (match_name or match_contact or match_id or match_phone or match_city or match_gstin):
                continue

        results.append(s_dict)

    return {
        "success": True,
        "count": len(results),
        "suppliers": results
    }


@router.get("/{id}", dependencies=[Depends(require_any_module_access([("suppliers", "view"), ("purchases", "view"), ("payments", "view"), ("supplier_returns", "view")]))])
def get_supplier_detail(id: str):
    """Retrieve complete supplier dossier with purchases, payments, and ledger."""
    db = get_db()
    profile = SupplierManagementEngine.get_supplier_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Supplier not found")
    return {"success": True, **profile}


@router.get("/{id}/ledger", dependencies=[Depends(require_any_module_access([("suppliers", "view"), ("accounts", "view"), ("payments", "view")]))])
def get_supplier_ledger(id: str, from_date: str = "", to_date: str = ""):
    """Retrieve chronological running balance ledger for supplier."""
    db = get_db()
    profile = SupplierManagementEngine.get_supplier_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Supplier not found")

    ledger = profile.get('ledger', [])
    if from_date:
        ledger = [l for l in ledger if l.get('date', '') >= from_date]
    if to_date:
        ledger = [l for l in ledger if l.get('date', '') <= to_date]

    return {
        "success": True,
        "supplier": profile['supplier'],
        "ledger": ledger
    }


@router.get("/{id}/statement/pdf", dependencies=[Depends(require_any_module_access([("suppliers", "print"), ("suppliers", "export"), ("payments", "view"), ("reports", "view")]))])
def get_supplier_statement_pdf(id: str):
    """Download official PDF account statement and ledger for supplier."""
    db = get_db()
    profile = SupplierManagementEngine.get_supplier_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Supplier not found")

    pdf_bytes = SupplierManagementEngine.export_statement_pdf(
        supplier=profile['supplier'],
        purchases=profile['purchases'],
        payments=profile['payments'],
        ledger=profile['ledger']
    )
    sup_code = profile['supplier'].get('supplierId') or id
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="Supplier_Statement_{sup_code}.pdf"'}
    )


@router.get("/{id}/payments/{payment_id}/pdf", dependencies=[Depends(require_any_module_access([("suppliers", "print"), ("suppliers", "export"), ("payments", "view"), ("payments", "print"), ("reports", "view")]))])
def get_supplier_payment_receipt_pdf(id: str, payment_id: str, inline: bool = True):
    """Download or print official Supplier Payment Voucher PDF."""
    from python_app.core.pdf_documents import build_payment_receipt_pdf
    db = get_db()
    profile = SupplierManagementEngine.get_supplier_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Supplier not found")
    pay_rec = None
    for p in profile.get("payments", []):
        if p.get("id") == payment_id or p.get("_id") == payment_id or p.get("paymentId") == payment_id:
            pay_rec = p
            break
    if not pay_rec:
        raise HTTPException(status_code=404, detail=f"Supplier payment {payment_id} not found")
    pdf_bytes = build_payment_receipt_pdf(db, pay_rec, party_type="supplier", party_info=profile["supplier"])
    disp = "inline" if inline else "attachment"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disp}; filename="Supplier_Payment_{payment_id}.pdf"'}
    )


@router.post("")
def create_supplier(req: SupplierCreateOrUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("suppliers", "add"))):
    """Register a new supplier profile."""
    company_name = req.companyName.strip()
    if not company_name:
        raise HTTPException(status_code=400, detail="Supplier company name is required")

    phone_clean = re.sub(r'[\s\-\+\(\)]', '', req.phone)
    if not phone_clean:
        raise HTTPException(status_code=400, detail="Supplier mobile / phone number is required")

    db = get_db()
    suppliers_raw = db._data.get('tables', {}).get('suppliers', [])

    # Check duplicate phone or GSTIN
    gst_clean = (req.gstin or '').strip().upper()
    for s in suppliers_raw:
        s_phone = re.sub(r'[\s\-\+\(\)]', '', str(s.get('phone') or ''))
        if s_phone and s_phone[-10:] == phone_clean[-10:]:
            raise HTTPException(status_code=400, detail=f"A supplier with phone {req.phone} already exists ({s.get('companyName')}).")
        if gst_clean and s.get('gstin', '').strip().upper() == gst_clean:
            raise HTTPException(status_code=400, detail=f"A supplier with GSTIN {gst_clean} already exists ({s.get('companyName')}).")

    seq = db.get_next_sequence('suppliers')
    sup_id = f"SUP{seq:06d}"
    now_iso = get_iso_now()

    dl = req.drugLicense or req.dlNumber or ""
    pan = req.panNumber.strip().upper() if req.panNumber else ""
    if not pan and len(gst_clean) >= 12:
        pan = gst_clean[2:12]

    new_supplier = Supplier(
        id=sup_id,
        supplierId=sup_id,
        companyName=company_name,
        supplierType=req.supplierType or "Distributor",
        contactPerson=req.contactPerson or "",
        businessRegNumber=req.businessRegNumber or "",
        category=req.category or "Pharmaceutical",
        status=req.status or "ACTIVE",
        phone=phone_clean[-10:] if len(phone_clean) >= 10 else phone_clean,
        altPhone=req.altPhone or "",
        whatsapp=req.whatsapp or "",
        email=req.email or "",
        website=req.website or "",
        officePhone=req.officePhone or "",
        address=req.address or req.addressLine1 or "",
        addressLine1=req.addressLine1 or req.address or "",
        addressLine2=req.addressLine2 or "",
        city=req.city or "Pune",
        district=req.district or req.city or "Pune",
        state=req.state or "Maharashtra",
        country=req.country or "India",
        pincode=req.pincode or "",
        gstin=gst_clean,
        panNumber=pan,
        gstRegistrationType=req.gstRegistrationType or "Regular",
        stateCode=req.stateCode or (gst_clean[:2] if len(gst_clean) >= 2 and gst_clean[:2].isdigit() else "27"),
        drugLicense=dl,
        wholesaleLicense=req.wholesaleLicense or "",
        licenseExpiryDate=req.licenseExpiryDate or "",
        businessType=req.businessType or "Private Limited",
        openingBalance=float(req.openingBalance or 0.0),
        creditLimit=float(req.creditLimit or 500000.0),
        paymentTermsDays=int(req.paymentTermsDays or 30),
        paymentTerms=req.paymentTerms or f"Net {req.paymentTermsDays or 30}",
        outstandingBalance=float(req.openingBalance or 0.0),
        bankName=req.bankName or "",
        accountHolderName=req.accountHolderName or company_name,
        accountNumber=req.accountNumber or "",
        ifscCode=(req.ifscCode or '').strip().upper(),
        upiId=req.upiId or "",
        registrationDate=req.registrationDate or now_iso.split('T')[0],
        notes=req.notes or "",
        documents=req.documents or [],
        createdAt=now_iso,
        updatedAt=now_iso
    )

    saved = db.save_supplier(new_supplier)
    db.log_audit(
        user_id="ADMIN",
        username="System Administrator",
        action="CREATE_SUPPLIER",
        entity="Supplier",
        entity_id=sup_id,
        new_value=f"{company_name} ({sup_id})"
    )

    return {
        "success": True,
        "message": f"Supplier {company_name} registered successfully.",
        "supplier": supplier_to_dict(saved)
    }


@router.put("/{id}")
def update_supplier(id: str, req: SupplierCreateOrUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("suppliers", "edit"))):
    """Update existing supplier details."""
    db = get_db()
    supplier = db.get_supplier(id)
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    supplier.companyName = req.companyName.strip()
    supplier.supplierType = req.supplierType or supplier.supplierType
    supplier.contactPerson = req.contactPerson or ""
    supplier.businessRegNumber = req.businessRegNumber or ""
    supplier.category = req.category or supplier.category
    supplier.status = req.status or supplier.status
    supplier.phone = req.phone.strip()
    supplier.altPhone = req.altPhone or ""
    supplier.whatsapp = req.whatsapp or ""
    supplier.email = req.email or ""
    supplier.website = req.website or ""
    supplier.officePhone = req.officePhone or ""
    supplier.address = req.address or req.addressLine1 or ""
    supplier.addressLine1 = req.addressLine1 or req.address or ""
    supplier.addressLine2 = req.addressLine2 or ""
    supplier.city = req.city or supplier.city
    supplier.district = req.district or supplier.district
    supplier.state = req.state or supplier.state
    supplier.country = req.country or supplier.country
    supplier.pincode = req.pincode or supplier.pincode

    gst_clean = (req.gstin or '').strip().upper()
    supplier.gstin = gst_clean
    pan = req.panNumber.strip().upper() if req.panNumber else ""
    if not pan and len(gst_clean) >= 12:
        pan = gst_clean[2:12]
    supplier.panNumber = pan
    supplier.gstRegistrationType = req.gstRegistrationType or supplier.gstRegistrationType
    supplier.stateCode = req.stateCode or supplier.stateCode

    dl = req.drugLicense or req.dlNumber or ""
    supplier.drugLicense = dl
    supplier.wholesaleLicense = req.wholesaleLicense or ""
    supplier.licenseExpiryDate = req.licenseExpiryDate or ""
    supplier.businessType = req.businessType or supplier.businessType

    supplier.creditLimit = float(req.creditLimit or supplier.creditLimit)
    supplier.paymentTermsDays = int(req.paymentTermsDays or supplier.paymentTermsDays)
    supplier.paymentTerms = req.paymentTerms or supplier.paymentTerms

    supplier.bankName = req.bankName or supplier.bankName
    supplier.accountHolderName = req.accountHolderName or supplier.companyName
    supplier.accountNumber = req.accountNumber or supplier.accountNumber
    supplier.ifscCode = (req.ifscCode or '').strip().upper() or supplier.ifscCode
    supplier.upiId = req.upiId or supplier.upiId

    supplier.notes = req.notes or supplier.notes
    if req.documents:
        supplier.documents = req.documents
    supplier.updatedAt = get_iso_now()

    saved = db.save_supplier(supplier)
    return {
        "success": True,
        "message": f"Supplier {supplier.companyName} updated successfully.",
        "supplier": supplier_to_dict(saved)
    }


@router.delete("/{id}")
def delete_supplier(id: str, force: bool = False, current_user: Dict[str, Any] = Depends(require_module_access("suppliers", "delete"))):
    """Safely archive supplier to INACTIVE if transaction history exists, or delete if empty."""
    db = get_db()
    supplier = db.get_supplier(id)
    if not supplier:
        raise HTTPException(status_code=404, detail="Supplier not found")

    sup_id = supplier.supplierId or supplier.id
    purchases_raw = db._data.get('tables', {}).get('purchases', [])
    has_purchases = any(
        (p.get('supplierId') in (supplier.id, supplier.supplierId)) or
        (p.get('supplierName', '').lower() == supplier.companyName.lower())
        for p in purchases_raw
    )

    if has_purchases and not force:
        # Soft delete: archive to INACTIVE to preserve financial ledger
        supplier.status = "INACTIVE"
        supplier.updatedAt = get_iso_now()
        db.save_supplier(supplier)
        db.log_audit(
            user_id="ADMIN",
            username="System Administrator",
            action="ARCHIVE_SUPPLIER",
            entity="Supplier",
            entity_id=sup_id,
            old_value="ACTIVE",
            new_value="INACTIVE (Preserved purchase audit trail)"
        )
        return {
            "success": True,
            "archived": True,
            "message": f"Supplier {supplier.companyName} has existing purchase invoices. Account safely archived to INACTIVE status."
        }

    # Physical delete if no purchases or force=True
    deleted = db.delete_supplier(supplier.id)
    return {
        "success": True,
        "archived": False,
        "message": f"Supplier {supplier.companyName} permanently removed from registry."
    }


@router.post("/{id}/payment", dependencies=[Depends(require_any_module_access([("suppliers", "edit"), ("payments", "add")]))])
def record_supplier_payment(id: str, req: SupplierPaymentRequest):
    """Record payment disbursement to supplier, reduce payable balance, and update purchase."""
    db = get_db()
    try:
        res = SupplierManagementEngine.record_payment(
            db=db,
            supplier_id=id,
            amount=req.amount,
            payment_mode=req.paymentMode or "BANK_TRANSFER",
            reference_number=req.referenceNumber or "",
            notes=req.notes or "",
            purchase_invoice_number=req.purchaseInvoiceNumber or ""
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Payment recording error: {str(e)}")


# ── Import & Export Handlers ──

@router.post("/import/preview", dependencies=[Depends(require_module_access("suppliers", "import"))])
async def preview_supplier_import(file: UploadFile = File(...)):
    """Preview supplier file (CSV, XLSX, JSON) with validation and deduplication."""
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        preview = SupplierManagementEngine.parse_preview(content, file.filename)
        return preview
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"File preview failed: {str(e)}")


@router.post("/import/commit", dependencies=[Depends(require_module_access("suppliers", "import"))])
def commit_supplier_import(req: SupplierImportCommitRequest):
    """Commit validated supplier rows into database."""
    if not req.rows:
        raise HTTPException(status_code=400, detail="No rows selected for import.")

    db = get_db()
    try:
        summary = SupplierManagementEngine.commit_import(
            db=db,
            rows=req.rows,
            update_existing=req.update_existing
        )
        return {"success": True, "summary": summary}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Import commit error: {str(e)}")


@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("suppliers", "export"), ("reports", "export")]))])
def export_suppliers_csv(
    ids: Optional[str] = None,
    supplier_type: str = "ALL",
    city: str = "ALL",
    status: str = "ALL",
    has_due: bool = False
):
    """Export suppliers to Excel-ready CSV (UTF-8 BOM)."""
    db = get_db()
    sup_list = _get_filtered_suppliers_list(db, ids, supplier_type, city, status, has_due)
    csv_bytes = SupplierManagementEngine.export_csv(sup_list)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="Supplier_Registry.csv"'}
    )


@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("suppliers", "export"), ("reports", "export")]))])
def export_suppliers_xlsx(
    ids: Optional[str] = None,
    supplier_type: str = "ALL",
    city: str = "ALL",
    status: str = "ALL",
    has_due: bool = False
):
    """Export suppliers to formatted Excel (.xlsx) workbook."""
    db = get_db()
    sup_list = _get_filtered_suppliers_list(db, ids, supplier_type, city, status, has_due)
    xlsx_bytes = SupplierManagementEngine.export_xlsx(sup_list)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="Supplier_Registry.xlsx"'}
    )


@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("suppliers", "export"), ("suppliers", "print"), ("reports", "export")]))])
def export_suppliers_pdf(
    ids: Optional[str] = None,
    supplier_type: str = "ALL",
    city: str = "ALL",
    status: str = "ALL",
    has_due: bool = False,
    report_title: str = "OFFICIAL SUPPLIER & DISTRIBUTOR DIRECTORY"
):
    """Export suppliers to formal landscape ReportLab PDF."""
    db = get_db()
    sup_list = _get_filtered_suppliers_list(db, ids, supplier_type, city, status, has_due)
    pdf_bytes = SupplierManagementEngine.export_pdf(sup_list, report_title=report_title)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="Supplier_Directory.pdf"'}
    )


@router.get("/export/json", dependencies=[Depends(require_any_module_access([("suppliers", "export"), ("reports", "export")]))])
def export_suppliers_json(
    ids: Optional[str] = None,
    supplier_type: str = "ALL",
    city: str = "ALL",
    status: str = "ALL",
    has_due: bool = False
):
    """Export suppliers to JSON backup file."""
    db = get_db()
    sup_list = _get_filtered_suppliers_list(db, ids, supplier_type, city, status, has_due)
    json_bytes = json.dumps(sup_list, indent=2).encode('utf-8')
    return Response(
        content=json_bytes,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="Supplier_Backup.json"'}
    )


@router.get("/templates/{format}", dependencies=[Depends(require_module_access("suppliers", "import"))])
def download_supplier_template(format: str):
    """Download official supplier roster template (CSV, XLSX, JSON)."""
    fmt = format.lower()
    if fmt not in ('csv', 'xlsx', 'json'):
        raise HTTPException(status_code=400, detail="Invalid template format. Choose 'csv', 'xlsx', or 'json'.")

    data = SupplierManagementEngine.generate_template(fmt)
    media_types = {
        "csv": "text/csv",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "json": "application/json"
    }
    return Response(
        content=data,
        media_type=media_types[fmt],
        headers={"Content-Disposition": f'attachment; filename="Supplier_Import_Template.{fmt}"'}
    )


def _get_filtered_suppliers_list(db, ids, supplier_type, city, status, has_due):
    """Helper to retrieve and filter suppliers for export."""
    suppliers_raw = db._data.get('tables', {}).get('suppliers', [])
    purchases_raw = db._data.get('tables', {}).get('purchases', [])
    payments_raw = db._data.get('tables', {}).get('supplier_payments', [])

    sup_pur_map = {}
    for p in purchases_raw:
        s_id = str(p.get('supplierId') or '')
        s_name = str(p.get('supplierName') or '').strip().lower()
        tot = float(p.get('totalAmount') or p.get('grandTotal') or 0.0)
        if tot > 0 and isinstance(p.get('totalAmount'), int):
            tot = tot / 100.0
        for k in (s_id, s_name):
            if k:
                sup_pur_map[k] = sup_pur_map.get(k, 0.0) + tot

    sup_pay_map = {}
    for pay in payments_raw:
        s_id = str(pay.get('supplierId') or '')
        amt = float(pay.get('amount') or 0.0)
        if s_id:
            sup_pay_map[s_id] = sup_pay_map.get(s_id, 0.0) + amt

    target_ids = [x.strip() for x in ids.split(',')] if ids else None

    results = []
    for s_doc in suppliers_raw:
        s_obj = Supplier.from_dict(s_doc)
        s_dict = supplier_to_dict(s_obj)

        s_id = s_dict.get('id') or ''
        s_code = s_dict.get('supplierId') or ''
        s_name_lower = s_dict.get('companyName', '').lower()

        if target_ids and (s_id not in target_ids and s_code not in target_ids):
            continue

        if supplier_type != "ALL" and s_dict.get('supplierType') != supplier_type:
            continue
        if city != "ALL" and s_dict.get('city') != city:
            continue
        if status != "ALL" and s_dict.get('status') != status:
            continue
        if has_due and (s_dict.get('outstandingBalance') or 0.0) <= 0:
            continue

        tot_pur = sup_pur_map.get(s_id, 0.0) or sup_pur_map.get(s_code, 0.0) or sup_pur_map.get(s_name_lower, 0.0)
        tot_paid = sup_pay_map.get(s_id, 0.0) or sup_pay_map.get(s_code, 0.0)
        if tot_pur > 0:
            s_dict['totalPurchases'] = round(tot_pur, 2)
        if tot_paid > 0:
            s_dict['totalPaid'] = round(tot_paid, 2)

        results.append(s_dict)

    return results
