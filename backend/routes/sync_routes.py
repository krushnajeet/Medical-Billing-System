# -*- coding: utf-8 -*-
import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Query, Depends
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from backend.database_adapter import get_db
from backend.module_security import require_admin

router = APIRouter(prefix="/api/sync", tags=["Mobile & Cloud Synchronization"], dependencies=[Depends(require_admin)])

class SyncMutation(BaseModel):
    entity: str
    action: str  # CREATE, UPSERT, DELETE
    payload: Dict[str, Any]
    mutationId: Optional[str] = None

class SyncUploadRequest(BaseModel):
    deviceId: Optional[str] = "UNKNOWN"
    clientTimestamp: Optional[str] = None
    batchId: Optional[str] = None
    mutations: List[SyncMutation]

@router.post("/upload")
def sync_upload(req: SyncUploadRequest):
    db = get_db()
    processed_ids = []
    conflict_logs = []

    for m in req.mutations:
        entity = m.entity.lower()
        payload = m.payload
        mutation_id = m.mutationId or payload.get("_id") or payload.get("id") or str(uuid.uuid4())

        coll = db._data.setdefault("tables", {}).setdefault(entity, [])

        try:
            if m.action in ["CREATE", "UPSERT"]:
                p_key = payload.get("_id") or payload.get("id") or payload.get("invoiceNumber") or payload.get("medicineId")
                existing_idx = -1
                for idx, doc in enumerate(coll):
                    if (p_key and (doc.get("_id") == p_key or doc.get("id") == p_key)) or \
                       (payload.get("invoiceNumber") and doc.get("invoiceNumber") == payload.get("invoiceNumber")):
                        existing_idx = idx
                        break

                now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
                if existing_idx >= 0:
                    coll[existing_idx].update(payload)
                    coll[existing_idx]["updatedAt"] = now_iso
                    coll[existing_idx]["syncStatus"] = "SYNCED"
                else:
                    new_doc = dict(payload)
                    if "_id" not in new_doc and "id" not in new_doc:
                        new_doc["_id"] = str(uuid.uuid4())
                    new_doc["createdAt"] = new_doc.get("createdAt") or now_iso
                    new_doc["updatedAt"] = now_iso
                    new_doc["syncStatus"] = "SYNCED"
                    coll.append(new_doc)

                # Special: delta stock reconciliation for inventory transactions
                if entity == "inventory_transactions" and "quantityDelta" in payload and "batchNumber" in payload:
                    delta = int(payload.get("quantityDelta", 0))
                    batches = db._data.get("tables", {}).get("medicine_batches", [])
                    for b in batches:
                        if b.get("batchNumber", "").lower() == str(payload.get("batchNumber")).lower():
                            cur_q = int(b.get("quantity") or 0)
                            b["quantity"] = str(cur_q + delta)
                            b["updatedAt"] = now_iso
                            break

                processed_ids.append(mutation_id)
            elif m.action == "DELETE":
                p_key = payload.get("_id") or payload.get("id")
                db._data["tables"][entity] = [
                    doc for doc in coll if doc.get("_id") != p_key and doc.get("id") != p_key
                ]
                processed_ids.append(mutation_id)
        except Exception as e:
            conflict_logs.append({"mutationId": mutation_id, "error": str(e)})

    db.save()

    return {
        "success": True,
        "batchId": req.batchId or str(uuid.uuid4()),
        "serverTimestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "processedCount": len(processed_ids),
        "processedIds": processed_ids,
        "conflicts": conflict_logs
    }

@router.get("/download")
def sync_download(since: str = "1970-01-01T00:00:00.000Z"):
    db = get_db()
    s_val = (since.default if hasattr(since, "default") else since) or "1970-01-01T00:00:00.000Z"
    delta_data = {}
    total_changes = 0

    relevant_collections = [
        "medicines", "medicine_batches", "sales", "purchases",
        "customers", "suppliers", "returns", "inventory_transactions", "settings"
    ]

    for coll_name in relevant_collections:
        items = db._data.get("tables", {}).get(coll_name, [])
        changed = []
        for item in items:
            up_str = item.get("updatedAt") or item.get("createdAt") or "1970-01-01T00:00:00Z"
            if up_str >= since:
                changed.append(item)
        delta_data[coll_name] = changed
        total_changes += len(changed)

    return {
        "success": True,
        "serverTimestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "since": since,
        "totalChanges": total_changes,
        "data": delta_data
    }

@router.post("/acknowledge")
def sync_acknowledge():
    return {
        "success": True,
        "acknowledgedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "status": "CONFIRMED"
    }
