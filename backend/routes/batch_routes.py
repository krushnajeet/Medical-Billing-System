# -*- coding: utf-8 -*-
from fastapi import APIRouter, HTTPException, Query, Depends
from pydantic import BaseModel
from typing import Optional, List
from backend.database_adapter import get_db, batch_to_dict
from backend.module_security import require_any_module_access
from python_app.core.models import MedicineBatch

router = APIRouter(prefix="/api/batches", tags=["Batches"])

class BatchCreateOrUpdateRequest(BaseModel):
    medicineId: str
    batchNumber: str
    barcode: Optional[str] = ""
    expiryDate: str
    manufacturingDate: Optional[str] = ""
    purchasePrice: Optional[float] = 0.0
    mrp: float
    sellingPrice: float
    quantity: int
    initialQuantity: Optional[int] = None
    supplierId: Optional[str] = ""
    purchaseInvoiceNumber: Optional[str] = ""
    status: Optional[str] = "ACTIVE"

@router.get("", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("billing", "view"), ("purchases", "view")]))])
def list_batches(medicineId: Optional[str] = None):
    db = get_db()
    med_id = medicineId.default if hasattr(medicineId, "default") else medicineId
    if med_id:
        batches = db.get_batches_for_medicine(str(med_id))
    else:
        batches = db.get_batches()
    return {
        "success": True,
        "count": len(batches),
        "batches": [batch_to_dict(b) for b in batches]
    }

@router.get("/fefo/{medicine_id}", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("billing", "view")]))])
def get_fefo_batches(medicine_id: str):
    db = get_db()
    batches = db.get_batches_fefo(medicine_id)
    return {
        "success": True,
        "medicineId": medicine_id,
        "count": len(batches),
        "batches": [batch_to_dict(b) for b in batches]
    }

@router.post("", dependencies=[Depends(require_any_module_access([("inventory", "add"), ("medicines", "add"), ("purchases", "add")]))])
def create_batch(data: BatchCreateOrUpdateRequest):
    db = get_db()
    batch = MedicineBatch(
        medicineId=data.medicineId.strip(),
        batchNumber=data.batchNumber.strip(),
        barcode=data.barcode or "",
        expiryDate=data.expiryDate.strip(),
        manufacturingDate=data.manufacturingDate or "",
        purchasePrice=data.purchasePrice or 0.0,
        mrp=data.mrp,
        sellingPrice=data.sellingPrice,
        quantity=data.quantity,
        initialQuantity=data.initialQuantity if data.initialQuantity is not None else data.quantity,
        supplierId=data.supplierId or "",
        purchaseInvoiceNumber=data.purchaseInvoiceNumber or "",
        status=data.status or "ACTIVE"
    )
    saved = db.save_batch(batch)
    return {
        "success": True,
        "message": "Batch created successfully",
        "batch": batch_to_dict(saved)
    }

@router.put("/{id}", dependencies=[Depends(require_any_module_access([("inventory", "edit"), ("medicines", "edit")]))])
def update_batch(id: str, data: BatchCreateOrUpdateRequest):
    db = get_db()
    batches = db.get_batches()
    target = None
    for b in batches:
        if b.id == id or b.batchNumber == id:
            target = b
            break
    if not target:
        raise HTTPException(status_code=404, detail="Batch not found")

    target.medicineId = data.medicineId.strip()
    target.batchNumber = data.batchNumber.strip()
    target.barcode = data.barcode or ""
    target.expiryDate = data.expiryDate.strip()
    target.manufacturingDate = data.manufacturingDate or ""
    target.purchasePrice = data.purchasePrice or 0.0
    target.mrp = data.mrp
    target.sellingPrice = data.sellingPrice
    target.quantity = data.quantity
    target.supplierId = data.supplierId or ""
    target.purchaseInvoiceNumber = data.purchaseInvoiceNumber or ""
    target.status = data.status or "ACTIVE"

    saved = db.save_batch(target)
    return {
        "success": True,
        "message": "Batch updated successfully",
        "batch": batch_to_dict(saved)
    }

@router.delete("/{id}", dependencies=[Depends(require_any_module_access([("inventory", "delete"), ("medicines", "delete")]))])
def delete_batch(id: str):
    db = get_db()
    deleted = db.delete_batch(id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Batch not found or cannot be deleted")
    return {
        "success": True,
        "message": "Batch deleted successfully"
    }
