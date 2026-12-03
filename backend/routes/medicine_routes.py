# -*- coding: utf-8 -*-
"""
Aarogyam Medical Billing ERP - Comprehensive Medicine Management Router
Handles catalogued formulations, batch-wise inventory tracking, stock adjustments,
dynamic KPI analytics, multi-format import/export (CSV, Excel, PDF), and reporting.
"""

import io
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from fastapi import APIRouter, HTTPException, Query, UploadFile, File, Depends, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.database_adapter import get_db, medicine_to_dict, batch_to_dict
from backend.auth import get_current_user_optional
from backend.module_security import require_module_access, require_any_module_access
from python_app.core.models import Medicine, MedicineBatch
from python_app.core.database import get_iso_now
from python_app.core.form_builder_engine import FormBuilderEngine
from python_app.core.medicine_import_export import (
    MedicineImportExportManager,
    STANDARD_CATEGORIES,
    MEDICINE_COLUMNS
)

router = APIRouter(prefix="/api/medicines", tags=["Medicines"])

# ── Pydantic Request Models ──

class MedicineCreateOrUpdateRequest(BaseModel):
    name: str
    genericName: Optional[str] = ""
    brandName: Optional[str] = ""
    category: Optional[str] = "Tablet"
    medicineType: Optional[str] = "Tablet"
    manufacturer: Optional[str] = ""
    composition: Optional[str] = ""
    strength: Optional[str] = ""
    description: Optional[str] = ""
    rack: Optional[str] = ""
    shelfNumber: Optional[str] = ""
    supplierName: Optional[str] = ""
    supplierId: Optional[str] = ""
    barcode: Optional[str] = ""
    hsnCode: Optional[str] = "3004"
    packSize: Optional[str] = "10s"
    purchasePack: Optional[str] = "1 Box"
    unit: Optional[str] = "Strip"
    volumeMl: Optional[float] = 0.0
    gstRate: Optional[float] = 12.0
    minimumStock: Optional[int] = 10
    maximumStock: Optional[int] = 500
    prescriptionRequired: Optional[bool] = False
    scheduleCategory: Optional[str] = "OTC"
    storageLocation: Optional[str] = ""
    status: Optional[str] = "ACTIVE"
    initialBatch: Optional[Dict[str, Any]] = None

class BatchCreateRequest(BaseModel):
    batchNumber: str
    barcode: Optional[str] = ""
    expiryDate: str
    manufacturingDate: Optional[str] = ""
    purchasePrice: Optional[float] = 0.0
    sellingPrice: float
    mrp: float
    quantity: int
    supplierId: Optional[str] = ""
    supplierName: Optional[str] = ""
    purchaseInvoiceNumber: Optional[str] = ""
    status: Optional[str] = "ACTIVE"

class StockAdjustmentRequest(BaseModel):
    medicineId: str
    batchNumber: str
    adjustmentType: str  # ADD_STOCK, REMOVE_STOCK, RETURN_STOCK, CORRECTION
    quantityDelta: int
    reason: str
    performedBy: Optional[str] = "Administrator"

class CategoryRequest(BaseModel):
    name: str
    description: Optional[str] = ""

class ImportCommitRequest(BaseModel):
    rows: List[Dict[str, Any]]
    updateExisting: bool = False
    performedBy: Optional[str] = "Administrator"


# ── 1. Dashboard Metrics ──

@router.get("/metrics", dependencies=[Depends(require_any_module_access([("medicines", "view"), ("inventory", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_medicine_metrics():
    """Returns dynamic KPI metrics for Medicine Management top summary cards."""
    db = get_db()
    metrics = MedicineImportExportManager.get_dashboard_metrics(db)
    return {
        "success": True,
        "metrics": metrics
    }


# ── 2. Medicine Catalog List (Advanced Filtering & Search) ──

@router.get("")
def list_medicines(
    search: str = "",
    category: str = "",
    manufacturer: str = "",
    stockStatus: str = "ALL",     # ALL, IN_STOCK, LOW_STOCK, OUT_OF_STOCK
    expiryStatus: str = "ALL",    # ALL, EXPIRED, EXPIRING_30, EXPIRING_60, EXPIRING_90
    sortBy: str = "name",         # name, stock, expiry, mrp
    sortOrder: str = "asc",       # asc, desc
    current_user: Dict[str, Any] = Depends(require_module_access("medicines", "view"))
):
    """Returns enriched list of medicines with stock levels, batch count, and active batches."""
    db = get_db()
    db.load()
    
    s_val = (search.default if hasattr(search, "default") else search) or ""
    c_val = (category.default if hasattr(category, "default") else category) or ""
    m_val = (manufacturer.default if hasattr(manufacturer, "default") else manufacturer) or ""
    st_val = (stockStatus.default if hasattr(stockStatus, "default") else stockStatus) or "ALL"
    exp_val = (expiryStatus.default if hasattr(expiryStatus, "default") else expiryStatus) or "ALL"

    meds = db.get_medicines(search=str(s_val), category=str(c_val) if c_val != "All" and c_val != "ALL" else "")
    all_batches = db.get_batches()

    # Pre-index batches by medicineId
    batch_map: Dict[str, List[MedicineBatch]] = {}
    for b in all_batches:
        batch_map.setdefault(b.medicineId, []).append(b)

    enriched = []

    for med in meds:
        med_dict = medicine_to_dict(med)
        med_id = med.medicineId or med.id
        med_batches = batch_map.get(med_id, []) + (batch_map.get(med.id, []) if med.id != med_id else [])
        
        # Deduplicate batches
        seen_b_ids = set()
        unique_batches = []
        for b in med_batches:
            if b.id not in seen_b_ids:
                seen_b_ids.add(b.id)
                unique_batches.append(b)

        # Sort batches FEFO (First Expired First Out)
        active_batches = [b for b in unique_batches if b.quantity > 0]
        active_batches.sort(key=lambda b: (b.expiryDate or "9999-99-99"))

        # Find primary active batch
        primary_batch = active_batches[0] if active_batches else (unique_batches[0] if unique_batches else None)
        med_dict["batchesCount"] = len(unique_batches)
        med_dict["activeBatch"] = batch_to_dict(primary_batch) if primary_batch else None

        # Expiry status determination
        is_expired = False
        is_expiring_30 = False
        is_expiring_60 = False
        is_expiring_90 = False
        nearest_days = 9999

        for b in active_batches:
            d = b.days_until_expiry()
            if d < nearest_days:
                nearest_days = d
            if d < 0:
                is_expired = True
            elif d <= 30:
                is_expiring_30 = True
            elif d <= 60:
                is_expiring_60 = True
            elif d <= 90:
                is_expiring_90 = True

        med_dict["nearestDaysToExpiry"] = nearest_days if nearest_days != 9999 else None
        med_dict["isExpired"] = is_expired
        med_dict["isExpiringSoon"] = is_expiring_30 or is_expiring_60

        # Stock status determination
        stock = med_dict.get("totalStock", 0)
        min_s = med_dict.get("minimumStock", 10)
        if stock == 0:
            stock_code = "OUT_OF_STOCK"
        elif stock <= min_s:
            stock_code = "LOW_STOCK"
        else:
            stock_code = "IN_STOCK"
        med_dict["stockStatus"] = stock_code

        # Manufacturer filter
        if m_val and m_val != "ALL" and m_val != "All":
            if (med_dict.get("manufacturer") or "").lower() != m_val.lower():
                continue

        # Stock status filter
        if st_val == "IN_STOCK" and stock <= 0:
            continue
        if st_val == "LOW_STOCK" and (stock > min_s or stock <= 0):
            continue
        if st_val == "OUT_OF_STOCK" and stock > 0:
            continue

        # Expiry status filter
        if exp_val == "EXPIRED" and not is_expired:
            continue
        if exp_val == "EXPIRING_30" and not is_expiring_30:
            continue
        if exp_val == "EXPIRING_60" and not (is_expiring_30 or is_expiring_60):
            continue
        if exp_val == "EXPIRING_90" and not (is_expiring_30 or is_expiring_60 or is_expiring_90):
            continue

        enriched.append(med_dict)

    # Sorting
    rev = (sortOrder.lower() == "desc")
    if sortBy == "stock":
        enriched.sort(key=lambda x: x.get("totalStock", 0), reverse=rev)
    elif sortBy == "expiry":
        enriched.sort(key=lambda x: x.get("nearestDaysToExpiry") or 9999, reverse=rev)
    elif sortBy == "price":
        enriched.sort(key=lambda x: (x.get("activeBatch") or {}).get("mrp") or 0.0, reverse=rev)
    elif sortBy == "id":
        enriched.sort(key=lambda x: x.get("medicineId", ""), reverse=rev)
    else:
        enriched.sort(key=lambda x: x.get("name", "").lower(), reverse=rev)

    # Granular Field-Level Permissions: sanitize restricted/hidden fields
    if current_user and isinstance(current_user, dict):
        u_role = current_user.get("role", "PHARMACIST")
        u_id = current_user.get("userId")
        enriched = [FormBuilderEngine.sanitize_record_for_user(db, item, "medicine_form", u_role, u_id) for item in enriched]

    return {
        "success": True,
        "count": len(enriched),
        "medicines": enriched
    }


# ── 3. Medicine Categories ──

@router.get("/categories", dependencies=[Depends(require_any_module_access([("medicines", "view"), ("inventory", "view"), ("billing", "view"), ("purchases", "view")]))])
def get_categories():
    """Returns combined list of dynamic and standard pharmaceutical categories."""
    db = get_db()
    db.load()
    with db._lock:
        stored_cats = db._data.get('tables', {}).get('medicine_categories', [])
        med_docs = db._data['tables'].get('medicines', [])

    all_cat_names = set(STANDARD_CATEGORIES)
    for c in stored_cats:
        if isinstance(c, dict) and c.get('name'):
            all_cat_names.add(c.get('name'))
    for m in med_docs:
        if m.get('category'):
            all_cat_names.add(m.get('category'))

    categories = sorted(list(all_cat_names))
    return {
        "success": True,
        "categories": categories
    }

@router.post("/categories", dependencies=[Depends(require_module_access("medicines", "add"))])
def add_category(cat: CategoryRequest):
    """Registers a new medicine category."""
    name = cat.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Category name cannot be empty")
    db = get_db()
    with db._lock:
        cats = db._data['tables'].setdefault('medicine_categories', [])
        for c in cats:
            if c.get('name', '').lower() == name.lower():
                return {"success": True, "message": "Category already exists", "category": name}
        cats.append({
            "_id": str(uuid.uuid4()),
            "name": name,
            "description": cat.description or "",
            "createdAt": get_iso_now()
        })
        db.save()
    return {"success": True, "message": f"Category '{name}' created successfully", "category": name}

@router.delete("/categories/{name}", dependencies=[Depends(require_module_access("medicines", "delete"))])
def delete_category(name: str):
    """Removes a custom category."""
    db = get_db()
    with db._lock:
        cats = db._data['tables'].get('medicine_categories', [])
        db._data['tables']['medicine_categories'] = [c for c in cats if c.get('name', '').lower() != name.lower()]
        db.save()
    return {"success": True, "message": f"Category '{name}' removed"}


# ── 4. Medicine Details (Comprehensive Dossier) ──

@router.get("/{id}", dependencies=[Depends(require_any_module_access([("medicines", "view"), ("inventory", "view"), ("billing", "view"), ("purchases", "view")]))])
def get_medicine_by_id(
    id: str,
    current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)
):
    """Returns complete dossier for a medicine: metadata, batches, stock transactions, and sales."""
    db = get_db()
    med = db.get_medicine(id)
    if not med:
        for m in db.get_medicines():
            if m.medicineId == id or m.id == id:
                med = m
                break
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")

    med_id = med.medicineId or med.id
    batches = db.get_batches_for_medicine(med_id)
    if not batches and med.id != med_id:
        batches = db.get_batches_for_medicine(med.id)

    # Fetch audit transactions for this medicine
    txs = db._data.get('tables', {}).get('inventory_transactions', [])
    med_txs = [t for t in txs if t.get('medicineId') in (med.id, med_id, med.name)]
    med_txs.sort(key=lambda t: t.get('timestamp', ''), reverse=True)

    # Fetch sales containing this medicine
    sales = db.get_sales()
    med_sales = []
    for s in sales:
        for item in s.items:
            if item.medicineId in (med.id, med_id) or item.medicineName.lower() == med.name.lower():
                med_sales.append({
                    "invoiceNumber": s.invoiceNumber,
                    "saleDate": s.saleDate,
                    "customerName": s.customerName,
                    "batchNumber": item.batchNumber,
                    "quantity": item.quantity,
                    "unitPrice": item.unitPrice,
                    "totalAmount": item.totalAmount
                })
                break
    med_sales.sort(key=lambda x: x.get('saleDate', ''), reverse=True)

    med_dict = medicine_to_dict(med)
    batches_dict = [batch_to_dict(b) for b in batches]

    if current_user and isinstance(current_user, dict):
        u_role = current_user.get("role", "PHARMACIST")
        u_id = current_user.get("userId")
        med_dict = FormBuilderEngine.sanitize_record_for_user(db, med_dict, "medicine_form", u_role, u_id)
        batches_dict = [FormBuilderEngine.sanitize_record_for_user(db, b, "medicine_form", u_role, u_id) for b in batches_dict]

    return {
        "success": True,
        "medicine": med_dict,
        "batches": batches_dict,
        "inventoryLedger": med_txs[:50],
        "salesHistory": med_sales[:30]
    }


# ── 5. Add New Medicine & Initial Batch ──

@router.post("")
def create_medicine(data: MedicineCreateOrUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("medicines", "add"))):
    """Registers a new medicine formulation with optional initial stock batch."""
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Medicine Name is required")

    db = get_db()
    
    # Auto-generate medicine ID
    seq = db.get_next_sequence('medicines')
    med_id_str = f"MED{seq:06d}"

    med = Medicine(
        id=str(uuid.uuid4()),
        medicineId=med_id_str,
        name=name,
        genericName=data.genericName.strip() if data.genericName else "",
        brandName=data.brandName.strip() if data.brandName else "",
        category=data.category or "Tablet",
        medicineType=data.medicineType or "Tablet",
        manufacturer=data.manufacturer or "",
        composition=data.composition or "",
        strength=data.strength or "",
        description=data.description or "",
        rack=data.rack or data.storageLocation or "",
        shelfNumber=data.shelfNumber or "",
        supplierName=data.supplierName or "",
        supplierId=data.supplierId or "",
        barcode=data.barcode or "",
        hsnCode=data.hsnCode or "3004",
        packSize=data.packSize or "10s",
        purchasePack=data.purchasePack or "1 Box",
        unit=data.unit or "Strip",
        volumeMl=data.volumeMl or 0.0,
        gstRate=data.gstRate if data.gstRate is not None else 12.0,
        minimumStock=data.minimumStock or 10,
        maximumStock=data.maximumStock or 500,
        prescriptionRequired=bool(data.prescriptionRequired),
        scheduleCategory=data.scheduleCategory or "OTC",
        storageLocation=data.storageLocation or data.rack or "",
        status=data.status or "ACTIVE",
        createdAt=get_iso_now(),
        updatedAt=get_iso_now()
    )
    saved_med = db.save_medicine(med)

    # Initial batch creation if provided
    batch_dict = None
    init_b = data.initialBatch
    if init_b and init_b.get("batchNumber") and int(init_b.get("quantity") or 0) > 0:
        b_no = init_b.get("batchNumber").strip()
        qty = int(init_b.get("quantity") or 0)
        p_price = float(init_b.get("purchasePrice") or 0.0)
        mrp = float(init_b.get("mrp") or 0.0)
        s_price = float(init_b.get("sellingPrice") or mrp)
        exp_d = init_b.get("expiryDate") or ""
        mfg_d = init_b.get("manufacturingDate") or ""

        batch = MedicineBatch(
            id=str(uuid.uuid4()),
            medicineId=med.medicineId,
            batchNumber=b_no,
            barcode=init_b.get("barcode") or "",
            expiryDate=f"{exp_d}T00:00:00Z" if exp_d and 'T' not in exp_d else exp_d,
            manufacturingDate=f"{mfg_d}T00:00:00Z" if mfg_d and 'T' not in mfg_d else mfg_d,
            purchasePrice=p_price,
            sellingPrice=s_price,
            mrp=mrp,
            quantity=qty,
            initialQuantity=qty,
            supplierId=data.supplierId or "",
            status="ACTIVE"
        )
        saved_batch = db.save_batch(batch)
        batch_dict = batch_to_dict(saved_batch)

        # Audit initial inventory transaction
        with db._lock:
            txs = db._data['tables'].setdefault('inventory_transactions', [])
            txs.append({
                "_id": str(uuid.uuid4()),
                "transactionId": str(uuid.uuid4()),
                "type": "INITIAL_STOCK",
                "medicineId": med.medicineId,
                "medicineName": med.name,
                "batchNumber": b_no,
                "batchId": batch.id,
                "quantityDelta": f"+{qty}",
                "stockBefore": "0",
                "stockAfter": str(qty),
                "reason": "Initial stock upon medicine registration",
                "timestamp": get_iso_now(),
                "user": "Administrator"
            })
            db.save()

    return {
        "success": True,
        "message": f"Medicine '{med.name}' catalogued successfully with ID {med.medicineId}",
        "medicine": medicine_to_dict(saved_med),
        "initialBatch": batch_dict
    }


# ── 6. Update Medicine ──

@router.put("/{id}")
def update_medicine(id: str, data: MedicineCreateOrUpdateRequest, current_user: Dict[str, Any] = Depends(require_module_access("medicines", "edit"))):
    """Updates medicine formulation details."""
    db = get_db()
    med = db.get_medicine(id)
    if not med:
        for m in db.get_medicines():
            if m.medicineId == id or m.id == id:
                med = m
                break
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")

    med.name = data.name.strip()
    med.genericName = data.genericName.strip() if data.genericName else ""
    med.brandName = data.brandName.strip() if data.brandName else ""
    med.category = data.category or "Tablet"
    med.medicineType = data.medicineType or "Tablet"
    med.manufacturer = data.manufacturer or ""
    med.composition = data.composition or ""
    med.strength = data.strength or ""
    med.description = data.description or ""
    med.rack = data.rack or data.storageLocation or ""
    med.shelfNumber = data.shelfNumber or ""
    med.supplierName = data.supplierName or ""
    med.supplierId = data.supplierId or ""
    med.barcode = data.barcode or ""
    med.hsnCode = data.hsnCode or "3004"
    med.packSize = data.packSize or "10s"
    med.purchasePack = data.purchasePack or "1 Box"
    med.unit = data.unit or "Strip"
    med.volumeMl = data.volumeMl or 0.0
    med.gstRate = data.gstRate if data.gstRate is not None else 12.0
    med.minimumStock = data.minimumStock or 10
    med.maximumStock = data.maximumStock or 500
    med.prescriptionRequired = bool(data.prescriptionRequired)
    med.scheduleCategory = data.scheduleCategory or "OTC"
    med.storageLocation = data.storageLocation or data.rack or ""
    med.status = data.status or "ACTIVE"
    med.updatedAt = get_iso_now()

    saved = db.save_medicine(med)
    return {
        "success": True,
        "message": f"Medicine '{med.name}' updated successfully",
        "medicine": medicine_to_dict(saved)
    }


# ── 7. Delete Medicine ──

@router.delete("/{id}")
def delete_medicine(id: str, current_user: Dict[str, Any] = Depends(require_module_access("medicines", "delete"))):
    """Safely removes a medicine formulation from the registry."""
    db = get_db()
    deleted = db.delete_medicine(id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Medicine not found or cannot be deleted")
    return {
        "success": True,
        "message": "Medicine removed from catalog"
    }


# ── 8. Add Batch to Existing Medicine ──

@router.post("/{id}/batches", dependencies=[Depends(require_any_module_access([("medicines", "edit"), ("medicines", "add"), ("inventory", "add")]))])
def add_batch_to_medicine(id: str, data: BatchCreateRequest):
    """Adds a new batch to an existing catalogued medicine."""
    db = get_db()
    med = db.get_medicine(id)
    if not med:
        for m in db.get_medicines():
            if m.medicineId == id or m.id == id:
                med = m
                break
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")

    med_id = med.medicineId or med.id
    b_no = data.batchNumber.strip()
    if not b_no:
        raise HTTPException(status_code=400, detail="Batch Number is required")

    batch = MedicineBatch(
        id=str(uuid.uuid4()),
        medicineId=med_id,
        batchNumber=b_no,
        barcode=data.barcode or "",
        expiryDate=data.expiryDate.strip(),
        manufacturingDate=data.manufacturingDate or "",
        purchasePrice=data.purchasePrice or 0.0,
        mrp=data.mrp,
        sellingPrice=data.sellingPrice,
        quantity=data.quantity,
        initialQuantity=data.quantity,
        supplierId=data.supplierId or "",
        purchaseInvoiceNumber=data.purchaseInvoiceNumber or "",
        status=data.status or "ACTIVE"
    )
    saved_batch = db.save_batch(batch)

    # Inventory transaction
    with db._lock:
        txs = db._data['tables'].setdefault('inventory_transactions', [])
        txs.append({
            "_id": str(uuid.uuid4()),
            "transactionId": str(uuid.uuid4()),
            "type": "NEW_BATCH",
            "medicineId": med_id,
            "medicineName": med.name,
            "batchNumber": b_no,
            "batchId": batch.id,
            "quantityDelta": f"+{data.quantity}",
            "stockBefore": "0",
            "stockAfter": str(data.quantity),
            "reason": f"New batch addition: {b_no}",
            "timestamp": get_iso_now(),
            "user": "Administrator"
        })
        db.save()

    return {
        "success": True,
        "message": f"Batch '{b_no}' registered successfully for {med.name}",
        "batch": batch_to_dict(saved_batch)
    }


# ── 9. Stock Adjustment (Add, Remove/Damage, Return, Audit) ──

@router.post("/stock/adjust", dependencies=[Depends(require_any_module_access([("medicines", "edit"), ("inventory", "edit")]))])
def adjust_medicine_stock(req: StockAdjustmentRequest):
    """Adjusts batch stock with an audit trail and prevents negative inventory."""
    if req.quantityDelta <= 0:
        raise HTTPException(status_code=400, detail="Quantity delta must be greater than 0")
    if not req.reason.strip():
        raise HTTPException(status_code=400, detail="Adjustment reason is required")

    db = get_db()
    with db._lock:
        batches = db._data['tables'].get('medicine_batches', [])
        target_b = None
        for b in batches:
            if (b.get('_id') == req.batchNumber or 
                (b.get('medicineId') == req.medicineId and b.get('batchNumber') == req.batchNumber)):
                target_b = b
                break

        if not target_b:
            raise HTTPException(status_code=404, detail=f"Batch '{req.batchNumber}' not found for medicine '{req.medicineId}'")

        current_qty = int(target_b.get('quantity') or 0)
        adj_type = req.adjustmentType.upper()
        
        if adj_type in ("ADD_STOCK", "RETURN_STOCK", "ADJUSTMENT_IN"):
            new_qty = current_qty + req.quantityDelta
            delta_str = f"+{req.quantityDelta}"
        elif adj_type in ("REMOVE_STOCK", "DAMAGED", "EXPIRED", "ADJUSTMENT_OUT"):
            if current_qty < req.quantityDelta:
                raise HTTPException(
                    status_code=400,
                    detail=f"Cannot remove {req.quantityDelta} units. Current stock is only {current_qty} units (negative inventory prevented)."
                )
            new_qty = current_qty - req.quantityDelta
            delta_str = f"-{req.quantityDelta}"
        elif adj_type == "CORRECTION":
            new_qty = req.quantityDelta
            delta_val = new_qty - current_qty
            delta_str = f"{'+' if delta_val >= 0 else ''}{delta_val}"
        else:
            raise HTTPException(status_code=400, detail=f"Invalid adjustment type: {req.adjustmentType}")

        target_b['quantity'] = str(new_qty)
        target_b['updatedAt'] = get_iso_now()

        # Audit transaction
        txs = db._data['tables'].setdefault('inventory_transactions', [])
        txs.append({
            "_id": str(uuid.uuid4()),
            "transactionId": str(uuid.uuid4()),
            "type": adj_type,
            "medicineId": req.medicineId,
            "medicineName": target_b.get('medicineName', req.medicineId),
            "batchNumber": target_b.get('batchNumber', req.batchNumber),
            "batchId": target_b.get('_id', ''),
            "quantityDelta": delta_str,
            "stockBefore": str(current_qty),
            "stockAfter": str(new_qty),
            "reason": req.reason.strip(),
            "timestamp": get_iso_now(),
            "user": req.performedBy or "Administrator"
        })
        db.save()

    return {
        "success": True,
        "message": f"Stock adjusted successfully. New stock: {new_qty} units",
        "batchNumber": target_b.get('batchNumber'),
        "stockBefore": current_qty,
        "stockAfter": new_qty
    }


# ── 10. Import Template Download (CSV / Excel) ──

@router.get("/import/template", dependencies=[Depends(require_module_access("medicines", "import"))])
def download_import_template(format: str = "csv"):
    """Downloads official medicine import template in CSV or Excel format."""
    fmt = format.lower()
    if fmt == "xlsx":
        content = MedicineImportExportManager.generate_excel_template()
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=aarogyam_medicine_import_template.xlsx"}
        )
    else:
        content = MedicineImportExportManager.generate_csv_template()
        return Response(
            content=content,
            media_type="text/csv; charset=utf-8-sig",
            headers={"Content-Disposition": "attachment; filename=aarogyam_medicine_import_template.csv"}
        )


# ── 11. Import Preview & Validation ──

@router.post("/import/preview", dependencies=[Depends(require_module_access("medicines", "import"))])
async def preview_medicine_import(file: UploadFile = File(...)):
    """Uploads and parses CSV or Excel file, returning row-by-row validation results."""
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        raw_rows = MedicineImportExportManager.parse_file(contents, file.filename)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {str(e)}")

    if not raw_rows:
        raise HTTPException(status_code=400, detail="No data rows found in uploaded file.")

    db = get_db()
    preview = MedicineImportExportManager.validate_and_preview(raw_rows, db)
    preview["filename"] = file.filename
    preview["format"] = "EXCEL" if file.filename.lower().endswith(('.xlsx', '.xlsm')) else "CSV"
    preview["success"] = True

    return preview


# ── 12. Commit Imported Medicines ──

@router.post("/import/commit", dependencies=[Depends(require_module_access("medicines", "import"))])
def commit_medicine_import(req: ImportCommitRequest):
    """Commits validated rows into the database with optional duplicate update."""
    if not req.rows:
        raise HTTPException(status_code=400, detail="No rows provided for import commit.")

    db = get_db()
    result = MedicineImportExportManager.commit_records(
        records=req.rows,
        update_existing=req.updateExisting,
        performed_by=req.performedBy or "Administrator",
        db=db
    )
    return result


# ── 13. Export Medicines (CSV, Excel, PDF) ──

@router.get("/export/csv", dependencies=[Depends(require_any_module_access([("medicines", "export"), ("inventory", "export"), ("reports", "export")]))])
def export_medicines_csv(
    ids: Optional[str] = None,
    category: Optional[str] = None,
    stockStatus: Optional[str] = None
):
    """Direct export of catalogued medicines to CSV with Excel UTF-8-SIG BOM."""
    db = get_db()
    db.load()
    med_list = _get_export_dataset(db, ids, category, stockStatus)
    csv_bytes = MedicineImportExportManager.export_csv(med_list)

    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8-sig",
        headers={"Content-Disposition": f"attachment; filename=aarogyam_medicines_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"}
    )

@router.get("/export/xlsx", dependencies=[Depends(require_any_module_access([("medicines", "export"), ("inventory", "export"), ("reports", "export")]))])
def export_medicines_xlsx(
    ids: Optional[str] = None,
    category: Optional[str] = None,
    stockStatus: Optional[str] = None
):
    """Direct export of catalogued medicines to styled Excel workbook."""
    db = get_db()
    db.load()
    med_list = _get_export_dataset(db, ids, category, stockStatus)
    xlsx_bytes = MedicineImportExportManager.export_excel(med_list, title="Medicine Inventory Report")

    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename=aarogyam_medicines_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"}
    )

@router.get("/export/pdf", dependencies=[Depends(require_any_module_access([("medicines", "export"), ("medicines", "print"), ("inventory", "export"), ("reports", "export")]))])
def export_medicines_pdf(
    ids: Optional[str] = None,
    category: Optional[str] = None,
    stockStatus: Optional[str] = None,
    reportType: str = "inventory"
):
    """Generates official hospital landscape ReportLab PDF inventory directory."""
    db = get_db()
    db.load()
    med_list = _get_export_dataset(db, ids, category, stockStatus)
    
    title_map = {
        "inventory": "OFFICIAL MEDICINE INVENTORY DIRECTORY",
        "low_stock": "LOW STOCK INVENTORY REORDER REPORT",
        "expiry": "EXPIRY & AGING SURVEILLANCE REPORT",
        "valuation": "PHARMACY INVENTORY VALUATION AUDIT"
    }
    title = title_map.get(reportType, "OFFICIAL MEDICINE INVENTORY DIRECTORY")
    pdf_bytes = MedicineImportExportManager.export_pdf(med_list, report_type=reportType, title=title)

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=aarogyam_medicine_{reportType}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"}
    )


# ── 14. Inventory Reports ──

@router.get("/reports/{report_type}", dependencies=[Depends(require_any_module_access([("medicines", "view"), ("inventory", "view"), ("reports", "view")]))])
def get_inventory_report(
    report_type: str,
    format: str = "pdf",
    category: Optional[str] = None
):
    """Generates 5 key inventory reports in PDF, XLSX, or CSV."""
    db = get_db()
    db.load()
    
    # Filter dataset based on report type
    stock_filter = None
    if report_type == "low-stock":
        stock_filter = "LOW_STOCK"
    elif report_type == "out-of-stock":
        stock_filter = "OUT_OF_STOCK"

    med_list = _get_export_dataset(db, None, category, stock_filter)

    fmt = format.lower()
    if fmt == "csv":
        data = MedicineImportExportManager.export_csv(med_list)
        media = "text/csv; charset=utf-8-sig"
        ext = "csv"
    elif fmt == "xlsx":
        data = MedicineImportExportManager.export_excel(med_list, title=f"Report: {report_type.replace('-', ' ').title()}")
        media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        ext = "xlsx"
    else:
        title = f"{report_type.replace('-', ' ').upper()} REPORT"
        data = MedicineImportExportManager.export_pdf(med_list, report_type=report_type, title=title)
        media = "application/pdf"
        ext = "pdf"

    return Response(
        content=data,
        media_type=media,
        headers={"Content-Disposition": f"attachment; filename=aarogyam_{report_type}_{datetime.now().strftime('%Y%m%d')}.{ext}"}
    )


# ── Helper for dataset extraction ──

def _get_export_dataset(
    db,
    ids: Optional[str],
    category: Optional[str],
    stock_status: Optional[str]
) -> List[Dict[str, Any]]:
    """Helper to query and format medicine dataset for export generators."""
    meds = db.get_medicines(category=category if category and category not in ("All", "ALL") else "")
    all_batches = db.get_batches()

    batch_map: Dict[str, List[MedicineBatch]] = {}
    for b in all_batches:
        batch_map.setdefault(b.medicineId, []).append(b)

    id_set = set(x.strip().upper() for x in ids.split(',')) if ids else None
    dataset = []

    for med in meds:
        m_id = (med.medicineId or med.id).strip().upper()
        if id_set and m_id not in id_set and (med.id or '').strip().upper() not in id_set:
            continue

        med_dict = medicine_to_dict(med)
        med_batches = batch_map.get(med.medicineId, []) + (batch_map.get(med.id, []) if med.id != med.medicineId else [])
        
        active_batches = [b for b in med_batches if b.quantity > 0]
        active_batches.sort(key=lambda b: (b.expiryDate or "9999-99-99"))
        primary_batch = active_batches[0] if active_batches else (med_batches[0] if med_batches else None)
        
        med_dict["activeBatch"] = batch_to_dict(primary_batch) if primary_batch else None
        
        stock = med_dict.get("totalStock", 0)
        min_s = med_dict.get("minimumStock", 10)
        
        if stock_status == "LOW_STOCK" and (stock > min_s or stock <= 0):
            continue
        if stock_status == "OUT_OF_STOCK" and stock > 0:
            continue
        if stock_status == "IN_STOCK" and stock <= 0:
            continue

        dataset.append(med_dict)

    return dataset
