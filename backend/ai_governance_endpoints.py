from fastapi import APIRouter, HTTPException, Depends, Body
from typing import List, Dict, Any
from ai_governance_service import get_ai_governance_service
from database import get_database
from authentication_service import get_current_user
from auth_types import TokenData
from models import AiPolicy

router = APIRouter(prefix="/api/ai-governance", tags=["AI Governance"])

@router.get("/policies")
async def list_policies(current_user: TokenData = Depends(get_current_user)):
    db = get_database()
    service = get_ai_governance_service(db)
    return await service.list_policies(current_user.tenant_id)

@router.post("/policies")
async def create_policy(policy: AiPolicy, current_user: TokenData = Depends(get_current_user)):
    db = get_database()
    service = get_ai_governance_service(db)
    policy.tenantId = current_user.tenant_id
    return await service.create_policy(policy)

@router.post("/evaluate/{model_id}")
async def evaluate_model(model_id: str, current_user: TokenData = Depends(get_current_user)):
    db = get_database()
    service = get_ai_governance_service(db)
    report = await service.evaluate_model_compliance(model_id, current_user.tenant_id)
    if "error" in report:
        raise HTTPException(status_code=404, detail=report["error"])
    return report

@router.get("/models")
async def list_models(current_user: TokenData = Depends(get_current_user)):
    db = get_database()
    service = get_ai_governance_service(db)
    return await service.list_models(current_user.tenant_id)
