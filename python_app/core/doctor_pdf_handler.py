# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Professional Doctor PDF Report Generator
Generates publication-quality hospital medical records and directories using ReportLab.
Features dynamic two-pass page numbering ('Page X of Y'), clean healthcare styling,
alternating table stripes, and text wrapping to prevent any overlapping.
"""

import io
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional

from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT, TA_JUSTIFY
from reportlab.pdfgen import canvas

# Colors
PRIMARY = colors.HexColor('#1E3A8A')       # Deep Medical Navy
SECONDARY = colors.HexColor('#0D9488')     # Teal Medical
ACCENT = colors.HexColor('#2563EB')        # Hospital Blue
TEXT_DARK = colors.HexColor('#0F172A')     # Slate 900
TEXT_MUTED = colors.HexColor('#64748B')    # Slate 500
BORDER_COLOR = colors.HexColor('#CBD5E1')  # Slate 300
BG_LIGHT = colors.HexColor('#F8FAFC')      # Slate 50
SUCCESS_COLOR = colors.HexColor('#059669') # Emerald 600

class NumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas to compute total page count dynamically
    and render 'Page X of Y' in footer.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_page_decorations(num_pages)
            super().showPage()
        super().save()

    def draw_page_decorations(self, page_count):
        self.saveState()
        self.setFont("Helvetica", 8)
        self.setFillColor(TEXT_MUTED)

        # Top Running Header on pages > 1
        if self._pageNumber > 1:
            self.drawString(36, 810, "AAROGYAM HOSPITAL & MEDICAL CENTER • DOCTOR DIRECTORY")
            gen_time_str = datetime.now().strftime("%d-%b-%Y")
            self.drawRightString(A4[0] - 36, 810, f"Confidential Internal Document • {gen_time_str}")
            self.setStrokeColor(BORDER_COLOR)
            self.setLineWidth(0.5)
            self.line(36, 804, A4[0] - 36, 804)

        # Bottom Running Footer on all pages
        self.setStrokeColor(BORDER_COLOR)
        self.setLineWidth(0.5)
        self.line(36, 38, A4[0] - 36, 38)

        footer_text = "Aarogyam Pharmacy POS & Clinical Information ERP • System Generated Medical Report"
        page_str = f"Page {self._pageNumber} of {page_count}"
        self.drawString(36, 26, footer_text)
        self.drawRightString(A4[0] - 36, 26, page_str)

        self.restoreState()

def format_currency(val: Any) -> str:
    try:
        num = float(val)
        return f"Rs. {num:,.2f}"
    except (ValueError, TypeError):
        return "Rs. 0.00"

def build_pdf_styles():
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=18,
        leading=22,
        textColor=PRIMARY,
        alignment=TA_LEFT
    )

    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=TEXT_MUTED,
        alignment=TA_LEFT
    )

    meta_style = ParagraphStyle(
        'DocMeta',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_DARK,
        alignment=TA_RIGHT
    )

    section_heading = ParagraphStyle(
        'SectionHeading',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=PRIMARY,
        spaceAfter=6
    )

    table_header = ParagraphStyle(
        'TH',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=colors.white,
        alignment=TA_LEFT
    )

    table_cell = ParagraphStyle(
        'TD',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_DARK,
        alignment=TA_LEFT
    )

    table_cell_bold = ParagraphStyle(
        'TDBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=11,
        textColor=TEXT_DARK,
        alignment=TA_LEFT
    )

    table_cell_right = ParagraphStyle(
        'TDRight',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_DARK,
        alignment=TA_RIGHT
    )

    table_cell_center = ParagraphStyle(
        'TDCenter',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=TEXT_DARK,
        alignment=TA_CENTER
    )

    status_active = ParagraphStyle(
        'StatusActive',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=7.5,
        leading=9,
        textColor=SUCCESS_COLOR,
        alignment=TA_CENTER
    )

    return {
        'title': title_style,
        'subtitle': subtitle_style,
        'meta': meta_style,
        'section': section_heading,
        'th': table_header,
        'td': table_cell,
        'td_bold': table_cell_bold,
        'td_right': table_cell_right,
        'td_center': table_cell_center,
        'status': status_active
    }

def generate_doctor_directory_pdf(
    doctors: List[Dict[str, Any]],
    report_filter: str = "All Doctors"
) -> bytes:
    """Generates a unified enterprise Doctor Directory PDF report."""
    from python_app.core.pdf_design_system import (
        PALETTE, build_report_pdf, format_currency, get_pdf_config, pdf_text, build_styles,
    )
    cfg = get_pdf_config()
    styles = build_styles(cfg, accent_color=PALETTE["primary"])

    active_count = sum(
        1 for d in doctors
        if (d.get('availabilityStatus') or d.get('availability_status') or '') in ('Available', 'Active', 'AVAILABLE', 'ACTIVE')
    )
    total_fee_avg = sum(float(d.get('generalFee') or d.get('consultation_fee') or 0) for d in doctors) / max(1, len(doctors))

    rows = []
    for d in doctors:
        d_id = d.get('doctorId') or d.get('doctor_id') or ''
        name = d.get('name') or f"Dr. {d.get('firstName', '')} {d.get('lastName', '')}".strip()
        qual = d.get('qualification') or ''
        name_cell = [Paragraph(f"<b>{pdf_text(name)}</b>", styles['td_b'])]
        if qual:
            name_cell.append(Paragraph(pdf_text(qual), styles['td_sub']))
        spec = d.get('specialization') or 'General Physician'
        dept = d.get('department') or 'General Medicine'
        mob = d.get('mobile') or d.get('mobile_number') or d.get('phone') or '—'
        fee_val = d.get('generalFee') or d.get('consultation_fee') or 500
        status = d.get('availabilityStatus') or d.get('availability_status') or 'Available'
        rows.append([
            str(d_id),
            name_cell,
            spec,
            dept,
            mob,
            format_currency(fee_val, cfg),
            status,
        ])

    return build_report_pdf(
        report_title="CLINICAL STAFF & DOCTOR DIRECTORY",
        report_subtitle="Medical Practitioner Registry",
        headers=["Doctor ID", "Doctor Name", "Specialization", "Department", "Mobile", "OPD Fee", "Status"],
        rows=rows,
        col_weights=[58, 120, 95, 85, 72, 60, 60],
        alignments=["L", "L", "L", "L", "L", "R", "C"],
        kpis=[
            ("Total Doctors", str(len(doctors))),
            ("Available Now", str(active_count)),
            ("Avg OPD Fee", format_currency(total_fee_avg, cfg)),
        ],
        filter_summary=report_filter,
        accent_color=PALETTE["primary"],
        landscape_mode=False,
    )


def generate_doctor_detailed_pdf(
    doctors: List[Dict[str, Any]]
) -> bytes:
    """Generates an in-depth clinical dossier PDF for doctors via centralized PDF system."""
    from python_app.core.pdf_design_system import (
        PALETTE, build_document_header, build_styles, build_two_column_info_box,
        build_data_table, create_doc_template, format_currency, get_pdf_config,
        make_canvas_factory, pdf_text, scale_col_widths,
    )
    cfg = get_pdf_config()
    styles = build_styles(cfg, accent_color=PALETTE["navy"])
    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(buffer, cfg, is_landscape=False, title="Clinical Doctor Dossiers")
    story: List[Any] = []

    for idx, d in enumerate(doctors):
        if idx > 0:
            story.append(PageBreak())

        d_id = d.get('doctorId') or d.get('doctor_id') or ''
        name = d.get('name') or f"Dr. {d.get('firstName', '')} {d.get('lastName', '')}".strip()
        spec = d.get('specialization') or 'General Physician'
        dept = d.get('department') or 'General Medicine'

        story.extend(
            build_document_header(
                cfg, styles, avail_w,
                doc_type="CLINICAL DOCTOR DOSSIER",
                doc_number=str(d_id),
                meta_lines=[
                    f"<b>Practitioner:</b> {pdf_text(name)}",
                    f"<b>Specialization:</b> {pdf_text(spec)} | {pdf_text(dept)}",
                    f"<b>Status:</b> {pdf_text(d.get('availabilityStatus') or d.get('availability_status') or 'Available')}",
                ],
                accent_color=PALETTE["navy"],
            )
        )

        quals = d.get('qualifications') or [d.get('qualification') or 'MBBS']
        quals_str = ", ".join(str(q) for q in quals) if isinstance(quals, list) else str(quals)
        story.append(
            build_two_column_info_box(
                "Personal & Registration Details",
                [
                    ("Gender / DOB", f"{d.get('gender') or '—'} | {d.get('dob') or d.get('date_of_birth') or '—'}"),
                    ("Mobile", d.get('mobile') or d.get('mobile_number') or '—'),
                    ("Email", d.get('email') or '—'),
                    ("Registration #", d.get('registrationNumber') or d.get('registration_number') or '—'),
                    ("Medical Council", d.get('medicalCouncil') or d.get('medical_council') or '—'),
                ],
                "Qualifications & Placement",
                [
                    ("Qualifications", quals_str),
                    ("Experience", f"{d.get('experienceYears') or d.get('experience_years') or 0} Years"),
                    ("Designation", d.get('designation') or 'Consultant'),
                    ("Department", dept),
                    ("Hospital / Branch", f"{d.get('clinicHospitalName') or d.get('hospital_name') or cfg['businessName']} ({d.get('branch') or 'Main'})"),
                ],
                styles,
                avail_w,
                tint_bg=PALETTE["tint_blue"],
            )
        )
        story.append(Spacer(1, 10))

        story.append(Paragraph("<b>Consultation Fee Schedule</b>", styles["section_title"]))
        story.append(
            build_data_table(
                headers=["General OPD", "Follow-up", "Emergency", "Video Consult", "Slot Duration", "Validity"],
                rows=[[
                    format_currency(d.get('generalFee') or d.get('consultation_fee') or 500, cfg),
                    format_currency(d.get('followUpFee') or d.get('follow_up_fee') or 300, cfg),
                    format_currency(d.get('emergencyFee') or d.get('emergency_fee') or 1000, cfg),
                    format_currency(d.get('videoFee') or d.get('video_consultation_fee') or 400, cfg),
                    f"{d.get('durationMinutes') or d.get('consultation_duration') or 15} Mins",
                    f"{d.get('followUpValidityDays') or d.get('follow_up_validity_days') or 7} Days",
                ]],
                col_widths=scale_col_widths([1, 1, 1, 1, 1, 1], avail_w),
                styles=styles,
                accent_color=PALETTE["navy"],
                alignments=["C", "C", "C", "C", "C", "C"],
            )
        )
        story.append(Spacer(1, 10))

        days = d.get('working_days') or d.get('workingDays') or ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
        if isinstance(days, str):
            days = [x.strip() for x in days.split(';') if x.strip()]
        days_str = ", ".join(days)
        m_shift = f"{d.get('morningStart') or d.get('morning_start') or '09:00'} - {d.get('morningEnd') or d.get('morning_end') or '13:00'}"
        e_shift = f"{d.get('eveningStart') or d.get('evening_start') or '17:00'} - {d.get('eveningEnd') or d.get('evening_end') or '20:30'}"
        addr = ", ".join(filter(None, [d.get('addressLine1') or d.get('address'), d.get('city'), d.get('state'), d.get('pincode')])) or "—"

        story.append(Paragraph("<b>OPD Schedule &amp; Clinic Location</b>", styles["section_title"]))
        story.append(
            build_data_table(
                headers=["Working Days", "Morning Shift", "Evening Shift", "Address"],
                rows=[[days_str, m_shift, e_shift, addr]],
                col_widths=scale_col_widths([2, 1.1, 1.1, 2.2], avail_w),
                styles=styles,
                accent_color=PALETTE["primary"],
                alignments=["L", "C", "C", "L"],
            )
        )

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title="Clinical Doctor Dossiers", doc_ref=f"{len(doctors)} Doctors"))
    buffer.seek(0)
    return buffer.getvalue()
