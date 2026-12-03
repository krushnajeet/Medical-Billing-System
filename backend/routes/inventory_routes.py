# -*- coding: utf-8 -*-
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from backend.database_adapter import get_db, batch_to_dict, medicine_to_dict
from backend.auth import get_current_user_optional
from backend.module_security import require_any_module_access
from python_app.core.services import InventoryService

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])

class StockAdjustRequest(BaseModel):
    batchId: str
    adjustmentType: str  # 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGED', 'EXPIRED'
    quantityDelta: int   # positive integer
    reason: str

@router.get("/metrics", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_inventory_metrics():
    metrics = InventoryService.get_stock_metrics()
    return {
        "success": True,
        "metrics": metrics
    }

@router.get("/stock", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("reports", "view")]))])
def get_all_stock():
    db = get_db()
    batches = [b for b in db.get_batches() if b.quantity > 0]
    return {
        "success": True,
        "count": len(batches),
        "batches": [batch_to_dict(b) for b in batches]
    }

@router.get("/low-stock", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_low_stock(threshold: Optional[int] = None):
    db = get_db()
    thresh_val = threshold.default if hasattr(threshold, "default") else threshold
    meds = db.get_medicines()
    low_stock = []
    for m in meds:
        thresh = thresh_val if thresh_val is not None else m.minimumStock
        if m.totalStock <= thresh:
            low_stock.append(medicine_to_dict(m))
    return {
        "success": True,
        "count": len(low_stock),
        "medicines": low_stock
    }

@router.get("/expiring", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("dashboard", "view"), ("reports", "view")]))])
def get_expiring_stock(days: int = 60):
    db = get_db()
    days_val = int(days.default if hasattr(days, "default") else days) if days else 60
    all_batches = db.get_batches()
    expiring = []
    for b in all_batches:
        if b.quantity > 0 and b.days_until_expiry() <= days_val:
            expiring.append(batch_to_dict(b))
    expiring.sort(key=lambda x: x["daysUntilExpiry"])
    return {
        "success": True,
        "daysThreshold": days_val,
        "count": len(expiring),
        "batches": expiring
    }

@router.get("/ledger", dependencies=[Depends(require_any_module_access([("inventory", "view"), ("medicines", "view"), ("reports", "view")]))])
def get_inventory_ledger(limit: int = 100):
    db = get_db()
    lim_val = int(limit.default if hasattr(limit, "default") else limit) if limit else 100
    txs = db._data.get("tables", {}).get("inventory_transactions", [])
    # Return sorted descending by timestamp
    sorted_txs = sorted(txs, key=lambda t: t.get("timestamp", ""), reverse=True)[:lim_val]
    return {
        "success": True,
        "count": len(sorted_txs),
        "transactions": sorted_txs
    }

@router.post("/adjust", dependencies=[Depends(require_any_module_access([("inventory", "edit"), ("medicines", "edit")]))])
def adjust_stock(req: StockAdjustRequest, current_user: Optional[Dict[str, Any]] = Depends(get_current_user_optional)):
    if req.quantityDelta <= 0:
        raise HTTPException(status_code=400, detail="Quantity delta must be greater than 0")
    if not req.reason.strip():
        raise HTTPException(status_code=400, detail="Adjustment reason is required")

    db = get_db()
    batches = db.get_batches()
    target_batch = None
    for b in batches:
        if b.id == req.batchId or b.batchNumber == req.batchId:
            target_batch = b
            break

    if not target_batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    old_qty = target_batch.quantity
    is_reduction = req.adjustmentType in ["ADJUSTMENT_OUT", "DAMAGED", "EXPIRED"]
    delta_signed = -req.quantityDelta if is_reduction else req.quantityDelta
    new_qty = old_qty + delta_signed

    if new_qty < 0:
        raise HTTPException(status_code=400, detail=f"Cannot reduce stock below 0. Current stock is {old_qty}")

    target_batch.quantity = new_qty
    db.save_batch(target_batch)

    # Log inventory transaction
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    user_dict = current_user if isinstance(current_user, dict) else {}
    user_id = user_dict.get("userId", "admin")
    user_name = user_dict.get("fullName", "Admin")

    med = db.get_medicine(target_batch.medicineId)
    med_name = med.name if med else target_batch.medicineId

    tx = {
        "_id": str(uuid.uuid4()),
        "transactionId": str(uuid.uuid4()),
        "type": req.adjustmentType,
        "medicineId": target_batch.medicineId,
        "medicineName": med_name,
        "batchNumber": target_batch.batchNumber,
        "batchId": target_batch.id,
        "quantityDelta": str(delta_signed),
        "stockBefore": str(old_qty),
        "stockAfter": str(new_qty),
        "unitCost": str(target_batch.sellingPrice),
        "referenceNumber": f"ADJ-{now_iso[:10].replace('-', '')}",
        "reason": req.reason.strip(),
        "performedByUserId": user_id,
        "performedByUserName": user_name,
        "timestamp": now_iso
    }

    db._data.setdefault("tables", {}).setdefault("inventory_transactions", []).append(tx)
    db.save()

    return {
        "success": True,
        "message": f"Stock adjusted from {old_qty} to {new_qty}",
        "batch": batch_to_dict(target_batch)
    }
