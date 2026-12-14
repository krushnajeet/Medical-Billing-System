# -*- coding: utf-8 -*-
"""
FastAPI REST Routes for Advanced Sales Return Management.
Supports Option A (Full Bill), Option B (Partial Bill), and Option C (Separate Medicine Return),
along with Manager Approvals, Previous Sales Verification, and Multi-Criteria Reporting.
"""

from fastapi import APIRouter, HTTPException, Query, Depends, Response
from pydantic import BaseModel
from typing import Optional, List, Dict, Any

from backend.database_adapter import get_db, sale_return_to_dict
from backend.auth import get_current_user_optional
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.sales_return_management import SalesReturnManagementEngine

router = APIRouter(prefix="/api/sales-returns", tags=["Sales Returns & Customer Refunds"])

class ReturnLineItemInput(BaseModel):
    medicineId: str
    medicineName: Optional[str] = ""
    genericName: Optional[str] = ""
    batchNumber: str
    expiryDate: Optional[str] = ""
    returnQuantity: int
    unitPrice: Optional[float] = 0.0
    verifiedSellingPrice: Optional[float] = None
    discountPercent: Optional[float] = 0.0
    gstRate: Optional[float] = 12.0
    condition: Optional[str] = "SALEABLE"  # SALEABLE, DAMAGED, EXPIRED, QUARANTINED, REJECTED
    physicalCondition: Optional[str] = "INTACT"
    packagingCondition: Optional[str] = "ORIGINAL_SEALED"
    sealCondition: Optional[str] = "INTACT"
    inspectionResult: Optional[str] = "SALEABLE"
    inspectionNotes: Optional[str] = ""
    returnReason: Optional[str] = "Customer Return"

class CreateSalesReturnRequest(BaseModel):
    returnType: Optional[str] = "PARTIAL_BILL_RETURN"  # FULL_BILL_RETURN, PARTIAL_BILL_RETURN, SEPARATE_MEDICINE_RETURN
    originalInvoiceNumber: Optional[str] = ""
    customerId: Optional[str] = ""
    customerName: Optional[str] = "Walk-in Customer"
    customerMobile: Optional[str] = ""
    customerAddress: Optional[str] = ""
    customerType: Optional[str] = "RETAIL"
    returnDate: Optional[str] = ""
    returnReason: Optional[str] = "Customer Return"
    condition: Optional[str] = "SALEABLE"
    physicalCondition: Optional[str] = "INTACT"
    packagingCondition: Optional[str] = "ORIGINAL_SEALED"
    sealCondition: Optional[str] = "INTACT"
    refundMethod: Optional[str] = "CASH"  # CASH, UPI, BANK_TRANSFER, CARD, STORE_CREDIT, CREDIT_NOTE
    refundStatus: Optional[str] = "REFUNDED"
    refundAmount: Optional[float] = None
    refundReference: Optional[str] = ""
    verificationNotes: Optional[str] = ""
    supportingProof: Optional[str] = ""
    managerAuthorized: Optional[bool] = False
    notes: Optional[str] = ""
    items: List[ReturnLineItemInput]

class ApprovalRequest(BaseModel):
    notes: Optional[str] = "Approved by Manager"

class RejectionRequest(BaseModel):
    reason: str

class CancelReturnRequest(BaseModel):
    reason: str

class ProcessRefundRequest(BaseModel):
    refundMethod: str
    refundStatus: str = "REFUNDED"
    refundAmount: float
    refundReference: Optional[str] = ""

@router.get("/stats", dependencies=[Depends(require_any_module_access([("patient_returns", "view"), ("return_history", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_dashboard_stats():
    """Dynamic real-time KPI metrics for sales returns including breakdown by return method."""
    db = get_db()
    stats = SalesReturnManagementEngine.get_dashboard_metrics(db)
    return {"success": True, "stats": stats}

@router.get("/search-original-bills", dependencies=[Depends(require_any_module_access([("patient_returns", "view"), ("patient_returns", "add"), ("billing", "view")]))])
def search_original_bills(
    query: str = "",
    limit: int = 30
):
    """Search original sales bills with remaining returnable quantity calculation."""
    db = get_db()
    results = SalesReturnManagementEngine.search_original_sales(db, query=query, limit=limit)
    return {"success": True, "count": len(results), "bills": results}

@router.get("/original-bill/{invoice_no}", dependencies=[Depends(require_any_module_access([("patient_returns", "view"), ("patient_returns", "add"), ("billing", "view")]))])
def get_original_bill(invoice_no: str):
    """Get original sales bill with detailed returnable state and prior return history."""
    db = get_db()
    try:
        bill = SalesReturnManagementEngine.get_original_sale_with_return_state(db, invoice_no)
        return {"success": True, "bill": bill}
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))

@router.get("/verify-previous-sales", dependencies=[Depends(require_any_module_access([("patient_returns", "view"), ("patient_returns", "add")]))])
def verify_previous_sales(
    customerPhone: str = "",
    customerName: str = "",
    medicineName: str = "",
    batchNumber: str = "",
    dateFrom: str = "",
    dateTo: str = ""
):
    """Verification tool for Option C (Separate Medicine Returns): checks past sales for matches."""
    db = get_db()
    matches = SalesReturnManagementEngine.verify_previous_sales(
        db,
        customer_phone=customerPhone,
        customer_name=customerName,
        medicine_name=medicineName,
        batch_number=batchNumber,
        date_from=dateFrom,
        date_to=dateTo
    )
    return {"success": True, "count": len(matches), "matches": matches}

@router.get("")
def list_sales_returns(
    search: str = "",
    returnType: str = "",
    status: str = "",
    refundStatus: str = "",
    approvalStatus: str = "",
    startDate: str = "",
    endDate: str = "",
    page: int = 1,
    limit: int = 50,
    current_user: Dict[str, Any] = Depends(require_module_access("patient_returns", "view"))
):
    """List sales returns with multi-criteria filtering and pagination."""
    db = get_db()
    db.load()
    returns_raw = db._data.get('tables', {}).get('returns', [])

    s_clean = search.strip().lower()
    r_type_clean = returnType.strip().upper()
    stat_clean = status.strip().upper()
    ref_stat_clean = refundStatus.strip().upper()
    appr_clean = approvalStatus.strip().upper()

    filtered = []
    for r in returns_raw:
        r_num = str(r.get('returnNumber') or '').lower()
        orig_inv = str(r.get('originalInvoiceNumber') or r.get('invoiceNumber') or '').lower()
        c_name = str(r.get('customerName') or '').lower()
        c_mob = str(r.get('customerMobile') or r.get('customerPhone') or '').lower()
        r_date = str(r.get('returnDate') or r.get('createdAt') or '')[:10]

        if s_clean and not (s_clean in r_num or s_clean in orig_inv or s_clean in c_name or s_clean in c_mob):
            continue

        if r_type_clean and str(r.get('returnType') or 'PARTIAL_BILL_RETURN').upper() != r_type_clean:
            continue

        if stat_clean and str(r.get('status') or 'COMPLETED').upper() != stat_clean:
            continue

        if ref_stat_clean and str(r.get('refundStatus') or 'REFUNDED').upper() != ref_stat_clean:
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
        "returns": [sale_return_to_dict(r) for r in paginated]
    }

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("patient_returns", "view"), ("return_history", "view")]))])
def get_sales_return_detail(id: str):
    """Get single sales return detail."""
    db = get_db()
    db.load()
    for r in db._data.get('tables', {}).get('returns', []):
        if r.get('id') == id or r.get('_id') == id or r.get('returnNumber') == id:
            return {"success": True, "return": sale_return_to_dict(r)}
    raise HTTPException(status_code=404, detail=f"Sales return #{id} not found.")

@router.post("")
def create_sales_return(
    req: CreateSalesReturnRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("patient_returns", "add"))
):
    """Create a new sales return (Option A, B, or C)."""
    db = get_db()
    try:
        data = req.dict()
        ret_obj = SalesReturnManagementEngine.create_sales_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Sales return #{ret_obj.returnNumber} ({ret_obj.returnType}) processed successfully.",
            "return": sale_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/full-bill", dependencies=[Depends(require_module_access("patient_returns", "add"))])
def create_full_bill_return(
    req: CreateSalesReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Option A: Process a Full Original Bill Return."""
    db = get_db()
    try:
        data = req.dict()
        data['returnType'] = 'FULL_BILL_RETURN'
        ret_obj = SalesReturnManagementEngine.create_full_bill_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Full bill return #{ret_obj.returnNumber} processed successfully.",
            "return": sale_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/partial-bill", dependencies=[Depends(require_module_access("patient_returns", "add"))])
def create_partial_bill_return(
    req: CreateSalesReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Option B: Process a Partial Bill Return for selected medicines."""
    db = get_db()
    try:
        data = req.dict()
        data['returnType'] = 'PARTIAL_BILL_RETURN'
        ret_obj = SalesReturnManagementEngine.create_partial_bill_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Partial bill return #{ret_obj.returnNumber} processed successfully.",
            "return": sale_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/separate-medicine", dependencies=[Depends(require_module_access("patient_returns", "add"))])
def create_separate_medicine_return(
    req: CreateSalesReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Option C: Process a Separate Medicine Return without original sales invoice."""
    db = get_db()
    try:
        data = req.dict()
        data['returnType'] = 'SEPARATE_MEDICINE_RETURN'
        ret_obj = SalesReturnManagementEngine.create_separate_medicine_return(db, data, current_user)
        return {
            "success": True,
            "message": f"Separate return #{ret_obj.returnNumber} recorded with approval status: {ret_obj.approvalStatus}.",
            "return": sale_return_to_dict(ret_obj)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/approve", dependencies=[Depends(require_module_access("patient_returns", "edit"))])
def approve_sales_return(
    id: str,
    req: ApprovalRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Manager approval for pending separate returns."""
    db = get_db()
    approver = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Store Manager'
    try:
        res = SalesReturnManagementEngine.approve_sales_return(db, id, approver, req.notes or "")
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/reject", dependencies=[Depends(require_module_access("patient_returns", "edit"))])
def reject_sales_return(
    id: str,
    req: RejectionRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Manager rejection for pending returns."""
    db = get_db()
    rejector = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Store Manager'
    try:
        res = SalesReturnManagementEngine.reject_sales_return(db, id, rejector, req.reason)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/cancel", dependencies=[Depends(require_module_access("patient_returns", "delete"))])
def cancel_sales_return(
    id: str,
    req: CancelReturnRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Cancel an existing sales return and reverse stock & ledger adjustments."""
    db = get_db()
    user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Administrator'
    try:
        res = SalesReturnManagementEngine.cancel_sales_return(db, id, req.reason, user_name)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/{id}/refund", dependencies=[Depends(require_any_module_access([("patient_returns", "edit"), ("payments", "add")]))])
def update_sales_refund(
    id: str,
    req: ProcessRefundRequest
):
    """Update refund status, mode, and reference."""
    db = get_db()
    db.load()
    returns_table = db._data.get('tables', {}).get('returns', [])
    target = None
    for r in returns_table:
        if r.get('id') == id or r.get('_id') == id or r.get('returnNumber') == id:
            target = r
            break
    if not target:
        raise HTTPException(status_code=404, detail="Return not found.")

    target['refundMethod'] = req.refundMethod
    target['refundStatus'] = req.refundStatus
    target['refundAmount'] = req.refundAmount
    target['refundReference'] = req.refundReference or ""
    target['updatedAt'] = db.get_iso_now() if hasattr(db, 'get_iso_now') else ""
    db.save()
    return {"success": True, "message": "Refund status updated successfully.", "return": sale_return_to_dict(target)}

@router.get("/{id}/voucher-pdf", dependencies=[Depends(require_any_module_access([("patient_returns", "print"), ("patient_returns", "export"), ("patient_returns", "view"), ("reports", "view")]))])
def download_voucher_pdf(id: str):
    """Download official Sales Return Voucher / Credit Note PDF."""
    db = get_db()
    try:
        pdf_bytes = SalesReturnManagementEngine.generate_sales_return_voucher_pdf(db, id)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"inline; filename=Sales_Return_{id}.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/reports", dependencies=[Depends(require_any_module_access([("patient_returns", "view"), ("reports", "view")]))])
def get_reports(
    reportType: str = "daily",
    dateFrom: str = "",
    dateTo: str = ""
):
    """Multi-criteria sales return reporting datasets."""
    db = get_db()
    return SalesReturnManagementEngine.get_sales_return_reports(
        db, report_type=reportType, date_from=dateFrom, date_to=dateTo
    )

@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("patient_returns", "export"), ("reports", "export")]))])
def export_csv():
    """Export all sales returns to CSV."""
    db = get_db()
    db.load()
    returns_raw = db._data.get('tables', {}).get('returns', [])
    data = [sale_return_to_dict(r) for r in returns_raw]
    csv_bytes = SalesReturnManagementEngine.export_sales_returns_csv(data)
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=Sales_Returns_Export.csv"}
    )

@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("patient_returns", "export"), ("reports", "export")]))])
def export_xlsx():
    """Export all sales returns to Excel."""
    db = get_db()
    db.load()
    returns_raw = db._data.get('tables', {}).get('returns', [])
    data = [sale_return_to_dict(r) for r in returns_raw]
    xlsx_bytes = SalesReturnManagementEngine.export_sales_returns_xlsx(data)
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=Sales_Returns_Export.xlsx"}
    )


@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("patient_returns", "export"), ("patient_returns", "print"), ("reports", "export"), ("reports", "view")]))])
def export_sales_returns_pdf(dateFrom: str = "", dateTo: str = "", inline: bool = True):
    """Export sales returns report as enterprise PDF."""
    from python_app.core.pdf_reports import generate_report_pdf
    db = get_db()
    pdf_bytes = generate_report_pdf(db, "sales_return_report", start_date=dateFrom, end_date=dateTo)
    disp = "inline" if inline else "attachment"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disp}; filename="Sales_Returns_Report.pdf"'}
    )
