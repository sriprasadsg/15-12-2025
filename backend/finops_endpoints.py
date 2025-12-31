from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
from finops_service import finops_service
from models import ServicePricing
from authentication_service import get_current_user

router = APIRouter(prefix="/api/finops", tags=["FinOps"])

@router.post("/recalculate/{tenant_id}")
async def recalculate_tenant_costs(tenant_id: str):
    """
    Trigger real-time recalculation of tenant costs based on active infrastructure.
    """
    try:
        result = await finops_service.calculate_tenant_costs(tenant_id)
        if not result:
            raise HTTPException(status_code=404, detail="Tenant not found or calculation failed")
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/pricing", response_model=List[ServicePricing])
async def get_service_pricing():
    """
    Get current service pricing models.
    """
    return await finops_service.get_service_pricing()

@router.post("/pricing")
async def update_service_pricing(pricing: List[Dict[str, Any]], current_user = Depends(get_current_user)):
    """
    Update service pricing models (bulk update).
    Only Super Admin can update pricing.
    """
    # Check if user is Super Admin
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can update service pricing")
    
    try:
        success = await finops_service.update_service_pricing(pricing)
        if not success:
            raise HTTPException(status_code=500, detail="Failed to update pricing")
        return {"success": True, "message": "Pricing updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/pricing/service")
async def create_service_pricing(service_data: Dict[str, Any], current_user = Depends(get_current_user)):
    """
    Create a new billable service.
    Only Super Admin can create services.
    """
    # Check if user is Super Admin
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can create services")
    
    try:
        result = await finops_service.create_service_pricing(service_data)
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create service - ID may already exist")
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.patch("/pricing/service/{service_id}")
async def update_single_service_pricing(service_id: str, updates: Dict[str, Any], current_user = Depends(get_current_user)):
    """
    Update a single service pricing.
    Only Super Admin can update services.
    """
    # Check if user is Super Admin
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can update services")
    
    try:
        result = await finops_service.update_single_service_pricing(service_id, updates)
        if not result:
            raise HTTPException(status_code=404, detail="Service not found")
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/pricing/service/{service_id}")
async def delete_service_pricing(service_id: str, current_user = Depends(get_current_user)):
    """
    Delete a service from pricing.
    Only Super Admin can delete services.
    """
    # Check if user is Super Admin
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can delete services")
    
    try:
        success = await finops_service.delete_service_pricing(service_id)
        if not success:
            raise HTTPException(status_code=404, detail="Service not found")
        return {"success": True, "message": f"Service {service_id} deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
