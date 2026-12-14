# -*- coding: utf-8 -*-
"""
Aarogyam Enterprise Report PDF Generator
=========================================
Single unified engine powering all 17+ statutory, clinical, inventory,
billing, financial, return, and party report PDFs via `pdf_design_system`.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from reportlab.platypus import Paragraph

from python_app.core.models import parse_money
from python_app.core.pdf_design_system import (
    PALETTE,
    build_report_pdf,
    build_styles,
    format_currency,
    format_date,
    get_pdf_config,
    pdf_text,
)


def _in_date_range(date_val: Any, start_date: str = "", end_date: str = "") -> bool:
    s = str(date_val or "")[:10]
    if start_date and s and s < start_date:
        return False
    if end_date and s and s > end_date:
        return False
    if (start_date or end_date) and not s:
        return False
    return True


def _filter_label(start_date: str = "", end_date: str = "", extra: str = "") -> str:
    parts = []
    if start_date and end_date:
        parts.append(f"{start_date} to {end_date}")
    elif start_date:
        parts.append(f"From {start_date}")
    elif end_date:
        parts.append(f"Up to {end_date}")
    if extra:
        parts.append(extra)
    return " | ".join(parts) if parts else "All Records"


def _active_sales(db: Any, start_date: str = "", end_date: str = "") -> List[Dict[str, Any]]:
    db.load()
    rows = db._data.get("tables", {}).get("sales", [])
    out = []
    for s in rows:
        if str(s.get("status") or "").upper() in ("CANCELLED", "REVERTED"):
            continue
        if _in_date_range(s.get("saleDate") or s.get("createdAt"), start_date, end_date):
            out.append(s)
    out.sort(key=lambda x: str(x.get("saleDate") or x.get("createdAt") or ""), reverse=True)
    return out


def _medicine_cost_map(db: Any) -> Dict[str, float]:
    """Lookup map medicineId / lower name -> unit purchase cost."""
    db.load()
    tables = db._data.get("tables", {})
    cost_by_id: Dict[str, float] = {}
    for b in tables.get("medicine_batches", []):
        m_id = str(b.get("medicineId") or "").strip()
        pp = parse_money(b.get("purchasePrice"))
        if m_id and pp > 0 and m_id not in cost_by_id:
            cost_by_id[m_id] = pp
    for m in tables.get("medicines", []):
        m_id = str(m.get("medicineId") or m.get("id") or m.get("_id") or "").strip()
        pp = parse_money(m.get("purchasePrice"))
        if m_id and pp > 0 and m_id not in cost_by_id:
            cost_by_id[m_id] = pp
        name_k = str(m.get("name") or "").strip().lower()
        if name_k and m_id in cost_by_id:
            cost_by_id[name_k] = cost_by_id[m_id]
    return cost_by_id


# ---------------------------------------------------------------------------
# Unified Dispatch: All 17+ Reports
# ---------------------------------------------------------------------------
_ALIAS_MAP = {
    # Billing sub-categories
    "date_wise": "sales_report",
    "daily": "daily_sales_report",
    "daily_sales": "daily_sales_report",
    "monthly": "monthly_sales_report",
    "monthly_sales": "monthly_sales_report",
    "weekly": "weekly_sales_report",
    "payment_mode": "payment_report",
    "outstanding": "outstanding_payment_report",
    "net_sales": "profit_and_loss_report",
    "returns": "sales_return_report",
    "patient_wise": "patient_wise_sales_report",
    "walk_in": "walk_in_sales_report",
    "medicine_wise": "medicine_wise_sales_report",
    "cancelled": "cancelled_bills_report",
    # Medicine / inventory route keys
    "inventory": "medicine_report",
    "valuation": "stock_report",
    "low-stock": "low_stock_report",
    "low_stock": "low_stock_report",
    "out-of-stock": "out_of_stock_report",
    "expiry": "expiry_report",
    "movement": "medicine_movement_report",
    "batch-wise": "batch_wise_stock_report",
    "batch_wise": "batch_wise_stock_report",
}


def generate_report_pdf(
    db: Any,
    report_id: str,
    *,
    start_date: str = "",
    end_date: str = "",
    category: str = "",
    days: int = 90,
) -> bytes:
    """
    Generate an enterprise PDF for any supported `report_id` or legacy alias.
    Supports all 17 core reports plus billing/customer/supplier/purchase variants.
    """
    db.load()
    cfg = get_pdf_config(db)
    styles = build_styles(cfg)
    tables = db._data.get("tables", {})

    key = _ALIAS_MAP.get(str(report_id).strip(), str(report_id).strip())

    # ── 1. Patient Reports ──────────────────────────────────────────────────
    if key in ("patient_report", "patient_dues_report", "patient_clinical_report", "patient_inactive_report"):
        from backend.database_adapter import customer_to_dict
        from python_app.core.models import Customer
        from python_app.core.customer_management import CustomerManagementEngine
        raw_custs = [customer_to_dict(Customer.from_dict(c)) for c in tables.get("customers", [])]
        title = "PATIENT & CUSTOMER DIRECTORY REPORT"
        include_medical = key == "patient_clinical_report"
        if key == "patient_dues_report":
            raw_custs = [c for c in raw_custs if parse_money(c.get("outstandingBalance")) > 0]
            title = "PATIENT OUTSTANDING DUES & UDHAAR REPORT"
        elif key == "patient_clinical_report":
            title = "CLINICAL SUMMARY & CHRONIC PATIENTS REPORT"
        elif key == "patient_inactive_report":
            raw_custs = [c for c in raw_custs if str(c.get("status") or "").upper() == "INACTIVE"]
            title = "DORMANT & INACTIVE PATIENTS REPORT"
        return CustomerManagementEngine.export_pdf(raw_custs, report_title=title, include_medical=include_medical)

    # Helper to enrich medicine_to_dict with activeBatch & totalStock from medicine_batches
    def _enriched_medicines() -> List[Dict[str, Any]]:
        from backend.database_adapter import medicine_to_dict
        batches = tables.get("medicine_batches", [])
        by_med: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
        for b in batches:
            by_med[str(b.get("medicineId") or "")].append(b)
        out_meds = []
        for m in db.get_medicines():
            md = medicine_to_dict(m)
            m_batches = [b for b in by_med.get(str(md.get("medicineId") or md.get("id")), []) if int(b.get("quantity") or 0) > 0]
            if not m_batches:
                m_batches = by_med.get(str(md.get("medicineId") or md.get("id")), [])
            m_batches.sort(key=lambda x: str(x.get("expiryDate") or "9999-12-31"))
            if m_batches:
                md["activeBatch"] = m_batches[0]
            out_meds.append(md)
        return out_meds

    # ── 2. Medicine Catalog Report ──────────────────────────────────────────
    if key in ("medicine_report", "out_of_stock_report"):
        from python_app.core.medicine_import_export import MedicineImportExportManager
        meds = _enriched_medicines()
        if category:
            meds = [m for m in meds if str(m.get("category") or "").lower() == category.lower()]
        if key == "out_of_stock_report":
            meds = [m for m in meds if int(m.get("totalStock") or 0) <= 0]
            return MedicineImportExportManager.export_pdf(meds, report_type="out_of_stock", title="OUT OF STOCK MEDICINES REPORT")
        return MedicineImportExportManager.export_pdf(meds, report_type="inventory", title="MEDICINE CATALOG & INVENTORY REPORT")

    # ── 3. Low Stock Report ─────────────────────────────────────────────────
    if key == "low_stock_report":
        meds = _enriched_medicines()
        low = [m for m in meds if int(m.get("totalStock") or 0) <= int(m.get("minimumStock") or 15)]
        low.sort(key=lambda x: int(x.get("totalStock") or 0))
        rows = []
        total_deficit = 0
        est_cost = 0.0
        for idx, m in enumerate(low, 1):
            cur = int(m.get("totalStock") or 0)
            mn = int(m.get("minimumStock") or 15)
            deficit = max(0, (mn * 2) - cur)
            total_deficit += deficit
            pp = parse_money((m.get("activeBatch") or {}).get("purchasePrice") or m.get("purchasePrice"))
            est_cost += deficit * pp
            status_lbl = "OUT OF STOCK" if cur <= 0 else ("CRITICAL" if cur <= 5 else "LOW STOCK")
            rows.append([
                str(idx),
                m.get("medicineId") or m.get("id") or "—",
                m.get("name") or "Medicine",
                m.get("category") or "—",
                m.get("rack") or "—",
                str(cur),
                str(mn),
                str(deficit),
                format_currency(pp, cfg),
                status_lbl,
            ])
        return build_report_pdf(
            db=db,
            report_title="LOW STOCK & REORDER ALERT REPORT",
            report_subtitle="Threshold-Triggered Procurement Schedule",
            headers=["#", "Med ID", "Medicine Name", "Category", "Rack", "Current Stock", "Min Level", "Reorder Qty", "Unit Cost", "Severity"],
            rows=rows,
            col_weights=[22, 60, 165, 80, 48, 55, 52, 58, 65, 72],
            alignments=["C", "L", "L", "L", "C", "C", "C", "C", "R", "C"],
            kpis=[
                ("Items Below Min", str(len(low))),
                ("Out of Stock", str(sum(1 for m in low if int(m.get("totalStock") or 0) <= 0))),
                ("Suggested Reorder Units", str(total_deficit)),
                ("Est. Reorder Cost", format_currency(est_cost, cfg)),
            ],
            totals_row=["", "TOTAL", f"{len(low)} Medicines", "", "", "", "", str(total_deficit), format_currency(est_cost, cfg), ""],
            filter_summary=_filter_label(extra=f"Category: {category}" if category else ""),
            accent_color=PALETTE["amber"],
            landscape_mode=True,
        )

    # ── 4. Expiry Report ────────────────────────────────────────────────────
    if key == "expiry_report":
        med_map = {str(m.get("medicineId") or m.get("id") or m.get("_id")): m for m in tables.get("medicines", [])}
        today = datetime.now().date()
        exp_rows = []
        expired_cnt = 0
        critical_cnt = 0
        total_at_risk_val = 0.0
        for b in tables.get("medicine_batches", []):
            qty = int(b.get("quantity") or 0)
            if qty <= 0:
                continue
            exp_raw = str(b.get("expiryDate") or "")[:10]
            try:
                exp_dt = datetime.strptime(exp_raw, "%Y-%m-%d").date()
                d_left = (exp_dt - today).days
            except Exception:
                d_left = 9999
            if d_left > days:
                continue
            m = med_map.get(str(b.get("medicineId")), {})
            cost_val = qty * parse_money(b.get("purchasePrice") or m.get("purchasePrice"))
            total_at_risk_val += cost_val
            if d_left < 0:
                expired_cnt += 1
                sev = f"EXPIRED ({abs(d_left)}d ago)"
            elif d_left <= 30:
                critical_cnt += 1
                sev = f"CRITICAL ({d_left}d)"
            else:
                sev = f"WARNING ({d_left}d)"
            exp_rows.append((d_left, [
                m.get("name") or b.get("medicineName") or b.get("medicineId") or "Medicine",
                b.get("batchNumber") or "—",
                format_date(exp_raw, cfg),
                sev,
                str(qty),
                format_currency(parse_money(b.get("mrp")), cfg),
                format_currency(cost_val, cfg),
            ]))
        exp_rows.sort(key=lambda x: x[0])
        rows = [[str(i)] + r[1] for i, r in enumerate(exp_rows, 1)]
        return build_report_pdf(
            db=db,
            report_title=f"EXPIRY SURVEILLANCE REPORT ({days}-DAY HORIZON)",
            report_subtitle="Batch Aging & Expiry Risk Audit",
            headers=["#", "Medicine Name", "Batch No.", "Expiry Date", "Risk Status", "Qty", "MRP", "Cost Value at Risk"],
            rows=rows,
            col_weights=[24, 185, 85, 78, 95, 48, 72, 95],
            alignments=["C", "L", "L", "C", "C", "C", "R", "R"],
            kpis=[
                ("Flagged Batches", str(len(rows))),
                ("Already Expired", str(expired_cnt)),
                ("Critical (<=30d)", str(critical_cnt)),
                ("Value at Risk", format_currency(total_at_risk_val, cfg)),
            ],
            totals_row=["", "TOTAL", "", "", f"{len(rows)} Batches", "", "", format_currency(total_at_risk_val, cfg)],
            filter_summary=f"Horizon <= {days} days",
            accent_color=PALETTE["crimson"],
            landscape_mode=True,
        )

    # ── 5. Stock & Valuation / Batch-wise Stock Report ──────────────────────
    if key in ("stock_report", "batch_wise_stock_report"):
        med_map = {str(m.get("medicineId") or m.get("id") or m.get("_id")): m for m in tables.get("medicines", [])}
        batches = [b for b in tables.get("medicine_batches", []) if int(b.get("quantity") or 0) > 0]
        rows = []
        tot_units = 0
        tot_cost = 0.0
        tot_retail = 0.0
        for idx, b in enumerate(batches, 1):
            m = med_map.get(str(b.get("medicineId")), {})
            if category and str(m.get("category") or "").lower() != category.lower():
                continue
            qty = int(b.get("quantity") or 0)
            pp = parse_money(b.get("purchasePrice") or m.get("purchasePrice"))
            sp = parse_money(b.get("sellingPrice") or b.get("mrp") or m.get("sellingPrice"))
            mrp = parse_money(b.get("mrp") or sp)
            c_val = round(qty * pp, 2)
            r_val = round(qty * sp, 2)
            tot_units += qty
            tot_cost += c_val
            tot_retail += r_val
            rows.append([
                str(idx),
                m.get("name") or b.get("medicineName") or b.get("medicineId") or "Medicine",
                b.get("batchNumber") or "—",
                m.get("rack") or b.get("rackLocation") or "—",
                format_date(b.get("expiryDate"), cfg),
                str(qty),
                format_currency(pp, cfg),
                format_currency(mrp, cfg),
                format_currency(c_val, cfg),
                format_currency(r_val, cfg),
            ])
        is_bw = key == "batch_wise_stock_report"
        return build_report_pdf(
            db=db,
            report_title="BATCH-WISE STOCK REPORT" if is_bw else "STOCK VALUATION & INVENTORY REPORT",
            report_subtitle="Active Batch Shelf, Cost & Retail Realization Analysis",
            headers=["#", "Medicine Name", "Batch No.", "Rack", "Expiry", "Qty", "Cost/Unit", "MRP", "Cost Value", "Retail Value"],
            rows=rows,
            col_weights=[22, 165, 72, 48, 65, 45, 62, 62, 76, 78],
            alignments=["C", "L", "L", "C", "C", "C", "R", "R", "R", "R"],
            kpis=[
                ("Active Batches", str(len(rows))),
                ("Total Stock Units", f"{tot_units:,}"),
                ("Total Cost Value", format_currency(tot_cost, cfg)),
                ("Total Retail Value", format_currency(tot_retail, cfg)),
            ],
            totals_row=["", "TOTAL", "", "", "", f"{tot_units:,}", "", "", format_currency(tot_cost, cfg), format_currency(tot_retail, cfg)],
            filter_summary=_filter_label(extra=f"Category: {category}" if category else ""),
            accent_color=PALETTE["emerald"] if not is_bw else PALETTE["blue"],
            landscape_mode=True,
        )

    # ── 6. Medicine Movement Report ─────────────────────────────────────────
    if key == "medicine_movement_report":
        ledger_entries = list(tables.get("inventory_ledger", []))
        med_map = {str(m.get("medicineId") or m.get("id") or m.get("_id")): m.get("name") for m in tables.get("medicines", [])}
        events = []
        if ledger_entries:
            for e in ledger_entries:
                dt = str(e.get("createdAt") or e.get("timestamp") or e.get("date") or "")
                if not _in_date_range(dt, start_date, end_date):
                    continue
                events.append((dt, [
                    format_date(dt, cfg, include_time=True),
                    e.get("medicineName") or med_map.get(str(e.get("medicineId")), e.get("medicineId") or "Medicine"),
                    e.get("batchNumber") or "—",
                    e.get("transactionType") or e.get("type") or "ADJUSTMENT",
                    e.get("referenceNumber") or e.get("referenceId") or "—",
                    str(e.get("quantityChange") if e.get("quantityChange") is not None else e.get("change") or 0),
                    str(e.get("balanceAfter") if e.get("balanceAfter") is not None else "—"),
                ]))
        else:
            # Reconstruct accurate movement audit trail from sales, purchases, and returns
            for p in tables.get("purchases", []):
                dt = str(p.get("purchaseDate") or p.get("createdAt") or "")
                if not _in_date_range(dt, start_date, end_date):
                    continue
                for it in p.get("items", []):
                    q = int(it.get("quantity") or 0) + int(it.get("freeQuantity") or 0)
                    events.append((dt, [
                        format_date(dt, cfg),
                        it.get("medicineName") or "Medicine",
                        it.get("batchNumber") or "—",
                        "PURCHASE (+)",
                        p.get("purchaseInvoiceNumber") or "—",
                        f"+{q}",
                        "—",
                    ]))
            for s in _active_sales(db, start_date, end_date):
                dt = str(s.get("saleDate") or s.get("createdAt") or "")
                for it in s.get("items", []):
                    q = int(it.get("quantity") or 0)
                    events.append((dt, [
                        format_date(dt, cfg),
                        it.get("medicineName") or "Medicine",
                        it.get("batchNumber") or "—",
                        "SALE (-)",
                        s.get("invoiceNumber") or "—",
                        f"-{q}",
                        "—",
                    ]))
            for r in tables.get("returns", []):
                dt = str(r.get("returnDate") or r.get("createdAt") or "")
                if not _in_date_range(dt, start_date, end_date):
                    continue
                for it in r.get("items", []):
                    q = int(it.get("returnQuantity") or it.get("quantity") or 0)
                    events.append((dt, [
                        format_date(dt, cfg),
                        it.get("medicineName") or "Medicine",
                        it.get("batchNumber") or "—",
                        "SALES RETURN (+)",
                        r.get("returnNumber") or "—",
                        f"+{q}",
                        "—",
                    ]))
            for pr in tables.get("purchase_returns", []):
                dt = str(pr.get("returnDate") or pr.get("createdAt") or "")
                if not _in_date_range(dt, start_date, end_date):
                    continue
                for it in pr.get("items", []):
                    q = int(it.get("returnQuantity") or it.get("quantity") or 0)
                    events.append((dt, [
                        format_date(dt, cfg),
                        it.get("medicineName") or "Medicine",
                        it.get("batchNumber") or "—",
                        "SUPPLIER RETURN (-)",
                        pr.get("returnNumber") or "—",
                        f"-{q}",
                        "—",
                    ]))
        events.sort(key=lambda x: x[0], reverse=True)
        rows = [[str(i)] + ev[1] for i, ev in enumerate(events, 1)]
        return build_report_pdf(
            db=db,
            report_title="MEDICINE MOVEMENT AUDIT REPORT",
            report_subtitle="Chronological Inward / Outward Stock Ledger",
            headers=["#", "Date", "Medicine Name", "Batch", "Movement Type", "Reference #", "Qty Change", "Balance After"],
            rows=rows,
            col_weights=[24, 88, 175, 68, 95, 92, 60, 62],
            alignments=["C", "C", "L", "L", "C", "L", "C", "C"],
            kpis=[
                ("Total Movements", str(len(rows))),
                ("Date Scope", _filter_label(start_date, end_date)),
            ],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["navy"],
            landscape_mode=True,
        )

    # ── 7. Supplier Reports ─────────────────────────────────────────────────
    if key in ("supplier_report", "supplier_dues_report", "supplier_inactive_report"):
        from backend.database_adapter import supplier_to_dict
        from python_app.core.models import Supplier
        from python_app.core.supplier_management import SupplierManagementEngine
        sups = [supplier_to_dict(Supplier.from_dict(s)) for s in tables.get("suppliers", [])]
        title = "SUPPLIER & DISTRIBUTOR REPORT"
        if key == "supplier_dues_report":
            sups = [s for s in sups if parse_money(s.get("outstandingBalance")) > 0]
            title = "SUPPLIER OUTSTANDING PAYABLES REPORT"
        elif key == "supplier_inactive_report":
            sups = [s for s in sups if str(s.get("status") or "").upper() == "INACTIVE"]
            title = "INACTIVE & DORMANT SUPPLIERS REPORT"
        return SupplierManagementEngine.export_pdf(sups, report_title=title)

    # ── 8. Purchase Reports (Purchase, Summary, Overdue, ITC) ───────────────
    if key in ("purchase_report", "purchase_summary_report", "purchase_overdue_report", "purchase_itc_report"):
        from backend.database_adapter import purchase_to_dict
        from python_app.core.models import Purchase
        from python_app.core.purchase_management import PurchaseManagementEngine
        purs = [purchase_to_dict(Purchase.from_dict(p)) for p in tables.get("purchases", [])]
        purs = [p for p in purs if _in_date_range(p.get("purchaseDate") or p.get("createdAt"), start_date, end_date)]
        if key == "purchase_summary_report":
            by_sup: Dict[str, Dict[str, Any]] = {}
            for p in purs:
                sk = p.get("supplierName") or p.get("supplierId") or "Unknown Supplier"
                cur = by_sup.setdefault(sk, {"bills": 0, "taxable": 0.0, "tax": 0.0, "total": 0.0, "paid": 0.0, "due": 0.0})
                cur["bills"] += 1
                cur["taxable"] += parse_money(p.get("taxableAmount"))
                cur["tax"] += parse_money(p.get("taxAmount"))
                cur["total"] += parse_money(p.get("totalAmount"))
                cur["paid"] += parse_money(p.get("paidAmount"))
                cur["due"] += parse_money(p.get("outstandingAmount"))
            rows = []
            for idx, (sname, agg) in enumerate(sorted(by_sup.items(), key=lambda x: x[1]["total"], reverse=True), 1):
                rows.append([
                    str(idx), sname, str(agg["bills"]),
                    format_currency(agg["taxable"], cfg), format_currency(agg["tax"], cfg),
                    format_currency(agg["total"], cfg), format_currency(agg["paid"], cfg),
                    format_currency(agg["due"], cfg),
                ])
            tot_b = sum(v["bills"] for v in by_sup.values())
            tot_txb = sum(v["taxable"] for v in by_sup.values())
            tot_tx = sum(v["tax"] for v in by_sup.values())
            tot_all = sum(v["total"] for v in by_sup.values())
            tot_pd = sum(v["paid"] for v in by_sup.values())
            tot_du = sum(v["due"] for v in by_sup.values())
            return build_report_pdf(
                db=db,
                report_title="PURCHASE SUMMARY BY SUPPLIER REPORT",
                report_subtitle="Vendor-Wise Procurement & GST Input Summary",
                headers=["#", "Supplier / Distributor", "Bills", "Taxable", "GST Input", "Total Purchased", "Paid", "Outstanding Due"],
                rows=rows,
                col_weights=[24, 195, 48, 82, 76, 92, 85, 88],
                alignments=["C", "L", "C", "R", "R", "R", "R", "R"],
                kpis=[
                    ("Suppliers", str(len(by_sup))),
                    ("Total Bills", str(tot_b)),
                    ("Total Purchases", format_currency(tot_all, cfg)),
                    ("Pending Payable", format_currency(tot_du, cfg)),
                ],
                totals_row=["", "GRAND TOTAL", str(tot_b), format_currency(tot_txb, cfg), format_currency(tot_tx, cfg), format_currency(tot_all, cfg), format_currency(tot_pd, cfg), format_currency(tot_du, cfg)],
                filter_summary=_filter_label(start_date, end_date),
                accent_color=PALETTE["navy"],
                landscape_mode=True,
            )
        if key == "purchase_overdue_report":
            purs = [p for p in purs if parse_money(p.get("outstandingAmount")) > 0]
            return PurchaseManagementEngine.export_pdf(purs, report_title="OVERDUE ACCOUNTS PAYABLE SCHEDULE", db=db)
        if key == "purchase_itc_report":
            return PurchaseManagementEngine.export_pdf(purs, report_title="GST INPUT TAX CREDIT (ITC) PURCHASE REPORT", db=db)
        return PurchaseManagementEngine.export_pdf(purs, report_title="OFFICIAL PURCHASE REPORT", db=db)

    # ── 9. Sales Report (+ Walk-in, Patient-wise, Cancelled) ────────────────
    if key in ("sales_report", "walk_in_sales_report", "cancelled_bills_report"):
        if key == "cancelled_bills_report":
            sales = [
                s for s in tables.get("sales", [])
                if str(s.get("status") or "").upper() in ("CANCELLED", "REVERTED")
                and _in_date_range(s.get("saleDate") or s.get("createdAt"), start_date, end_date)
            ]
            r_title = "CANCELLED & VOIDED BILLS REPORT"
            accent = PALETTE["crimson"]
        else:
            sales = _active_sales(db, start_date, end_date)
            if key == "walk_in_sales_report":
                sales = [s for s in sales if not s.get("customerId") or str(s.get("patientType") or "").upper() == "WALK_IN"]
                r_title = "WALK-IN / COUNTER SALES REPORT"
            else:
                r_title = "SALES INVOICE & REVENUE REPORT"
            accent = PALETTE["primary"]

        tot_sub = sum(parse_money(s.get("subtotal")) for s in sales)
        tot_disc = sum(parse_money(s.get("totalDiscount")) for s in sales)
        tot_tax = sum(parse_money(s.get("totalTax")) for s in sales)
        tot_grand = sum(parse_money(s.get("grandTotal")) for s in sales)
        tot_paid = sum(parse_money(s.get("paidAmount")) for s in sales)
        tot_due = sum(parse_money(s.get("outstandingAmount")) for s in sales)

        rows = []
        for idx, s in enumerate(sales, 1):
            rows.append([
                str(idx),
                s.get("invoiceNumber") or s.get("id") or "—",
                format_date(s.get("saleDate") or s.get("createdAt"), cfg),
                s.get("customerName") or "Walk-in",
                s.get("paymentMode") or "CASH",
                format_currency(parse_money(s.get("subtotal")), cfg),
                format_currency(parse_money(s.get("totalDiscount")), cfg),
                format_currency(parse_money(s.get("totalTax")), cfg),
                format_currency(parse_money(s.get("grandTotal")), cfg),
                format_currency(parse_money(s.get("paidAmount")), cfg),
                format_currency(parse_money(s.get("outstandingAmount")), cfg),
            ])
        return build_report_pdf(
            db=db,
            report_title=r_title,
            report_subtitle="Chronological Billing Transaction Register",
            headers=["#", "Invoice #", "Date", "Patient / Customer", "Mode", "Subtotal", "Discount", "GST Tax", "Grand Total", "Paid", "Due"],
            rows=rows,
            col_weights=[22, 74, 62, 130, 52, 68, 58, 58, 72, 68, 62],
            alignments=["C", "L", "C", "L", "C", "R", "R", "R", "R", "R", "R"],
            kpis=[
                ("Total Bills", str(len(sales))),
                ("Gross Sales", format_currency(tot_grand, cfg)),
                ("Total Collected", format_currency(tot_paid, cfg)),
                ("Pending Receivables", format_currency(tot_due, cfg)),
            ],
            totals_row=["", "TOTAL", "", f"{len(sales)} Bills", "", format_currency(tot_sub, cfg), format_currency(tot_disc, cfg), format_currency(tot_tax, cfg), format_currency(tot_grand, cfg), format_currency(tot_paid, cfg), format_currency(tot_due, cfg)],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=accent,
            landscape_mode=True,
        )

    # ── 10. Daily / Weekly / Monthly Sales Reports ──────────────────────────
    if key in ("daily_sales_report", "weekly_sales_report", "monthly_sales_report"):
        sales = _active_sales(db, start_date, end_date)
        buckets: Dict[str, Dict[str, Any]] = {}
        for s in sales:
            raw_dt = str(s.get("saleDate") or s.get("createdAt") or "")[:10]
            if not raw_dt:
                continue
            if key == "monthly_sales_report":
                b_key = raw_dt[:7]
            elif key == "weekly_sales_report":
                try:
                    dt_obj = datetime.strptime(raw_dt, "%Y-%m-%d")
                    iso_y, iso_w, _ = dt_obj.isocalendar()
                    b_key = f"{iso_y}-W{iso_w:02d}"
                except Exception:
                    b_key = raw_dt[:7]
            else:
                b_key = raw_dt
            cur = buckets.setdefault(b_key, {"bills": 0, "sub": 0.0, "disc": 0.0, "tax": 0.0, "grand": 0.0, "paid": 0.0, "due": 0.0})
            cur["bills"] += 1
            cur["sub"] += parse_money(s.get("subtotal"))
            cur["disc"] += parse_money(s.get("totalDiscount"))
            cur["tax"] += parse_money(s.get("totalTax"))
            cur["grand"] += parse_money(s.get("grandTotal"))
            cur["paid"] += parse_money(s.get("paidAmount"))
            cur["due"] += parse_money(s.get("outstandingAmount"))

        rows = []
        for idx, (period, agg) in enumerate(sorted(buckets.items(), reverse=True), 1):
            label = format_date(period, cfg) if key == "daily_sales_report" else period
            avg_tkt = agg["grand"] / max(1, agg["bills"])
            rows.append([
                str(idx), label, str(agg["bills"]),
                format_currency(agg["sub"], cfg), format_currency(agg["disc"], cfg),
                format_currency(agg["tax"], cfg), format_currency(agg["grand"], cfg),
                format_currency(agg["paid"], cfg), format_currency(agg["due"], cfg),
                format_currency(avg_tkt, cfg),
            ])
        tot_b = sum(v["bills"] for v in buckets.values())
        tot_g = sum(v["grand"] for v in buckets.values())
        tot_p = sum(v["paid"] for v in buckets.values())
        tot_d = sum(v["due"] for v in buckets.values())
        title_map = {
            "daily_sales_report": "DAILY SALES SUMMARY REPORT",
            "weekly_sales_report": "WEEKLY SALES SUMMARY REPORT",
            "monthly_sales_report": "MONTHLY SALES REVENUE REPORT",
        }
        return build_report_pdf(
            db=db,
            report_title=title_map[key],
            report_subtitle="Periodic Turnover & Realized Collections Breakdown",
            headers=["#", "Period", "Invoices", "Subtotal", "Discount", "GST Tax", "Net Turnover", "Collected", "Balance Due", "Avg Bill"],
            rows=rows,
            col_weights=[24, 92, 52, 72, 65, 65, 80, 76, 70, 68],
            alignments=["C", "L", "C", "R", "R", "R", "R", "R", "R", "R"],
            kpis=[
                ("Periods", str(len(buckets))),
                ("Total Bills", str(tot_b)),
                ("Total Turnover", format_currency(tot_g, cfg)),
                ("Total Collected", format_currency(tot_p, cfg)),
            ],
            totals_row=["", "TOTAL", str(tot_b), format_currency(sum(v["sub"] for v in buckets.values()), cfg), format_currency(sum(v["disc"] for v in buckets.values()), cfg), format_currency(sum(v["tax"] for v in buckets.values()), cfg), format_currency(tot_g, cfg), format_currency(tot_p, cfg), format_currency(tot_d, cfg), format_currency(tot_g / max(1, tot_b), cfg)],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["primary"],
            landscape_mode=True,
        )

    # ── 11. Payment Report ──────────────────────────────────────────────────
    if key == "payment_report":
        sales = _active_sales(db, start_date, end_date)
        cust_pays = [p for p in tables.get("customer_payments", []) if _in_date_range(p.get("paymentDate") or p.get("createdAt"), start_date, end_date)]
        sup_pays = [p for p in tables.get("supplier_payments", []) if _in_date_range(p.get("paymentDate") or p.get("createdAt"), start_date, end_date)]

        mode_totals: Dict[str, float] = defaultdict(float)
        rows = []
        tot_in = 0.0
        tot_out = 0.0

        for s in sales:
            paid = parse_money(s.get("paidAmount"))
            if paid <= 0:
                continue
            pm = str(s.get("paymentMode") or "CASH").upper()
            mode_totals[pm] += paid
            tot_in += paid
            rows.append([
                format_date(s.get("saleDate") or s.get("createdAt"), cfg),
                "SALE RECEIPT",
                s.get("invoiceNumber") or "—",
                s.get("customerName") or "Walk-in",
                pm,
                s.get("paymentStatus") or "PAID",
                format_currency(paid, cfg),
                "—",
            ])
        for p in cust_pays:
            amt = parse_money(p.get("amount"))
            pm = str(p.get("paymentMode") or "CASH").upper()
            mode_totals[pm] += amt
            tot_in += amt
            rows.append([
                format_date(p.get("paymentDate") or p.get("createdAt"), cfg),
                "PATIENT PAYMENT",
                p.get("paymentId") or p.get("id") or "—",
                p.get("customerName") or "Patient",
                pm,
                p.get("referenceNumber") or "ON-ACCOUNT",
                format_currency(amt, cfg),
                "—",
            ])
        for sp in sup_pays:
            amt = parse_money(sp.get("amount"))
            pm = str(sp.get("paymentMode") or "BANK").upper()
            tot_out += amt
            rows.append([
                format_date(sp.get("paymentDate") or sp.get("createdAt"), cfg),
                "SUPPLIER PAYOUT",
                sp.get("id") or sp.get("paymentId") or "—",
                sp.get("supplierName") or "Supplier",
                pm,
                sp.get("purchaseInvoiceNumber") or sp.get("referenceNumber") or "—",
                "—",
                format_currency(amt, cfg),
            ])

        numbered_rows = [[str(i)] + r for i, r in enumerate(rows, 1)]
        mode_kpis = [("Total Receipts (In)", format_currency(tot_in, cfg)), ("Supplier Payouts (Out)", format_currency(tot_out, cfg))]
        for m_name, m_val in sorted(mode_totals.items(), key=lambda x: x[1], reverse=True)[:2]:
            mode_kpis.append((f"{m_name} Collection", format_currency(m_val, cfg)))

        return build_report_pdf(
            db=db,
            report_title="PAYMENT & TENDER COLLECTION REPORT",
            report_subtitle="Cash, UPI, Card & Supplier Payout Reconciliation",
            headers=["#", "Date", "Transaction Type", "Voucher / Inv #", "Party Name", "Method", "Reference", "Received (+)", "Paid Out (-)"],
            rows=numbered_rows,
            col_weights=[22, 65, 88, 78, 130, 62, 78, 76, 76],
            alignments=["C", "C", "C", "L", "L", "C", "L", "R", "R"],
            kpis=mode_kpis,
            totals_row=["", "TOTAL", "", "", f"{len(numbered_rows)} Transactions", "", "", format_currency(tot_in, cfg), format_currency(tot_out, cfg)],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["emerald"],
            landscape_mode=True,
        )

    # ── 12. Outstanding Payment Report ──────────────────────────────────────
    if key == "outstanding_payment_report":
        sales = _active_sales(db, start_date, end_date)
        rows = []
        tot_due = 0.0
        tot_billed = 0.0
        today = datetime.now().date()
        for s in sales:
            grand = parse_money(s.get("grandTotal"))
            paid = parse_money(s.get("paidAmount"))
            due = parse_money(s.get("outstandingAmount")) or max(0.0, round(grand - paid, 2))
            if due <= 0.01:
                continue
            dt_str = str(s.get("saleDate") or s.get("createdAt") or "")[:10]
            try:
                age_d = max(0, (today - datetime.strptime(dt_str, "%Y-%m-%d").date()).days)
            except Exception:
                age_d = 0
            tot_due += due
            tot_billed += grand
            rows.append([
                s.get("invoiceNumber") or "—",
                format_date(dt_str, cfg),
                s.get("customerName") or "Walk-in",
                s.get("customerPhone") or "—",
                f"{age_d}d",
                format_currency(grand, cfg),
                format_currency(paid, cfg),
                format_currency(due, cfg),
            ])
        numbered = [[str(i)] + r for i, r in enumerate(rows, 1)]
        return build_report_pdf(
            db=db,
            report_title="OUTSTANDING PAYMENT & RECEIVABLES REPORT",
            report_subtitle="Unpaid / Partially Paid Credit Bills Aging Schedule",
            headers=["#", "Invoice #", "Bill Date", "Patient / Customer", "Phone", "Age", "Bill Amount", "Paid", "Balance Due"],
            rows=numbered,
            col_weights=[24, 82, 68, 145, 82, 42, 78, 74, 82],
            alignments=["C", "L", "C", "L", "L", "C", "R", "R", "R"],
            kpis=[
                ("Unpaid Bills", str(len(numbered))),
                ("Total Billed", format_currency(tot_billed, cfg)),
                ("Total Receivable Due", format_currency(tot_due, cfg)),
            ],
            totals_row=["", "TOTAL", "", f"{len(numbered)} Open Invoices", "", "", format_currency(tot_billed, cfg), format_currency(max(0.0, tot_billed - tot_due), cfg), format_currency(tot_due, cfg)],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["amber"],
            landscape_mode=True,
        )

    # ── 13. Sales Return Report ─────────────────────────────────────────────
    if key == "sales_return_report":
        rets = [
            r for r in tables.get("returns", [])
            if _in_date_range(r.get("returnDate") or r.get("createdAt"), start_date, end_date)
        ]
        tot_sub = 0.0
        tot_tax = 0.0
        tot_ref = 0.0
        rows = []
        for idx, r in enumerate(rets, 1):
            amt = parse_money(r.get("totalReturnAmount") if r.get("totalReturnAmount") is not None else r.get("returnAmount"))
            tx = parse_money(r.get("taxAmount"))
            sb = parse_money(r.get("subtotal")) or round(max(0.0, amt - tx), 2)
            tot_sub += sb
            tot_tax += tx
            tot_ref += amt
            rows.append([
                str(idx),
                r.get("returnNumber") or r.get("id") or "—",
                format_date(r.get("returnDate") or r.get("createdAt"), cfg),
                r.get("originalInvoiceNumber") or "NON-INVOICE",
                r.get("customerName") or "Walk-in",
                r.get("refundMethod") or "CASH",
                r.get("returnReason") or "Customer Return",
                format_currency(sb, cfg),
                format_currency(tx, cfg),
                format_currency(amt, cfg),
                r.get("status") or "COMPLETED",
            ])
        return build_report_pdf(
            db=db,
            report_title="PATIENT SALES RETURN REPORT",
            report_subtitle="Credit Notes, Refunds & Restock Register",
            headers=["#", "Return #", "Date", "Original Bill #", "Patient Name", "Refund Mode", "Reason", "Subtotal", "GST Adj", "Refund Amt", "Status"],
            rows=rows,
            col_weights=[22, 74, 60, 74, 115, 58, 95, 62, 54, 68, 56],
            alignments=["C", "L", "C", "L", "L", "C", "L", "R", "R", "R", "C"],
            kpis=[
                ("Total Returns", str(len(rets))),
                ("Total Tax Adjusted", format_currency(tot_tax, cfg)),
                ("Total Refunded", format_currency(tot_ref, cfg)),
            ],
            totals_row=["", "TOTAL", "", "", f"{len(rets)} Vouchers", "", "", format_currency(tot_sub, cfg), format_currency(tot_tax, cfg), format_currency(tot_ref, cfg), ""],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["violet"],
            landscape_mode=True,
        )

    # ── 14. Supplier Return Report ──────────────────────────────────────────
    if key == "supplier_return_report":
        rets = [
            r for r in tables.get("purchase_returns", [])
            if _in_date_range(r.get("returnDate") or r.get("createdAt"), start_date, end_date)
        ]
        tot_tax = 0.0
        tot_deb = 0.0
        rows = []
        for idx, r in enumerate(rets, 1):
            amt = parse_money(r.get("totalReturnAmount") if r.get("totalReturnAmount") is not None else r.get("returnAmount"))
            tx = parse_money(r.get("taxAmount"))
            tot_tax += tx
            tot_deb += amt
            rows.append([
                str(idx),
                r.get("returnNumber") or r.get("id") or "—",
                format_date(r.get("returnDate") or r.get("createdAt"), cfg),
                r.get("purchaseInvoiceNumber") or "—",
                r.get("supplierName") or "Supplier",
                r.get("creditNoteNumber") or "—",
                r.get("settlementMethod") or "CREDIT_NOTE",
                r.get("returnReason") or "—",
                format_currency(tx, cfg),
                format_currency(amt, cfg),
                r.get("status") or "COMPLETED",
            ])
        return build_report_pdf(
            db=db,
            report_title="SUPPLIER RETURN & DEBIT NOTE REPORT",
            report_subtitle="Vendor Debit Notes & Stock Recall Register",
            headers=["#", "Debit Note #", "Date", "Purchase GRN #", "Supplier", "Credit Note #", "Settlement", "Reason", "GST Reversed", "Debit Amt", "Status"],
            rows=rows,
            col_weights=[22, 72, 60, 74, 120, 68, 66, 85, 58, 68, 55],
            alignments=["C", "L", "C", "L", "L", "L", "C", "L", "R", "R", "C"],
            kpis=[
                ("Total Debit Notes", str(len(rets))),
                ("GST Reversed", format_currency(tot_tax, cfg)),
                ("Total Vendor Debit", format_currency(tot_deb, cfg)),
            ],
            totals_row=["", "TOTAL", "", "", f"{len(rets)} Debit Notes", "", "", "", format_currency(tot_tax, cfg), format_currency(tot_deb, cfg), ""],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["crimson"],
            landscape_mode=True,
        )

    # ── 15. Profit & Loss Report ────────────────────────────────────────────
    if key == "profit_and_loss_report":
        sales = _active_sales(db, start_date, end_date)
        sales_rets = [r for r in tables.get("returns", []) if _in_date_range(r.get("returnDate") or r.get("createdAt"), start_date, end_date) and str(r.get("status") or "").upper() != "CANCELLED"]
        purs = [p for p in tables.get("purchases", []) if _in_date_range(p.get("purchaseDate") or p.get("createdAt"), start_date, end_date) and str(p.get("status") or "").upper() != "CANCELLED"]
        cost_map = _medicine_cost_map(db)

        gross_sales = 0.0
        sales_tax = 0.0
        sales_disc = 0.0
        cogs_total = 0.0
        monthly_pnl: Dict[str, Dict[str, float]] = {}

        for s in sales:
            m_key = str(s.get("saleDate") or s.get("createdAt") or "")[:7] or "Unknown"
            bucket = monthly_pnl.setdefault(m_key, {"sales": 0.0, "tax": 0.0, "cogs": 0.0, "returns": 0.0})
            gt = parse_money(s.get("grandTotal"))
            tx = parse_money(s.get("totalTax"))
            ds = parse_money(s.get("totalDiscount"))
            gross_sales += gt
            sales_tax += tx
            sales_disc += ds
            bucket["sales"] += gt
            bucket["tax"] += tx
            for it in s.get("items", []):
                q = float(it.get("quantity") or 0)
                unit_cost = parse_money(it.get("purchasePrice")) or cost_map.get(str(it.get("medicineId") or ""), 0.0) or cost_map.get(str(it.get("medicineName") or "").lower(), 0.0)
                if unit_cost <= 0:
                    # Fallback conservative estimate if batch lacks cost
                    unit_cost = parse_money(it.get("unitPrice")) * 0.72
                line_cogs = q * unit_cost
                cogs_total += line_cogs
                bucket["cogs"] += line_cogs

        returns_total = 0.0
        for r in sales_rets:
            m_key = str(r.get("returnDate") or r.get("createdAt") or "")[:7] or "Unknown"
            amt = parse_money(r.get("totalReturnAmount") if r.get("totalReturnAmount") is not None else r.get("returnAmount"))
            returns_total += amt
            monthly_pnl.setdefault(m_key, {"sales": 0.0, "tax": 0.0, "cogs": 0.0, "returns": 0.0})["returns"] += amt

        net_revenue = max(0.0, gross_sales - returns_total - sales_tax)
        gross_profit = net_revenue - cogs_total
        margin_pct = (gross_profit / net_revenue * 100.0) if net_revenue > 0 else 0.0
        pur_total = sum(parse_money(p.get("totalAmount")) for p in purs)

        rows = []
        for idx, (m_key, agg) in enumerate(sorted(monthly_pnl.items(), reverse=True), 1):
            net_m = max(0.0, agg["sales"] - agg["returns"] - agg["tax"])
            prof_m = net_m - agg["cogs"]
            mp_m = (prof_m / net_m * 100.0) if net_m > 0 else 0.0
            rows.append([
                str(idx),
                m_key,
                format_currency(agg["sales"], cfg),
                format_currency(agg["returns"], cfg),
                format_currency(agg["tax"], cfg),
                format_currency(net_m, cfg),
                format_currency(agg["cogs"], cfg),
                format_currency(prof_m, cfg),
                f"{mp_m:.1f}%",
            ])

        return build_report_pdf(
            db=db,
            report_title="PROFIT & LOSS FINANCIAL STATEMENT",
            report_subtitle=f"Total Purchases In Period: {format_currency(pur_total, cfg)} | Total Discounts: {format_currency(sales_disc, cfg)}",
            headers=["#", "Period (YYYY-MM)", "Gross Sales", "Sales Returns", "GST Output", "Net Revenue (Ex-Tax)", "Est. COGS", "Gross Profit", "Margin %"],
            rows=rows,
            col_weights=[24, 90, 82, 74, 68, 92, 82, 82, 56],
            alignments=["C", "L", "R", "R", "R", "R", "R", "R", "R"],
            kpis=[
                ("Gross Sales", format_currency(gross_sales, cfg)),
                ("Net Revenue (Ex-Tax)", format_currency(net_revenue, cfg)),
                ("Cost of Goods Sold", format_currency(cogs_total, cfg)),
                ("Gross Profit", f"{format_currency(gross_profit, cfg)} ({margin_pct:.1f}%)"),
            ],
            totals_row=["", "TOTAL", format_currency(gross_sales, cfg), format_currency(returns_total, cfg), format_currency(sales_tax, cfg), format_currency(net_revenue, cfg), format_currency(cogs_total, cfg), format_currency(gross_profit, cfg), f"{margin_pct:.1f}%"],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["emerald"],
            landscape_mode=True,
        )

    # ── 16. GST Tax Slab Report ─────────────────────────────────────────────
    if key == "gst_tax_report":
        sales = _active_sales(db, start_date, end_date)
        slabs: Dict[str, Dict[str, float]] = {"0": {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0},
                                               "5": {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0},
                                               "12": {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0},
                                               "18": {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0}}
        for s in sales:
            for it in s.get("items", []):
                r_key = str(int(round(float(it.get("gstRate") or 0))))
                if r_key not in slabs:
                    slabs[r_key] = {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0}
                amt = parse_money(it.get("totalAmount"))
                rate = float(it.get("gstRate") or 0)
                txb = round(amt / (1 + rate / 100.0), 2) if rate > 0 else amt
                tx = round(amt - txb, 2)
                slabs[r_key]["taxable"] += txb
                slabs[r_key]["cgst"] += tx / 2.0
                slabs[r_key]["sgst"] += tx / 2.0
                slabs[r_key]["total"] += tx
        rows = []
        for rate_k, agg in sorted(slabs.items(), key=lambda x: int(x[0]) if x[0].isdigit() else 99):
            rows.append([
                f"{rate_k}% GST Slab",
                format_currency(agg["taxable"], cfg),
                format_currency(agg["cgst"], cfg),
                format_currency(agg["sgst"], cfg),
                format_currency(agg["igst"], cfg),
                format_currency(agg["total"], cfg),
            ])
        tot_txb = sum(v["taxable"] for v in slabs.values())
        tot_cg = sum(v["cgst"] for v in slabs.values())
        tot_sg = sum(v["sgst"] for v in slabs.values())
        tot_ig = sum(v["igst"] for v in slabs.values())
        tot_all = sum(v["total"] for v in slabs.values())
        return build_report_pdf(
            db=db,
            report_title="GST & TAX SUMMARY REPORT (GSTR-1 READY)",
            report_subtitle="Tariff Slab-Wise Tax Output Breakdown",
            headers=["GST Tariff Slab", "Taxable Value", "CGST", "SGST", "IGST", "Total GST Tax"],
            rows=rows,
            col_weights=[130, 110, 95, 95, 95, 110],
            alignments=["L", "R", "R", "R", "R", "R"],
            kpis=[
                ("Invoices Analyzed", str(len(sales))),
                ("Taxable Sales", format_currency(tot_txb, cfg)),
                ("Total Output GST", format_currency(tot_all, cfg)),
            ],
            totals_row=["TOTAL", format_currency(tot_txb, cfg), format_currency(tot_cg, cfg), format_currency(tot_sg, cfg), format_currency(tot_ig, cfg), format_currency(tot_all, cfg)],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["emerald"],
            landscape_mode=False,
        )

    # ── 17. Medicine-wise / Top Velocity Sales Report ───────────────────────
    if key in ("top_velocity_report", "medicine_wise_sales_report"):
        sales = _active_sales(db, start_date, end_date)
        agg: Dict[str, Dict[str, Any]] = {}
        for s in sales:
            for it in s.get("items", []):
                m_name = it.get("medicineName") or "Medicine"
                cur = agg.setdefault(m_name, {"qty": 0, "rev": 0.0, "bills": 0})
                cur["qty"] += int(it.get("quantity") or 0)
                cur["rev"] += parse_money(it.get("totalAmount"))
                cur["bills"] += 1
        ranked = sorted(agg.items(), key=lambda x: x[1]["qty"], reverse=True)
        tot_rev = sum(v["rev"] for v in agg.values()) or 1.0
        tot_q = sum(v["qty"] for v in agg.values())
        rows = []
        for idx, (name, v) in enumerate(ranked, 1):
            rows.append([
                f"#{idx}",
                name,
                str(v["bills"]),
                str(v["qty"]),
                format_currency(v["rev"], cfg),
                f"{(v['rev'] / tot_rev * 100.0):.1f}%",
            ])
        return build_report_pdf(
            db=db,
            report_title="TOP VELOCITY MEDICINES REPORT" if key == "top_velocity_report" else "MEDICINE-WISE SALES REPORT",
            report_subtitle="Dispensed Unit Volume & Revenue Contribution",
            headers=["Rank", "Medicine Name", "Bills Count", "Units Sold", "Revenue Generated", "Share %"],
            rows=rows,
            col_weights=[45, 220, 75, 75, 110, 65],
            alignments=["C", "L", "C", "C", "R", "R"],
            kpis=[
                ("Distinct Medicines", str(len(ranked))),
                ("Total Units Sold", f"{tot_q:,}"),
                ("Total Revenue", format_currency(tot_rev if agg else 0.0, cfg)),
            ],
            totals_row=["", "TOTAL", "", f"{tot_q:,}", format_currency(tot_rev if agg else 0.0, cfg), "100.0%"],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["primary"],
            landscape_mode=False,
        )

    # ── 18. Patient-wise Sales Report ───────────────────────────────────────
    if key == "patient_wise_sales_report":
        sales = _active_sales(db, start_date, end_date)
        by_cust: Dict[str, Dict[str, Any]] = {}
        for s in sales:
            cname = s.get("customerName") or "Walk-in Customer"
            cid = s.get("customerId") or "WALK-IN"
            ckey = f"{cid}::{cname}"
            cur = by_cust.setdefault(ckey, {"id": cid, "name": cname, "phone": s.get("customerPhone") or "—", "bills": 0, "total": 0.0, "paid": 0.0, "due": 0.0})
            cur["bills"] += 1
            cur["total"] += parse_money(s.get("grandTotal"))
            cur["paid"] += parse_money(s.get("paidAmount"))
            cur["due"] += parse_money(s.get("outstandingAmount"))
        rows = []
        for idx, c in enumerate(sorted(by_cust.values(), key=lambda x: x["total"], reverse=True), 1):
            rows.append([
                str(idx), c["id"], c["name"], c["phone"], str(c["bills"]),
                format_currency(c["total"], cfg), format_currency(c["paid"], cfg), format_currency(c["due"], cfg),
            ])
        return build_report_pdf(
            db=db,
            report_title="PATIENT-WISE SALES REPORT",
            report_subtitle="Customer Billing Frequency & Value Summary",
            headers=["#", "Patient ID", "Patient Name", "Mobile", "Bills", "Total Billed", "Paid", "Due Balance"],
            rows=rows,
            col_weights=[24, 72, 165, 88, 48, 86, 82, 82],
            alignments=["C", "L", "L", "L", "C", "R", "R", "R"],
            kpis=[
                ("Unique Patients", str(len(rows))),
                ("Total Billed", format_currency(sum(v["total"] for v in by_cust.values()), cfg)),
                ("Total Due", format_currency(sum(v["due"] for v in by_cust.values()), cfg)),
            ],
            totals_row=["", "TOTAL", "", "", str(sum(v["bills"] for v in by_cust.values())), format_currency(sum(v["total"] for v in by_cust.values()), cfg), format_currency(sum(v["paid"] for v in by_cust.values()), cfg), format_currency(sum(v["due"] for v in by_cust.values()), cfg)],
            filter_summary=_filter_label(start_date, end_date),
            accent_color=PALETTE["violet"],
            landscape_mode=True,
        )

    raise ValueError(f"Unsupported report identifier: '{report_id}'")


def find_payment_record(db: Any, payment_id: str) -> Tuple[Optional[Dict[str, Any]], str, Optional[Dict[str, Any]]]:
    """
    Search customer_payments, supplier_payments, and invoice embedded payments for `payment_id`.
    Returns (payment_dict, party_type, party_info).
    """
    db.load()
    tables = db._data.get("tables", {})
    pid_clean = str(payment_id).strip()

    for p in tables.get("customer_payments", []):
        if p.get("paymentId") == pid_clean or p.get("id") == pid_clean or p.get("_id") == pid_clean:
            cust = None
            cid = p.get("customerId")
            for c in tables.get("customers", []):
                if c.get("customerId") == cid or c.get("id") == cid or c.get("_id") == cid:
                    cust = c
                    break
            return p, "customer", cust

    for sp in tables.get("supplier_payments", []):
        if sp.get("id") == pid_clean or sp.get("_id") == pid_clean or sp.get("paymentId") == pid_clean:
            sup = None
            sid = sp.get("supplierId")
            for s in tables.get("suppliers", []):
                if s.get("supplierId") == sid or s.get("id") == sid or s.get("_id") == sid:
                    sup = s
                    break
            return sp, "supplier", sup

    for s in tables.get("sales", []):
        for p in s.get("payments") or []:
            if p.get("paymentId") == pid_clean or p.get("id") == pid_clean:
                enriched = dict(p)
                enriched.setdefault("invoiceNumber", s.get("invoiceNumber"))
                enriched.setdefault("customerName", s.get("customerName") or "Walk-in Customer")
                enriched.setdefault("customerId", s.get("customerId") or "WALK-IN")
                enriched.setdefault("customerMobile", s.get("customerPhone") or "—")
                enriched.setdefault("balanceAfterPayment", parse_money(s.get("outstandingAmount")))
                return enriched, "customer", None

    return None, "customer", None
