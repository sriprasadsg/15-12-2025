from fastapi import APIRouter, HTTPException, Depends
from typing import List, Any, Dict
from pydantic import BaseModel
from database import get_database
from authentication_service import get_current_user
from datetime import datetime, timezone
import uuid

router = APIRouter(prefix="/api/tenants", tags=["Tenant Management"])

class TenantCreate(BaseModel):
    name: str
    subscriptionTier: str = "Free"
    enabledFeatures: List[str] = ["agents", "assets", "patch_management", "security_ops", "compliance", "audit_log"]
    notificationPreferences: Dict[str, Any] = {}

@router.get("")
async def get_tenants(current_user = Depends(get_current_user)):
    """
    List all tenants (Super Admin only usually, but open for now for debugging).
    """
    db = get_database()
    tenants = await db.tenants.find({}, {"_id": 0}).to_list(length=1000)
    return tenants

@router.post("")
async def create_tenant(data: TenantCreate, current_user = Depends(get_current_user)):
    """Create a new tenant"""
    db = get_database()
    
    # Check duplicate
    existing = await db.tenants.find_one({"name": data.name})
    if existing:
        raise HTTPException(status_code=400, detail="Tenant already exists")
        
    tenant_id = f"tenant_{uuid.uuid4().hex[:12]}"
    registration_key = f"reg_{uuid.uuid4().hex}"
    
    tenant_doc = {
        "id": tenant_id,
        "name": data.name,
        "subscriptionTier": data.subscriptionTier,
        "registrationKey": registration_key,
        "enabledFeatures": data.enabledFeatures,
        "notificationPreferences": data.notificationPreferences,
        "emailConfig": {},
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "updatedAt": datetime.now(timezone.utc).isoformat()
    }
    
    await db.tenants.insert_one(tenant_doc)
    
    # Remove _id
    if "_id" in tenant_doc:
        del tenant_doc["_id"]
        
    return tenant_doc

@router.post("/lookup-key")
async def lookup_tenant_key(payload: dict):
    """
    Lookup tenant ID by registration key.
    Public endpoint for agents/installers.
    """
    key = payload.get("registrationKey")
    if not key:
        raise HTTPException(status_code=400, detail="Registration key required")
        
    db = get_database()
    tenant = await db.tenants.find_one({"registrationKey": key})
    
    if not tenant:
        raise HTTPException(status_code=404, detail="Invalid registration key")
        
    return {
        "success": True, 
        "tenantId": tenant["id"],
        "name": tenant["name"]
    }

class TenantUpdate(BaseModel):
    enabledFeatures: List[str]
    subscriptionTier: str

@router.patch("/{tenant_id}")
async def update_tenant(tenant_id: str, data: TenantUpdate, current_user = Depends(get_current_user)):
    """
    Update tenant's subscription tier and enabled features.
    Only Super Admin can update tenant configuration.
    """
    # Check if user is Super Admin
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can update tenant configuration")
    
    db = get_database()
    
    # Check if tenant exists
    tenant = await db.tenants.find_one({"id": tenant_id})
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    # Update tenant
    update_data = {
        "enabledFeatures": data.enabledFeatures,
        "subscriptionTier": data.subscriptionTier,
        "updatedAt": datetime.now(timezone.utc).isoformat()
    }
    
    result = await db.tenants.update_one(
        {"id": tenant_id},
        {"$set": update_data}
    )
    
    if result.modified_count == 0:
        # Tenant exists but no changes were made (same data)
        pass
    
    # Fetch and return updated tenant
    updated_tenant = await db.tenants.find_one({"id": tenant_id}, {"_id": 0})
    return updated_tenant

@router.delete("/{tenant_id}")
async def delete_tenant(tenant_id: str, current_user = Depends(get_current_user)):
    """
    Delete a tenant and all associated users.
    Only Super Admin can delete tenants.
    """
    # Check if user is Super Admin
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Only Super Admin can delete tenants")
    
    db = get_database()
    
    # Check if tenant exists
    tenant = await db.tenants.find_one({"id": tenant_id})
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    # Delete all users associated with this tenant
    await db.users.delete_many({"tenantId": tenant_id})
    
    # Delete all agents associated with this tenant
    await db.agents.delete_many({"tenantId": tenant_id})
    
    # Delete the tenant
    result = await db.tenants.delete_one({"id": tenant_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tenant not found")
    
    return {
        "success": True,
        "message": f"Tenant {tenant['name']} and all associated data deleted successfully"
    }
