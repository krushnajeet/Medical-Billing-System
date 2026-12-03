# -*- coding: utf-8 -*-
from fastapi import APIRouter, HTTPException, Query, UploadFile, File, Response, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
import json
import re

from backend.database_adapter import get_db, purchase_to_dict
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.models import Purchase, PurchaseItem, PurchaseReturn, PurchaseOrder, get_iso_now
from python_app.core.purchase_management import PurchaseManagementEngine

router = APIRouter(prefix="/api/purchases", tags=["Purchase Management"])


class PurchaseItemRequest(BaseModel):
    medicineId: str
    medicineName: str
    genericName: Optional[str] = ""
    category: Optional[str] = ""
    manufacturer: Optional[str] = ""
    batchNumber: str
    expiryDate: str
    manufacturingDate: Optional[str] = ""
    quantity: int
    freeQuantity: Optional[int] = 0
    unit: Optional[str] = "Box"
    hsnCode: Optional[str] = ""
    barcode: Optional[str] = ""
    purchasePrice: float
    mrp: float
    sellingPrice: float
    discountPercent: Optional[float] = 0.0
    discountAmount: Optional[float] = 0.0
    gstRate: Optional[float] = 12.0
    isInclusiveGst: Optional[bool] = False


class CreatePurchaseRequest(BaseModel):
    purchaseInvoiceNumber: Optional[str] = ""
    supplierInvoiceNumber: Optional[str] = ""
    poNumber: Optional[str] = ""
    supplierId: str
    supplierName: Optional[str] = ""
    purchaseDate: Optional[str] = ""
    invoiceDate: Optional[str] = ""
    dueDate: Optional[str] = ""
    purchaseType: Optional[str] = "CREDIT"  # CASH | CREDIT
    paymentMode: Optional[str] = "BANK_TRANSFER"
    paymentTerms: Optional[str] = "Net 30"
    referenceNumber: Optional[str] = ""
    additionalDiscount: Optional[float] = 0.0
    transportCharges: Optional[float] = 0.0
    additionalCharges: Optional[float] = 0.0
    paidAmount: Optional[float] = None
    status: Optional[str] = "RECEIVED"  # DRAFT | RECEIVED | COMPLETED
    notes: Optional[str] = ""
    items: List[PurchaseItemRequest]


class CalculateBillRequest(BaseModel):
    supplierId: str
    items: List[PurchaseItemRequest]
    additionalDiscount: Optional[float] = 0.0
    transportCharges: Optional[float] = 0.0
    additionalCharges: Optional[float] = 0.0


class PurchasePaymentRequest(BaseModel):
    amount: float
    paymentMode: Optional[str] = "BANK_TRANSFER"
    referenceNumber: Optional[str] = ""
    notes: Optional[str] = ""


class PurchaseReturnRequest(BaseModel):
    items: List[Dict[str, Any]]
    returnReason: Optional[str] = "Damaged Medicine"
    creditNoteNumber: Optional[str] = ""
    notes: Optional[str] = ""
    returnDate: Optional[str] = ""


class CancelPurchaseRequest(BaseModel):
    reason: Optional[str] = "Cancelled by user"


class PurchaseImportCommitRequest(BaseModel):
    rows: List[Dict[str, Any]]


# =========================================================================
# DASHBOARD STATS
# =========================================================================

@router.get("/stats", dependencies=[Depends(require_any_module_access([("purchases", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_purchase_statistics():
    """Real-time dynamic KPIs across all purchases, payments, and returns."""
    db = get_db()
    stats = PurchaseManagementEngine.get_dashboard_metrics(db)
    return {"success": True, "stats": stats}


# =========================================================================
# BILL CALCULATION PREVIEW
# =========================================================================

@router.post("/calculate", dependencies=[Depends(require_any_module_access([("purchases", "add"), ("purchases", "edit")]))])
def preview_purchase_calculations(req: CalculateBillRequest):
    """Calculate line item taxes (CGST/SGST vs IGST) and grand totals without saving."""
    db = get_db()
    calc = PurchaseManagementEngine.calculate_bill(
        db=db,
        supplier_id=req.supplierId,
        items=[it.dict() for it in req.items],
        additional_discount=req.additionalDiscount or 0.0,
        transport_charges=req.transportCharges or 0.0,
        additional_charges=req.additionalCharges or 0.0
    )
    return {"success": True, "calculation": calc}


# =========================================================================
# PURCHASE DIRECTORY & LISTING
# =========================================================================

@router.get("")
def list_purchases(
    search: str = "",
    supplier_id: str = "ALL",
    status: str = "ALL",
    payment_status: str = "ALL",
    from_date: str = "",
    to_date: str = "",
    limit: int = 100,
    offset: int = 0,
    current_user: Dict[str, Any] = Depends(require_module_access("purchases", "view"))
):
    """Retrieve purchases with multi-criteria search and filters."""
    db = get_db()
    db.load()
    raw_purchases = db._data.get('tables', {}).get('purchases', [])

    s_term = search.strip().lower() if search else ""
    filtered = []

    for p_doc in raw_purchases:
        p_obj = Purchase.from_dict(p_doc)
        p_dict = purchase_to_dict(p_obj)

        # 1. Supplier filter
        if supplier_id != "ALL" and p_dict.get('supplierId') != supplier_id:
            continue

        # 2. Status filter
        if status != "ALL" and p_dict.get('status', '').upper() != status.upper():
            continue

        # 3. Payment Status filter
        if payment_status != "ALL":
            p_pay_stat = p_dict.get('paymentStatus', '').upper()
            if payment_status.upper() == 'OVERDUE':
                today_str = datetime.now().strftime('%Y-%m-%d')
                due_date = p_dict.get('dueDate', '')
                is_due = (due_date and due_date < today_str and float(p_dict.get('outstandingAmount', 0.0)) > 0)
                if not is_due:
                    continue
            elif p_pay_stat != payment_status.upper():
                continue

        # 4. Date range filter
        p_date = str(p_dict.get('purchaseDate') or '')[:10]
        if from_date and p_date and p_date < from_date:
            continue
        if to_date and p_date and p_date > to_date:
            continue

        # 5. Search keyword
        if s_term:
            internal_no = p_dict.get('purchaseInvoiceNumber', '').lower()
            supp_inv = p_dict.get('supplierInvoiceNumber', '').lower()
            supp_name = p_dict.get('supplierName', '').lower()
            items_match = any(
                s_term in it.get('medicineName', '').lower() or
                s_term in it.get('batchNumber', '').lower()
                for it in p_dict.get('items', [])
            )
            if not (s_term in internal_no or s_term in supp_inv or s_term in supp_name or items_match):
                continue

        filtered.append(p_dict)

    filtered.sort(key=lambda x: x.get('purchaseDate') or x.get('createdAt') or '', reverse=True)
    total_count = len(filtered)
    paged = filtered[offset: offset + limit]

    return {
        "success": True,
        "total": total_count,
        "count": len(paged),
        "purchases": paged
    }


# =========================================================================
# GET SINGLE PURCHASE DETAILS
# =========================================================================

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("purchases", "view"), ("payments", "view"), ("supplier_returns", "view")]))])
def get_purchase_details(id: str):
    """Retrieve full purchase details including items, payments, returns, and attachments."""
    db = get_db()
    db.load()
    purchases_table = db._data.get('tables', {}).get('purchases', [])
    target = None
    for p in purchases_table:
        if p.get('_id') == id or p.get('id') == id or p.get('purchaseInvoiceNumber') == id:
            target = p
            break

    if not target:
        raise HTTPException(status_code=404, detail="Purchase invoice not found")

    p_obj = Purchase.from_dict(target)
    p_dict = purchase_to_dict(p_obj)

    # Attach linked payments from supplier_payments table
    linked_payments = []
    for pay in db._data.get('tables', {}).get('supplier_payments', []):
        if pay.get('purchaseInvoiceNumber') in (p_obj.purchaseInvoiceNumber, p_obj.supplierInvoiceNumber):
            linked_payments.append(pay)

    # Attach linked returns from purchase_returns table
    linked_returns = []
    for ret in db._data.get('tables', {}).get('purchase_returns', []):
        if ret.get('purchaseId') in (p_obj.id, p_obj.purchaseInvoiceNumber) or ret.get('purchaseInvoiceNumber') == p_obj.purchaseInvoiceNumber:
            linked_returns.append(ret)

    p_dict['paymentHistory'] = linked_payments
    p_dict['returnHistory'] = linked_returns

    return {"success": True, "purchase": p_dict}


# =========================================================================
# CREATE PURCHASE
# =========================================================================

@router.post("")
def create_purchase(req: CreatePurchaseRequest, current_user: Dict[str, Any] = Depends(require_module_access("purchases", "add"))):
    """Create a new purchase invoice and automatically post inventory batches."""
    if not req.supplierId:
        raise HTTPException(status_code=400, detail="Supplier selection is required.")
    if not req.items:
        raise HTTPException(status_code=400, detail="Purchase must contain at least one medicine item.")

    db = get_db()
    try:
        data = req.model_dump() if hasattr(req, "model_dump") else req.dict()
        purchase = PurchaseManagementEngine.create_or_update_purchase(db, data, is_edit=False)
        return {
            "success": True,
            "message": f"Purchase #{purchase.purchaseInvoiceNumber} recorded successfully.",
            "purchase": purchase_to_dict(purchase)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# =========================================================================
# UPDATE PURCHASE
# =========================================================================

@router.put("/{id}", dependencies=[Depends(require_module_access("purchases", "edit"))])
def update_purchase(id: str, req: CreatePurchaseRequest):
    """Update an existing purchase record."""
    db = get_db()
    try:
        data = req.model_dump() if hasattr(req, "model_dump") else req.dict()
        data['id'] = id
        purchase = PurchaseManagementEngine.create_or_update_purchase(db, data, is_edit=True)
        return {
            "success": True,
            "message": f"Purchase #{purchase.purchaseInvoiceNumber} updated successfully.",
            "purchase": purchase_to_dict(purchase)
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# =========================================================================
# CANCEL PURCHASE
# =========================================================================

@router.post("/{id}/cancel", dependencies=[Depends(require_module_access("purchases", "delete"))])
def cancel_purchase(id: str, req: CancelPurchaseRequest):
    """Cancel purchase invoice and reverse inventory stock & supplier ledger."""
    db = get_db()
    try:
        res = PurchaseManagementEngine.cancel_purchase(db, id, reason=req.reason or "Cancelled by user")
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# =========================================================================
# RECORD PAYMENT AGAINST PURCHASE
# =========================================================================

@router.post("/{id}/payment", dependencies=[Depends(require_any_module_access([("purchases", "edit"), ("payments", "add")]))])
def record_purchase_payment(id: str, req: PurchasePaymentRequest):
    """Record payment disbursement towards a specific purchase invoice."""
    db = get_db()
    try:
        res = PurchaseManagementEngine.record_purchase_payment(
            db=db,
            purchase_id=id,
            amount=req.amount,
            payment_mode=req.paymentMode or "BANK_TRANSFER",
            reference_number=req.referenceNumber or "",
            notes=req.notes or ""
        )
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# =========================================================================
# CREATE PURCHASE RETURN
# =========================================================================

@router.post("/{id}/return", dependencies=[Depends(require_any_module_access([("supplier_returns", "add"), ("purchases", "edit")]))])
def create_purchase_return(id: str, req: PurchaseReturnRequest):
    """Create a purchase return, decrement batch inventory, and issue debit note."""
    db = get_db()
    try:
        data = req.model_dump() if hasattr(req, "model_dump") else req.dict()
        data['purchaseId'] = id
        ret = PurchaseManagementEngine.create_purchase_return(db, data)
        return {
            "success": True,
            "message": f"Purchase return #{ret.returnNumber} processed successfully. Stock decremented.",
            "return": ret.to_dict()
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# =========================================================================
# INVOICE ATTACHMENTS REPOSITORY
# =========================================================================

@router.post("/{id}/attachments", dependencies=[Depends(require_module_access("purchases", "edit"))])
async def upload_purchase_attachment(id: str, file: UploadFile = File(...)):
    """Upload and attach original supplier purchase bill (PDF, JPG, PNG)."""
    db = get_db()
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Empty attachment file.")

    try:
        att = PurchaseManagementEngine.save_attachment(
            db=db,
            purchase_id=id,
            file_bytes=contents,
            filename=file.filename
        )
        return {
            "success": True,
            "message": f"Supplier invoice '{file.filename}' attached securely.",
            "attachment": att
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{id}/attachments/{att_id}/view", dependencies=[Depends(require_any_module_access([("purchases", "view"), ("reports", "view")]))])
def view_purchase_attachment(id: str, att_id: str):
    """Stream supplier bill attachment for in-browser visual inspection."""
    db = get_db()
    try:
        file_bytes, filename = PurchaseManagementEngine.get_attachment(db, id, att_id)
        content_type = "application/pdf" if filename.lower().endswith('.pdf') else "image/jpeg"
        if filename.lower().endswith('.png'):
            content_type = "image/png"
        return Response(
            content=file_bytes,
            media_type=content_type,
            headers={"Content-Disposition": f'inline; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/{id}/attachments/{att_id}/download", dependencies=[Depends(require_any_module_access([("purchases", "export"), ("purchases", "view"), ("reports", "export")]))])
def download_purchase_attachment(id: str, att_id: str):
    """Download original supplier bill file."""
    db = get_db()
    try:
        file_bytes, filename = PurchaseManagementEngine.get_attachment(db, id, att_id)
        return Response(
            content=file_bytes,
            media_type="application/octet-stream",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
    except Exception as e:
        raise HTTPException(status_code=404, detail=str(e))


# =========================================================================
# GENERATE PURCHASE BILL / GRN PDF
# =========================================================================

@router.get("/{id}/pdf", dependencies=[Depends(require_any_module_access([("purchases", "print"), ("purchases", "export"), ("purchases", "view"), ("reports", "view")]))])
def get_purchase_invoice_pdf(id: str):
    """Download formal A4 Goods Receipt Note (GRN) / Inward Purchase Invoice PDF."""
    db = get_db()
    try:
        pdf_bytes = PurchaseManagementEngine.generate_purchase_invoice_pdf(db, id)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="Purchase_GRN_{id}.pdf"'}
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# =========================================================================
# IMPORT & EXPORT
# =========================================================================

@router.post("/import/preview", dependencies=[Depends(require_module_access("purchases", "import"))])
async def preview_purchase_import(file: UploadFile = File(...)):
    """Preview purchase import file (CSV, XLSX, JSON) with validation and duplicate checking."""
    db = get_db()
    contents = await file.read()
    preview = PurchaseManagementEngine.parse_preview(contents, file.filename, db)
    return preview


@router.post("/import/commit", dependencies=[Depends(require_module_access("purchases", "import"))])
def commit_purchase_import(req: PurchaseImportCommitRequest):
    """Commit validated purchase import rows into database with stock updates."""
    db = get_db()
    try:
        res = PurchaseManagementEngine.commit_import(db, req.rows)
        return res
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("purchases", "export"), ("reports", "export")]))])
def export_purchases_csv(
    supplier_id: str = "ALL",
    status: str = "ALL",
    payment_status: str = "ALL",
    from_date: str = "",
    to_date: str = ""
):
    """Export purchases list to UTF-8 BOM CSV."""
    db = get_db()
    res = list_purchases(supplier_id=supplier_id, status=status, payment_status=payment_status, from_date=from_date, to_date=to_date, limit=10000)
    csv_bytes = PurchaseManagementEngine.export_csv(res.get('purchases', []))
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="Purchase_Register.csv"'}
    )


@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("purchases", "export"), ("reports", "export")]))])
def export_purchases_xlsx(
    supplier_id: str = "ALL",
    status: str = "ALL",
    payment_status: str = "ALL",
    from_date: str = "",
    to_date: str = ""
):
    """Export purchases list to formatted Microsoft Excel (.xlsx) workbook."""
    db = get_db()
    res = list_purchases(supplier_id=supplier_id, status=status, payment_status=payment_status, from_date=from_date, to_date=to_date, limit=10000)
    xlsx_bytes = PurchaseManagementEngine.export_xlsx(res.get('purchases', []))
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="Purchase_Register.xlsx"'}
    )


@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("purchases", "export"), ("purchases", "print"), ("reports", "export")]))])
def export_purchases_pdf(
    supplier_id: str = "ALL",
    status: str = "ALL",
    payment_status: str = "ALL",
    from_date: str = "",
    to_date: str = "",
    report_title: str = "OFFICIAL INWARD PURCHASE REGISTER"
):
    """Export purchases list to landscape ReportLab PDF."""
    db = get_db()
    res = list_purchases(supplier_id=supplier_id, status=status, payment_status=payment_status, from_date=from_date, to_date=to_date, limit=10000)
    pdf_bytes = PurchaseManagementEngine.export_pdf(res.get('purchases', []), report_title=report_title)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="Purchase_Register.pdf"'}
    )


@router.get("/export/json", dependencies=[Depends(require_any_module_access([("purchases", "export"), ("reports", "export")]))])
def export_purchases_json(
    supplier_id: str = "ALL",
    status: str = "ALL",
    payment_status: str = "ALL",
    from_date: str = "",
    to_date: str = ""
):
    """Export purchases list to JSON."""
    db = get_db()
    res = list_purchases(supplier_id=supplier_id, status=status, payment_status=payment_status, from_date=from_date, to_date=to_date, limit=10000)
    json_bytes = json.dumps(res.get('purchases', []), indent=2).encode('utf-8')
    return Response(
        content=json_bytes,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="Purchase_Backup.json"'}
    )


# =========================================================================
# TEMPLATES
# =========================================================================

@router.get("/templates/{format}", dependencies=[Depends(require_module_access("purchases", "import"))])
def download_purchase_template(format: str):
    """Download clean purchase import templates for CSV, Excel or JSON."""
    fmt = format.lower()
    if fmt == 'csv':
        out = io.StringIO()
        out.write('\ufeff')
        writer = csv.writer(out, lineterminator='\r\n')
        headers = [
            "Supplier Name", "Supplier Invoice Number", "Purchase Date", "Medicine Name",
            "Batch Number", "Expiry Date", "Quantity", "Purchase Price", "GST Rate"
        ]
        sample = [
            "Sun Pharma Distributors", "SUN-INV-2026-09", "2026-11-20", "Amoxicillin 500mg Capsule",
            "BAT-AMX-901", "2028-10-31", "50", "45.00", "12.0"
        ]
        writer.writerow(headers)
        writer.writerow(sample)
        return Response(
            content=out.getvalue().encode('utf-8'),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="Purchase_Import_Template.csv"'}
        )
    elif fmt == 'xlsx':
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Purchase Import"
        headers = [
            "Supplier Name", "Supplier Invoice Number", "Purchase Date", "Medicine Name",
            "Batch Number", "Expiry Date", "Quantity", "Purchase Price", "GST Rate"
        ]
        sample = [
            "Sun Pharma Distributors", "SUN-INV-2026-09", "2026-11-20", "Amoxicillin 500mg Capsule",
            "BAT-AMX-901", "2028-10-31", 50, 45.00, 12.0
        ]
        ws.append(headers)
        ws.append(sample)
        out = io.BytesIO()
        wb.save(out)
        return Response(
            content=out.getvalue(),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": 'attachment; filename="Purchase_Import_Template.xlsx"'}
        )
    elif fmt == 'json':
        sample = [
            {
                "supplierName": "Sun Pharma Distributors",
                "supplierInvoiceNumber": "SUN-INV-2026-09",
                "purchaseDate": "2026-11-20",
                "medicineName": "Amoxicillin 500mg Capsule",
                "batchNumber": "BAT-AMX-901",
                "expiryDate": "2028-10-31",
                "quantity": 50,
                "purchasePrice": 45.00,
                "gstRate": 12.0
            }
        ]
        return Response(
            content=json.dumps(sample, indent=2).encode('utf-8'),
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="Purchase_Import_Template.json"'}
        )
    else:
        raise HTTPException(status_code=400, detail="Invalid format. Supported: csv, xlsx, json")


# =========================================================================
# PURCHASE RETURNS LIST
# =========================================================================

@router.get("/returns/all", dependencies=[Depends(require_any_module_access([("supplier_returns", "view"), ("return_history", "view"), ("purchases", "view")]))])
def list_purchase_returns():
    """Retrieve all purchase returns."""
    db = get_db()
    db.load()
    returns = db._data.get('tables', {}).get('purchase_returns', [])
    return {"success": True, "count": len(returns), "returns": returns}
