# -*- coding: utf-8 -*-
"""
FastAPI REST Routes for Purchase Return Management (Supplier Medicine Returns & Debit Notes).
"""

from fastapi import APIRouter, HTTPException, Query, Depends, Response
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

from backend.database_adapter import get_db, purchase_return_to_dict
from backend.auth import get_current_user_optional
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.purchase_return_management import PurchaseReturnManagementEngine

router = APIRouter(prefix="/api/purchase-returns", tags=["Purchase Returns & Supplier Debit Notes"])

class PurchaseReturnLineItemInput(BaseModel):
    medicineId: str
    medicineName: Optional[str] = ""
    batchNumber: str
    expiryDate: Optional[str] = ""
    returnQuantity: int
    purchasePrice: Optional[float] = 0.0
    mrp: Optional[float] = 0.0
    discountPercent: Optional[float] = 0.0
    gstRate: Optional[float] = 12.0
    returnReason: Optional[str] = "Damaged Medicine"
    packagingCondition: Optional[str] = "ORIGINAL_SEALED"
    physicalCondition: Optional[str] = "INTACT"
    inspectionResult: Optional[str] = "APPROVED_FOR_RETURN"
    inspectionNotes: Optional[str] = ""

class CreatePurchaseReturnRequest(BaseModel):
    purchaseId: Optional[str] = ""
    purchaseInvoiceNumber: Optional[str] = ""
    supplierId: Optional[str] = ""
    supplierName: Optional[str] = ""
    supplierGstin: Optional[str] = ""
    returnDate: Optional[str] = ""
    returnReason: Optional[str] = "Damaged Medicine"
    creditNoteNumber: Optional[str] = ""
    creditNoteDate: Optional[str] = ""
    settlementMethod: Optional[str] = "CREDIT_NOTE"  # CREDIT_NOTE, SUPPLIER_REFUND, INVOICE_ADJUSTMENT, PENDING
    settlementStatus: Optional[str] = "SETTLED"      # PENDING, SETTLED, REJECTED
    settlementReference: Optional[str] = ""
    packagingCondition: Optional[str] = "ORIGINAL_SEALED"
    physicalCondition: Optional[str] = "INTACT"
    inspectionResult: Optional[str] = "APPROVED_FOR_RETURN"
    inspectionNotes: Optional[str] = ""
    verificationNotes: Optional[str] = ""
    supportingProof: Optional[str] = ""
    managerAuthorized: Optional[bool] = False
    notes: Optional[str] = ""
    items: List[PurchaseReturnLineItemInput]

class ApprovalRequest(BaseModel):
    notes: Optional[str] = "Approved by Store Manager"

class RejectionRequest(BaseModel):
    reason: str

class CancelPurchaseReturnRequest(BaseModel):
    reason: str

class SettlePurchaseReturnRequest(BaseModel):
    creditNoteNumber: Optional[str] = ""
    creditNoteDate: Optional[str] = ""
    settlementAmount: Optional[float] = None
    settlementMethod: str = "CREDIT_NOTE"
    settlementStatus: str = "SETTLED"
    settlementReference: Optional[str] = ""

@router.get("/stats", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("return_history", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_dashboard_stats():
    """Dynamic real-time KPI metrics for purchase returns."""
    db = get_db()
    stats = PurchaseReturnManagementEngine.get_dashboard_metrics(db)
    return {"success": True, "stats": stats}

@router.get("/search-original-purchases", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("supplier_returns", "add"), ("purchases", "view")]))])
def search_original_purchases(
    query: str = "",
    limit: int = 30
):
    """Search purchase bills with remaining returnable quantities per item."""
    db = get_db()
    results = PurchaseReturnManagementEngine.search_original_purchases(db, query=query, limit=limit)
    return {"success": True, "count": len(results), "purchases": results}

@router.get("/original-purchase/{id}", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("supplier_returns", "add"), ("purchases", "view")]))])
def get_original_purchase(id: str):
    """Get single purchase bill with returnable state and return history."""
    db = get_db()
    try:
        p = PurchaseReturnManagementEngine.get_original_purchase_with_return_state(db, id)
        return {"success": True, "purchase": p}
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/verify-previous-purchases", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("supplier_returns", "add")]))])
def verify_previous_purchases(
    supplierId: str = "",
    supplierName: str = "",
    supplierGstin: str = "",
    medicineName: str = "",
    batchNumber: str = "",
    dateFrom: str = "",
    dateTo: str = ""
):
    """Historical purchase verification scanner for Option C separate supplier returns."""
    db = get_db()
    results = PurchaseReturnManagementEngine.verify_previous_purchases(
        db,
        supplier_id=supplierId,
        supplier_name=supplierName,
        supplier_gstin=supplierGstin,
        medicine_name=medicineName,
        batch_number=batchNumber,
        date_from=dateFrom,
        date_to=dateTo
    )
    return {"success": True, "count": len(results), "candidates": results}

@router.get("/reports", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("reports", "view")]))])
def get_purchase_return_reports(
    reportType: str = "summary",
    startDate: str = "",
    endDate: str = "",
    supplierId: str = ""
):
    """Reporting and analytics datasets for supplier returns."""
    db = get_db()
    data = PurchaseReturnManagementEngine.get_purchase_return_reports(
        db, report_type=reportType, start_date=startDate, end_date=endDate, supplier_id=supplierId
    )
    return data

@router.get("")
def list_purchase_returns(
    search: str = "",
    returnType: str = "",
    status: str = "",
    settlementStatus: str = "",
    approvalStatus: str = "",
    startDate: str = "",
    endDate: str = "",
    page: int = 1,
    limit: int = 50,
    current_user: Dict[str, Any] = Depends(require_module_access("supplier_returns", "view"))
):
    """List purchase returns with search, filters, and pagination."""
    db = get_db()
    db.load()
    returns_raw = db._data.get('tables', {}).get('purchase_returns', [])

    s_clean = search.strip().lower()
    r_type_clean = returnType.strip().upper()
    stat_clean = status.strip().upper()
    settle_clean = settlementStatus.strip().upper()
    appr_clean = approvalStatus.strip().upper()

    filtered = []
    for r in returns_raw:
        r_num = str(r.get('returnNumber') or '').lower()
        p_inv = str(r.get('purchaseInvoiceNumber') or '').lower()
        s_inv = str(r.get('supplierInvoiceNumber') or '').lower()
        supp = str(r.get('supplierName') or '').lower()
        cn_no = str(r.get('creditNoteNumber') or '').lower()
        r_date = str(r.get('returnDate') or r.get('createdAt') or '')[:10]

        if s_clean and not (s_clean in r_num or s_clean in p_inv or s_clean in s_inv or s_clean in supp or s_clean in cn_no):
            continue

        if r_type_clean and str(r.get('returnType') or 'PARTIAL_PURCHASE_BILL_RETURN').upper() != r_type_clean:
            continue

        if stat_clean and str(r.get('status') or 'COMPLETED').upper() != stat_clean:
            continue

        if settle_clean and str(r.get('settlementStatus') or 'SETTLED').upper() != settle_clean:
            continue

        if appr_clean and str(r.get('approvalStatus') or 'APPROVED').upper() != appr_clean:
            continue

        if startDate and r_date < startDate:
            continue

        if endDate and r_date > endDate:
            continue

        filtered.append(r)

    filtered.sort(key=lambda x: str(x.get('returnDate') or x.get('createdAt') or ''), reverse=True)
    total_count = len(filtered)
    start_idx = (page - 1) * limit
    paginated = filtered[start_idx:start_idx + limit]

    return {
        "success": True,
        "total": total_count,
        "page": page,
        "limit": limit,
        "returns": [purchase_return_to_dict(r) for r in paginated]
    }

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("return_history", "view")]))])
def get_purchase_return_detail(id: str):
    """Get single purchase return detail."""
    db = get_db()
    db.load()
    for r in db._data.get('tables', {}).get('purchase_returns', []):
        if r.get('id') == id or r.get('_id') == id or r.get('returnNumber') == id:
            return {"success": True, "return": purchase_return_to_dict(r)}
    raise HTTPException(status_code=404, detail=f"Purchase return #{id} not found.")

@router.post("/full-bill", dependencies=[Depends(require_module_access("supplier_returns", "add"))])
def create_full_purchase_return(
    req: CreatePurchaseReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Option A: Full Purchase Bill Return."""
    db = get_db()
    try:
        data = req.dict()
        ret_obj = PurchaseReturnManagementEngine.create_full_purchase_bill_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Full purchase return #{ret_obj.returnNumber} processed successfully.",
            "return": purchase_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/partial-bill", dependencies=[Depends(require_module_access("supplier_returns", "add"))])
def create_partial_purchase_return(
    req: CreatePurchaseReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Option B: Partial Purchase Bill Return."""
    db = get_db()
    try:
        data = req.dict()
        ret_obj = PurchaseReturnManagementEngine.create_partial_purchase_bill_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Partial purchase return #{ret_obj.returnNumber} processed successfully.",
            "return": purchase_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/separate-medicine", dependencies=[Depends(require_module_access("supplier_returns", "add"))])
def create_separate_supplier_return(
    req: CreatePurchaseReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Option C: Separate Supplier Medicine Return (without bill)."""
    db = get_db()
    try:
        data = req.dict()
        ret_obj = PurchaseReturnManagementEngine.create_separate_supplier_medicine_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Separate supplier return #{ret_obj.returnNumber} processed ({ret_obj.approvalStatus}).",
            "return": purchase_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/approve", dependencies=[Depends(require_module_access("supplier_returns", "edit"))])
def approve_supplier_return(
    id: str,
    req: ApprovalRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Manager approval for pending supplier return."""
    db = get_db()
    user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Store Manager'
    try:
        res = PurchaseReturnManagementEngine.approve_supplier_return(db, id, user_name, req.notes or "")
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/reject", dependencies=[Depends(require_module_access("supplier_returns", "edit"))])
def reject_supplier_return(
    id: str,
    req: RejectionRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Manager rejection of supplier return."""
    db = get_db()
    user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Store Manager'
    try:
        res = PurchaseReturnManagementEngine.reject_supplier_return(db, id, user_name, req.reason)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("")
def create_purchase_return(
    req: CreatePurchaseReturnRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("supplier_returns", "add"))
):
    """Create a new purchase return and decrement stock (General endpoint)."""
    db = get_db()
    try:
        data = req.dict()
        ret_obj = PurchaseReturnManagementEngine.create_purchase_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Purchase return #{ret_obj.returnNumber} processed successfully. Stock decremented.",
            "return": purchase_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/cancel", dependencies=[Depends(require_module_access("supplier_returns", "delete"))])
def cancel_purchase_return(
    id: str,
    req: CancelPurchaseReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Cancel purchase return and restore stock."""
    db = get_db()
    user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Administrator'
    try:
        res = PurchaseReturnManagementEngine.cancel_purchase_return(db, id, req.reason, user_name)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/settle", dependencies=[Depends(require_any_module_access([("supplier_returns", "edit"), ("payments", "add")]))])
def settle_purchase_return(
    id: str,
    req: SettlePurchaseReturnRequest
):
    """Update settlement information on purchase return."""
    db = get_db()
    db.load()
    returns_table = db._data.get('tables', {}).get('purchase_returns', [])
    target = None
    for r in returns_table:
        if r.get('id') == id or r.get('_id') == id or r.get('returnNumber') == id:
            target = r
            break
    if not target:
        raise HTTPException(status_code=404, detail="Purchase return not found.")

    if req.creditNoteNumber:
        target['creditNoteNumber'] = req.creditNoteNumber
    target['settlementMethod'] = req.settlementMethod
    target['settlementStatus'] = req.settlementStatus
    if req.settlementReference:
        target['settlementReference'] = req.settlementReference
    target['updatedAt'] = db.get_iso_now() if hasattr(db, 'get_iso_now') else ""
    db.save()
    return {"success": True, "message": "Settlement updated successfully.", "return": purchase_return_to_dict(target)}

@router.get("/{id}/debit-note-pdf", dependencies=[Depends(require_any_module_access([("supplier_returns", "print"), ("supplier_returns", "export"), ("supplier_returns", "view"), ("reports", "view")]))])
def download_debit_note_pdf(id: str):
    """Download official Debit Note PDF for supplier."""
    db = get_db()
    try:
        pdf_bytes = PurchaseReturnManagementEngine.generate_debit_note_pdf(db, id)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename=Debit_Note_{id}.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("supplier_returns", "export"), ("reports", "export")]))])
def export_csv():
    """Export all purchase returns to CSV."""
    db = get_db()
    db.load()
    returns_raw = db._data.get('tables', {}).get('purchase_returns', [])
    data = [purchase_return_to_dict(r) for r in returns_raw]
    csv_bytes = PurchaseReturnManagementEngine.export_purchase_returns_csv(data)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=Purchase_Returns_Export.csv"}
    )

@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("supplier_returns", "export"), ("reports", "export")]))])
def export_xlsx():
    """Export all purchase returns to Excel."""
    db = get_db()
    db.load()
    returns_raw = db._data.get('tables', {}).get('purchase_returns', [])
    data = [purchase_return_to_dict(r) for r in returns_raw]
    xlsx_bytes = PurchaseReturnManagementEngine.export_purchase_returns_xlsx(data)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=Purchase_Returns_Export.xlsx"}
    )


@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("supplier_returns", "export"), ("supplier_returns", "print"), ("reports", "export"), ("reports", "view")]))])
def export_purchase_returns_pdf(dateFrom: str = "", dateTo: str = "", inline: bool = True):
    """Export supplier returns report as enterprise PDF."""
    from python_app.core.pdf_reports import generate_report_pdf
    db = get_db()
    pdf_bytes = generate_report_pdf(db, "supplier_return_report", start_date=dateFrom, end_date=dateTo)
    disp = "inline" if inline else "attachment"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disp}; filename="Supplier_Returns_Report.pdf"'}
    )
