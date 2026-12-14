# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Sales & Invoice Management REST API.
Endpoints for creating bills (Methods A, B, C), multi-criteria filtering,
ReportLab A4 & 80mm thermal receipt PDF generation, bill cancellation,
retroactive patient linking, and spreadsheet exports.
"""

from fastapi import APIRouter, HTTPException, Query, Depends, Response
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from backend.database_adapter import get_db, sale_to_dict, sale_item_to_dict
from backend.auth import get_current_user_optional
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.models import Sale, SaleItem, parse_money
from python_app.core.billing_management import BillingManagementEngine
from python_app.core.form_builder_engine import FormBuilderEngine

router = APIRouter(prefix="/api/sales", tags=["Sales & POS Billing"])

class LineItemInput(BaseModel):
    medicineId: str
    medicineName: str
    genericName: Optional[str] = ""
    batchNumber: str
    batchId: Optional[str] = ""
    expiryDate: Optional[str] = ""
    quantity: int = 1
    unitPrice: float
    mrp: Optional[float] = None
    discountPercent: Optional[float] = 0.0
    gstRate: Optional[float] = 12.0
    packSize: Optional[str] = "10s"
    unit: Optional[str] = "Strip"
    volumeMl: Optional[float] = 0.0
    scheduleCategory: Optional[str] = "OTC"

class CreateSaleRequest(BaseModel):
    customerId: Optional[str] = ""
    patientId: Optional[str] = ""
    customerName: Optional[str] = "Walk-in Customer"
    customerPhone: Optional[str] = ""
    patientType: Optional[str] = "WALK_IN"  # REGISTERED, WALK_IN, UNREGISTERED
    patientGender: Optional[str] = "Male"
    patientAge: Optional[int] = 0
    patientAddress: Optional[str] = ""
    patientPhone: Optional[str] = ""
    doctorName: Optional[str] = ""
    doctorRegNo: Optional[str] = ""
    prescriptionRef: Optional[str] = ""
    pharmacistName: Optional[str] = ""
    branchName: Optional[str] = "Main Pharmacy"
    createNewPatient: Optional[bool] = False
    paymentMode: Optional[str] = "CASH"  # CASH, CARD, UPI, BANK_TRANSFER, CREDIT, SPLIT
    paymentReference: Optional[str] = ""
    billDiscountPercent: Optional[float] = 0.0
    paidAmount: Optional[float] = None
    notes: Optional[str] = ""
    items: List[LineItemInput]

class RevertSaleRequest(BaseModel):
    reason: str

class AddBillPaymentRequest(BaseModel):
    amount: float
    paymentMode: Optional[str] = "CASH"
    referenceNumber: Optional[str] = ""
    notes: Optional[str] = ""

class LinkBillPatientRequest(BaseModel):
    customerId: str
    notes: Optional[str] = ""

# ==================== Dashboard Metrics ====================

@router.get("/stats", dependencies=[Depends(require_any_module_access([("billing", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_billing_dashboard_stats():
    """Retrieve real-time sales & billing dashboard KPI metrics."""
    db = get_db()
    try:
        metrics = BillingManagementEngine.get_dashboard_metrics(db)
        return {
            "success": True,
            "stats": metrics
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== List & Search Sales ====================

@router.get("")
def list_sales(
    search: str = "",
    patientId: str = "",
    paymentMode: str = "",
    paymentStatus: str = "",
    billStatus: str = "",
    patientType: str = "",
    startDate: str = "",
    endDate: str = "",
    page: int = 1,
    limit: int = 50,
    current_user: Dict[str, Any] = Depends(require_module_access("billing", "view"))
):
    """List & search sales invoices with multi-criteria filtering and pagination."""
    db = get_db()
    s_val = (search.default if hasattr(search, "default") else search) or ""
    try:
        result = BillingManagementEngine.search_bills(
            db=db,
            query=s_val,
            patient_id=patientId,
            payment_mode=paymentMode,
            payment_status=paymentStatus,
            bill_status=billStatus,
            patient_type=patientType,
            start_date=startDate,
            end_date=endDate,
            page=page,
            limit=limit
        )
        if current_user and isinstance(result, dict) and "bills" in result:
            u_role = current_user.get("role", "PHARMACIST")
            u_id = current_user.get("userId")
            result["bills"] = [FormBuilderEngine.sanitize_record_for_user(db, b, "sales_form", u_role, u_id) for b in result["bills"]]
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Get Sale Detail ====================

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("billing", "view"), ("payments", "view"), ("patient_returns", "view")]))])
def get_sale_detail(
    id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Fetch complete sale bill with returnable item status and return history."""
    db = get_db()
    try:
        sale_data = BillingManagementEngine.get_bill_detail(db, id)
        if current_user and isinstance(sale_data, dict):
            u_role = current_user.get("role", "PHARMACIST")
            u_id = current_user.get("userId")
            sale_data = FormBuilderEngine.sanitize_record_for_user(db, sale_data, "sales_form", u_role, u_id)
        return {
            "success": True,
            "sale": sale_data
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Create Sale (Methods A, B, C) ====================

@router.post("")
def create_sale(req: CreateSaleRequest, current_user: Dict[str, Any] = Depends(require_module_access("billing", "add"))):
    """Create a validated medical bill (Registered, Walk-in, or New Patient)."""
    if not req.items:
        raise HTTPException(status_code=400, detail="Sale must contain at least one medicine item.")

    db = get_db()
    try:
        sale_payload = req.model_dump() if hasattr(req, "model_dump") else req.dict()
        user_info = current_user if isinstance(current_user, dict) else {"username": "admin", "role": "ADMIN"}
        sale_obj = BillingManagementEngine.create_sale(db, sale_payload, user_info)
        return {
            "success": True,
            "message": f"Sale completed successfully with invoice #{sale_obj.invoiceNumber}",
            "sale": sale_to_dict(sale_obj)
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Billing error: {str(e)}")

# ==================== Additional Payments on Bill ====================

@router.post("/{id}/payment", dependencies=[Depends(require_any_module_access([("billing", "edit"), ("payments", "add")]))])
def add_bill_payment(
    id: str,
    req: AddBillPaymentRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Record additional payment against a credit or partially paid invoice."""
    db = get_db()
    try:
        res = BillingManagementEngine.add_payment_to_bill(db, id, req.dict(), current_user)
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Link Unregistered Bill to Patient ====================

@router.post("/{id}/link-patient", dependencies=[Depends(require_module_access("billing", "edit"))])
def link_bill_patient(
    id: str,
    req: LinkBillPatientRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Retroactively link an unregistered bill to a registered customer profile."""
    db = get_db()
    user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Administrator'
    try:
        res = BillingManagementEngine.link_unregistered_bill_to_patient(
            db=db,
            invoice_ref=id,
            customer_id=req.customerId,
            performed_by=user_name,
            notes=req.notes or ""
        )
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Cancel / Revert Bill ====================

@router.post("/{id}/cancel")
def cancel_sale(
    id: str,
    req: RevertSaleRequest,
    current_user: Dict[str, Any] = Depends(require_module_access("billing", "delete"))
):
    """Cancel a bill, restore inventory to batches, and reverse accounting."""
    if not req.reason.strip():
        raise HTTPException(status_code=400, detail="Cancellation reason is required.")
    db = get_db()
    user_name = (current_user or {}).get('fullName') or (current_user or {}).get('username') or 'Administrator'
    try:
        res = BillingManagementEngine.cancel_bill(db, id, req.reason.strip(), user_name)
        return res
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/{id}/revert", dependencies=[Depends(require_module_access("billing", "delete"))])
def revert_sale(
    id: str,
    req: RevertSaleRequest,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Backward compatible alias for bill cancellation."""
    return cancel_sale(id, req, current_user)

# ==================== Reports & Spreadsheet Exports ====================

@router.get("/reports/pdf", dependencies=[Depends(require_any_module_access([("billing", "print"), ("billing", "export"), ("reports", "export"), ("reports", "view")]))])
def export_billing_report_pdf(
    category: str = "daily",
    reportType: str = "",
    from_date: str = "",
    to_date: str = "",
    startDate: str = "",
    endDate: str = "",
    inline: bool = True,
):
    """Export billing report category as enterprise PDF."""
    from python_app.core.pdf_reports import generate_report_pdf
    db = get_db()
    eff_key = category or reportType or "daily"
    s_date = from_date or startDate
    e_date = to_date or endDate
    pdf_bytes = generate_report_pdf(db, eff_key, start_date=s_date, end_date=e_date)
    disp = "inline" if inline else "attachment"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disp}; filename="Aarogyam_Billing_{eff_key}.pdf"'}
    )


@router.get("/reports/summary", dependencies=[Depends(require_any_module_access([("billing", "view"), ("reports", "view")]))])
def get_billing_reports(
    reportType: str = "DAILY_SALES",
    category: str = "",
    startDate: str = "",
    endDate: str = "",
    from_date: str = "",
    to_date: str = ""
):
    """Retrieve detailed sales reports across categories with normalized summary and rows."""
    db = get_db()
    try:
        eff_cat = category or reportType
        s_date = from_date or startDate
        e_date = to_date or endDate
        report = BillingManagementEngine.get_billing_reports(
            db=db,
            report_type=eff_cat,
            start_date=s_date,
            end_date=e_date
        )
        # Build summary + rows compatible with BillingReportsView & ReportsPage preview
        sales = report.get("sales", [])
        rows = [
            {
                "InvoiceNo": s.get("invoiceNumber") or s.get("id"),
                "Date": str(s.get("saleDate") or s.get("createdAt") or "")[:10],
                "Customer": s.get("customerName") or "Walk-in",
                "Mode": s.get("paymentMode") or "CASH",
                "Total": f"₹{float(s.get('grandTotal') or 0) / (100 if isinstance(s.get('grandTotal'), int) else 1):.2f}",
                "Paid": f"₹{float(s.get('paidAmount') or 0) / (100 if isinstance(s.get('paidAmount'), int) else 1):.2f}",
                "label": f"{s.get('invoiceNumber') or s.get('id')} • {s.get('customerName') or 'Walk-in'} ({str(s.get('saleDate') or s.get('createdAt') or '')[:10]})",
                "count": len(s.get("items") or []) or 1,
                "taxable": float(s.get("taxableAmount") or 0) / (100 if isinstance(s.get("taxableAmount"), int) else 1),
                "tax": float(s.get("totalTax") or 0) / (100 if isinstance(s.get("totalTax"), int) else 1),
                "discount": float(s.get("totalDiscount") or 0) / (100 if isinstance(s.get("totalDiscount"), int) else 1),
                "total": float(s.get("grandTotal") or 0) / (100 if isinstance(s.get("grandTotal"), int) else 1),
            }
            for s in sales[:100]
        ]
        report.setdefault("summary", {
            "totalBills": report.get("totalBills", 0),
            "totalRevenue": report.get("totalSalesAmount", 0.0),
            "totalPaid": report.get("totalPaidAmount", 0.0),
            "totalDue": report.get("totalDueAmount", 0.0),
        })
        report.setdefault("rows", rows)
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==================== PDF Generation (A4, Thermal & Payment Receipts) ====================

@router.get("/{id}/pdf", dependencies=[Depends(require_any_module_access([("billing", "print"), ("billing", "export"), ("billing", "view"), ("reports", "view")]))])
def download_invoice_pdf(id: str, duplicate: bool = False):
    """Download or view professional ReportLab A4 medical invoice PDF."""
    db = get_db()
    try:
        pdf_bytes = BillingManagementEngine.generate_invoice_pdf(db, id, is_duplicate=duplicate)
        clean_inv = id.replace('/', '_').replace('\\', '_')
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'inline; filename="Tax_Invoice_{clean_inv}.pdf"'
            }
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF generation error: {str(e)}")

@router.get("/{id}/thermal-pdf", dependencies=[Depends(require_any_module_access([("billing", "print"), ("billing", "view"), ("reports", "view")]))])
def download_thermal_receipt_pdf(id: str, duplicate: bool = False, width: int = 80):
    """Generate compact 80mm ReportLab thermal receipt PDF for direct POS printing."""
    db = get_db()
    try:
        pdf_bytes = BillingManagementEngine.generate_thermal_receipt_pdf(
            db, id, is_duplicate=duplicate, paper_width_mm=width
        )
        clean_inv = id.replace('/', '_').replace('\\', '_')
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'inline; filename="Thermal_Receipt_{clean_inv}.pdf"'
            }
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Thermal receipt error: {str(e)}")


@router.get("/{id}/payments/{payment_id}/pdf", dependencies=[Depends(require_any_module_access([("billing", "print"), ("payments", "view"), ("payments", "print"), ("reports", "view")]))])
def download_sale_payment_receipt_pdf(id: str, payment_id: str, inline: bool = True):
    """Download official Payment Receipt PDF for an invoice payment."""
    from python_app.core.pdf_documents import build_payment_receipt_pdf
    from python_app.core.pdf_reports import find_payment_record
    db = get_db()
    payment, party_type, party_info = find_payment_record(db, payment_id)
    if not payment:
        raise HTTPException(status_code=404, detail=f"Payment receipt '{payment_id}' not found.")
    pdf_bytes = build_payment_receipt_pdf(db, payment, party_type=party_type, party_info=party_info)
    disp = "inline" if inline else "attachment"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'{disp}; filename="Receipt_{payment_id}.pdf"'}
    )

@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("billing", "export"), ("reports", "export")]))])
def export_sales_csv(
    search: str = "",
    startDate: str = "",
    endDate: str = ""
):
    """Export sales records to formula-sanitized CSV."""
    db = get_db()
    try:
        res = BillingManagementEngine.search_bills(
            db=db,
            query=search,
            start_date=startDate,
            end_date=endDate,
            page=1,
            limit=5000
        )
        csv_bytes = BillingManagementEngine.export_sales_csv(res.get('sales', []))
        return Response(
            content=csv_bytes,
            media_type="text/csv",
            headers={
                "Content-Disposition": 'attachment; filename="Aarogyam_Sales_Invoices.csv"'
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("billing", "export"), ("reports", "export")]))])
def export_sales_xlsx(
    search: str = "",
    startDate: str = "",
    endDate: str = ""
):
    """Export sales records to styled Excel workbook."""
    db = get_db()
    try:
        res = BillingManagementEngine.search_bills(
            db=db,
            query=search,
            start_date=startDate,
            end_date=endDate,
            page=1,
            limit=5000
        )
        xlsx_bytes = BillingManagementEngine.export_sales_xlsx(res.get('sales', []))
        return Response(
            content=xlsx_bytes,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": 'attachment; filename="Aarogyam_Sales_Invoices.xlsx"'
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
