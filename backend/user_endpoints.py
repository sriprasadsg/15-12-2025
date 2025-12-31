from fastapi import APIRouter, HTTPException, Depends, status
from typing import List, Optional
from pydantic import BaseModel
from database import get_database
from authentication_service import get_current_user
from auth_utils import hash_password as get_password_hash
from tenant_context import get_tenant_id
import datetime
import uuid

router = APIRouter(prefix="/api/users", tags=["User Management"])

class UserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    role: str = "user"

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    role: Optional[str] = None
    password: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: str

@router.get("", response_model=List[UserResponse])
async def list_users(current_user: dict = Depends(get_current_user)):
    """
    List all users for the current tenant.
    """
    db = get_database()
    tenant_id = get_tenant_id()
    
    users = await db.users.find({"tenantId": tenant_id}).to_list(length=100)
    
    return [
        {
            "id": str(u.get("_id", "")),
            "email": u.get("email", ""),
            "full_name": u.get("full_name", ""),
            "role": u.get("role", "user"),
            "is_active": u.get("is_active", True),
            "created_at": u.get("created_at", "")
        }
        for u in users
    ]

@router.post("", response_model=UserResponse)
async def create_user(user: UserCreate, current_user: dict = Depends(get_current_user)):
    """
    Create a new user.
    """
    if current_user.get("role") not in ["admin", "super_admin"]:
        raise HTTPException(status_code=403, detail="Not authorized to create users")
        
    db = get_database()
    tenant_id = get_tenant_id()
    
    # Check existing
    existing = await db.users.find_one({"email": user.email, "tenantId": tenant_id})
    if existing:
        raise HTTPException(status_code=400, detail="User already exists")
    
    new_user = {
        "email": user.email,
        "hashed_password": get_password_hash(user.password),
        "full_name": user.full_name,
        "role": user.role,
        "tenantId": tenant_id,
        "is_active": True,
        "created_at": datetime.datetime.utcnow().isoformat()
    }
    
    result = await db.users.insert_one(new_user)
    new_user["id"] = str(result.inserted_id)
    
    return {
        "id": new_user["id"],
        "email": new_user["email"],
        "full_name": new_user["full_name"],
        "role": new_user["role"],
        "is_active": new_user["is_active"],
        "created_at": new_user["created_at"]
    }
