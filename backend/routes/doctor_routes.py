# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing & POS System - Enterprise Doctor Management Route
Handles normalized doctor registration, professional credentials, fee schedules,
working timings, document uploads, and doctor-wise revenue reporting.
"""
import os
import re
import json
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query, UploadFile, File, Response, Depends
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from backend.database_adapter import get_db, doctor_to_dict
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.models import Doctor
from python_app.core.doctor_import_export import (
    import_sample_doctors,
    export_doctors_to_json,
    parse_and_validate_doctor_csv,
    parse_and_validate_doctor_json,
    export_doctors_to_csv,
    generate_doctor_directory_pdf,
    generate_doctor_detailed_pdf,
    commit_import_records,
    get_import_export_history,
    record_history_entry
)

router = APIRouter(prefix="/api/doctors", tags=["Doctors"])

# ==================== Pydantic Schemas ====================

class QualificationItem(BaseModel):
    id: Optional[str] = ""
    degree: str
    institution: Optional[str] = ""
    year: Optional[str] = ""
    remarks: Optional[str] = ""

class SpecializationItem(BaseModel):
    id: Optional[str] = ""
    specialization: str
    subSpecialization: Optional[str] = ""
    isPrimary: Optional[bool] = True

class ScheduleItem(BaseModel):
    id: Optional[str] = ""
    day: str
    enabled: Optional[bool] = True
    morningStart: Optional[str] = "09:00"
    morningEnd: Optional[str] = "13:00"
    eveningStart: Optional[str] = "17:00"
    eveningEnd: Optional[str] = "21:00"
    breakStart: Optional[str] = "13:00"
    breakEnd: Optional[str] = "17:00"
    maxCapacity: Optional[int] = 30

class FeeItem(BaseModel):
    generalFee: Optional[float] = 500.0
    followUpFee: Optional[float] = 300.0
    emergencyFee: Optional[float] = 1000.0
    videoFee: Optional[float] = 600.0
    durationMinutes: Optional[int] = 15
    followUpValidityDays: Optional[int] = 7
    gstApplicable: Optional[bool] = False
    gstPercent: Optional[float] = 0.0

class DocumentItem(BaseModel):
    id: Optional[str] = ""
    docType: Optional[str] = "OTHER"  # REG_CERT, QUAL_CERT, ID_PROOF, SIGNATURE, OTHER
    fileName: Optional[str] = ""
    fileSize: Optional[int] = 0
    fileData: Optional[str] = ""
    uploadedAt: Optional[str] = ""

class AccountItem(BaseModel):
    username: Optional[str] = ""
    password: Optional[str] = ""
    role: Optional[str] = "Doctor"
    accountStatus: Optional[str] = "Active"

class DoctorFullRequest(BaseModel):
    id: Optional[str] = ""
    doctorId: Optional[str] = ""
    firstName: Optional[str] = ""
    middleName: Optional[str] = ""
    lastName: Optional[str] = ""
    name: Optional[str] = ""
    gender: Optional[str] = "Male"
    dob: Optional[str] = ""
    bloodGroup: Optional[str] = ""
    photoUrl: Optional[str] = ""
    mobile: Optional[str] = ""
    phone: Optional[str] = ""
    alternateMobile: Optional[str] = ""
    email: Optional[str] = ""
    registrationNumber: Optional[str] = ""
    medicalCouncil: Optional[str] = ""
    registrationState: Optional[str] = ""
    qualification: Optional[str] = "MBBS"
    specialization: Optional[str] = "General Physician"
    subSpecialization: Optional[str] = ""
    experienceYears: Optional[int] = 0
    previousHospital: Optional[str] = ""
    designation: Optional[str] = "Consultant"
    biography: Optional[str] = ""
    clinicHospitalName: Optional[str] = ""
    clinicName: Optional[str] = ""
    department: Optional[str] = "General Medicine"
    branch: Optional[str] = "Main Branch"
    roomNumber: Optional[str] = ""
    employmentType: Optional[str] = "Full-time"
    joiningDate: Optional[str] = ""
    availabilityStatus: Optional[str] = "Available"
    address: Optional[str] = ""
    addressLine1: Optional[str] = ""
    addressLine2: Optional[str] = ""
    city: Optional[str] = ""
    district: Optional[str] = ""
    state: Optional[str] = ""
    pincode: Optional[str] = ""
    country: Optional[str] = "India"
    notes: Optional[str] = ""
    status: Optional[str] = "ACTIVE"
    qualifications: Optional[List[QualificationItem]] = []
    specializations: Optional[List[SpecializationItem]] = []
    schedules: Optional[List[ScheduleItem]] = []
    fees: Optional[FeeItem] = None
    documents: Optional[List[DocumentItem]] = []
    account: Optional[AccountItem] = None

class ValidateRegRequest(BaseModel):
    registrationNumber: str
    excludeId: Optional[str] = ""

class CommitImportRequest(BaseModel):
    rows: List[Dict[str, Any]]
    updateExisting: Optional[bool] = False
    performedBy: Optional[str] = "Administrator"
    sourceFileName: Optional[str] = "import_file"
    sourceFormat: Optional[str] = "CSV"

# ==================== Helper Validation Functions ====================

def validate_indian_mobile(mobile: str) -> bool:
    if not mobile:
        return True
    cleaned = re.sub(r'[\s\-\+\(\)]', '', mobile)
    if cleaned.startswith('91') and len(cleaned) == 12:
        cleaned = cleaned[2:]
    return bool(re.match(r'^[6-9]\d{9}$', cleaned))

def validate_email(email: str) -> bool:
    if not email:
        return True
    return bool(re.match(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$', email.strip()))

def validate_schedule_times(sched: ScheduleItem) -> Optional[str]:
    if not sched.enabled:
        return None
    # Validate morning slot
    if sched.morningStart and sched.morningEnd and sched.morningStart >= sched.morningEnd:
        return f"{sched.day}: Morning Start Time ({sched.morningStart}) must be before End Time ({sched.morningEnd})."
    # Validate evening slot
    if sched.eveningStart and sched.eveningEnd and sched.eveningStart >= sched.eveningEnd:
        return f"{sched.day}: Evening Start Time ({sched.eveningStart}) must be before End Time ({sched.eveningEnd})."
    # Validate break overlap
    if sched.morningEnd and sched.eveningStart and sched.morningEnd > sched.eveningStart:
        return f"{sched.day}: Morning shift ends ({sched.morningEnd}) after Evening shift starts ({sched.eveningStart})."
    return None

# ==================== Endpoints ====================

@router.get("/next-id", dependencies=[Depends(require_any_module_access([("doctors", "add"), ("doctors", "view")]))])
def get_next_doctor_id():
    """Generates the next sequential unique Doctor ID in DOC-0001 format."""
    db = get_db()
    next_id = db.get_next_doctor_id()
    return {
        "success": True,
        "doctorId": next_id
    }

@router.post("/validate-registration", dependencies=[Depends(require_any_module_access([("doctors", "add"), ("doctors", "edit")]))])
def validate_registration(req: ValidateRegRequest):
    """Checks whether a medical registration number is already registered."""
    db = get_db()
    exists = db.check_doctor_registration_exists(req.registrationNumber, req.excludeId)
    return {
        "success": True,
        "exists": exists,
        "message": "Registration number is already in use by another doctor." if exists else "Registration number is available."
    }

@router.get("/revenue-report", dependencies=[Depends(require_any_module_access([("doctors", "view"), ("reports", "view")]))])
def get_doctor_revenue_report():
    """Aggregates historical sales, consultations, and revenue doctor-wise."""
    db = get_db()
    db.load()
    sales = db._data.get("tables", {}).get("sales", [])
    doctors = db.get_doctors()

    doc_map: Dict[str, Dict[str, Any]] = {}
    for d in doctors:
        key = (d.name or '').strip().lower()
        doc_map[key] = {
            "id": d.id or d.doctorId,
            "doctorId": d.doctorId,
            "name": d.name,
            "specialization": d.specialization,
            "department": d.department or "General Medicine",
            "phone": d.mobile or d.phone or "",
            "consultationCount": 0,
            "totalRevenue": 0.0,
            "lastConsultation": ""
        }

    for s in sales:
        doc_name = (s.get("doctorName") or "").strip()
        if not doc_name:
            continue
        key = doc_name.lower()
        if key not in doc_map:
            doc_map[key] = {
                "id": s.get("doctorRegNo") or doc_name,
                "doctorId": s.get("doctorRegNo") or "EXTERNAL",
                "name": doc_name,
                "specialization": "Consultant",
                "department": "External OPD",
                "phone": "",
                "consultationCount": 0,
                "totalRevenue": 0.0,
                "lastConsultation": ""
            }
        entry = doc_map[key]
        entry["consultationCount"] += 1
        entry["totalRevenue"] += float(s.get("totalAmount") or 0.0)
        s_date = s.get("date") or s.get("createdAt") or ""
        if s_date and (not entry["lastConsultation"] or s_date > entry["lastConsultation"]):
            entry["lastConsultation"] = s_date

    report_list = sorted(doc_map.values(), key=lambda x: x["totalRevenue"], reverse=True)
    total_rev = sum(x["totalRevenue"] for x in report_list)
    total_bills = sum(x["consultationCount"] for x in report_list)

    return {
        "success": True,
        "totalRevenue": round(total_rev, 2),
        "totalConsultations": total_bills,
        "doctors": report_list
    }

@router.get("")
def list_doctors(
    search: str = Query("", description="Search by name, specialization, ID, or phone"),
    department: str = Query("", description="Filter by clinical department"),
    status: str = Query("", description="Filter by availability status"),
    current_user: Dict[str, Any] = Depends(require_module_access("doctors", "view"))
):
    """Retrieves all registered doctors with optional search and department filters."""
    db = get_db()
    search_str = search if isinstance(search, str) else ""
    dept_str = department if isinstance(department, str) else ""
    status_str = status if isinstance(status, str) else ""
    doctors = db.get_doctors(search=search_str, department=dept_str, status=status_str)
    return {
        "success": True,
        "count": len(doctors),
        "doctors": [doctor_to_dict(d, db=db) for d in doctors]
    }

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("doctors", "view"), ("billing", "view")]))])
def get_doctor_details(id: str):
    """Retrieves a single doctor record including all normalized child tables."""
    db = get_db()
    full_doc = db.get_full_doctor(id)
    if not full_doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return {
        "success": True,
        "doctor": full_doc
    }

@router.post("")
def create_doctor(req: DoctorFullRequest, current_user: Dict[str, Any] = Depends(require_module_access("doctors", "add"))):
    """Registers a new doctor and saves related records into normalized database tables."""
    db = get_db()

    # Determine full name
    name = (req.name or '').strip()
    if not name and (req.firstName or req.lastName):
        name = f"{req.firstName or ''} {req.middleName or ''} {req.lastName or ''}".strip().replace("  ", " ")
    if not name:
        raise HTTPException(status_code=400, detail="Doctor First Name or Full Name is required.")

    # Validation: Indian Mobile
    mob = req.mobile or req.phone or ""
    if mob and not validate_indian_mobile(mob):
        raise HTTPException(status_code=400, detail=f"Invalid Indian mobile number '{mob}'. Must be a 10-digit number starting with 6, 7, 8, or 9.")

    # Validation: Email
    if req.email and not validate_email(req.email):
        raise HTTPException(status_code=400, detail=f"Invalid email address '{req.email}'.")

    # Validation: Schedule Time Overlaps
    if req.schedules:
        for s in req.schedules:
            err = validate_schedule_times(s)
            if err:
                raise HTTPException(status_code=400, detail=err)

    # Check duplicate Medical Registration Number
    reg_no = (req.registrationNumber or '').strip()
    if reg_no and db.check_doctor_registration_exists(reg_no):
        raise HTTPException(status_code=400, detail=f"Doctor with Medical Registration Number '{reg_no}' already exists.")

    payload = req.model_dump()
    payload['name'] = name

    try:
        saved = db.save_full_doctor(payload)
        return {
            "success": True,
            "message": f"Doctor {name} registered successfully with ID {saved.get('doctorId')}.",
            "doctor": saved
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to register doctor: {str(e)}")

@router.put("/{id}")
def update_doctor(id: str, req: DoctorFullRequest, current_user: Dict[str, Any] = Depends(require_module_access("doctors", "edit"))):
    """Updates an existing doctor profile and synchronizes normalized relational tables."""
    db = get_db()
    existing = db.get_doctor(id)
    if not existing:
        raise HTTPException(status_code=404, detail="Doctor not found")

    name = (req.name or '').strip()
    if not name and (req.firstName or req.lastName):
        name = f"{req.firstName or ''} {req.middleName or ''} {req.lastName or ''}".strip().replace("  ", " ")
    if not name:
        name = existing.name

    mob = req.mobile or req.phone or ""
    if mob and not validate_indian_mobile(mob):
        raise HTTPException(status_code=400, detail=f"Invalid Indian mobile number '{mob}'. Must be a 10-digit number starting with 6-9.")

    if req.email and not validate_email(req.email):
        raise HTTPException(status_code=400, detail=f"Invalid email address '{req.email}'.")

    if req.schedules:
        for s in req.schedules:
            err = validate_schedule_times(s)
            if err:
                raise HTTPException(status_code=400, detail=err)

    reg_no = (req.registrationNumber or '').strip()
    target_id = existing.id or existing.doctorId or id
    if reg_no and db.check_doctor_registration_exists(reg_no, exclude_id=target_id):
        raise HTTPException(status_code=400, detail=f"Medical Registration Number '{reg_no}' is already used by another doctor.")

    payload = req.model_dump()
    payload['id'] = existing.id or id
    payload['doctorId'] = existing.doctorId or id
    payload['name'] = name

    try:
        saved = db.save_full_doctor(payload)
        return {
            "success": True,
            "message": f"Doctor {name} updated successfully.",
            "doctor": saved
        }
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to update doctor: {str(e)}")

@router.delete("/{id}")
def delete_doctor(id: str, current_user: Dict[str, Any] = Depends(require_module_access("doctors", "delete"))):
    """Deletes doctor record and cascades deletions to all normalized child tables."""
    db = get_db()
    deleted = db.delete_doctor(id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return {
        "success": True,
        "message": "Doctor and all associated records removed successfully."
    }

@router.post("/import-sample", dependencies=[Depends(require_module_access("doctors", "import"))])
async def import_sample_doctors_endpoint(file: Optional[UploadFile] = None):
    """
    Imports 10 sample doctor records.
    If a JSON file is uploaded in the request, it imports from that file;
    otherwise, it imports from the project's root sample_doctors.json.
    """
    db = get_db()
    content = None
    if file and file.filename:
        try:
            content = await file.read()
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to read uploaded file: {str(e)}")
    else:
        # Default to root sample_doctors.json
        root_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        default_sample = os.path.join(root_dir, "sample_doctors.json")
        if not os.path.exists(default_sample):
            raise HTTPException(status_code=404, detail="Default sample_doctors.json not found on server.")
        content = default_sample

    summary = import_sample_doctors(content, db=db, enforce_exact_ten=False)
    return {
        "success": True,
        "message": f"Processed {summary['total_records']} doctor records: {summary['imported_count']} imported, {summary['skipped_count']} skipped, {summary['failed_count']} failed.",
        "summary": summary
    }

@router.get("/export-json", dependencies=[Depends(require_any_module_access([("doctors", "export"), ("reports", "export")]))])
def export_doctors_endpoint(
    ids: str = Query("", description="Comma-separated doctor IDs to export"),
    department: str = Query("", description="Filter by department"),
    specialization: str = Query("", description="Filter by specialization"),
    status: str = Query("", description="Filter by status")
):
    """Exports doctor records into structured JSON format with optional filtering."""
    db = get_db()
    filtered_docs = get_filtered_doctors_list(db, ids=ids, department=department, specialization=specialization, status=status)
    from python_app.core.doctor_json_handler import export_doctors_to_json_data
    data = export_doctors_to_json_data(filtered_docs)
    
    record_history_entry(
        operation_type="EXPORT_JSON",
        file_name=f"doctors_export_{len(filtered_docs)}.json",
        file_format="JSON",
        total_records=len(filtered_docs),
        exported_count=len(filtered_docs),
        status="SUCCESS",
        details=f"Exported {len(filtered_docs)} doctor records to JSON",
        db=db
    )

    formatted_json = json.dumps(data, indent=2)
    return Response(
        content=formatted_json,
        media_type="application/json",
        headers={
            "Content-Disposition": f"attachment; filename=aarogyam_doctors_export_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json"
        }
    )

def get_filtered_doctors_list(
    db,
    ids: str = "",
    department: str = "",
    specialization: str = "",
    status: str = ""
) -> List[Dict[str, Any]]:
    db.load()
    raw_doctors = db.get_doctors()
    all_docs = [doctor_to_dict(d, db=db) for d in raw_doctors]

    target_ids = {x.strip().upper() for x in ids.split(",") if x.strip()} if ids else set()
    dept_filter = department.strip().lower() if department and department != "all" else ""
    spec_filter = specialization.strip().lower() if specialization and specialization != "all" else ""
    status_filter = status.strip().lower() if status and status != "all" else ""

    result = []
    for d in all_docs:
        d_id = str(d.get("doctorId") or d.get("id") or "").strip().upper()
        if target_ids and d_id not in target_ids:
            continue
        if dept_filter and d.get("department", "").strip().lower() != dept_filter:
            continue
        if spec_filter and d.get("specialization", "").strip().lower() != spec_filter:
            continue
        if status_filter:
            cur_avail = str(d.get("availabilityStatus", "")).strip().lower()
            cur_acc = str(d.get("status", "")).strip().lower()
            if status_filter in ("active", "available"):
                if cur_avail not in ("available", "active") and cur_acc != "active":
                    continue
            elif status_filter in ("inactive", "on leave"):
                if cur_avail not in ("on leave", "inactive") and cur_acc != "inactive":
                    continue
            elif status_filter != cur_avail and status_filter != cur_acc:
                continue
        result.append(d)
    return result

# ==================== Unified Import & Export Endpoints ====================

@router.post("/import/preview", dependencies=[Depends(require_module_access("doctors", "import"))])
async def preview_doctor_import(
    file: Optional[UploadFile] = File(None)
):
    """
    Parses an uploaded CSV or JSON file without writing to the database.
    Returns preview records with validation status, duplicate detection reasons, and error breakdown.
    """
    if not file or not file.filename:
        raise HTTPException(status_code=400, detail="Please upload a CSV or JSON file to preview.")

    filename = file.filename.lower()
    try:
        content = await file.read()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to read uploaded file: {str(e)}")

    db = get_db()

    if filename.endswith(".csv"):
        preview_res = parse_and_validate_doctor_csv(content, db=db)
        preview_res['format'] = 'CSV'
        preview_res['filename'] = file.filename
        return preview_res
    elif filename.endswith(".json"):
        preview_res = parse_and_validate_doctor_json(content, db=db)
        preview_res['format'] = 'JSON'
        preview_res['filename'] = file.filename
        return preview_res
    else:
        # Try inspecting content heuristic
        first_char = content.strip()[:1]
        if first_char in (b'{', b'['):
            preview_res = parse_and_validate_doctor_json(content, db=db)
            preview_res['format'] = 'JSON'
            preview_res['filename'] = file.filename
            return preview_res
        elif b',' in content[:500] or b';' in content[:500]:
            preview_res = parse_and_validate_doctor_csv(content, db=db)
            preview_res['format'] = 'CSV'
            preview_res['filename'] = file.filename
            return preview_res
        else:
            raise HTTPException(status_code=400, detail="Unsupported file format. Please upload a .csv or .json file.")

@router.post("/import/commit", dependencies=[Depends(require_module_access("doctors", "import"))])
def commit_doctor_import(req: CommitImportRequest):
    """
    Commits selected doctor records from the import preview into the database.
    Supports atomic transactions, rollback, duplicate skipping, and optional update mode.
    """
    if not req.rows:
        raise HTTPException(status_code=400, detail="No doctor records provided for import.")

    db = get_db()
    summary = commit_import_records(
        selected_rows=req.rows,
        update_existing=req.updateExisting or False,
        performed_by=req.performedBy or "Administrator",
        source_filename=req.sourceFileName or "import_file",
        source_format=req.sourceFormat or "CSV",
        db=db
    )
    return {
        "success": True,
        "message": f"Successfully processed {summary['total_selected']} records: {summary['imported_count']} imported, {summary['updated_count']} updated, {summary['skipped_count']} skipped.",
        "summary": summary
    }

@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("doctors", "export"), ("reports", "export")]))])
def export_doctors_csv_endpoint(
    ids: str = Query("", description="Comma-separated doctor IDs to export"),
    department: str = Query("", description="Filter by department"),
    specialization: str = Query("", description="Filter by specialization"),
    status: str = Query("", description="Filter by status")
):
    """Exports doctor records into formula-injection-safe CSV with UTF-8-SIG encoding."""
    db = get_db()
    filtered_docs = get_filtered_doctors_list(db, ids=ids, department=department, specialization=specialization, status=status)
    csv_bytes = export_doctors_to_csv(filtered_docs, filter_label=department or specialization or "All")

    record_history_entry(
        operation_type="EXPORT_CSV",
        file_name=f"doctors_export_{len(filtered_docs)}.csv",
        file_format="CSV",
        total_records=len(filtered_docs),
        exported_count=len(filtered_docs),
        status="SUCCESS",
        details=f"Exported {len(filtered_docs)} doctor records to CSV",
        db=db
    )

    filename = f"aarogyam_doctors_export_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.csv"
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )

@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("doctors", "export"), ("doctors", "print"), ("reports", "export")]))])
def export_doctors_pdf_endpoint(
    type: str = Query("summary", description="Report type: summary or detailed"),
    ids: str = Query("", description="Comma-separated doctor IDs to export"),
    department: str = Query("", description="Filter by department"),
    specialization: str = Query("", description="Filter by specialization"),
    status: str = Query("", description="Filter by status")
):
    """Generates a professional hospital doctor report PDF (Summary Directory or Detailed Profiles)."""
    db = get_db()
    filtered_docs = get_filtered_doctors_list(db, ids=ids, department=department, specialization=specialization, status=status)

    if type == "detailed":
        pdf_bytes = generate_doctor_detailed_pdf(filtered_docs)
        report_label = "Detailed Profiles"
        filename_prefix = "aarogyam_doctors_dossier"
    else:
        filter_str = f"{department or specialization or status or 'All Doctors'}"
        pdf_bytes = generate_doctor_directory_pdf(filtered_docs, report_filter=filter_str)
        report_label = "Summary Directory"
        filename_prefix = "aarogyam_doctor_directory"

    record_history_entry(
        operation_type="EXPORT_PDF",
        file_name=f"{filename_prefix}_{len(filtered_docs)}.pdf",
        file_format="PDF",
        total_records=len(filtered_docs),
        exported_count=len(filtered_docs),
        status="SUCCESS",
        details=f"Generated {report_label} PDF for {len(filtered_docs)} doctors",
        db=db
    )

    filename = f"{filename_prefix}_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename={filename}"
        }
    )

@router.get("/templates/csv", dependencies=[Depends(require_module_access("doctors", "import"))])
def download_csv_template():
    """Serves doctor_import_template.csv for client download."""
    root_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    path = os.path.join(root_dir, "templates", "doctor_import_template.csv")
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="CSV template file not found.")
    return FileResponse(
        path=path,
        media_type="text/csv",
        filename="doctor_import_template.csv"
    )

@router.get("/templates/json", dependencies=[Depends(require_module_access("doctors", "import"))])
def download_json_template():
    """Serves doctor_import_template.json for client download."""
    root_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    path = os.path.join(root_dir, "templates", "doctor_import_template.json")
    if not os.path.exists(path):
        raise HTTPException(status_code=404, detail="JSON template file not found.")
    return FileResponse(
        path=path,
        media_type="application/json",
        filename="doctor_import_template.json"
    )

@router.get("/history", dependencies=[Depends(require_module_access("doctors", "view"))])
def get_history_endpoint():
    """Retrieves full import and export audit log."""
    db = get_db()
    history = get_import_export_history(db=db)
    return {
        "success": True,
        "count": len(history),
        "history": history
    }
