from fastapi import APIRouter, HTTPException, Query, Depends
from typing import List, Dict, Any, Optional
from vuln_service import vuln_service

router = APIRouter(
    prefix="/api/vulnerabilities",
    tags=["Vulnerability Management"]
)

from authentication_service import get_current_user
from auth_types import TokenData
from tenant_context import get_tenant_id
from rbac_service import rbac_service

@router.get("", response_model=List[Dict[str, Any]])
async def get_vulnerabilities(current_user: TokenData = Depends(rbac_service.has_permission("view:security"))):
    """
    List all vulnerabilities.
    """
    tenant_id = get_tenant_id()
    return await vuln_service.get_vulnerabilities(tenant_id)

@router.get("/stats", response_model=Dict[str, Any])
async def get_vulnerability_stats(current_user: TokenData = Depends(rbac_service.has_permission("view:security"))):
    """
    Get vulnerability statistics.
    """
    tenant_id = get_tenant_id()
    return await vuln_service.get_vulnerability_stats(tenant_id)
