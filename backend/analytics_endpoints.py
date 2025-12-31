from fastapi import APIRouter, Depends
from typing import List, Dict, Any
from database import get_database
from authentication_service import get_current_user
from auth_types import TokenData

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])

@router.get("/historical")
async def get_historical_data(current_user: TokenData = Depends(get_current_user)):
    """Get historical analytics data"""
    db = get_database()
    # Mock data structure or query actual analytics collection
    data = await db.analytics_historical.find({}, {"_id": 0}).to_list(length=100)
    return data
