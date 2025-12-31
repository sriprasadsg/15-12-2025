from fastapi import APIRouter, Depends
from typing import List
from database import get_database
from authentication_service import get_current_user
from auth_types import TokenData

router = APIRouter(prefix="/api/logs", tags=["Logs"])

@router.get("")
async def get_logs(current_user: TokenData = Depends(get_current_user)):
    """Get system logs"""
    db = get_database()
    logs = await db.logs.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(length=100)
    return logs
