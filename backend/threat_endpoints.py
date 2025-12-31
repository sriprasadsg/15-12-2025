from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Optional, Any
from pydantic import BaseModel
import logging

from ai_threat_service import threat_service

router = APIRouter(prefix="/api/ai", tags=["AI Integration"])

class ThreatHuntRequest(BaseModel):
    query: str
    target_collection: Optional[str] = "metrics" # metrics or logs

class ThreatHuntResponse(BaseModel):
    success: bool
    data: List[Dict[str, Any]]
    generated_pipeline: List[Dict[str, Any]]
    error: Optional[str] = None

from authentication_service import get_current_user
from auth_types import TokenData
from tenant_context import get_tenant_id
from rbac_service import rbac_service

@router.post("/threat-hunt", response_model=ThreatHuntResponse)
async def threat_hunt(request: ThreatHuntRequest, current_user: TokenData = Depends(rbac_service.has_permission("view:threat_hunting"))):
    """
    Execute a natural language threat hunt query.
    Example: "Show me hosts with CPU > 80% in the last 10 minutes"
    """
    tenant_id = get_tenant_id()
    # Simply delegate to the service
    result = await threat_service.process_query(request.query, tenant_id=tenant_id)
    
    return {
        "success": result.get("success", False),
        "data": result.get("data", []),
        "generated_pipeline": result.get("generated_pipeline", []),
        "error": result.get("error")
    }
