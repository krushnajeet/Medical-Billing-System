# -*- coding: utf-8 -*-
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Query, Depends, HTTPException, Response
from typing import Optional, List, Dict, Any
from backend.database_adapter import get_db, sale_to_dict
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.services import InventoryService

router = APIRouter(prefix="/api/reports", tags=["Reports & Analytics"])

@router.get("/dashboard")
def get_dashboard_summary(current_user: Dict[str, Any] = Depends(require_module_access("dashboard", "view"))):
    db = get_db()
    today_str = datetime.now().strftime("%Y-%m-%d")

    sales = db.get_sales()
    purchases = db.get_purchases()
    batches = db.get_batches()
    meds = db.get_medicines()
    customers = db.get_customers()
    suppliers = db.get_suppliers()

    today_sales_total = 0.0
    today_sales_count = 0
    for s in sales:
        s_date = (s.saleDate or s.createdAt or "")[:10]
        if s_date == today_str and s.status != "REVERTED":
            today_sales_total += s.grandTotal
            today_sales_count += 1

    today_purchases_total = 0.0
    for p in purchases:
        p_date = (p.purchaseDate or p.createdAt or "")[:10]
        if p_date == today_str:
            today_purchases_total += p.totalAmount

    total_stock_units = sum(b.quantity for b in batches if b.quantity > 0)
    total_retail_value = sum(b.quantity * b.sellingPrice for b in batches if b.quantity > 0)
    total_cost_value = sum(b.quantity * b.purchasePrice for b in batches if b.quantity > 0)

    # Expiring within 60 days
    expiring_count = sum(1 for b in batches if b.quantity > 0 and b.days_until_expiry() <= 60)

    # Low stock
    low_stock_count = sum(1 for m in meds if m.totalStock <= m.minimumStock)

    # Last 7 days sales trend
    sales_trend = []
    for i in range(6, -1, -1):
        target_d = (datetime.now() - timedelta(days=i)).strftime("%Y-%m-%d")
        day_total = sum(
            s.grandTotal for s in sales
            if (s.saleDate or s.createdAt or "")[:10] == target_d and s.status != "REVERTED"
        )
        day_count = sum(
            1 for s in sales
            if (s.saleDate or s.createdAt or "")[:10] == target_d and s.status != "REVERTED"
        )
        sales_trend.append({
            "date": target_d,
            "label": (datetime.now() - timedelta(days=i)).strftime("%a, %d %b"),
            "total": round(day_total, 2),
            "invoices": day_count
        })

    recent_sales = sorted(sales, key=lambda s: s.saleDate or s.createdAt, reverse=True)[:5]

    return {
        "success": True,
        "metrics": {
            "todaySalesTotal": round(today_sales_total, 2),
            "todaySalesCount": today_sales_count,
            "todayPurchasesTotal": round(today_purchases_total, 2),
            "totalStockUnits": total_stock_units,
            "totalRetailValue": round(total_retail_value, 2),
            "totalCostValue": round(total_cost_value, 2),
            "expiringCount": expiring_count,
            "lowStockCount": low_stock_count,
            "totalCustomers": len(customers),
            "totalSuppliers": len(suppliers),
            "totalMedicines": len(meds)
        },
        "salesTrend": sales_trend,
        "recentSales": [sale_to_dict(s) for s in recent_sales]
    }

@router.get("/taxes")
def get_gst_tax_report(current_user: Dict[str, Any] = Depends(require_module_access("reports", "view"))):
    db = get_db()
    sales = db.get_sales()

    total_taxable = 0.0
    total_cgst = 0.0
    total_sgst = 0.0
    total_igst = 0.0
    total_tax = 0.0
    total_grand = 0.0

    b2b_sales = []
    b2c_sales = []

    for s in sales:
        if s.status == "REVERTED":
            continue
        total_taxable += s.taxableAmount
        total_cgst += s.cgstAmount
        total_sgst += s.sgstAmount
        total_igst += s.igstAmount
        total_tax += s.totalTax
        total_grand += s.grandTotal

        cust = db.get_customer(s.customerId) if s.customerId else None
        if cust and cust.gstin:
            b2b_sales.append(sale_to_dict(s))
        else:
            b2c_sales.append(sale_to_dict(s))

    return {
        "success": True,
        "summary": {
            "totalSales": len([s for s in sales if s.status != "REVERTED"]),
            "totalTaxableAmount": round(total_taxable, 2),
            "totalCgst": round(total_cgst, 2),
            "totalSgst": round(total_sgst, 2),
            "totalIgst": round(total_igst, 2),
            "totalTax": round(total_tax, 2),
            "totalGrandRevenue": round(total_grand, 2),
            "b2bCount": len(b2b_sales),
            "b2cCount": len(b2c_sales)
        }
    }

@router.get("/top-selling")
def get_top_selling_medicines(limit: int = 10, current_user: Dict[str, Any] = Depends(require_module_access("reports", "view"))):
    db = get_db()
    lim_val = int(limit.default if hasattr(limit, "default") else limit) if limit else 10
    sales = db.get_sales()

    item_map = {}
    for s in sales:
        if s.status == "REVERTED":
            continue
        for item in s.items:
            key = item.medicineId or item.medicineName
            if key not in item_map:
                item_map[key] = {
                    "medicineId": item.medicineId,
                    "medicineName": item.medicineName,
                    "genericName": item.genericName,
                    "totalQuantity": 0,
                    "totalRevenue": 0.0
                }
            item_map[key]["totalQuantity"] += item.quantity
            item_map[key]["totalRevenue"] += item.totalAmount

    ranked = sorted(item_map.values(), key=lambda x: x["totalQuantity"], reverse=True)[:lim_val]
    for r in ranked:
        r["totalRevenue"] = round(r["totalRevenue"], 2)

    return {
        "success": True,
        "count": len(ranked),
        "items": ranked
    }


@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("reports", "view"), ("reports", "export"), ("reports", "print"), ("billing", "view"), ("inventory", "view"), ("purchases", "view"), ("customers", "view"), ("suppliers", "view"), ("payments", "view"), ("patient_returns", "view"), ("supplier_returns", "view")]))])
def export_unified_report_pdf(
    reportId: str = Query(..., description="Central report ID from mmenu.jsx or alias"),
    startDate: str = "",
    endDate: str = "",
    category: str = "",
    days: int = 90,
    inline: bool = True,
):
    """Unified PDF generator for all 17+ statutory and module reports."""
    from python_app.core.pdf_reports import generate_report_pdf
    db = get_db()
    try:
        pdf_bytes = generate_report_pdf(
            db,
            report_id=reportId,
            start_date=startDate,
            end_date=endDate,
            category=category,
            days=days,
        )
        safe_name = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in reportId)
        disp = "inline" if inline else "attachment"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'{disp}; filename="Aarogyam_{safe_name}.pdf"'}
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Report PDF error: {str(e)}")


@router.get("/payment-receipt/{payment_id}/pdf", dependencies=[Depends(require_any_module_access([("payments", "view"), ("payments", "print"), ("customers", "view"), ("suppliers", "view"), ("billing", "view"), ("reports", "view")]))])
def get_payment_receipt_pdf(payment_id: str, inline: bool = True):
    """Generate Payment Receipt PDF by payment ID across patient, supplier, or invoice receipts."""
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
        headers={"Content-Disposition": f'{disp}; filename="Payment_Receipt_{payment_id}.pdf"'}
    )


@router.get("/sample/pdf", dependencies=[Depends(require_module_access("settings", "view"))])
def get_sample_pdf_preview():
    """Generate sample preview PDF reflecting current PDF design settings."""
    from python_app.core.pdf_design_system import build_report_pdf, format_currency, get_pdf_config
    db = get_db()
    cfg = get_pdf_config(db)
    pdf_bytes = build_report_pdf(
        db=db,
        report_title="PDF DESIGN SYSTEM PREVIEW",
        report_subtitle="Typography, Brand Logo, Date & Currency Sample",
        headers=["#", "Item / Description (English / मराठी / हिंदी)", "Date Sample", "Amount"],
        rows=[
            ["1", "Amoxicillin 500mg Capsules — Standard Stock (नमुना औषध)", "2026-12-12", format_currency(125450.50, cfg)],
            ["2", "Paracetamol IP 650mg Tablets — OTC Dispense", "2026-12-11", format_currency(890.00, cfg)],
        ],
        col_weights=[25, 290, 95, 110],
        alignments=["C", "L", "C", "R"],
        kpis=[
            ("Paper Size", cfg["defaultPaperSize"]),
            ("Font", cfg["fontRegular"]),
            ("Sample Total", format_currency(126340.50, cfg)),
        ],
        totals_row=["", "GRAND TOTAL", "", format_currency(126340.50, cfg)],
        landscape_mode=False,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'inline; filename="Aarogyam_PDF_Preview.pdf"'}
    )
