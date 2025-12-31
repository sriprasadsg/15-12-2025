from fastapi import APIRouter, Depends
from typing import List
from database import get_database
from authentication_service import get_current_user
from auth_types import TokenData

print("Loading integration_endpoints...")
router = APIRouter(prefix="/api/integrations", tags=["Integrations"])

@router.get("/configs")
async def list_integration_configs(current_user: TokenData = Depends(get_current_user)):
    """List all integration configurations"""
    db = get_database()
    # Mock data for now if DB is empty
    configs = await db.integrations.find({"tenantId": current_user.tenant_id}, {"_id": 0}).to_list(length=100)
    
    if not configs:
        # Return some mock configs for testing
        return [
            {
                "id": "int-1",
                "name": "JIRA",
                "type": "ticketing",
                "status": "active",
                "config": {"url": "https://jira.example.com"}
            },
            {
                "id": "int-2",
                "name": "Slack",
                "type": "messaging",
                "status": "inactive",
                "config": {"webhook": "https://hooks.slack.com/..."}
            }
        ]
        
    return configs

@router.post("/configs")
async def save_integration_config(
    config: dict,
    current_user: TokenData = Depends(get_current_user)
):
    """Save integration configuration"""
    db = get_database()
    config["tenantId"] = current_user.tenant_id
    await db.integrations.insert_one(config)
    return {"success": True, "message": "Configuration saved"}

@router.get("/list")
async def list_integrations(current_user: TokenData = Depends(get_current_user)):
    """List all integrations (for dashboard)"""
    db = get_database()
    integrations = await db.integrations.find({}, {"_id": 0}).to_list(length=100)
    return integrations
