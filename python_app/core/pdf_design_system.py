# -*- coding: utf-8 -*-
"""
Aarogyam Enterprise PDF Design System
=====================================
Single, centralized ReportLab PDF layout engine, typography registry, Unicode font
support (English, Rupee symbol ₹, Hindi & Marathi Devanagari), business branding,
dynamic pagination, and reusable table/invoice/report components.

Used across all billing invoices, purchase GRNs, sales/supplier returns,
payment receipts, party ledgers/statements, directories, and all 17+ reports.
"""

from __future__ import annotations

import base64
import io
import os
import re
from datetime import datetime
from typing import Any, Dict, List, Optional, Sequence, Tuple
from xml.sax.saxutils import escape as _xml_escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, A5, LETTER, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.platypus import (
    HRFlowable,
    Image,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

# ---------------------------------------------------------------------------
# Color Palette (Medical Enterprise Design System)
# ---------------------------------------------------------------------------
PALETTE = {
    "primary": "#0F766E",       # Medical Teal
    "primary_dark": "#115E59",
    "navy": "#1E3A8A",          # Clinical Navy
    "blue": "#2563EB",
    "violet": "#7C3AED",        # Sales Return Violet
    "crimson": "#DC2626",       # Debit Note / Due Red
    "emerald": "#059669",       # Paid / Positive Emerald
    "amber": "#D97706",         # Warning Amber
    "ink": "#0F172A",           # Slate 900
    "text": "#1E293B",          # Slate 800
    "muted": "#64748B",         # Slate 500
    "light_text": "#475569",    # Slate 600
    "border": "#CBD5E1",        # Slate 300
    "grid": "#E2E8F0",          # Slate 200
    "surface": "#F8FAFC",       # Slate 50
    "surface_alt": "#F1F5F9",   # Slate 100
    "tint_teal": "#F0FDFA",
    "tint_blue": "#EFF6FF",
    "tint_red": "#FEF2F2",
    "tint_violet": "#F5F3FF",
}

DEFAULT_TERMS = (
    "1. Goods once sold will be returned/exchanged only with the original bill within configured policy days and intact strip condition.<br/>"
    "2. Cold-chain, refrigerated, and Schedule X items are non-returnable unless damaged prior to delivery.<br/>"
    "3. Please verify batch, expiry date, and dosage instructions before consumption."
)

# ---------------------------------------------------------------------------
# Unicode TrueType Font Registry (Fast, Lazy & Thread-Safe)
# ---------------------------------------------------------------------------
import threading

_FONT_LOCK = threading.RLock()
_AVAILABLE_FAMILIES: Dict[str, Tuple[str, str, bool]] = {
    "Helvetica": ("Helvetica", "Helvetica-Bold", False),
}
_ATTEMPTED_FAMILIES: set = {"Helvetica"}


def _find_font_fast(filename: str) -> Optional[str]:
    win_fonts_dir = os.path.join(os.environ.get("WINDIR", "C:\\Windows"), "Fonts")
    project_fonts_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
        "assets",
        "fonts",
    )
    direct_dirs = [
        project_fonts_dir,
        win_fonts_dir,
        "/usr/share/fonts/truetype/dejavu",
        "/usr/share/fonts/truetype",
        "/usr/local/share/fonts",
    ]
    for d in direct_dirs:
        if d and os.path.isdir(d):
            candidate = os.path.join(d, filename)
            if os.path.isfile(candidate):
                return candidate
    if os.path.isdir(project_fonts_dir):
        for root, _, files in os.walk(project_fonts_dir):
            for f in files:
                if f.lower() == filename.lower():
                    return os.path.join(root, f)
    return None


def _ensure_family_registered(family: str) -> bool:
    with _FONT_LOCK:
        if family in _AVAILABLE_FAMILIES:
            return True
        if family in _ATTEMPTED_FAMILIES:
            return False
        _ATTEMPTED_FAMILIES.add(family)

        if family == "NirmalaUI":
            p = _find_font_fast("Nirmala.ttc")
            if p:
                try:
                    pdfmetrics.registerFont(TTFont("NirmalaUI", p, subfontIndex=0))
                    pdfmetrics.registerFont(TTFont("NirmalaUI-Bold", p, subfontIndex=1))
                    pdfmetrics.registerFontFamily("NirmalaUI", normal="NirmalaUI", bold="NirmalaUI-Bold", italic="NirmalaUI", boldItalic="NirmalaUI-Bold")
                    _AVAILABLE_FAMILIES["NirmalaUI"] = ("NirmalaUI", "NirmalaUI-Bold", True)
                    return True
                except Exception:
                    return False

        elif family == "DejaVuSans":
            reg = _find_font_fast("DejaVuSans.ttf")
            bold = _find_font_fast("DejaVuSans-Bold.ttf") or reg
            if reg:
                try:
                    pdfmetrics.registerFont(TTFont("DejaVuSans", reg))
                    pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", bold))
                    pdfmetrics.registerFontFamily("DejaVuSans", normal="DejaVuSans", bold="DejaVuSans-Bold", italic="DejaVuSans", boldItalic="DejaVuSans-Bold")
                    _AVAILABLE_FAMILIES["DejaVuSans"] = ("DejaVuSans", "DejaVuSans-Bold", True)
                    return True
                except Exception:
                    return False

        elif family == "Arial":
            reg = _find_font_fast("arial.ttf")
            bold = _find_font_fast("arialbd.ttf") or reg
            if reg:
                try:
                    pdfmetrics.registerFont(TTFont("ArialUni", reg))
                    pdfmetrics.registerFont(TTFont("ArialUni-Bold", bold))
                    ital = _find_font_fast("ariali.ttf") or reg
                    bi = _find_font_fast("arialbi.ttf") or bold
                    pdfmetrics.registerFont(TTFont("ArialUni-Italic", ital))
                    pdfmetrics.registerFont(TTFont("ArialUni-BoldItalic", bi))
                    pdfmetrics.registerFontFamily("ArialUni", normal="ArialUni", bold="ArialUni-Bold", italic="ArialUni-Italic", boldItalic="ArialUni-BoldItalic")
                    _AVAILABLE_FAMILIES["Arial"] = ("ArialUni", "ArialUni-Bold", True)
                    return True
                except Exception:
                    return False

        elif family == "Calibri":
            reg = _find_font_fast("calibri.ttf")
            bold = _find_font_fast("calibrib.ttf") or reg
            if reg:
                try:
                    pdfmetrics.registerFont(TTFont("CalibriUni", reg))
                    pdfmetrics.registerFont(TTFont("CalibriUni-Bold", bold))
                    pdfmetrics.registerFontFamily("CalibriUni", normal="CalibriUni", bold="CalibriUni-Bold", italic="CalibriUni", boldItalic="CalibriUni-Bold")
                    _AVAILABLE_FAMILIES["Calibri"] = ("CalibriUni", "CalibriUni-Bold", True)
                    return True
                except Exception:
                    return False
        return False


def _init_fonts() -> None:
    resolve_font_pair("NirmalaUI")


def warm_pdf_engine() -> None:
    """Pre-warm configured PDF font family in background at app startup."""
    try:
        cfg = get_pdf_config()
        resolve_font_pair(cfg.get("defaultFontFamily", "NirmalaUI"))
    except Exception:
        resolve_font_pair("NirmalaUI")


def resolve_font_pair(preferred: str = "NirmalaUI") -> Tuple[str, str, bool]:
    """Returns (regular_font_name, bold_font_name, supports_rupee_glyph)."""
    if preferred and _ensure_family_registered(preferred):
        return _AVAILABLE_FAMILIES[preferred]
    for candidate in ("NirmalaUI", "Arial", "DejaVuSans", "Calibri", "Helvetica"):
        if _ensure_family_registered(candidate):
            return _AVAILABLE_FAMILIES[candidate]
    return ("Helvetica", "Helvetica-Bold", False)
    return ("Helvetica", "Helvetica-Bold", False)


# ---------------------------------------------------------------------------
# Centralized PDF Configuration Loader
# ---------------------------------------------------------------------------
def get_pdf_config(db: Any = None, overrides: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Merge centralized SettingsManager ('general', 'billing', 'pdf') with db.get_settings()
    so every PDF automatically reflects configured store identity, logo, paper size,
    fonts, header/footer toggles, date/currency format, and signature labels.
    """
    app_all: Dict[str, Any] = {}
    try:
        from backend.settings_manager import get_settings_manager
        app_all = get_settings_manager().get_all() or {}
    except Exception:
        app_all = {}

    gen = app_all.get("general", {}) if isinstance(app_all.get("general"), dict) else {}
    bill_cfg = app_all.get("billing", {}) if isinstance(app_all.get("billing"), dict) else {}
    pdf_cfg = app_all.get("pdf", {}) if isinstance(app_all.get("pdf"), dict) else {}

    # Also inspect db.get_settings() in case legacy PUT /api/settings updated it directly
    db_set = None
    if db is not None and hasattr(db, "get_settings"):
        try:
            db_set = db.get_settings()
        except Exception:
            db_set = None

    def _pick(*vals, default: Any = "") -> Any:
        for v in vals:
            if v is not None and str(v).strip() != "":
                return v
        return default

    shop_name = _pick(
        pdf_cfg.get("businessName"),
        gen.get("shopName"),
        getattr(db_set, "shopName", None),
        default="Aarogyam Pharmacy & Clinic",
    )
    tagline = _pick(
        pdf_cfg.get("businessTagline"),
        gen.get("shopTagline"),
        default="Retail Pharmacy & Healthcare Solutions",
    )
    address = _pick(
        pdf_cfg.get("businessAddress"),
        gen.get("shopAddress"),
        getattr(db_set, "shopAddress", None),
        default="",
    )
    phone = _pick(
        pdf_cfg.get("businessPhone"),
        gen.get("shopPhone"),
        getattr(db_set, "shopPhone", None),
        default="",
    )
    email = _pick(
        pdf_cfg.get("businessEmail"),
        gen.get("shopEmail"),
        getattr(db_set, "shopEmail", None),
        default="",
    )
    gstin = _pick(
        pdf_cfg.get("businessGstin"),
        gen.get("shopGstin"),
        getattr(db_set, "shopGstin", None),
        default="",
    )
    dl = _pick(
        pdf_cfg.get("businessDrugLicense"),
        gen.get("shopDrugLicense"),
        getattr(db_set, "shopDrugLicense", None),
        default="",
    )
    reg_details = _pick(
        pdf_cfg.get("registrationDetails"),
        gen.get("shopFssaiLicense"),
        default="",
    )

    preferred_font = _pick(pdf_cfg.get("defaultFontFamily"), default="NirmalaUI")
    font_reg, font_bold, supports_rupee = resolve_font_pair(preferred_font)

    raw_symbol = _pick(
        pdf_cfg.get("currencySymbol"),
        gen.get("currencySymbol"),
        default="₹",
    )
    # Never emit tofu boxes if active fallback font lacks the Rupee glyph
    if "₹" in str(raw_symbol) and not supports_rupee:
        raw_symbol = "Rs."

    paper_raw = str(_pick(pdf_cfg.get("defaultPaperSize"), bill_cfg.get("paperSize"), default="A4")).upper()
    if paper_raw not in ("A4", "LETTER", "A5"):
        paper_raw = "A4"

    cfg: Dict[str, Any] = {
        "businessName": str(shop_name),
        "businessTagline": str(tagline),
        "businessAddress": str(address),
        "businessPhone": str(phone),
        "businessEmail": str(email),
        "businessGstin": str(gstin).strip(),
        "businessDrugLicense": str(dl).strip(),
        "registrationDetails": str(reg_details).strip(),
        "logoDataUrl": str(pdf_cfg.get("logoDataUrl") or ""),
        "logoMaxWidthPt": float(pdf_cfg.get("logoMaxWidthPt") or 46),
        "logoMaxHeightPt": float(pdf_cfg.get("logoMaxHeightPt") or 40),
        "defaultPaperSize": paper_raw,
        "defaultFontFamily": preferred_font,
        "fontRegular": font_reg,
        "fontBold": font_bold,
        "supportsRupee": supports_rupee,
        "accentColor": _pick(pdf_cfg.get("accentColor"), default=PALETTE["primary"]),
        "showHeader": bool(pdf_cfg.get("showHeader", True)),
        "showFooter": bool(pdf_cfg.get("showFooter", True)),
        "showPageNumbers": bool(pdf_cfg.get("showPageNumbers", True)),
        "showLogo": bool(pdf_cfg.get("showLogo", True)),
        "showGstin": bool(pdf_cfg.get("showGstin", True)),
        "showDrugLicense": bool(pdf_cfg.get("showDrugLicense", True)),
        "dateFormat": _pick(pdf_cfg.get("dateFormat"), gen.get("dateFormat"), default="DD/MM/YYYY"),
        "timeFormat": _pick(gen.get("timeFormat"), default="12h"),
        "currencySymbol": str(raw_symbol),
        "currencyFormat": _pick(pdf_cfg.get("currencyFormat"), default="indian"),
        "headerText": _pick(pdf_cfg.get("headerText"), bill_cfg.get("printHeader"), default=""),
        "footerText": _pick(
            pdf_cfg.get("footerText"),
            bill_cfg.get("printFooter"),
            getattr(db_set, "receiptFooter", None),
            default="Thank you for choosing us! Wishing you good health.",
        ),
        "authorizedSignatoryLabel": _pick(
            pdf_cfg.get("authorizedSignatoryLabel"),
            default="Authorised Pharmacist / Signatory",
        ),
        "authorizedSignatoryName": str(pdf_cfg.get("authorizedSignatoryName") or ""),
        "showSignatureBlock": bool(pdf_cfg.get("showSignatureBlock", True)),
        "termsAndConditions": _pick(pdf_cfg.get("termsAndConditions"), default=DEFAULT_TERMS),
    }

    if overrides:
        cfg.update({k: v for k, v in overrides.items() if v is not None})
        font_reg, font_bold, supports_rupee = resolve_font_pair(cfg["defaultFontFamily"])
        cfg["fontRegular"] = font_reg
        cfg["fontBold"] = font_bold
        cfg["supportsRupee"] = supports_rupee

    return cfg


def get_pagesize(cfg: Dict[str, Any], is_landscape: bool = False) -> Tuple[float, float]:
    key = str(cfg.get("defaultPaperSize") or "A4").upper()
    base = {"A4": A4, "LETTER": LETTER, "A5": A5}.get(key, A4)
    return landscape(base) if is_landscape else base


# ---------------------------------------------------------------------------
# Formatting & Safety Utilities
# ---------------------------------------------------------------------------
def pdf_text(val: Any, fallback: str = "") -> str:
    """Safely XML-escape any text destined for a ReportLab Paragraph."""
    if val is None:
        return _xml_escape(fallback)
    s = str(val).strip()
    if not s:
        return _xml_escape(fallback)
    return _xml_escape(s)


def safe_money(val: Any) -> float:
    if val is None or val == "":
        return 0.0
    if isinstance(val, (int, float)):
        return float(val)
    try:
        cleaned = re.sub(r"[^\d.\-]", "", str(val))
        return float(cleaned) if cleaned else 0.0
    except Exception:
        return 0.0


def format_indian_number(amount: float, decimals: int = 2) -> str:
    neg = amount < 0
    val = abs(float(amount))
    s = f"{val:.{decimals}f}"
    if "." in s:
        int_part, dec_part = s.split(".", 1)
    else:
        int_part, dec_part = s, ""

    if len(int_part) <= 3:
        grouped = int_part
    else:
        last3 = int_part[-3:]
        rest = int_part[:-3]
        chunks = []
        while len(rest) > 2:
            chunks.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            chunks.append(rest)
        chunks.reverse()
        grouped = ",".join(chunks) + "," + last3

    res = f"{grouped}.{dec_part}" if decimals > 0 else grouped
    return f"-{res}" if neg else res


def format_currency(amount: Any, cfg: Optional[Dict[str, Any]] = None, include_symbol: bool = True) -> str:
    val = safe_money(amount)
    fmt = (cfg or {}).get("currencyFormat", "indian")
    sym = (cfg or {}).get("currencySymbol", "₹")
    if not (cfg or {}).get("supportsRupee", True) and "₹" in sym:
        sym = "Rs."

    neg = val < 0
    abs_val = abs(val)
    num_str = format_indian_number(abs_val, 2) if fmt == "indian" else f"{abs_val:,.2f}"
    prefix = f"{sym} " if (include_symbol and sym == "Rs.") else (sym if include_symbol else "")
    return f"-{prefix}{num_str}" if neg else f"{prefix}{num_str}"


def format_date(val: Any, cfg: Optional[Dict[str, Any]] = None, include_time: bool = False) -> str:
    if not val:
        return "—"
    s = str(val).strip()
    if not s:
        return "—"

    parsed: Optional[datetime] = None
    clean = s.replace("Z", "")
    for fmt in (
        "%Y-%m-%dT%H:%M:%S.%f",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%d-%b-%Y",
    ):
        try:
            parsed = datetime.strptime(clean[:26], fmt)
            break
        except Exception:
            continue

    if parsed is None:
        m = re.search(r"(\d{4}-\d{2}-\d{2})", s)
        if m:
            try:
                parsed = datetime.strptime(m.group(1), "%Y-%m-%d")
            except Exception:
                pass

    if parsed is None:
        return s[:19] if include_time else s[:10]

    date_fmt = (cfg or {}).get("dateFormat", "DD/MM/YYYY")
    py_date_fmt = {
        "DD/MM/YYYY": "%d/%m/%Y",
        "MM/DD/YYYY": "%m/%d/%Y",
        "YYYY-MM-DD": "%Y-%m-%d",
        "DD-MMM-YYYY": "%d-%b-%Y",
    }.get(date_fmt, "%d/%m/%Y")

    out = parsed.strftime(py_date_fmt)
    if include_time and ("T" in s or ":" in s):
        time_fmt = "%I:%M %p" if (cfg or {}).get("timeFormat", "12h") == "12h" else "%H:%M"
        out = f"{out} {parsed.strftime(time_fmt)}"
    return out


_ONES = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
]
_TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]


def _two_digits_words(n: int) -> str:
    if n == 0:
        return ""
    if n < 20:
        return _ONES[n]
    return (_TENS[n // 10] + (" " + _ONES[n % 10] if n % 10 else "")).strip()


def _three_digits_words(n: int) -> str:
    if n == 0:
        return ""
    h = n // 100
    rem = n % 100
    parts = []
    if h:
        parts.append(f"{_ONES[h]} Hundred")
    if rem:
        parts.append(_two_digits_words(rem))
    return " ".join(parts)


def amount_to_indian_words(amount: Any) -> str:
    val = round(abs(safe_money(amount)), 2)
    rupees = int(val)
    paise = int(round((val - rupees) * 100))

    if rupees == 0:
        rupee_words = "Zero"
    else:
        parts = []
        crore = rupees // 10_000_000
        rem = rupees % 10_000_000
        lakh = rem // 100_000
        rem %= 100_000
        thousand = rem // 1_000
        rem %= 1_000
        if crore:
            parts.append(f"{_three_digits_words(crore)} Crore")
        if lakh:
            parts.append(f"{_two_digits_words(lakh)} Lakh")
        if thousand:
            parts.append(f"{_two_digits_words(thousand)} Thousand")
        if rem:
            parts.append(_three_digits_words(rem))
        rupee_words = " ".join(parts)

    if paise > 0:
        return f"Rupees {rupee_words} and {_two_digits_words(paise)} Paise Only"
    return f"Rupees {rupee_words} Only"


# ---------------------------------------------------------------------------
# Logo Flowable Loader
# ---------------------------------------------------------------------------
def build_logo_flowable(cfg: Dict[str, Any]) -> Optional[Image]:
    if not cfg.get("showLogo", True):
        return None
    src = str(cfg.get("logoDataUrl") or "").strip()
    if not src:
        return None
    try:
        raw_bytes: Optional[bytes] = None
        if src.startswith("data:image/"):
            _, b64 = src.split(",", 1)
            raw_bytes = base64.b64decode(b64)
        elif os.path.isfile(src):
            with open(src, "rb") as f:
                raw_bytes = f.read()
        if not raw_bytes:
            return None

        img_buf = io.BytesIO(raw_bytes)
        max_w = float(cfg.get("logoMaxWidthPt") or 46)
        max_h = float(cfg.get("logoMaxHeightPt") or 40)
        return Image(img_buf, width=max_w, height=max_h, kind="proportional")
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Typography Style Factory
# ---------------------------------------------------------------------------
def build_styles(cfg: Dict[str, Any], accent_color: Optional[str] = None) -> Dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()["Normal"]
    reg = cfg["fontRegular"]
    bold = cfg["fontBold"]
    accent = colors.HexColor(accent_color or cfg.get("accentColor") or PALETTE["primary"])

    return {
        "brand_title": ParagraphStyle(
            "PdfBrandTitle", parent=base, fontName=bold, fontSize=15, leading=19,
            textColor=colors.HexColor(PALETTE["ink"]), alignment=TA_LEFT,
        ),
        "brand_sub": ParagraphStyle(
            "PdfBrandSub", parent=base, fontName=reg, fontSize=8, leading=11,
            textColor=colors.HexColor(PALETTE["light_text"]), alignment=TA_LEFT,
        ),
        "doc_badge": ParagraphStyle(
            "PdfDocBadge", parent=base, fontName=bold, fontSize=10, leading=13,
            textColor=accent, alignment=TA_RIGHT,
        ),
        "doc_num": ParagraphStyle(
            "PdfDocNum", parent=base, fontName=bold, fontSize=10.5, leading=14,
            textColor=colors.HexColor(PALETTE["ink"]), alignment=TA_RIGHT,
        ),
        "doc_meta_r": ParagraphStyle(
            "PdfDocMetaR", parent=base, fontName=reg, fontSize=8, leading=11,
            textColor=colors.HexColor(PALETTE["light_text"]), alignment=TA_RIGHT,
        ),
        "section_title": ParagraphStyle(
            "PdfSectionTitle", parent=base, fontName=bold, fontSize=9.5, leading=13,
            textColor=colors.HexColor(PALETTE["ink"]), spaceBefore=4, spaceAfter=4,
        ),
        "card_label": ParagraphStyle(
            "PdfCardLabel", parent=base, fontName=bold, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["muted"]),
        ),
        "card_value": ParagraphStyle(
            "PdfCardValue", parent=base, fontName=reg, fontSize=8, leading=11,
            textColor=colors.HexColor(PALETTE["ink"]),
        ),
        "card_value_b": ParagraphStyle(
            "PdfCardValueB", parent=base, fontName=bold, fontSize=8.5, leading=11,
            textColor=colors.HexColor(PALETTE["ink"]),
        ),
        "th": ParagraphStyle(
            "PdfTH", parent=base, fontName=bold, fontSize=7.5, leading=9.5,
            textColor=colors.white, alignment=TA_LEFT,
        ),
        "th_c": ParagraphStyle(
            "PdfTHC", parent=base, fontName=bold, fontSize=7.5, leading=9.5,
            textColor=colors.white, alignment=TA_CENTER,
        ),
        "th_r": ParagraphStyle(
            "PdfTHR", parent=base, fontName=bold, fontSize=7.5, leading=9.5,
            textColor=colors.white, alignment=TA_RIGHT,
        ),
        "td": ParagraphStyle(
            "PdfTD", parent=base, fontName=reg, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["text"]), alignment=TA_LEFT,
        ),
        "td_b": ParagraphStyle(
            "PdfTDB", parent=base, fontName=bold, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["ink"]), alignment=TA_LEFT,
        ),
        "td_c": ParagraphStyle(
            "PdfTDC", parent=base, fontName=reg, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["text"]), alignment=TA_CENTER,
        ),
        "td_r": ParagraphStyle(
            "PdfTDR", parent=base, fontName=reg, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["text"]), alignment=TA_RIGHT,
        ),
        "td_rb": ParagraphStyle(
            "PdfTDRB", parent=base, fontName=bold, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["ink"]), alignment=TA_RIGHT,
        ),
        "td_sub": ParagraphStyle(
            "PdfTDSub", parent=base, fontName=reg, fontSize=6.8, leading=8.5,
            textColor=colors.HexColor(PALETTE["muted"]), alignment=TA_LEFT,
        ),
        "kpi_label": ParagraphStyle(
            "PdfKpiLabel", parent=base, fontName=bold, fontSize=7, leading=9,
            textColor=colors.HexColor(PALETTE["muted"]), alignment=TA_CENTER,
        ),
        "kpi_value": ParagraphStyle(
            "PdfKpiValue", parent=base, fontName=bold, fontSize=10, leading=13,
            textColor=colors.HexColor(PALETTE["ink"]), alignment=TA_CENTER,
        ),
        "normal": ParagraphStyle(
            "PdfNormal", parent=base, fontName=reg, fontSize=8, leading=11,
            textColor=colors.HexColor(PALETTE["text"]),
        ),
        "bold": ParagraphStyle(
            "PdfBold", parent=base, fontName=bold, fontSize=8, leading=11,
            textColor=colors.HexColor(PALETTE["ink"]),
        ),
        "small": ParagraphStyle(
            "PdfSmall", parent=base, fontName=reg, fontSize=7.2, leading=9.5,
            textColor=colors.HexColor(PALETTE["light_text"]),
        ),
        "sig_left": ParagraphStyle(
            "PdfSigLeft", parent=base, fontName=reg, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["light_text"]), alignment=TA_LEFT,
        ),
        "sig_right": ParagraphStyle(
            "PdfSigRight", parent=base, fontName=reg, fontSize=7.5, leading=10,
            textColor=colors.HexColor(PALETTE["ink"]), alignment=TA_RIGHT,
        ),
    }


# ---------------------------------------------------------------------------
# Two-Pass Enterprise Canvas (Page X of Y + Adaptive Portrait/Landscape Header & Footer)
# ---------------------------------------------------------------------------
class EnterpriseNumberedCanvas(canvas.Canvas):
    """Two-pass canvas rendering crisp running continuation headers and Page X of Y footers."""

    def __init__(self, *args, cfg: Optional[Dict[str, Any]] = None, doc_title: str = "", doc_ref: str = "", **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states: List[Dict[str, Any]] = []
        self._cfg = cfg or {}
        self._doc_title = doc_title
        self._doc_ref = doc_ref

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_decorations(total_pages)
            super().showPage()
        super().save()

    def _draw_decorations(self, page_count: int):
        cfg = self._cfg
        page_w, page_h = self._pagesize
        margin_x = 28.0
        font_reg = cfg.get("fontRegular", "Helvetica")
        font_bold = cfg.get("fontBold", "Helvetica-Bold")
        muted = colors.HexColor(PALETTE["muted"])
        border = colors.HexColor(PALETTE["border"])

        self.saveState()

        # Continuation Running Header on page >= 2
        if cfg.get("showHeader", True) and self._pageNumber > 1:
            top_y = page_h - 22.0
            self.setFont(font_bold, 7.5)
            self.setFillColor(colors.HexColor(PALETTE["ink"]))
            left_hdr = cfg.get("businessName", "Aarogyam Pharmacy")
            if self._doc_title:
                left_hdr = f"{left_hdr}  •  {self._doc_title}"
            self.drawString(margin_x, top_y, left_hdr[:95])

            self.setFont(font_reg, 7.5)
            self.setFillColor(muted)
            right_hdr = self._doc_ref or format_date(datetime.now().strftime("%Y-%m-%d"), cfg)
            self.drawRightString(page_w - margin_x, top_y, right_hdr)

            self.setStrokeColor(border)
            self.setLineWidth(0.5)
            self.line(margin_x, top_y - 4.0, page_w - margin_x, top_y - 4.0)

        # Running Footer on every page
        if cfg.get("showFooter", True) or cfg.get("showPageNumbers", True):
            line_y = 30.0
            text_y = 19.0
            self.setStrokeColor(border)
            self.setLineWidth(0.5)
            self.line(margin_x, line_y, page_w - margin_x, line_y)

            self.setFont(font_reg, 7.2)
            self.setFillColor(muted)
            if cfg.get("showFooter", True):
                ftr = str(cfg.get("footerText") or cfg.get("businessName") or "").strip()
                gen_ts = format_date(datetime.now().strftime("%Y-%m-%d %H:%M"), cfg, include_time=True)
                left_ftr = f"{ftr[:75]}  |  Generated: {gen_ts}" if ftr else f"Generated: {gen_ts}"
                self.drawString(margin_x, text_y, left_ftr)

            if cfg.get("showPageNumbers", True):
                self.setFont(font_bold, 7.5)
                self.drawRightString(page_w - margin_x, text_y, f"Page {self._pageNumber} of {page_count}")

        self.restoreState()


def make_canvas_factory(cfg: Dict[str, Any], doc_title: str = "", doc_ref: str = ""):
    def _factory(*args, **kwargs):
        return EnterpriseNumberedCanvas(*args, cfg=cfg, doc_title=doc_title, doc_ref=doc_ref, **kwargs)
    return _factory


def create_doc_template(
    buffer: io.BytesIO,
    cfg: Dict[str, Any],
    is_landscape: bool = False,
    title: str = "Medical Document",
    margin_x: float = 28.0,
    top_margin: float = 34.0,
    bottom_margin: float = 40.0,
) -> Tuple[SimpleDocTemplate, float]:
    """Create configured SimpleDocTemplate and return (doc, available_content_width)."""
    pagesize = get_pagesize(cfg, is_landscape=is_landscape)
    doc = SimpleDocTemplate(
        buffer,
        pagesize=pagesize,
        leftMargin=margin_x,
        rightMargin=margin_x,
        topMargin=top_margin,
        bottomMargin=bottom_margin,
        title=title,
        author=cfg.get("businessName", "Aarogyam Pharmacy ERP"),
    )
    return doc, float(pagesize[0] - (2 * margin_x))


# ---------------------------------------------------------------------------
# Reusable Document Building Blocks
# ---------------------------------------------------------------------------
def build_document_header(
    cfg: Dict[str, Any],
    styles: Dict[str, ParagraphStyle],
    avail_width: float,
    doc_type: str,
    doc_number: str = "",
    meta_lines: Optional[List[str]] = None,
    accent_color: Optional[str] = None,
) -> List[Any]:
    """Build executive letterhead block with optional logo, configurable GSTIN/DL, and doc meta."""
    accent_hex = accent_color or cfg.get("accentColor") or PALETTE["primary"]
    flowables: List[Any] = []

    if cfg.get("headerText"):
        banner = Table(
            [[Paragraph(f"<b>{pdf_text(cfg['headerText'])}</b>", styles["small"])]],
            colWidths=[avail_width],
        )
        banner.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(PALETTE["surface_alt"])),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("TOPPADDING", (0, 0), (-1, -1), 3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ("LINEBELOW", (0, 0), (-1, -1), 0.5, colors.HexColor(PALETTE["border"])),
        ]))
        flowables.append(banner)
        flowables.append(Spacer(1, 5))

    left_lines: List[Any] = [
        Paragraph(pdf_text(cfg["businessName"]), styles["brand_title"]),
    ]
    if cfg.get("businessTagline"):
        left_lines.append(Paragraph(pdf_text(cfg["businessTagline"]), styles["brand_sub"]))
    if cfg.get("businessAddress"):
        left_lines.append(Paragraph(pdf_text(cfg["businessAddress"]), styles["brand_sub"]))

    contact_parts = []
    if cfg.get("businessPhone"):
        contact_parts.append(f"<b>Ph:</b> {pdf_text(cfg['businessPhone'])}")
    if cfg.get("businessEmail"):
        contact_parts.append(f"<b>Email:</b> {pdf_text(cfg['businessEmail'])}")
    if contact_parts:
        left_lines.append(Paragraph("  |  ".join(contact_parts), styles["brand_sub"]))

    reg_parts = []
    if cfg.get("showDrugLicense", True) and cfg.get("businessDrugLicense"):
        reg_parts.append(f"<b>D.L. No:</b> {pdf_text(cfg['businessDrugLicense'])}")
    if cfg.get("showGstin", True) and cfg.get("businessGstin"):
        reg_parts.append(f"<b>GSTIN:</b> {pdf_text(cfg['businessGstin'])}")
    if cfg.get("registrationDetails"):
        reg_parts.append(f"<b>Reg:</b> {pdf_text(cfg['registrationDetails'])}")
    if reg_parts:
        left_lines.append(Paragraph("  |  ".join(reg_parts), styles["brand_sub"]))

    right_lines: List[Any] = [
        Paragraph(pdf_text(doc_type.upper()), styles["doc_badge"]),
    ]
    if doc_number:
        right_lines.append(Spacer(1, 2))
        right_lines.append(Paragraph(pdf_text(doc_number), styles["doc_num"]))
    for line in (meta_lines or []):
        right_lines.append(Paragraph(line, styles["doc_meta_r"]))

    logo_img = build_logo_flowable(cfg)
    right_w = min(215.0, avail_width * 0.40)

    if logo_img is not None:
        logo_w = float(cfg.get("logoMaxWidthPt") or 46) + 8.0
        left_w = max(140.0, avail_width - logo_w - right_w)
        hdr_tbl = Table([[logo_img, left_lines, right_lines]], colWidths=[logo_w, left_w, right_w])
        hdr_tbl.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))
    else:
        left_w = avail_width - right_w
        hdr_tbl = Table([[left_lines, right_lines]], colWidths=[left_w, right_w])
        hdr_tbl.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("TOPPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
        ]))

    flowables.append(hdr_tbl)
    flowables.append(Spacer(1, 6))
    flowables.append(
        HRFlowable(width="100%", thickness=1.5, color=colors.HexColor(accent_hex), spaceBefore=0, spaceAfter=8)
    )
    return flowables


def build_two_column_info_box(
    left_heading: str,
    left_items: List[Tuple[str, str]],
    right_heading: str,
    right_items: List[Tuple[str, str]],
    styles: Dict[str, ParagraphStyle],
    avail_width: float,
    tint_bg: str = PALETTE["surface"],
    border_hex: str = PALETTE["border"],
) -> Table:
    """Crisp two-card metadata grid that wraps safely and never overflows horizontally."""

    def _card_block(heading: str, rows: List[Tuple[str, str]]) -> List[Any]:
        out: List[Any] = [Paragraph(f"<b>{pdf_text(heading.upper())}</b>", styles["card_label"]), Spacer(1, 2)]
        for k, v in rows:
            val_str = str(v).strip() if v is not None else "—"
            if not val_str:
                val_str = "—"
            out.append(Paragraph(f"<b>{pdf_text(k)}:</b> {pdf_text(val_str)}", styles["card_value"]))
        return out

    col_w = (avail_width - 8.0) / 2.0
    tbl = Table(
        [[_card_block(left_heading, left_items), "", _card_block(right_heading, right_items)]],
        colWidths=[col_w, 8.0, col_w],
    )
    tbl.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BACKGROUND", (0, 0), (0, 0), colors.HexColor(tint_bg)),
        ("BACKGROUND", (2, 0), (2, 0), colors.HexColor(tint_bg)),
        ("BOX", (0, 0), (0, 0), 0.6, colors.HexColor(border_hex)),
        ("BOX", (2, 0), (2, 0), 0.6, colors.HexColor(border_hex)),
        ("LEFTPADDING", (0, 0), (0, 0), 7),
        ("RIGHTPADDING", (0, 0), (0, 0), 7),
        ("TOPPADDING", (0, 0), (0, 0), 6),
        ("BOTTOMPADDING", (0, 0), (0, 0), 6),
        ("LEFTPADDING", (2, 0), (2, 0), 7),
        ("RIGHTPADDING", (2, 0), (2, 0), 7),
        ("TOPPADDING", (2, 0), (2, 0), 6),
        ("BOTTOMPADDING", (2, 0), (2, 0), 6),
        ("LEFTPADDING", (1, 0), (1, 0), 0),
        ("RIGHTPADDING", (1, 0), (1, 0), 0),
    ]))
    return tbl


def build_kpi_strip(
    kpis: List[Tuple[str, str]],
    styles: Dict[str, ParagraphStyle],
    avail_width: float,
    accent_color: str = PALETTE["primary"],
) -> Optional[Table]:
    if not kpis:
        return None
    n = len(kpis)
    col_w = avail_width / n
    cells = []
    for label, value in kpis:
        cells.append([
            Paragraph(pdf_text(label.upper()), styles["kpi_label"]),
            Paragraph(pdf_text(str(value)), styles["kpi_value"]),
        ])
    tbl = Table([cells], colWidths=[col_w] * n)
    tbl.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(PALETTE["surface"])),
        ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor(PALETTE["border"])),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor(PALETTE["grid"])),
        ("LINEABOVE", (0, 0), (-1, 0), 1.8, colors.HexColor(accent_color)),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    return tbl


def scale_col_widths(weights: Sequence[float], avail_width: float) -> List[float]:
    total = float(sum(weights) or 1.0)
    widths = [round((float(w) / total) * avail_width, 2) for w in weights]
    diff = round(avail_width - sum(widths), 2)
    if widths:
        widths[0] = round(widths[0] + diff, 2)
    return widths


def build_data_table(
    headers: List[str],
    rows: List[List[Any]],
    col_widths: Sequence[float],
    styles: Dict[str, ParagraphStyle],
    accent_color: str = PALETTE["primary"],
    alignments: Optional[Sequence[str]] = None,
    totals_row: Optional[List[Any]] = None,
    empty_message: str = "No records matched the selected criteria.",
) -> Table:
    """
    Build a paginated enterprise table with repeating header rows, wrapped cells,
    row-level page split protection (never cutting a row in half), and optional footer totals.
    """
    norm_widths = scale_col_widths(col_widths, sum(col_widths))
    aligns = list(alignments or (["L"] * len(headers)))
    while len(aligns) < len(headers):
        aligns.append("L")

    hdr_row = []
    for i, h in enumerate(headers):
        al = aligns[i]
        st = styles["th_r"] if al == "R" else (styles["th_c"] if al == "C" else styles["th"])
        hdr_row.append(Paragraph(pdf_text(h), st))

    data: List[List[Any]] = [hdr_row]

    if not rows:
        blank_row = [Paragraph(pdf_text(empty_message), styles["td"])] + [
            Paragraph("", styles["td"]) for _ in range(len(headers) - 1)
        ]
        data.append(blank_row)
    else:
        for row in rows:
            rendered = []
            for idx in range(len(headers)):
                val = row[idx] if idx < len(row) else ""
                if isinstance(val, (Paragraph, list)):
                    rendered.append(val)
                else:
                    al = aligns[idx]
                    st = styles["td_r"] if al == "R" else (styles["td_c"] if al == "C" else styles["td"])
                    rendered.append(Paragraph(pdf_text(val, "—"), st))
            data.append(rendered)

    has_totals = totals_row is not None and len(rows) > 0
    if has_totals:
        t_rendered = []
        for idx in range(len(headers)):
            val = totals_row[idx] if idx < len(totals_row) else ""
            if isinstance(val, (Paragraph, list)):
                t_rendered.append(val)
            else:
                al = aligns[idx]
                st = styles["td_rb"] if al == "R" else styles["td_b"]
                t_rendered.append(Paragraph(pdf_text(val, ""), st))
        data.append(t_rendered)

    tbl = Table(data, colWidths=norm_widths, repeatRows=1, splitByRow=1)
    style_cmds: List[Any] = [
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(accent_color)),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, 0), 5),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 5),
        ("TOPPADDING", (0, 1), (-1, -1), 3.8),
        ("BOTTOMPADDING", (0, 1), (-1, -1), 3.8),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor(PALETTE["border"])),
        ("INNERGRID", (0, 0), (-1, -1), 0.35, colors.HexColor(PALETTE["grid"])),
        ("NOSPLIT", (0, 0), (-1, 0)),
    ]

    if not rows:
        style_cmds.append(("SPAN", (0, 1), (-1, 1)))
        style_cmds.append(("ALIGN", (0, 1), (-1, 1), "CENTER"))
        style_cmds.append(("TOPPADDING", (0, 1), (-1, 1), 14))
        style_cmds.append(("BOTTOMPADDING", (0, 1), (-1, 1), 14))
    else:
        body_end = -2 if has_totals else -1
        style_cmds.append(("ROWBACKGROUNDS", (0, 1), (-1, body_end), [colors.white, colors.HexColor(PALETTE["surface"])]))

    if has_totals:
        style_cmds.append(("BACKGROUND", (0, -1), (-1, -1), colors.HexColor(PALETTE["surface_alt"])))
        style_cmds.append(("LINEABOVE", (0, -1), (-1, -1), 1.0, colors.HexColor(accent_color)))
        style_cmds.append(("NOSPLIT", (0, -1), (-1, -1)))

    tbl.setStyle(TableStyle(style_cmds))
    return tbl


def build_signature_block(
    left_label: str,
    cfg: Dict[str, Any],
    styles: Dict[str, ParagraphStyle],
    avail_width: float,
) -> Optional[KeepTogether]:
    if not cfg.get("showSignatureBlock", True):
        return None
    right_lbl = cfg.get("authorizedSignatoryLabel") or "Authorised Signatory"
    right_name = cfg.get("authorizedSignatoryName") or ""
    right_html = f"For <b>{pdf_text(cfg['businessName'])}</b><br/><br/>______________________________<br/><b>{pdf_text(right_lbl)}</b>"
    if right_name:
        right_html += f"<br/>{pdf_text(right_name)}"

    left_html = f"<br/><br/>______________________________<br/><b>{pdf_text(left_label)}</b>"
    half = avail_width / 2.0
    sig = Table(
        [[Paragraph(left_html, styles["sig_left"]), Paragraph(right_html, styles["sig_right"])]],
        colWidths=[half, half],
    )
    sig.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
    ]))
    return KeepTogether([Spacer(1, 10), sig])


# ---------------------------------------------------------------------------
# Unified Report PDF Builder (Used by All 17+ Statutory & Module Reports)
# ---------------------------------------------------------------------------
def build_report_pdf(
    *,
    db: Any = None,
    report_title: str,
    report_subtitle: str = "",
    headers: List[str],
    rows: List[List[Any]],
    col_weights: Sequence[float],
    alignments: Optional[Sequence[str]] = None,
    kpis: Optional[List[Tuple[str, str]]] = None,
    totals_row: Optional[List[Any]] = None,
    filter_summary: str = "",
    notes: str = "",
    accent_color: str = PALETTE["primary"],
    landscape_mode: bool = True,
    cfg_overrides: Optional[Dict[str, Any]] = None,
) -> bytes:
    """
    Generate a consistent, paginated A4/Letter/A5 enterprise report PDF with repeating
    column headers, KPI strip, active filter bar, totals row, and page numbering.
    """
    cfg = get_pdf_config(db, overrides=cfg_overrides)
    styles = build_styles(cfg, accent_color=accent_color)

    buffer = io.BytesIO()
    doc, avail_w = create_doc_template(
        buffer,
        cfg,
        is_landscape=landscape_mode,
        title=report_title,
        margin_x=28.0,
        top_margin=34.0,
        bottom_margin=40.0,
    )

    gen_str = format_date(datetime.now().strftime("%Y-%m-%d %H:%M"), cfg, include_time=True)
    meta_lines = [f"<b>Generated:</b> {pdf_text(gen_str)}"]
    if filter_summary:
        meta_lines.append(f"<b>Filters:</b> {pdf_text(filter_summary)}")
    if report_subtitle:
        meta_lines.append(pdf_text(report_subtitle))

    story: List[Any] = []
    story.extend(
        build_document_header(
            cfg,
            styles,
            avail_w,
            doc_type=report_title,
            doc_number="",
            meta_lines=meta_lines,
            accent_color=accent_color,
        )
    )

    if kpis:
        kpi_tbl = build_kpi_strip(kpis, styles, avail_w, accent_color=accent_color)
        if kpi_tbl is not None:
            story.append(kpi_tbl)
            story.append(Spacer(1, 10))

    widths = scale_col_widths(col_weights, avail_w)
    story.append(
        build_data_table(
            headers=headers,
            rows=rows,
            col_widths=widths,
            styles=styles,
            accent_color=accent_color,
            alignments=alignments,
            totals_row=totals_row,
        )
    )

    if notes:
        story.append(Spacer(1, 8))
        story.append(Paragraph(f"<b>Notes:</b> {pdf_text(notes)}", styles["small"]))

    doc.build(story, canvasmaker=make_canvas_factory(cfg, doc_title=report_title, doc_ref=filter_summary or gen_str))
    buffer.seek(0)
    return buffer.getvalue()
