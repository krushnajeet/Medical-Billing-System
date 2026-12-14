# -*- coding: utf-8 -*-
"""
Aarogyam Enterprise PDF Document Generators
===========================================
Upgraded, centralized transactional & ledger PDF document builders built on
`python_app.core.pdf_design_system`. Every document shares consistent typography,
Unicode font support (₹, Hindi/Marathi Devanagari), business branding/logo config,
dynamic pagination with repeating table headers, and safe totals calculations.
"""

from __future__ import annotations

import io
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from python_app.core.models import parse_money
from python_app.core.pdf_design_system import (
    PALETTE,
    amount_to_indian_words,
    build_data_table,
    build_document_header,
    build_kpi_strip,
    build_signature_block,
    build_styles,
    build_two_column_info_box,
    create_doc_template,
    format_currency,
    format_date,
    get_pdf_config,
    make_canvas_factory,
    pdf_text,
    scale_col_widths,
)


def _has_gst(cfg: Dict[str, Any], tax_amounts: List[float], item_rates: Optional[List[float]] = None) -> bool:
    total_tax = sum(abs(float(x or 0.0)) for x in tax_amounts)
    if total_tax > 0.001:
        return True
    if not cfg.get("showGstin", True) or not cfg.get("businessGstin"):
        return False
    if item_rates:
        return any(float(r or 0.0) > 0 for r in item_rates)
    return False


# ============================================================================
# 1. BILLING INVOICE PDF (A4 / LETTER / A5)
# ============================================================================
def build_invoice_pdf(
    db: Any,
    bill: Dict[str, Any],
    is_duplicate: bool = False,
) -> bytes:
    cfg = get_pdf_config(db)
    accent = PALETTE["crimson"] if is_duplicate else cfg.get("accentColor") or PALETTE["primary"]
    styles = build_styles(cfg, accent_color=accent)

    buffer = io.BytesIO()
    inv_num = str(bill.get("invoiceNumber") or bill.get("id") or "INV")
    doc, avail_w = create_doc_template(
        buffer,
        cfg,
        is_landscape=False,
        title=f"Tax Invoice {inv_num}",
        margin_x=22.0,
        top_margin=28.0,
        bottom_margin=38.0,
    )

    inv_date = format_date(bill.get("saleDate") or bill.get("createdAt"), cfg, include_time=True)
    p_mode = str(bill.get("paymentMode") or "CASH").upper()
    p_status = str(bill.get("paymentStatus") or bill.get("status") or "PAID").upper()
    status_hex = {
        "PAID": "#059669",
        "COMPLETED": "#059669",
        "PARTIAL": "#D97706",
        "UNPAID": "#DC2626",
        "CREDIT": "#DC2626",
        "CANCELLED": "#B91C1C",
    }.get(p_status, accent)

    doc_type = "DUPLICATE COPY • TAX INVOICE" if is_duplicate else "TAX INVOICE"
    reg = cfg["fontRegular"]
    bold = cfg["fontBold"]
    base = getSampleStyleSheet()["Normal"]

    hdr_title = ParagraphStyle("InvHdrTitle", parent=base, fontName=bold, fontSize=14.5, leading=18, textColor=colors.white)
    hdr_sub = ParagraphStyle("InvHdrSub", parent=base, fontName=reg, fontSize=7.6, leading=10.5, textColor=colors.HexColor("#E2E8F0"))
    hdr_r_badge = ParagraphStyle("InvHdrBadge", parent=base, fontName=bold, fontSize=9.5, leading=12, alignment=TA_RIGHT, textColor=colors.HexColor("#FDE68A" if is_duplicate else "#99F6E4"))
    hdr_r_num = ParagraphStyle("InvHdrNum", parent=base, fontName=bold, fontSize=12, leading=15, alignment=TA_RIGHT, textColor=colors.white)
    hdr_r_meta = ParagraphStyle("InvHdrMeta", parent=base, fontName=reg, fontSize=7.6, leading=10.5, alignment=TA_RIGHT, textColor=colors.HexColor("#CBD5E1"))

    # Executive Banded Letterhead
    store_left: List[Any] = [Paragraph(pdf_text(cfg["businessName"]), hdr_title)]
    if cfg.get("businessTagline"):
        store_left.append(Paragraph(pdf_text(cfg["businessTagline"]), hdr_sub))
    if cfg.get("businessAddress"):
        store_left.append(Paragraph(pdf_text(cfg["businessAddress"]), hdr_sub))

    contact_bits = []
    if cfg.get("businessPhone"):
        contact_bits.append(f"Ph: {pdf_text(cfg['businessPhone'])}")
    if cfg.get("businessEmail"):
        contact_bits.append(f"Email: {pdf_text(cfg['businessEmail'])}")
    if cfg.get("showDrugLicense", True) and cfg.get("businessDrugLicense"):
        contact_bits.append(f"D.L: {pdf_text(cfg['businessDrugLicense'])}")
    if cfg.get("showGstin", True) and cfg.get("businessGstin"):
        contact_bits.append(f"GSTIN: {pdf_text(cfg['businessGstin'])}")
    if contact_bits:
        store_left.append(Paragraph("  •  ".join(contact_bits), hdr_sub))

    inv_right: List[Any] = [
        Paragraph(pdf_text(doc_type), hdr_r_badge),
        Paragraph(f"#{pdf_text(inv_num)}", hdr_r_num),
        Paragraph(f"Date: {pdf_text(inv_date)}", hdr_r_meta),
        Paragraph(f"Mode: <b>{pdf_text(p_mode)}</b>  |  Status: <font color='{status_hex}'><b>{pdf_text(p_status)}</b></font>", hdr_r_meta),
    ]

    from python_app.core.pdf_design_system import build_logo_flowable
    logo_img = build_logo_flowable(cfg)
    right_w = min(215.0, avail_w * 0.42)
    if logo_img is not None:
        logo_w = float(cfg.get("logoMaxWidthPt") or 44) + 10.0
        hdr_cells = [[logo_img, store_left, inv_right]]
        hdr_widths = [logo_w, avail_w - logo_w - right_w, right_w]
    else:
        hdr_cells = [[store_left, inv_right]]
        hdr_widths = [avail_w - right_w, right_w]

    hdr_banner = Table(hdr_cells, colWidths=hdr_widths)
    hdr_banner.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#0F172A")),
        ("LINEBELOW", (0, 0), (-1, -1), 3.0, colors.HexColor(accent)),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ]))

    story: List[Any] = []
    if cfg.get("headerText"):
        top_note = Table([[Paragraph(f"<b>{pdf_text(cfg['headerText'])}</b>", styles["td_c"])]], colWidths=[avail_w])
        top_note.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(PALETTE["surface_alt"])),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
        ]))
        story.append(top_note)
        story.append(Spacer(1, 3))

    story.append(hdr_banner)
    story.append(Spacer(1, 8))

    # Patient & Doctor Metadata Cards
    c_name = bill.get("customerName") or bill.get("patientName") or "Walk-in Customer"
    c_id = bill.get("customerId") or bill.get("patientId") or "WALK-IN"
    c_phone = bill.get("customerPhone") or bill.get("patientPhone") or "—"
    c_addr = bill.get("patientAddress") or bill.get("customerAddress") or "—"
    doc_name = bill.get("doctorName") or ""
    doc_reg = bill.get("doctorRegNo") or "—"
    rx_ref = bill.get("prescriptionRef") or "—"
    cashier = bill.get("cashierName") or "Administrator"

    left_card = [
        ("Patient Name", f"{c_name} ({c_id})"),
        ("Contact No.", c_phone),
        ("Address", c_addr),
    ]
    if bill.get("customerGstin"):
        left_card.append(("Patient GSTIN", bill["customerGstin"]))

    right_card = [
        ("Prescribing Doctor", f"Dr. {doc_name}" if doc_name else "Self / OTC"),
        ("Doctor Reg #", doc_reg),
        ("Rx Ref / Dispenser", f"{rx_ref}  |  {cashier}"),
    ]

    story.append(
        build_two_column_info_box(
            "Patient / Bill To",
            left_card,
            "Clinical & Counter Details",
            right_card,
            styles,
            avail_w,
            tint_bg=PALETTE["surface"],
            border_hex=PALETTE["border"],
        )
    )
    story.append(Spacer(1, 8))

    # Financial Fields (from existing billing math)
    items = bill.get("items") or []
    subtotal = parse_money(bill.get("subtotal"))
    total_discount = parse_money(bill.get("totalDiscount"))
    taxable = parse_money(bill.get("taxableAmount"))
    cgst = parse_money(bill.get("cgstAmount"))
    sgst = parse_money(bill.get("sgstAmount"))
    igst = parse_money(bill.get("igstAmount"))
    total_tax = parse_money(bill.get("totalTax")) or round(cgst + sgst + igst, 2)
    round_off = parse_money(bill.get("roundOff"))
    grand_total = parse_money(bill.get("grandTotal"))
    paid = parse_money(bill.get("paidAmount"))
    due = parse_money(bill.get("outstandingAmount")) or max(0.0, round(grand_total - paid, 2))

    item_rates = [float(it.get("gstRate") or 0.0) for it in items]
    show_gst = _has_gst(cfg, [cgst, sgst, igst, total_tax], item_rates)

    # Items Table
    headers = ["Sr.", "Medicine & Composition", "Batch", "Expiry", "Qty", "MRP", "Rate", "Disc%"]
    weights = [22, 165, 55, 48, 28, 48, 48, 36]
    aligns = ["C", "L", "L", "C", "C", "R", "R", "R"]
    if show_gst:
        headers.append("GST%")
        weights.append(35)
        aligns.append("R")
    headers.append(f"Amount ({cfg['currencySymbol']})")
    weights.append(58)
    aligns.append("R")

    rows: List[List[Any]] = []
    total_qty = 0
    mrp_savings = 0.0
    gst_slabs: Dict[str, Dict[str, float]] = {}

    for idx, it in enumerate(items, 1):
        m_name = it.get("medicineName") or it.get("name") or "Medicine"
        g_name = it.get("genericName") or ""
        pack_str = it.get("packSize") or ""
        sub_parts = [x for x in (g_name, f"Pack: {pack_str}" if pack_str else "") if x]
        med_cell: Any = [Paragraph(f"<b>{pdf_text(m_name)}</b>", styles["td_b"])]
        if sub_parts:
            med_cell.append(Paragraph(pdf_text(" • ".join(sub_parts)), styles["td_sub"]))

        b_no = it.get("batchNumber") or "—"
        exp = str(it.get("expiryDate") or "")[:7] or "—"
        qty = int(it.get("quantity") or 0)
        total_qty += qty
        mrp = parse_money(it.get("mrp"))
        rate = parse_money(it.get("unitPrice"))
        disc = float(it.get("discountPercent") or 0.0)
        gst = float(it.get("gstRate") or 0.0)
        amt = parse_money(it.get("totalAmount"))

        if mrp > 0 and (mrp * qty) > amt:
            mrp_savings += round((mrp * qty) - amt, 2)

        if show_gst:
            slab_k = f"{gst:.0f}%"
            sb = gst_slabs.setdefault(slab_k, {"taxable": 0.0, "cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total": 0.0})
            line_cgst = parse_money(it.get("cgstAmount"))
            line_sgst = parse_money(it.get("sgstAmount"))
            line_igst = parse_money(it.get("igstAmount"))
            line_tax = round(line_cgst + line_sgst + line_igst, 2)
            if line_tax == 0 and gst > 0:
                line_txb = round(amt / (1.0 + gst / 100.0), 2)
                line_tax = round(amt - line_txb, 2)
                line_cgst = round(line_tax / 2.0, 2)
                line_sgst = round(line_tax - line_cgst, 2)
            else:
                line_txb = round(max(0.0, amt - line_tax), 2)
            sb["taxable"] += line_txb
            sb["cgst"] += line_cgst
            sb["sgst"] += line_sgst
            sb["igst"] += line_igst
            sb["total"] += line_tax

        row: List[Any] = [
            str(idx),
            med_cell,
            b_no,
            exp,
            Paragraph(f"<b>{pdf_text(qty)}</b>", styles["td_c"]),
            format_currency(mrp, cfg, include_symbol=False),
            format_currency(rate, cfg, include_symbol=False),
            f"{disc:.1f}%" if disc > 0 else "—",
        ]
        if show_gst:
            row.append(f"{gst:.0f}%" if gst > 0 else "0%")
        row.append(Paragraph(f"<b>{pdf_text(format_currency(amt, cfg))}</b>", styles["td_rb"]))
        rows.append(row)

    totals_items_row: List[Any] = ["", f"Total Items: {len(items)}", "", "", str(total_qty), "", "", ""]
    if show_gst:
        totals_items_row.append("")
    totals_items_row.append(format_currency(subtotal, cfg))

    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=scale_col_widths(weights, avail_w),
            styles=styles,
            accent_color=accent,
            alignments=aligns,
            totals_row=totals_items_row,
        )
    )
    story.append(Spacer(1, 8))

    # Bottom Summary & Tax Bifurcation Matrix (Kept Together)
    words_text = amount_to_indian_words(grand_total)
    left_summary: List[Any] = []

    words_box = Table(
        [[Paragraph(f"<b>AMOUNT IN WORDS:</b> {pdf_text(words_text)}", styles["card_value"])]],
        colWidths=[avail_w * 0.56],
    )
    words_box.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(PALETTE["surface"])),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor(PALETTE["border"])),
        ("PADDING", (0, 0), (-1, -1), 5),
    ]))
    left_summary.append(words_box)
    left_summary.append(Spacer(1, 5))

    if mrp_savings > 0.5:
        left_summary.append(
            Paragraph(
                f"<font color='#059669'><b>Total Savings on MRP:</b> {pdf_text(format_currency(mrp_savings, cfg))}</font>",
                styles["small"],
            )
        )
        left_summary.append(Spacer(1, 4))

    if show_gst and gst_slabs:
        gst_hdrs = [
            Paragraph("<b>GST Slab</b>", styles["th"]),
            Paragraph("<b>Taxable</b>", styles["th_r"]),
            Paragraph("<b>CGST</b>", styles["th_r"]),
            Paragraph("<b>SGST</b>", styles["th_r"]),
            Paragraph("<b>Tax</b>", styles["th_r"]),
        ]
        gst_rows = [gst_hdrs]
        for s_k, sb in sorted(gst_slabs.items()):
            gst_rows.append([
                Paragraph(pdf_text(s_k), styles["td"]),
                Paragraph(pdf_text(format_currency(sb["taxable"], cfg, include_symbol=False)), styles["td_r"]),
                Paragraph(pdf_text(format_currency(sb["cgst"], cfg, include_symbol=False)), styles["td_r"]),
                Paragraph(pdf_text(format_currency(sb["sgst"], cfg, include_symbol=False)), styles["td_r"]),
                Paragraph(f"<b>{pdf_text(format_currency(sb['total'], cfg, include_symbol=False))}</b>", styles["td_rb"]),
            ])
        lw = avail_w * 0.56
        gst_tbl = Table(gst_rows, colWidths=[lw * 0.20, lw * 0.22, lw * 0.19, lw * 0.19, lw * 0.20])
        gst_tbl.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor(PALETTE["border"])),
            ("TOPPADDING", (0, 0), (-1, -1), 2.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ]))
        left_summary.append(gst_tbl)
        left_summary.append(Spacer(1, 5))

    if bill.get("notes"):
        left_summary.append(Paragraph(f"<b>Remarks:</b> {pdf_text(bill['notes'])}", styles["small"]))
        left_summary.append(Spacer(1, 4))

    terms_html = cfg.get("termsAndConditions") or ""
    if terms_html:
        left_summary.append(Paragraph("<b>TERMS &amp; CONDITIONS</b>", styles["card_label"]))
        formatted_terms = terms_html if "<br" in terms_html.lower() else pdf_text(terms_html).replace("\n", "<br/>")
        left_summary.append(Paragraph(formatted_terms, styles["small"]))

    right_rows: List[List[Any]] = [
        [Paragraph("Subtotal (Gross)", styles["td"]), Paragraph(pdf_text(format_currency(subtotal, cfg)), styles["td_rb"])],
    ]
    if total_discount > 0:
        right_rows.append([Paragraph("Total Discount", styles["td"]), Paragraph(f"- {pdf_text(format_currency(total_discount, cfg))}", styles["td_rb"])])
    if show_gst:
        right_rows.append([Paragraph("Taxable Value", styles["td"]), Paragraph(pdf_text(format_currency(taxable, cfg)), styles["td_rb"])])
        if cgst > 0:
            right_rows.append([Paragraph("CGST Output", styles["td"]), Paragraph(pdf_text(format_currency(cgst, cfg)), styles["td_r"])])
        if sgst > 0:
            right_rows.append([Paragraph("SGST Output", styles["td"]), Paragraph(pdf_text(format_currency(sgst, cfg)), styles["td_r"])])
        if igst > 0:
            right_rows.append([Paragraph("IGST Output", styles["td"]), Paragraph(pdf_text(format_currency(igst, cfg)), styles["td_r"])])
        if cgst == 0 and sgst == 0 and igst == 0 and total_tax > 0:
            right_rows.append([Paragraph("GST / Tax", styles["td"]), Paragraph(pdf_text(format_currency(total_tax, cfg)), styles["td_r"])])
    if abs(round_off) >= 0.005:
        right_rows.append([Paragraph("Round Off", styles["td"]), Paragraph(f"{round_off:+.2f}", styles["td_r"])])

    net_row_idx = len(right_rows)
    right_rows.append([
        Paragraph("<b>NET GRAND TOTAL</b>", styles["th"]),
        Paragraph(f"<b>{pdf_text(format_currency(grand_total, cfg))}</b>", styles["th_r"]),
    ])
    right_rows.append([Paragraph(f"Paid ({p_mode})", styles["td"]), Paragraph(pdf_text(format_currency(paid, cfg)), styles["td_rb"])])
    right_rows.append([
        Paragraph("<b>Balance Due</b>", styles["td_b"]),
        Paragraph(
            f"<font color='{'#DC2626' if due > 0 else '#059669'}'><b>{pdf_text(format_currency(due, cfg))}</b></font>",
            styles["td_rb"],
        ),
    ])

    right_w = min(215.0, avail_w * 0.40)
    sum_tbl = Table(right_rows, colWidths=[right_w * 0.54, right_w * 0.46])
    sum_tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("GRID", (0, 0), (-1, -1), 0.45, colors.HexColor(PALETTE["border"])),
        ("BACKGROUND", (0, net_row_idx), (-1, net_row_idx), colors.HexColor(accent)),
        ("BACKGROUND", (0, net_row_idx + 1), (-1, -1), colors.HexColor(PALETTE["surface"])),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
    ]))

    gap_w = 10.0
    left_w = avail_w - right_w - gap_w
    bottom_grid = Table([[left_summary, "", sum_tbl]], colWidths=[left_w, gap_w, right_w])
    bottom_grid.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    story.append(KeepTogether([bottom_grid]))

    sig = build_signature_block("Patient / Customer Signature", cfg, styles, avail_w)
    if sig is not None:
        story.append(sig)

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Tax Invoice", doc_ref=inv_num))
    buffer.seek(0)
    return buffer.getvalue()


# ============================================================================
# 2. THERMAL POS RECEIPT PDF (58MM / 80MM)
# ============================================================================
def build_thermal_receipt_pdf(
    db: Any,
    bill: Dict[str, Any],
    is_duplicate: bool = False,
    paper_width_mm: int = 80,
) -> bytes:
    cfg = get_pdf_config(db)
    reg = cfg["fontRegular"]
    bold = cfg["fontBold"]

    width_pt = (paper_width_mm / 25.4) * 72.0
    margin = 7.0
    inner_w = width_pt - (2 * margin)
    items = bill.get("items") or []
    height_pt = max(380.0, 250.0 + (len(items) * 26.0))

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=(width_pt, height_pt),
        leftMargin=margin,
        rightMargin=margin,
        topMargin=9,
        bottomMargin=9,
        title=f"Receipt {bill.get('invoiceNumber', '')}",
    )

    base = getSampleStyleSheet()["Normal"]
    c_bold = ParagraphStyle("ThCB", parent=base, fontName=bold, fontSize=9.5, leading=11.5, alignment=TA_CENTER, textColor=colors.HexColor(PALETTE["ink"]))
    c_sm = ParagraphStyle("ThCS", parent=base, fontName=reg, fontSize=6.8, leading=8.8, alignment=TA_CENTER, textColor=colors.HexColor(PALETTE["text"]))
    l_sm = ParagraphStyle("ThLS", parent=base, fontName=reg, fontSize=6.8, leading=8.8, alignment=TA_LEFT, textColor=colors.HexColor(PALETTE["text"]))
    r_sm = ParagraphStyle("ThRS", parent=base, fontName=reg, fontSize=6.8, leading=8.8, alignment=TA_RIGHT, textColor=colors.HexColor(PALETTE["text"]))
    l_bd = ParagraphStyle("ThLB", parent=base, fontName=bold, fontSize=7.2, leading=9.2, alignment=TA_LEFT, textColor=colors.HexColor(PALETTE["ink"]))
    r_bd = ParagraphStyle("ThRB", parent=base, fontName=bold, fontSize=7.2, leading=9.2, alignment=TA_RIGHT, textColor=colors.HexColor(PALETTE["ink"]))

    story: List[Any] = [
        Paragraph(f"<b>{pdf_text(cfg['businessName'])}</b>", c_bold),
    ]
    if cfg.get("businessAddress"):
        story.append(Paragraph(pdf_text(cfg["businessAddress"]), c_sm))
    info_line = []
    if cfg.get("businessPhone"):
        info_line.append(f"Tel: {pdf_text(cfg['businessPhone'])}")
    if cfg.get("showDrugLicense", True) and cfg.get("businessDrugLicense"):
        info_line.append(f"DL: {pdf_text(cfg['businessDrugLicense'])}")
    if info_line:
        story.append(Paragraph(" | ".join(info_line), c_sm))
    if cfg.get("showGstin", True) and cfg.get("businessGstin"):
        story.append(Paragraph(f"GSTIN: {pdf_text(cfg['businessGstin'])}", c_sm))
    if is_duplicate:
        story.append(Paragraph("<b><font color='#DC2626'>** DUPLICATE COPY **</font></b>", c_sm))
    story.append(HRFlowable(width="100%", thickness=0.6, color=colors.black, spaceBefore=3, spaceAfter=3))

    inv_num = bill.get("invoiceNumber") or "INV"
    inv_date = format_date(bill.get("saleDate") or bill.get("createdAt"), cfg, include_time=True)
    c_name = bill.get("customerName") or "Walk-in"
    c_phone = bill.get("customerPhone") or "—"

    meta_rows = [
        [Paragraph(f"Bill: <b>{pdf_text(inv_num)}</b>", l_sm), Paragraph(pdf_text(inv_date), r_sm)],
        [Paragraph(f"Patient: {pdf_text(c_name)}", l_sm), Paragraph(f"Mob: {pdf_text(c_phone)}", r_sm)],
    ]
    if bill.get("doctorName"):
        meta_rows.append([Paragraph(f"Dr: {pdf_text(bill['doctorName'])}", l_sm), Paragraph(f"Mode: {pdf_text(bill.get('paymentMode') or 'CASH')}", r_sm)])
    t_meta = Table(meta_rows, colWidths=[inner_w * 0.54, inner_w * 0.46])
    t_meta.setStyle(TableStyle([("PADDING", (0, 0), (-1, -1), 0.6)]))
    story.append(t_meta)
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=3, spaceAfter=3))

    i_rows = [[
        Paragraph("<b>Item</b>", l_sm),
        Paragraph("<b>Qty</b>", c_sm),
        Paragraph("<b>Rate</b>", r_sm),
        Paragraph("<b>Amt</b>", r_sm),
    ]]
    for it in items:
        m_name = it.get("medicineName") or "Medicine"
        b_no = it.get("batchNumber") or "-"
        exp = str(it.get("expiryDate") or "")[:7]
        q = it.get("quantity") or 1
        rate = parse_money(it.get("unitPrice"))
        amt = parse_money(it.get("totalAmount"))
        i_rows.append([
            Paragraph(f"<b>{pdf_text(m_name)}</b><br/><font color='#555555'>B:{pdf_text(b_no)} E:{pdf_text(exp)}</font>", l_sm),
            Paragraph(str(q), c_sm),
            Paragraph(format_currency(rate, cfg, include_symbol=False), r_sm),
            Paragraph(format_currency(amt, cfg, include_symbol=False), r_sm),
        ])
    t_items = Table(i_rows, colWidths=[inner_w * 0.48, inner_w * 0.13, inner_w * 0.19, inner_w * 0.20])
    t_items.setStyle(TableStyle([
        ("PADDING", (0, 0), (-1, -1), 1.0),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, 0), 0.4, colors.grey),
    ]))
    story.append(t_items)
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=3, spaceAfter=3))

    subtotal = parse_money(bill.get("subtotal"))
    discount = parse_money(bill.get("totalDiscount"))
    total_tax = parse_money(bill.get("totalTax"))
    g_total = parse_money(bill.get("grandTotal"))
    paid = parse_money(bill.get("paidAmount"))
    due = parse_money(bill.get("outstandingAmount")) or max(0.0, g_total - paid)

    tot_rows = [
        [Paragraph("Subtotal:", l_sm), Paragraph(pdf_text(format_currency(subtotal, cfg)), r_sm)],
    ]
    if discount > 0:
        tot_rows.append([Paragraph("Discount:", l_sm), Paragraph(f"- {pdf_text(format_currency(discount, cfg))}", r_sm)])
    if total_tax > 0:
        tot_rows.append([Paragraph("Incl. GST Tax:", l_sm), Paragraph(pdf_text(format_currency(total_tax, cfg)), r_sm)])
    tot_rows.append([Paragraph("<b>NET TOTAL:</b>", l_bd), Paragraph(f"<b>{pdf_text(format_currency(g_total, cfg))}</b>", r_bd)])
    tot_rows.append([Paragraph("Paid:", l_sm), Paragraph(pdf_text(format_currency(paid, cfg)), r_sm)])
    if due > 0.01:
        tot_rows.append([Paragraph("<b>Balance Due:</b>", l_bd), Paragraph(f"<b>{pdf_text(format_currency(due, cfg))}</b>", r_bd)])

    t_tot = Table(tot_rows, colWidths=[inner_w * 0.50, inner_w * 0.50])
    t_tot.setStyle(TableStyle([("PADDING", (0, 0), (-1, -1), 0.7)]))
    story.append(t_tot)
    story.append(HRFlowable(width="100%", thickness=0.5, color=colors.black, spaceBefore=3, spaceAfter=4))
    story.append(Paragraph(pdf_text(cfg.get("footerText") or "Thank you! Get Well Soon!"), c_sm))

    doc.build(story)
    buffer.seek(0)
    return buffer.getvalue()


# ============================================================================
# 3. PURCHASE INVOICE / GRN PDF
# ============================================================================
def build_purchase_invoice_pdf(db: Any, p: Dict[str, Any], supplier_extra: Optional[Dict[str, Any]] = None) -> bytes:
    cfg = get_pdf_config(db)
    accent = PALETTE["navy"]
    styles = build_styles(cfg, accent_color=accent)

    buffer = io.BytesIO()
    inv_no = str(p.get("purchaseInvoiceNumber") or p.get("id") or "GRN")
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=False, title=f"Purchase GRN {inv_no}")

    p_date = format_date(p.get("purchaseDate") or p.get("createdAt"), cfg)
    meta_lines = [
        f"<b>Purchase Date:</b> {pdf_text(p_date)}",
        f"<b>Supplier Bill #:</b> {pdf_text(p.get('supplierInvoiceNumber') or '—')}",
        f"<b>Status:</b> {pdf_text(p.get('paymentStatus') or p.get('status') or 'RECEIVED')}",
    ]

    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg,
            styles,
            avail_w,
            doc_type="GOODS RECEIPT NOTE (GRN) / PURCHASE BILL",
            doc_number=f"#{inv_no}",
            meta_lines=meta_lines,
            accent_color=accent,
        )
    )

    sup_gstin = p.get("supplierGstin") or (supplier_extra or {}).get("gstin") or "—"
    sup_phone = p.get("supplierPhone") or (supplier_extra or {}).get("phone") or "—"
    sup_addr = p.get("supplierAddress") or (supplier_extra or {}).get("address") or "—"

    left_card = [
        ("Supplier", p.get("supplierName") or "Distributor"),
        ("Supplier ID", p.get("supplierId") or "—"),
        ("Phone", sup_phone),
        ("Address", sup_addr),
        ("Supplier GSTIN", sup_gstin),
    ]
    right_card = [
        ("GRN / Internal Bill", inv_no),
        ("Supplier Invoice #", p.get("supplierInvoiceNumber") or "—"),
        ("Purchase Date", p_date),
        ("Payment Mode / Terms", f"{p.get('paymentMode') or p.get('purchaseType') or 'CREDIT'} | {p.get('paymentTerms') or 'Net 30'}"),
        ("Payment Status", p.get("paymentStatus") or "PENDING"),
    ]
    story.append(
        build_two_column_info_box(
            "Vendor / Distributor",
            left_card,
            "Inward Bill Details",
            right_card,
            styles,
            avail_w,
            tint_bg=PALETTE["tint_blue"],
        )
    )
    story.append(Spacer(1, 10))

    items = p.get("items") or []
    subtotal = parse_money(p.get("subtotal"))
    disc = parse_money(p.get("additionalDiscount"))
    cgst = parse_money(p.get("cgstAmount"))
    sgst = parse_money(p.get("sgstAmount"))
    igst = parse_money(p.get("igstAmount"))
    total_tax = parse_money(p.get("taxAmount")) or round(cgst + sgst + igst, 2)
    charges = parse_money(p.get("transportCharges")) + parse_money(p.get("additionalCharges"))
    grand = parse_money(p.get("totalAmount"))
    paid = parse_money(p.get("paidAmount"))
    due = parse_money(p.get("outstandingAmount")) or max(0.0, round(grand - paid, 2))

    show_gst = _has_gst(cfg, [cgst, sgst, igst, total_tax], [float(it.get("gstRate") or 0.0) for it in items])

    headers = ["#", "Medicine Description", "Batch", "Expiry", "Qty (+Free)", "Rate", "Taxable"]
    weights = [22, 155, 58, 52, 54, 52, 54]
    aligns = ["C", "L", "L", "C", "C", "R", "R"]
    if show_gst:
        headers.append("GST%")
        weights.append(36)
        aligns.append("R")
    headers.append(f"Total ({cfg['currencySymbol']})")
    weights.append(62)
    aligns.append("R")

    rows: List[List[Any]] = []
    for idx, it in enumerate(items, 1):
        free_q = it.get("freeQuantity") or 0
        qty_str = f"{it.get('quantity', 0)}" + (f" +{free_q}" if free_q else "")
        row: List[Any] = [
            str(idx),
            Paragraph(f"<b>{pdf_text(it.get('medicineName') or 'Medicine')}</b>", styles["td_b"]),
            it.get("batchNumber") or "—",
            format_date(it.get("expiryDate"), cfg) if it.get("expiryDate") else "—",
            qty_str,
            format_currency(parse_money(it.get("purchasePrice")), cfg, include_symbol=False),
            format_currency(parse_money(it.get("taxableAmount")), cfg, include_symbol=False),
        ]
        if show_gst:
            row.append(f"{float(it.get('gstRate') or 0.0):.1f}%")
        row.append(Paragraph(f"<b>{pdf_text(format_currency(parse_money(it.get('totalAmount')), cfg))}</b>", styles["td_rb"]))
        rows.append(row)

    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=scale_col_widths(weights, avail_w),
            styles=styles,
            accent_color=accent,
            alignments=aligns,
        )
    )
    story.append(Spacer(1, 10))

    left_notes = [
        Paragraph("<b>AMOUNT IN WORDS</b>", styles["card_label"]),
        Paragraph(f"<b>{pdf_text(amount_to_indian_words(grand))}</b>", styles["card_value"]),
        Spacer(1, 6),
        Paragraph("<i>System-verified inward purchase entry under applicable Drugs &amp; Cosmetics guidelines.</i>", styles["small"]),
    ]

    sum_rows: List[List[Any]] = [
        [Paragraph("Subtotal Before Tax", styles["td"]), Paragraph(pdf_text(format_currency(subtotal, cfg)), styles["td_rb"])],
    ]
    if disc > 0:
        sum_rows.append([Paragraph("Bill Discount", styles["td"]), Paragraph(f"- {pdf_text(format_currency(disc, cfg))}", styles["td_r"])])
    if show_gst:
        if cgst > 0:
            sum_rows.append([Paragraph("CGST Input", styles["td"]), Paragraph(pdf_text(format_currency(cgst, cfg)), styles["td_r"])])
        if sgst > 0:
            sum_rows.append([Paragraph("SGST Input", styles["td"]), Paragraph(pdf_text(format_currency(sgst, cfg)), styles["td_r"])])
        if igst > 0:
            sum_rows.append([Paragraph("IGST Input", styles["td"]), Paragraph(pdf_text(format_currency(igst, cfg)), styles["td_r"])])
        if cgst == 0 and sgst == 0 and igst == 0 and total_tax > 0:
            sum_rows.append([Paragraph("GST Tax Input", styles["td"]), Paragraph(pdf_text(format_currency(total_tax, cfg)), styles["td_r"])])
    if charges > 0:
        sum_rows.append([Paragraph("Freight / Other Charges", styles["td"]), Paragraph(pdf_text(format_currency(charges, cfg)), styles["td_r"])])

    gt_idx = len(sum_rows)
    sum_rows.append([Paragraph("<b>GRAND TOTAL</b>", styles["th"]), Paragraph(f"<b>{pdf_text(format_currency(grand, cfg))}</b>", styles["th_r"])])
    sum_rows.append([Paragraph("Amount Paid", styles["td"]), Paragraph(pdf_text(format_currency(paid, cfg)), styles["td_r"])])
    sum_rows.append([
        Paragraph("<b>Outstanding Payable</b>", styles["td_b"]),
        Paragraph(f"<font color='{'#DC2626' if due > 0 else '#059669'}'><b>{pdf_text(format_currency(due, cfg))}</b></font>", styles["td_rb"]),
    ])

    right_w = min(215.0, avail_w * 0.42)
    sum_tbl = Table(sum_rows, colWidths=[right_w * 0.56, right_w * 0.44])
    sum_tbl.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(PALETTE["border"])),
        ("BACKGROUND", (0, gt_idx), (-1, gt_idx), colors.HexColor(accent)),
        ("PADDING", (0, 0), (-1, -1), 3.5),
    ]))
    bottom_tbl = Table([[left_notes, "", sum_tbl]], colWidths=[avail_w - right_w - 10, 10, right_w])
    bottom_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("PADDING", (0, 0), (-1, -1), 0)]))
    story.append(KeepTogether([bottom_tbl]))

    sig = build_signature_block("Store Receiver Signature", cfg, styles, avail_w)
    if sig is not None:
        story.append(sig)

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Purchase Invoice / GRN", doc_ref=inv_no))
    buffer.seek(0)
    return buffer.getvalue()


# ============================================================================
# 4. SALES RETURN VOUCHER / CREDIT NOTE PDF
# ============================================================================
def build_sales_return_pdf(db: Any, target: Dict[str, Any]) -> bytes:
    cfg = get_pdf_config(db)
    accent = PALETTE["violet"]
    styles = build_styles(cfg, accent_color=accent)

    ret_no = str(target.get("returnNumber") or target.get("id") or "RET")
    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=False, title=f"Sales Return {ret_no}")

    r_type = target.get("returnType") or "PARTIAL_BILL_RETURN"
    voucher_title = {
        "FULL_BILL_RETURN": "SALES RETURN CREDIT NOTE (FULL BILL)",
        "SEPARATE_MEDICINE_RETURN": "MEDICINE RETURN VOUCHER (NON-INVOICE)",
    }.get(r_type, "SALES RETURN VOUCHER / CREDIT NOTE")

    ret_date = format_date(target.get("returnDate") or target.get("createdAt"), cfg, include_time=True)
    meta_lines = [
        f"<b>Return Date:</b> {pdf_text(ret_date)}",
        f"<b>Original Bill:</b> {pdf_text(target.get('originalInvoiceNumber') or 'NON-INVOICE')}",
        f"<b>Approval:</b> {pdf_text(target.get('approvalStatus') or target.get('status') or 'APPROVED')}",
    ]

    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg, styles, avail_w,
            doc_type=voucher_title,
            doc_number=f"#{ret_no}",
            meta_lines=meta_lines,
            accent_color=accent,
        )
    )

    story.append(
        build_two_column_info_box(
            "Patient / Customer Details",
            [
                ("Patient Name", target.get("customerName") or "Walk-in Customer"),
                ("Customer ID", target.get("customerId") or "—"),
                ("Mobile No.", target.get("customerMobile") or "—"),
            ],
            "Return & Refund Details",
            [
                ("Original Invoice #", target.get("originalInvoiceNumber") or "UNVERIFIED"),
                ("Refund Method / Status", f"{target.get('refundMethod') or 'CASH'} ({target.get('refundStatus') or 'REFUNDED'})"),
                ("Return Reason", target.get("returnReason") or "Customer Return"),
                ("Authorized By", target.get("approvedBy") or target.get("authorizedBy") or "Administrator"),
            ],
            styles,
            avail_w,
            tint_bg=PALETTE["tint_violet"],
        )
    )
    story.append(Spacer(1, 10))

    items = target.get("items") or []
    tot_ret = parse_money(target.get("totalReturnAmount") if target.get("totalReturnAmount") is not None else target.get("returnAmount"))
    tot_tax = parse_money(target.get("taxAmount"))
    tot_disc = parse_money(target.get("discountAmount"))
    tot_sub = parse_money(target.get("subtotal")) or round(max(0.0, tot_ret + tot_disc - tot_tax), 2)

    show_gst = _has_gst(cfg, [tot_tax], [float(it.get("gstRate") or 0.0) for it in items])

    headers = ["#", "Medicine Description", "Batch", "Stock Disposition", "Orig Qty", "Ret Qty", "Rate"]
    weights = [22, 150, 56, 72, 42, 42, 48]
    aligns = ["C", "L", "L", "C", "C", "C", "R"]
    if show_gst:
        headers.append("GST%")
        weights.append(35)
        aligns.append("R")
    headers.append(f"Refund ({cfg['currencySymbol']})")
    weights.append(58)
    aligns.append("R")

    rows: List[List[Any]] = []
    for idx, it in enumerate(items, 1):
        ret_q = it.get("returnQuantity") or it.get("quantity") or 0
        orig_q = it.get("originalQuantity") or it.get("soldQuantity") or ret_q
        rate = parse_money(it.get("unitPrice"))
        gst = float(it.get("gstRate") or 0.0)
        amt = parse_money(it.get("returnAmount") if it.get("returnAmount") is not None else it.get("totalAmount"))
        disp = str(it.get("stockDisposition") or it.get("inspectionResult") or it.get("condition") or "RESTOCKED")
        row: List[Any] = [
            str(idx),
            Paragraph(f"<b>{pdf_text(it.get('medicineName') or 'Medicine')}</b>", styles["td_b"]),
            it.get("batchNumber") or "—",
            disp,
            str(orig_q),
            Paragraph(f"<b>{pdf_text(ret_q)}</b>", styles["td_c"]),
            format_currency(rate, cfg, include_symbol=False),
        ]
        if show_gst:
            row.append(f"{gst:.1f}%")
        row.append(Paragraph(f"<b>{pdf_text(format_currency(amt, cfg))}</b>", styles["td_rb"]))
        rows.append(row)

    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=scale_col_widths(weights, avail_w),
            styles=styles,
            accent_color=accent,
            alignments=aligns,
        )
    )
    story.append(Spacer(1, 10))

    left_notes = [
        Paragraph("<b>REFUND AMOUNT IN WORDS</b>", styles["card_label"]),
        Paragraph(f"<b>{pdf_text(amount_to_indian_words(tot_ret))}</b>", styles["card_value"]),
        Spacer(1, 5),
        Paragraph(f"<b>Reason:</b> {pdf_text(target.get('returnReason') or 'Customer Return')}", styles["small"]),
        Paragraph(f"<b>Remarks:</b> {pdf_text(target.get('notes') or 'None')}", styles["small"]),
    ]

    sum_rows: List[List[Any]] = [
        [Paragraph("Subtotal (Gross)", styles["td"]), Paragraph(pdf_text(format_currency(tot_sub, cfg)), styles["td_r"])],
    ]
    if tot_disc > 0:
        sum_rows.append([Paragraph("Discount Adjustment", styles["td"]), Paragraph(f"- {pdf_text(format_currency(tot_disc, cfg))}", styles["td_r"])])
    if show_gst:
        sum_rows.append([Paragraph("GST Adjustment", styles["td"]), Paragraph(pdf_text(format_currency(tot_tax, cfg)), styles["td_r"])])
    ref_idx = len(sum_rows)
    sum_rows.append([
        Paragraph("<b>TOTAL REFUND AMOUNT</b>", styles["th"]),
        Paragraph(f"<b>{pdf_text(format_currency(tot_ret, cfg))}</b>", styles["th_r"]),
    ])

    right_w = min(215.0, avail_w * 0.42)
    sum_tbl = Table(sum_rows, colWidths=[right_w * 0.58, right_w * 0.42])
    sum_tbl.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(PALETTE["border"])),
        ("BACKGROUND", (0, ref_idx), (-1, ref_idx), colors.HexColor(accent)),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    bottom_tbl = Table([[left_notes, "", sum_tbl]], colWidths=[avail_w - right_w - 10, 10, right_w])
    bottom_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("PADDING", (0, 0), (-1, -1), 0)]))
    story.append(KeepTogether([bottom_tbl]))

    sig = build_signature_block("Patient / Customer Acknowledgement", cfg, styles, avail_w)
    if sig is not None:
        story.append(sig)

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Sales Return Credit Note", doc_ref=ret_no))
    buffer.seek(0)
    return buffer.getvalue()


# ============================================================================
# 5. SUPPLIER RETURN VOUCHER / DEBIT NOTE PDF
# ============================================================================
def build_supplier_return_pdf(db: Any, target: Dict[str, Any], supplier_extra: Optional[Dict[str, Any]] = None) -> bytes:
    cfg = get_pdf_config(db)
    accent = PALETTE["crimson"]
    styles = build_styles(cfg, accent_color=accent)

    ret_no = str(target.get("returnNumber") or target.get("id") or "DN")
    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=False, title=f"Debit Note {ret_no}")

    ret_date = format_date(target.get("returnDate") or target.get("createdAt"), cfg)
    meta_lines = [
        f"<b>Return Date:</b> {pdf_text(ret_date)}",
        f"<b>Original GRN #:</b> {pdf_text(target.get('purchaseInvoiceNumber') or '—')}",
        f"<b>Settlement:</b> {pdf_text(target.get('settlementMethod') or 'CREDIT_NOTE')}",
    ]

    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg, styles, avail_w,
            doc_type="SUPPLIER RETURN / VENDOR DEBIT NOTE",
            doc_number=f"#{ret_no}",
            meta_lines=meta_lines,
            accent_color=accent,
        )
    )

    sup_gstin = target.get("supplierGstin") or (supplier_extra or {}).get("gstin") or "—"
    sup_phone = target.get("supplierPhone") or (supplier_extra or {}).get("phone") or "—"
    story.append(
        build_two_column_info_box(
            "Vendor / Distributor",
            [
                ("Supplier Name", target.get("supplierName") or "Distributor"),
                ("Supplier Phone", sup_phone),
                ("Supplier GSTIN", sup_gstin),
            ],
            "Debit Note Reference",
            [
                ("Purchase Bill / GRN", target.get("purchaseInvoiceNumber") or "—"),
                ("Supplier Invoice #", target.get("supplierInvoiceNumber") or "—"),
                ("Credit Note / Ref #", target.get("creditNoteNumber") or "—"),
                ("Authorized By", target.get("authorizedBy") or "Store Manager"),
            ],
            styles,
            avail_w,
            tint_bg=PALETTE["tint_red"],
            border_hex="#FECACA",
        )
    )
    story.append(Spacer(1, 10))

    items = target.get("items") or []
    tot_ret = parse_money(target.get("totalReturnAmount") if target.get("totalReturnAmount") is not None else target.get("returnAmount"))
    tot_tax = parse_money(target.get("taxAmount"))
    tot_taxable = round(max(0.0, tot_ret - tot_tax), 2)

    show_gst = _has_gst(cfg, [tot_tax], [float(it.get("gstRate") or 0.0) for it in items])

    headers = ["#", "Medicine Description", "Batch", "Return Reason", "Ret Qty", "Rate"]
    weights = [22, 165, 60, 88, 42, 52]
    aligns = ["C", "L", "L", "L", "C", "R"]
    if show_gst:
        headers.append("GST%")
        weights.append(36)
        aligns.append("R")
    headers.append(f"Net Debit ({cfg['currencySymbol']})")
    weights.append(62)
    aligns.append("R")

    rows: List[List[Any]] = []
    for idx, it in enumerate(items, 1):
        q = it.get("returnQuantity") or it.get("quantity") or 0
        u = parse_money(it.get("purchasePrice"))
        gst = float(it.get("gstRate") or 0.0)
        amt = parse_money(it.get("returnAmount") if it.get("returnAmount") is not None else it.get("totalAmount"))
        reason = str(it.get("returnReason") or target.get("returnReason") or "Damaged / Expired")
        row: List[Any] = [
            str(idx),
            Paragraph(f"<b>{pdf_text(it.get('medicineName') or 'Medicine')}</b>", styles["td_b"]),
            it.get("batchNumber") or "—",
            reason,
            Paragraph(f"<b>{pdf_text(q)}</b>", styles["td_c"]),
            format_currency(u, cfg, include_symbol=False),
        ]
        if show_gst:
            row.append(f"{gst:.1f}%")
        row.append(Paragraph(f"<b>{pdf_text(format_currency(amt, cfg))}</b>", styles["td_rb"]))
        rows.append(row)

    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=scale_col_widths(weights, avail_w),
            styles=styles,
            accent_color=accent,
            alignments=aligns,
        )
    )
    story.append(Spacer(1, 10))

    left_notes = [
        Paragraph("<b>DEBIT AMOUNT IN WORDS</b>", styles["card_label"]),
        Paragraph(f"<b>{pdf_text(amount_to_indian_words(tot_ret))}</b>", styles["card_value"]),
        Spacer(1, 5),
        Paragraph(f"<b>Reason:</b> {pdf_text(target.get('returnReason') or 'Vendor Return')}", styles["small"]),
        Paragraph(f"<b>Notes:</b> {pdf_text(target.get('notes') or 'None')}", styles["small"]),
    ]

    sum_rows: List[List[Any]] = [
        [Paragraph("Taxable Debit Value", styles["td"]), Paragraph(pdf_text(format_currency(tot_taxable, cfg)), styles["td_r"])],
    ]
    if show_gst:
        sum_rows.append([Paragraph("Reversed GST Tax", styles["td"]), Paragraph(pdf_text(format_currency(tot_tax, cfg)), styles["td_r"])])
    dn_idx = len(sum_rows)
    sum_rows.append([
        Paragraph("<b>TOTAL DEBIT NOTE</b>", styles["th"]),
        Paragraph(f"<b>{pdf_text(format_currency(tot_ret, cfg))}</b>", styles["th_r"]),
    ])

    right_w = min(215.0, avail_w * 0.42)
    sum_tbl = Table(sum_rows, colWidths=[right_w * 0.58, right_w * 0.42])
    sum_tbl.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(PALETTE["border"])),
        ("BACKGROUND", (0, dn_idx), (-1, dn_idx), colors.HexColor(accent)),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    bottom_tbl = Table([[left_notes, "", sum_tbl]], colWidths=[avail_w - right_w - 10, 10, right_w])
    bottom_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("PADDING", (0, 0), (-1, -1), 0)]))
    story.append(KeepTogether([bottom_tbl]))

    sig = build_signature_block("Supplier / Transporter Acknowledgement", cfg, styles, avail_w)
    if sig is not None:
        story.append(sig)

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Vendor Debit Note", doc_ref=ret_no))
    buffer.seek(0)
    return buffer.getvalue()


# ============================================================================
# 6. PAYMENT RECEIPT PDF (PATIENT RECEIPT & SUPPLIER PAYMENT VOUCHER)
# ============================================================================
def build_payment_receipt_pdf(
    db: Any,
    payment: Dict[str, Any],
    party_type: str = "customer",
    party_info: Optional[Dict[str, Any]] = None,
) -> bytes:
    cfg = get_pdf_config(db)
    is_supplier = party_type.lower() == "supplier"
    accent = PALETTE["navy"] if is_supplier else PALETTE["emerald"]
    styles = build_styles(cfg, accent_color=accent)

    rec_no = str(payment.get("paymentId") or payment.get("id") or payment.get("_id") or "RCPT")
    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=False, title=f"Payment Receipt {rec_no}")

    pay_date = format_date(payment.get("paymentDate") or payment.get("createdAt"), cfg, include_time=True)
    doc_title = "SUPPLIER PAYMENT VOUCHER" if is_supplier else "OFFICIAL PAYMENT RECEIPT"
    meta_lines = [
        f"<b>Date:</b> {pdf_text(pay_date)}",
        f"<b>Mode:</b> {pdf_text(payment.get('paymentMode') or 'CASH')}",
        f"<b>Status:</b> {pdf_text(payment.get('status') or 'COMPLETED')}",
    ]

    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg, styles, avail_w,
            doc_type=doc_title,
            doc_number=f"#{rec_no}",
            meta_lines=meta_lines,
            accent_color=accent,
        )
    )

    p_name = (
        payment.get("supplierName")
        or payment.get("customerName")
        or (party_info or {}).get("companyName")
        or (party_info or {}).get("name")
        or "Walk-in"
    )
    p_id = payment.get("supplierId") or payment.get("customerId") or (party_info or {}).get("id") or "—"
    p_phone = payment.get("customerMobile") or (party_info or {}).get("mobile") or (party_info or {}).get("phone") or "—"
    p_addr = (party_info or {}).get("address") or "—"
    inv_ref = payment.get("invoiceNumber") or payment.get("purchaseInvoiceNumber") or "ON-ACCOUNT"
    tx_ref = payment.get("referenceNumber") or "—"

    story.append(
        build_two_column_info_box(
            "Paid To (Supplier)" if is_supplier else "Received From (Patient)",
            [
                ("Name", p_name),
                ("Party ID", p_id),
                ("Phone", p_phone),
                ("Address", p_addr),
            ],
            "Transaction Reference",
            [
                ("Receipt / Voucher #", rec_no),
                ("Related Invoice #", inv_ref),
                ("Payment Method", payment.get("paymentMode") or "CASH"),
                ("Transaction Ref #", tx_ref),
                ("Recorded By", payment.get("recordedBy") or "Administrator"),
            ],
            styles,
            avail_w,
            tint_bg=PALETTE["tint_blue"] if is_supplier else PALETTE["tint_teal"],
        )
    )
    story.append(Spacer(1, 12))

    amt = parse_money(payment.get("amount"))
    prev_bal = payment.get("previousBalance")
    rem_bal = payment.get("balanceAfterPayment") if payment.get("balanceAfterPayment") is not None else payment.get("newBalance")
    if rem_bal is None and party_info is not None:
        rem_bal = parse_money(party_info.get("outstandingBalance"))

    headers = ["Particulars", "Related Invoice", "Mode & Reference", f"Amount ({cfg['currencySymbol']})"]
    rows = [[
        "Supplier Bill Settlement" if is_supplier else "Patient Invoice / Account Payment",
        inv_ref,
        f"{payment.get('paymentMode') or 'CASH'}  |  {tx_ref}",
        Paragraph(f"<b>{pdf_text(format_currency(amt, cfg))}</b>", styles["td_rb"]),
    ]]
    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=scale_col_widths([210, 110, 120, 95], avail_w),
            styles=styles,
            accent_color=accent,
            alignments=["L", "L", "L", "R"],
        )
    )
    story.append(Spacer(1, 10))

    left_notes = [
        Paragraph("<b>AMOUNT IN WORDS</b>", styles["card_label"]),
        Paragraph(f"<b>{pdf_text(amount_to_indian_words(amt))}</b>", styles["card_value"]),
        Spacer(1, 5),
        Paragraph(f"<b>Notes:</b> {pdf_text(payment.get('notes') or 'Thank you for your payment.')}", styles["small"]),
    ]
    sum_rows: List[List[Any]] = []
    if prev_bal is not None:
        sum_rows.append([Paragraph("Previous Balance", styles["td"]), Paragraph(pdf_text(format_currency(prev_bal, cfg)), styles["td_r"])])
    paid_idx = len(sum_rows)
    sum_rows.append([
        Paragraph("<b>AMOUNT PAID</b>" if is_supplier else "<b>AMOUNT RECEIVED</b>", styles["th"]),
        Paragraph(f"<b>{pdf_text(format_currency(amt, cfg))}</b>", styles["th_r"]),
    ])
    if rem_bal is not None:
        sum_rows.append([
            Paragraph("<b>Remaining Balance</b>", styles["td_b"]),
            Paragraph(f"<b>{pdf_text(format_currency(rem_bal, cfg))}</b>", styles["td_rb"]),
        ])

    right_w = min(215.0, avail_w * 0.42)
    sum_tbl = Table(sum_rows, colWidths=[right_w * 0.58, right_w * 0.42])
    sum_tbl.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor(PALETTE["border"])),
        ("BACKGROUND", (0, paid_idx), (-1, paid_idx), colors.HexColor(accent)),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    bottom_tbl = Table([[left_notes, "", sum_tbl]], colWidths=[avail_w - right_w - 10, 10, right_w])
    bottom_tbl.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("PADDING", (0, 0), (-1, -1), 0)]))
    story.append(KeepTogether([bottom_tbl]))

    sig = build_signature_block("Recipient Signature" if is_supplier else "Payer Acknowledgement", cfg, styles, avail_w)
    if sig is not None:
        story.append(sig)

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title=doc_title, doc_ref=rec_no))
    buffer.seek(0)
    return buffer.getvalue()


# ============================================================================
# 7. PATIENT & SUPPLIER ACCOUNT STATEMENTS (FULL PAGINATION, NO TRUNCATION)
# ============================================================================
def build_customer_statement_pdf(
    customer: Dict[str, Any],
    sales: List[Dict[str, Any]],
    payments: List[Dict[str, Any]],
    db: Any = None,
) -> bytes:
    cfg = get_pdf_config(db)
    accent = PALETTE["primary"]
    styles = build_styles(cfg, accent_color=accent)

    c_id = str(customer.get("customerId") or customer.get("id") or "PATIENT")
    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=False, title=f"Patient Statement {c_id}")

    gen_str = format_date(datetime.now().strftime("%Y-%m-%d %H:%M"), cfg, include_time=True)
    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg, styles, avail_w,
            doc_type="PATIENT ACCOUNT STATEMENT & LEDGER",
            doc_number=c_id,
            meta_lines=[f"<b>Statement Date:</b> {pdf_text(gen_str)}"],
            accent_color=accent,
        )
    )

    due = parse_money(customer.get("outstandingBalance"))
    tot_pur = parse_money(customer.get("totalPurchases"))
    tot_paid_rec = sum(parse_money(p.get("amount")) for p in payments)

    story.append(
        build_two_column_info_box(
            "Patient Profile",
            [
                ("Patient Name", customer.get("name") or "Patient"),
                ("Patient ID", c_id),
                ("Mobile", customer.get("mobile") or "—"),
                ("Address", customer.get("address") or customer.get("city") or "—"),
            ],
            "Account Summary",
            [
                ("Category", customer.get("category") or "Regular"),
                ("Total Billed", format_currency(tot_pur, cfg)),
                ("Payments Recorded", format_currency(tot_paid_rec, cfg)),
                ("Outstanding Balance", format_currency(due, cfg)),
            ],
            styles,
            avail_w,
        )
    )
    story.append(Spacer(1, 10))

    story.append(Paragraph(f"<b>Billing History ({len(sales)} Invoices)</b>", styles["section_title"]))
    inv_headers = ["Invoice #", "Date", "Items", "Subtotal", "Tax", "Grand Total", "Mode"]
    inv_rows = []
    for s in sales:
        inv_rows.append([
            s.get("invoiceNumber") or s.get("id") or "—",
            format_date(s.get("saleDate") or s.get("createdAt"), cfg),
            str(s.get("itemsCount") or len(s.get("items") or []) or 1),
            format_currency(parse_money(s.get("subtotal")), cfg),
            format_currency(parse_money(s.get("totalTax") or s.get("taxAmount")), cfg),
            Paragraph(f"<b>{pdf_text(format_currency(parse_money(s.get('grandTotal')), cfg))}</b>", styles["td_rb"]),
            s.get("paymentMode") or "CASH",
        ])
    story.append(
        build_data_table(
            headers=inv_headers,
            rows=inv_rows,
            col_widths=scale_col_widths([88, 72, 36, 75, 65, 88, 70], avail_w),
            styles=styles,
            accent_color=accent,
            alignments=["L", "C", "C", "R", "R", "R", "C"],
            empty_message="No invoice history found for this patient.",
        )
    )
    story.append(Spacer(1, 12))

    story.append(Paragraph(f"<b>Payment Receipts ({len(payments)} Receipts)</b>", styles["section_title"]))
    pay_headers = ["Receipt #", "Date", "Related Inv #", "Mode", "Reference", "Amount Paid"]
    pay_rows = []
    for p in payments:
        pay_rows.append([
            p.get("paymentId") or p.get("id") or "—",
            format_date(p.get("paymentDate") or p.get("createdAt"), cfg),
            p.get("invoiceNumber") or "ON-ACCOUNT",
            p.get("paymentMode") or "CASH",
            p.get("referenceNumber") or "—",
            Paragraph(f"<font color='#059669'><b>{pdf_text(format_currency(parse_money(p.get('amount')), cfg))}</b></font>", styles["td_rb"]),
        ])
    story.append(
        build_data_table(
            headers=pay_headers,
            rows=pay_rows,
            col_widths=scale_col_widths([92, 74, 85, 68, 95, 88], avail_w),
            styles=styles,
            accent_color=PALETTE["emerald"],
            alignments=["L", "C", "L", "C", "L", "R"],
            empty_message="No payment receipts recorded yet.",
        )
    )

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Patient Account Statement", doc_ref=c_id))
    buffer.seek(0)
    return buffer.getvalue()


def build_supplier_statement_pdf(
    supplier: Dict[str, Any],
    purchases: List[Dict[str, Any]],
    payments: List[Dict[str, Any]],
    ledger: List[Dict[str, Any]],
    db: Any = None,
) -> bytes:
    cfg = get_pdf_config(db)
    accent = PALETTE["navy"]
    styles = build_styles(cfg, accent_color=accent)

    sup_code = str(supplier.get("supplierId") or supplier.get("id") or "SUPP")
    company_name = supplier.get("companyName") or supplier.get("name") or "Supplier"
    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=True, title=f"Supplier Statement {sup_code}")

    gen_str = format_date(datetime.now().strftime("%Y-%m-%d %H:%M"), cfg, include_time=True)
    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg, styles, avail_w,
            doc_type="SUPPLIER ACCOUNT STATEMENT & RUNNING LEDGER",
            doc_number=sup_code,
            meta_lines=[f"<b>Generated:</b> {pdf_text(gen_str)}"],
            accent_color=accent,
        )
    )

    due = parse_money(supplier.get("outstandingBalance"))
    tot_pur = parse_money(supplier.get("totalPurchases"))
    tot_paid = sum(parse_money(p.get("amount")) for p in payments) or parse_money(supplier.get("totalPaid"))

    story.append(
        build_two_column_info_box(
            "Supplier / Distributor",
            [
                ("Company Name", company_name),
                ("Supplier ID", sup_code),
                ("Contact & Phone", f"{supplier.get('contactPerson') or '—'} | {supplier.get('phone') or '—'}"),
                ("GSTIN", supplier.get("gstin") or "—"),
            ],
            "Payable Summary",
            [
                ("Payment Terms", str(supplier.get("paymentTerms") or "Net 30")),
                ("Total Inward Purchases", format_currency(tot_pur, cfg)),
                ("Total Payments Made", format_currency(tot_paid, cfg)),
                ("Outstanding Payable", format_currency(due, cfg)),
            ],
            styles,
            avail_w,
            tint_bg=PALETTE["tint_blue"],
        )
    )
    story.append(Spacer(1, 10))

    kpi = build_kpi_strip(
        [
            ("Total Bills", str(len(purchases))),
            ("Total Payments", str(len(payments))),
            ("Total Purchased", format_currency(tot_pur, cfg)),
            ("Outstanding Due", format_currency(due, cfg)),
        ],
        styles,
        avail_w,
        accent_color=accent,
    )
    if kpi is not None:
        story.append(kpi)
        story.append(Spacer(1, 10))

    headers = ["Date", "Type", "Ref / Invoice #", "Particulars", "Debit (Payment)", "Credit (Bill)", "Running Balance"]
    rows: List[List[Any]] = []
    for row in ledger:
        d_amt = parse_money(row.get("debit"))
        c_amt = parse_money(row.get("credit"))
        bal = parse_money(row.get("runningBalance"))
        rows.append([
            format_date(row.get("date"), cfg),
            row.get("type") or "—",
            row.get("refNumber") or row.get("reference") or "—",
            row.get("particulars") or row.get("description") or "—",
            Paragraph(f"<font color='#059669'>{pdf_text(format_currency(d_amt, cfg))}</font>" if d_amt > 0 else "—", styles["td_r"]),
            format_currency(c_amt, cfg) if c_amt > 0 else "—",
            Paragraph(f"<b>{pdf_text(format_currency(bal, cfg))}</b>", styles["td_rb"]),
        ])

    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=scale_col_widths([72, 68, 105, 220, 88, 88, 95], avail_w),
            styles=styles,
            accent_color=accent,
            alignments=["C", "C", "L", "L", "R", "R", "R"],
            empty_message="No ledger transactions recorded for this supplier.",
        )
    )

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Supplier Account Statement", doc_ref=f"{sup_code} • {company_name}"))
    buffer.seek(0)
    return buffer.getvalue()
