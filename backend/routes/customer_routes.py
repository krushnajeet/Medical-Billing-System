# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Customer Management REST API
Provides comprehensive endpoints for customer registry, KPI analytics,
payment transactions, billing history, multi-format import/export, and reporting.
"""

from fastapi import APIRouter, HTTPException, Query, UploadFile, File, Response, Depends
from fastapi.responses import Response, JSONResponse
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

from backend.database_adapter import get_db, customer_to_dict, sale_to_dict
from backend.module_security import require_module_access, require_any_module_access
from backend.auth import get_current_user_optional
from python_app.core.models import Customer
from python_app.core.form_builder_engine import FormBuilderEngine
from python_app.core.customer_management import (
    CustomerManagementEngine,
    STANDARD_CUSTOMER_CATEGORIES,
    seed_default_customers_if_empty
)

router = APIRouter(prefix="/api/customers", tags=["Customers"])

class CustomerCreateOrUpdateRequest(BaseModel):
    name: str
    firstName: Optional[str] = ""
    middleName: Optional[str] = ""
    lastName: Optional[str] = ""
    gender: Optional[str] = "Male"
    dateOfBirth: Optional[str] = ""
    age: Optional[int] = 0
    bloodGroup: Optional[str] = ""
    customerType: Optional[str] = "Regular"
    category: Optional[str] = "Regular Customer"
    mobile: Optional[str] = ""
    phone: Optional[str] = ""
    altMobile: Optional[str] = ""
    whatsapp: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""
    addressLine1: Optional[str] = ""
    addressLine2: Optional[str] = ""
    city: Optional[str] = "Pune"
    district: Optional[str] = "Pune"
    state: Optional[str] = "Maharashtra"
    country: Optional[str] = "India"
    pincode: Optional[str] = ""
    doctorName: Optional[str] = ""
    preferredHospital: Optional[str] = ""
    allergies: Optional[str] = ""
    medicalConditions: Optional[str] = ""
    currentMedications: Optional[str] = ""
    medicalNotes: Optional[str] = ""
    emergencyContactName: Optional[str] = ""
    emergencyRelationship: Optional[str] = ""
    emergencyMobile: Optional[str] = ""
    emergencyAddress: Optional[str] = ""
    gstin: Optional[str] = ""
    drugLicenseNumber: Optional[str] = ""
    creditLimit: Optional[float] = 5000.0
    openingBalance: Optional[float] = 0.0
    paymentPreference: Optional[str] = "Cash"
    discountPercent: Optional[float] = 0.0
    billingAddress: Optional[str] = ""
    shippingAddress: Optional[str] = ""
    notes: Optional[str] = ""
    status: Optional[str] = "ACTIVE"
    registeredBy: Optional[str] = "System Administrator"
    customFields: Optional[Dict[str, Any]] = None

class CustomerPaymentRequest(BaseModel):
    amount: float
    paymentMode: Optional[str] = "Cash"
    referenceNumber: Optional[str] = ""
    notes: Optional[str] = ""
    invoiceNumber: Optional[str] = "ON-ACCOUNT"
    recordedBy: Optional[str] = "System Administrator"

class CustomerImportCommitRequest(BaseModel):
    rows: List[Dict[str, Any]]
    updateExisting: Optional[bool] = False
    skipInvalid: Optional[bool] = True
    performedBy: Optional[str] = "System Administrator"

class CategoryCreateRequest(BaseModel):
    name: str
    discountPercent: Optional[float] = 0.0
    creditLimit: Optional[float] = 5000.0
    description: Optional[str] = ""

# ==================== KPI & Statistics ====================

@router.get("/stats", dependencies=[Depends(require_any_module_access([("customers", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_customer_dashboard_stats():
    """Retrieve dynamic calculated customer statistics from the database."""
    db = get_db()
    seed_default_customers_if_empty(db)
    metrics = CustomerManagementEngine.get_dashboard_metrics(db)
    return {
        "success": True,
        "metrics": metrics
    }

# ==================== Customer Directory ====================

@router.get("")
def list_customers(
    search: str = "",
    category: str = "ALL",
    gender: str = "ALL",
    status: str = "ALL",
    hasDue: bool = False,
    current_user: Dict[str, Any] = Depends(require_module_access("customers", "view"))
):
    """List all registered customers with rich search, filters, and sales linkage."""
    db = get_db()
    seed_default_customers_if_empty(db)
    s_val = (search.default if hasattr(search, "default") else search) or ""
    all_custs = db.get_customers(search=str(s_val))

    # Also load sales to compute live purchase count & total
    all_sales = db.get_sales()
    sale_counts = {}
    sale_totals = {}
    for s in all_sales:
        cid = getattr(s, "customerId", "")
        cphone = getattr(s, "customerPhone", "")
        g_total = float(getattr(s, "grandTotal", getattr(s, "totalAmount", 0.0)) or 0.0)
        for k in (cid, cphone):
            if k:
                sale_counts[k] = sale_counts.get(k, 0) + 1
                sale_totals[k] = sale_totals.get(k, 0.0) + g_total

    results = []
    for c in all_custs:
        c_dict = customer_to_dict(c)

        # Filter category
        if category and category.upper() != "ALL":
            cat_val = (c_dict.get("category") or c_dict.get("customerType") or "").upper()
            if category.upper() not in cat_val:
                continue

        # Filter gender
        if gender and gender.upper() != "ALL":
            if (c_dict.get("gender") or "").upper() != gender.upper():
                continue

        # Filter status
        if status and status.upper() != "ALL":
            if (c_dict.get("status") or "ACTIVE").upper() != status.upper():
                continue

        # Filter has due
        due_val = float(c_dict.get("outstandingBalance") or 0.0)
        if hasDue and due_val <= 0.0:
            continue

        cid = c_dict.get("customerId") or c_dict.get("id") or ""
        cmob = c_dict.get("mobile") or ""

        bills_count = max(sale_counts.get(cid, 0), sale_counts.get(cmob, 0))
        purchases_val = max(sale_totals.get(cid, 0.0), sale_totals.get(cmob, 0.0))

        if purchases_val > 0 and c_dict.get("totalPurchases", 0) == 0:
            c_dict["totalPurchases"] = round(purchases_val, 2)
        c_dict["totalBills"] = bills_count

        results.append(c_dict)

    if current_user and isinstance(current_user, dict):
        u_role = current_user.get("role", "PHARMACIST")
        u_id = current_user.get("userId")
        results = [FormBuilderEngine.sanitize_record_for_user(db, item, "patient_form", u_role, u_id) for item in results]

    return {
        "success": True,
        "count": len(results),
        "customers": results
    }

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("customers", "view"), ("billing", "view"), ("payments", "view"), ("patient_returns", "view")]))])
def get_customer_detail(
    id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Retrieve full customer profile, complete invoice history, and payments."""
    db = get_db()
    seed_default_customers_if_empty(db)
    profile = CustomerManagementEngine.get_customer_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Customer not found in registry")

    if current_user and isinstance(profile, dict):
        u_role = current_user.get("role", "PHARMACIST")
        u_id = current_user.get("userId")
        if "customer" in profile and isinstance(profile["customer"], dict):
            profile["customer"] = FormBuilderEngine.sanitize_record_for_user(db, profile["customer"], "patient_form", u_role, u_id)
        else:
            profile = FormBuilderEngine.sanitize_record_for_user(db, profile, "patient_form", u_role, u_id)

    return {
        "success": True,
        **profile
    }

@router.post("")
def create_customer(req: CustomerCreateOrUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("customers", "add"))):
    """Register a new customer with input validation and duplicate mobile detection."""
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Customer full name is required.")

    mob = (req.mobile or req.phone or "").strip()
    clean_mob = ''.join(c for c in mob if c.isdigit())
    if clean_mob and len(clean_mob) > 10 and clean_mob.startswith('91'):
        clean_mob = clean_mob[2:]

    if clean_mob and (len(clean_mob) != 10 or clean_mob[0] not in ('6', '7', '8', '9')):
        raise HTTPException(status_code=400, detail="Please enter a valid 10-digit Indian Mobile Number starting with 6, 7, 8, or 9.")

    db = get_db()
    seed_default_customers_if_empty(db)

    # Check duplicate mobile
    if clean_mob:
        existing = db.get_customers()
        for doc in existing:
            if doc.mobile == clean_mob:
                raise HTTPException(status_code=400, detail=f"A customer already exists with mobile number {clean_mob} ({doc.name} - {doc.customerId}).")

    seq = db.get_next_sequence('customer_id')
    new_cid = f"CUST-{seq:04d}"

    c = Customer(
        customerId=new_cid,
        patientId=new_cid,
        name=name,
        firstName=req.firstName or (name.split()[0] if name else ""),
        middleName=req.middleName or "",
        lastName=req.lastName or (name.split()[-1] if len(name.split()) > 1 else ""),
        gender=req.gender or "Male",
        dateOfBirth=req.dateOfBirth or "",
        age=req.age or 0,
        bloodGroup=req.bloodGroup or "",
        customerType=req.customerType or "Regular",
        category=req.category or "Regular Customer",
        mobile=clean_mob,
        phone=clean_mob,
        altMobile=req.altMobile or "",
        whatsapp=req.whatsapp or clean_mob,
        email=req.email or "",
        address=req.address or req.addressLine1 or "",
        addressLine1=req.addressLine1 or req.address or "",
        addressLine2=req.addressLine2 or "",
        city=req.city or "Pune",
        district=req.district or req.city or "Pune",
        state=req.state or "Maharashtra",
        country=req.country or "India",
        pincode=req.pincode or "",
        doctorName=req.doctorName or "",
        preferredHospital=req.preferredHospital or "",
        allergies=req.allergies or "",
        medicalConditions=req.medicalConditions or "",
        currentMedications=req.currentMedications or "",
        medicalNotes=req.medicalNotes or "",
        emergencyContactName=req.emergencyContactName or "",
        emergencyRelationship=req.emergencyRelationship or "",
        emergencyMobile=req.emergencyMobile or "",
        emergencyAddress=req.emergencyAddress or "",
        gstin=req.gstin or "",
        drugLicenseNumber=req.drugLicenseNumber or "",
        creditLimit=req.creditLimit or 5000.0,
        openingBalance=req.openingBalance or 0.0,
        outstandingBalance=req.openingBalance or 0.0,
        paymentPreference=req.paymentPreference or "Cash",
        discountPercent=req.discountPercent or 0.0,
        billingAddress=req.billingAddress or req.address or "",
        shippingAddress=req.shippingAddress or req.address or "",
        notes=req.notes or "",
        status=req.status or "ACTIVE",
        registeredBy=req.registeredBy or "System Administrator",
        customFields=req.customFields or {}
    )

    saved = db.save_customer(c)
    return {
        "success": True,
        "message": f"Customer {name} ({new_cid}) registered successfully.",
        "customer": customer_to_dict(saved)
    }

@router.put("/{id}")
def update_customer(id: str, req: CustomerCreateOrUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("customers", "edit"))):
    """Update existing customer details."""
    db = get_db()
    seed_default_customers_if_empty(db)
    customer = db.get_customer(id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found in registry.")

    name = req.name.strip()
    if name:
        customer.name = name

    mob = (req.mobile or req.phone or "").strip()
    clean_mob = ''.join(c for c in mob if c.isdigit())
    if clean_mob and len(clean_mob) > 10 and clean_mob.startswith('91'):
        clean_mob = clean_mob[2:]

    if clean_mob:
        customer.mobile = clean_mob
        customer.phone = clean_mob

    if req.firstName: customer.firstName = req.firstName
    if req.middleName: customer.middleName = req.middleName
    if req.lastName: customer.lastName = req.lastName
    if req.gender: customer.gender = req.gender
    if req.dateOfBirth: customer.dateOfBirth = req.dateOfBirth
    if req.age: customer.age = req.age
    if req.bloodGroup: customer.bloodGroup = req.bloodGroup
    if req.customerType: customer.customerType = req.customerType
    if req.category: customer.category = req.category
    if req.altMobile: customer.altMobile = req.altMobile
    if req.whatsapp: customer.whatsapp = req.whatsapp
    if req.email: customer.email = req.email
    if req.address: customer.address = req.address
    if req.addressLine1: customer.addressLine1 = req.addressLine1
    if req.addressLine2: customer.addressLine2 = req.addressLine2
    if req.city: customer.city = req.city
    if req.district: customer.district = req.district
    if req.state: customer.state = req.state
    if req.pincode: customer.pincode = req.pincode
    if req.doctorName: customer.doctorName = req.doctorName
    if req.preferredHospital: customer.preferredHospital = req.preferredHospital
    if req.allergies is not None: customer.allergies = req.allergies
    if req.medicalConditions is not None: customer.medicalConditions = req.medicalConditions
    if req.currentMedications is not None: customer.currentMedications = req.currentMedications
    if req.medicalNotes is not None: customer.medicalNotes = req.medicalNotes
    if req.emergencyContactName: customer.emergencyContactName = req.emergencyContactName
    if req.emergencyRelationship: customer.emergencyRelationship = req.emergencyRelationship
    if req.emergencyMobile: customer.emergencyMobile = req.emergencyMobile
    if req.gstin: customer.gstin = req.gstin
    if req.creditLimit is not None: customer.creditLimit = req.creditLimit
    if req.discountPercent is not None: customer.discountPercent = req.discountPercent
    if req.paymentPreference: customer.paymentPreference = req.paymentPreference
    if req.notes is not None: customer.notes = req.notes
    if req.status: customer.status = req.status
    if req.customFields is not None:
        customer.customFields = {**(getattr(customer, 'customFields', None) or {}), **req.customFields}

    saved = db.save_customer(customer)
    return {
        "success": True,
        "message": f"Customer {customer.name} updated successfully.",
        "customer": customer_to_dict(saved)
    }

@router.delete("/{id}")
def delete_customer(id: str, force: bool = False, current_user: Dict[str, Any] = Depends(require_module_access("customers", "delete"))):
    """
    Deletes or archives customer.
    If the customer has existing sales records, permanently deleting is prohibited
    to preserve tax and financial ledgers; instead, status is set to INACTIVE.
    """
    db = get_db()
    seed_default_customers_if_empty(db)
    customer = db.get_customer(id)
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found in registry.")

    # Check if sales exist
    all_sales = db.get_sales()
    cid = customer.customerId or customer.id
    cmob = customer.mobile
    has_sales = any(
        s.customerId == cid or s.customerId == customer.id or (cmob and s.customerPhone == cmob)
        for s in all_sales
    )

    if has_sales and not force:
        # Soft delete / archival
        customer.status = "INACTIVE"
        db.save_customer(customer)
        return {
            "success": True,
            "archived": True,
            "message": f"Customer {customer.name} has associated sales/invoice history. Customer status set to INACTIVE to preserve audit ledgers."
        }

    deleted = db.delete_customer(id)
    return {
        "success": True,
        "archived": False,
        "message": f"Customer {customer.name} ({cid}) removed from registry."
    }

# ==================== Payment Management ====================

@router.post("/{id}/payment", dependencies=[Depends(require_any_module_access([("customers", "edit"), ("payments", "add")]))])
def record_customer_payment(id: str, req: CustomerPaymentRequest):
    """Record customer payment, update outstanding due balance, and log receipt."""
    db = get_db()
    seed_default_customers_if_empty(db)
    try:
        result = CustomerManagementEngine.record_payment(
            db=db,
            customer_id=id,
            amount=req.amount,
            payment_mode=req.paymentMode or "Cash",
            reference_number=req.referenceNumber or "",
            notes=req.notes or "",
            invoice_number=req.invoiceNumber or "ON-ACCOUNT",
            recorded_by=req.recordedBy or "System Administrator"
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

# ==================== Statement PDF ====================

@router.get("/{id}/statement/pdf", dependencies=[Depends(require_any_module_access([("customers", "print"), ("customers", "export"), ("payments", "view"), ("reports", "view")]))])
def download_customer_statement(id: str):
    """Download customer ledger statement PDF."""
    db = get_db()
    seed_default_customers_if_empty(db)
    profile = CustomerManagementEngine.get_customer_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Customer not found.")

    pdf_bytes = CustomerManagementEngine.export_statement_pdf(
        customer=profile['customer'],
        sales=profile['salesHistory'],
        payments=profile['paymentHistory']
    )
    cid = profile['customer'].get('customerId') or 'customer'
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="customer_statement_{cid}.pdf"'}
    )


@router.get("/{id}/payments/{payment_id}/pdf", dependencies=[Depends(require_any_module_access([("customers", "print"), ("customers", "export"), ("payments", "view"), ("payments", "print"), ("reports", "view")]))])
def download_customer_payment_receipt_pdf(id: str, payment_id: str, inline: bool = True):
    """Download or print official Customer Payment Receipt PDF."""
    from python_app.core.pdf_documents import build_payment_receipt_pdf
    db = get_db()
    seed_default_customers_if_empty(db)
    profile = CustomerManagementEngine.get_customer_profile(db, id)
    if not profile:
        raise HTTPException(status_code=404, detail="Customer not found.")
    pay_rec = None
    for p in profile.get("paymentHistory", []):
        if p.get("paymentId") == payment_id or p.get("id") == payment_id or p.get("_id") == payment_id:
            pay_rec = p
            break
    if not pay_rec:
        raise HTTPException(status_code=404, detail=f"Payment receipt {payment_id} not found.")
    pdf_bytes = build_payment_receipt_pdf(db, pay_rec, party_type="customer", party_info=profile["customer"])
    disp = "inline" if inline else "attachment"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disp}; filename="Payment_Receipt_{payment_id}.pdf"'}
    )

# ==================== Import Functionality ====================

@router.post("/import/preview", dependencies=[Depends(require_module_access("customers", "import"))])
async def preview_customer_import(file: UploadFile = File(...)):
    """Preview uploaded CSV, XLSX, or JSON file before committing."""
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    res = CustomerManagementEngine.parse_preview(content, file.filename or "customer_import.csv")
    if not res.get("success"):
        raise HTTPException(status_code=400, detail=res.get("message", "Failed to parse import file."))

    return res

@router.post("/import/commit", dependencies=[Depends(require_module_access("customers", "import"))])
def commit_customer_import(req: CustomerImportCommitRequest):
    """Commit verified customer rows into database."""
    if not req.rows:
        raise HTTPException(status_code=400, detail="No rows provided for import.")

    db = get_db()
    seed_default_customers_if_empty(db)
    res = CustomerManagementEngine.commit_import(
        db=db,
        rows=req.rows,
        update_existing=req.updateExisting or False,
        performed_by=req.performedBy or "System Administrator"
    )
    return res

# ==================== Export Functionality ====================

@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("customers", "export"), ("reports", "export")]))])
def export_customers_csv(
    ids: Optional[str] = None,
    category: Optional[str] = "ALL",
    status: Optional[str] = "ALL",
    includeMedical: bool = False
):
    """Export customers to CSV (Excel UTF-8 with BOM)."""
    db = get_db()
    seed_default_customers_if_empty(db)
    all_custs = [customer_to_dict(c) for c in db.get_customers()]

    filtered = _filter_export_customers(all_custs, ids, category, status)
    csv_bytes = CustomerManagementEngine.export_csv(filtered, include_medical=includeMedical)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="customers_registry_aarogyam.csv"'}
    )

@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("customers", "export"), ("reports", "export")]))])
def export_customers_xlsx(
    ids: Optional[str] = None,
    category: Optional[str] = "ALL",
    status: Optional[str] = "ALL",
    includeMedical: bool = False
):
    """Export customers to styled Excel Workbook (.xlsx)."""
    db = get_db()
    seed_default_customers_if_empty(db)
    all_custs = [customer_to_dict(c) for c in db.get_customers()]

    filtered = _filter_export_customers(all_custs, ids, category, status)
    xlsx_bytes = CustomerManagementEngine.export_xlsx(filtered, include_medical=includeMedical)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="customers_registry_aarogyam.xlsx"'}
    )

@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("customers", "export"), ("customers", "print"), ("reports", "export")]))])
def export_customers_pdf(
    ids: Optional[str] = None,
    category: Optional[str] = "ALL",
    status: Optional[str] = "ALL",
    includeMedical: bool = False
):
    """Export customer directory as landscape PDF document."""
    db = get_db()
    seed_default_customers_if_empty(db)
    all_custs = [customer_to_dict(c) for c in db.get_customers()]

    filtered = _filter_export_customers(all_custs, ids, category, status)
    pdf_bytes = CustomerManagementEngine.export_pdf(
        filtered,
        report_title="OFFICIAL CUSTOMER & PATIENT DIRECTORY",
        include_medical=includeMedical
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="customers_directory_aarogyam.pdf"'}
    )

@router.get("/export/json", dependencies=[Depends(require_any_module_access([("customers", "export"), ("reports", "export")]))])
def export_customers_json(
    ids: Optional[str] = None,
    category: Optional[str] = "ALL",
    status: Optional[str] = "ALL"
):
    """Export complete customers JSON backup."""
    db = get_db()
    seed_default_customers_if_empty(db)
    all_custs = [customer_to_dict(c) for c in db.get_customers()]
    filtered = _filter_export_customers(all_custs, ids, category, status)
    return JSONResponse(
        content={"success": True, "count": len(filtered), "customers": filtered},
        headers={"Content-Disposition": 'attachment; filename="customers_backup_aarogyam.json"'}
    )

# ==================== Templates ====================

@router.get("/templates/{format}", dependencies=[Depends(require_module_access("customers", "import"))])
def download_customer_template(format: str):
    """Download official CSV, Excel, or JSON customer import template."""
    fmt = format.lower()
    if fmt not in ('csv', 'xlsx', 'json'):
        raise HTTPException(status_code=400, detail="Format must be 'csv', 'xlsx', or 'json'.")

    template_bytes = CustomerManagementEngine.generate_template(fmt)
    mime = "text/csv" if fmt == 'csv' else ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" if fmt == 'xlsx' else "application/json")
    return Response(
        content=template_bytes,
        media_type=mime,
        headers={"Content-Disposition": f'attachment; filename="customer_import_template.{fmt}"'}
    )

# ==================== Categories ====================

@router.get("/categories", dependencies=[Depends(require_module_access("customers", "view"))])
def list_customer_categories():
    """List customer categories with default discounts and credit limits."""
    db = get_db()
    with db._lock:
        custom_cats = db._data['tables'].get('customer_categories', [])
    combined = list(STANDARD_CUSTOMER_CATEGORIES)
    for c in custom_cats:
        if not any(sc['name'].lower() == c.get('name', '').lower() for sc in STANDARD_CUSTOMER_CATEGORIES):
            combined.append(c)

    return {
        "success": True,
        "categories": combined
    }

@router.post("/categories", dependencies=[Depends(require_module_access("customers", "add"))])
def create_customer_category(req: CategoryCreateRequest):
    """Create a new custom customer category."""
    name = req.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Category name is required.")

    db = get_db()
    with db._lock:
        custom_cats = db._data['tables'].setdefault('customer_categories', [])
        new_cat = {
            "id": f"cat-{uuid.uuid4().hex[:6]}",
            "name": name,
            "discountPercent": req.discountPercent or 0.0,
            "creditLimit": req.creditLimit or 5000.0,
            "description": req.description or ""
        }
        custom_cats.append(new_cat)
        db.save()

    return {
        "success": True,
        "message": f"Category '{name}' created successfully.",
        "category": new_cat
    }

def _filter_export_customers(
    all_custs: List[Dict[str, Any]],
    ids: Optional[str] = None,
    category: Optional[str] = "ALL",
    status: Optional[str] = "ALL"
) -> List[Dict[str, Any]]:
    """Helper to apply filters for exports."""
    target_ids = set(ids.split(',')) if ids else None
    filtered = []

    for c in all_custs:
        cid = c.get('customerId') or c.get('id') or ''
        if target_ids and cid not in target_ids and c.get('id') not in target_ids:
            continue

        if category and category.upper() != "ALL":
            cat_val = (c.get("category") or c.get("customerType") or "").upper()
            if category.upper() not in cat_val:
                continue

        if status and status.upper() != "ALL":
            if (c.get("status") or "ACTIVE").upper() != status.upper():
                continue

        filtered.append(c)

    return filtered
