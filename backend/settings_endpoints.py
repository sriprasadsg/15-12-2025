from fastapi import APIRouter, Depends
from typing import Dict, Any
from database import get_database
from authentication_service import get_current_user
from auth_types import TokenData

router = APIRouter(prefix="/api/settings", tags=["Settings"])

@router.get("/database")
async def get_database_settings(current_user: TokenData = Depends(get_current_user)):
    """Get database settings"""
    db = get_database()
    settings = await db.settings.find_one({"type": "database"}, {"_id": 0})
    return settings or {}

@router.get("/llm")
async def get_llm_settings(current_user: TokenData = Depends(get_current_user)):
    """Get LLM settings"""
    db = get_database()
    settings = await db.settings.find_one({"type": "llm"}, {"_id": 0})
    return settings or {}
