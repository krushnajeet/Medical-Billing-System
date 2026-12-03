# -*- coding: utf-8 -*-
"""
FastAPI Routes for Aarogyam AI Pharmacy Copilot.
Handles natural language querying, clinical pharmacology, generic salt lookups,
and voice/text bill generation.
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional, Dict, Any
from backend.module_security import require_authenticated_user, require_module_access
from python_app.core.ai_service import MedicalAIService

router = APIRouter(prefix="/api/ai", tags=["AI Copilot"])
ai_service = MedicalAIService()


class AIQueryRequest(BaseModel):
    query: str


class AIGenerateBillRequest(BaseModel):
    prompt: str


@router.post("/query", dependencies=[Depends(require_authenticated_user)])
def query_ai(req: AIQueryRequest):
    query_text = (req.query or "").strip()
    if not query_text:
        raise HTTPException(status_code=400, detail="Query cannot be empty")
    try:
        response = ai_service.process_query(query_text)
        return {
            "success": True,
            "response": response
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "response": {
                "intent": "ERROR_FALLBACK",
                "reply_text": f"⚠️ **Could not process query**: *\"{query_text}\"*\n\nReason: `{str(e)}`.\n\nPlease check your input or try searching by drug name (e.g. *\"What is Paracetamol?\"* or *\"What are generic substitutes for Augmentin?\"*).",
                "card_type": "ERROR_CARD",
                "actions": [
                    {"label": "🔍 Search Medicines [Alt+B]", "type": "NAVIGATE", "payload": "medicines"},
                    {"label": "🛒 POS Billing [F8]", "type": "NAVIGATE", "payload": "billing"}
                ]
            }
        }


@router.post("/generate-bill", dependencies=[Depends(require_module_access("billing", "add"))])
def generate_bill_from_ai(req: AIGenerateBillRequest):
    prompt_text = (req.prompt or "").strip()
    if not prompt_text:
        raise HTTPException(status_code=400, detail="Prompt cannot be empty")
    try:
        result = ai_service.generate_bill_from_prompt(prompt_text)
        return {
            "success": True,
            "data": result
        }
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to generate bill from prompt: {str(e)}")
