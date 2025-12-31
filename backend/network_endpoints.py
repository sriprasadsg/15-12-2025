from fastapi import APIRouter, Depends, HTTPException, Query, Body
from typing import List, Optional, Dict, Any
from database import get_database
from authentication_service import get_current_user
import datetime
import uuid

router = APIRouter(prefix="/api/network-devices", tags=["Network"])

@router.get("")
async def get_network_devices(
    tenant_id: Optional[str] = None,
    current_user: Any = Depends(get_current_user)
):
    """
    Get network devices.
    """
    db = get_database()
    
    # Filter by user's tenant if not explicitly overridden by an admin (and logic permitted)
    user_tenant_id = getattr(current_user, "tenant_id", None)
    
    query = {}
    if user_tenant_id and user_tenant_id != "platform-admin":
        query["tenantId"] = user_tenant_id
    elif tenant_id:
        query["tenantId"] = tenant_id
        
    devices = await db.network_devices.find(query, {"_id": 0}).to_list(length=1000)
    return devices

@router.post("")
async def add_network_device(
    device_data: Dict[str, Any] = Body(...),
    current_user: Any = Depends(get_current_user)
):
    """
    Manually add a network device.
    """
    db = get_database()
    
    tenant_id = getattr(current_user, "tenant_id", "default")
    
    device_id = f"net-dev-{uuid.uuid4().hex[:12]}"
    
    new_device = {
        "id": device_id,
        "tenantId": tenant_id,
        "status": "Up",
        "lastSeen": datetime.datetime.utcnow().isoformat(),
        "interfaces": [], 
        "configBackups": [], 
        "vulnerabilities": [],
        **device_data
    }
    
    
    await db.network_devices.insert_one(new_device)
    
    return new_device

@router.post("/scan")
async def trigger_server_scan(
    current_user: Any = Depends(get_current_user)
):
    """
    Trigger a network scan from the server side.
    """
    try:
        # Import dynamically to avoid circular deps or startup issues
        try:
            from .server_discovery import ServerDiscovery
        except ImportError:
            from server_discovery import ServerDiscovery
            
        import uuid
        
        db = get_database()
        tenant_id = getattr(current_user, "tenant_id", "default")
        
        # Run the scan
        print("Starting server scan...")
        results = ServerDiscovery.start_scan()
        print(f"Scan finished. Found {len(results)} devices.")
        
        # Process results and update DB
        for device in results:
            # Check if device already exists for this tenant by IP or MAC
            existing = await db.network_devices.find_one({
                "tenantId": tenant_id,
                "$or": [
                    {"ipAddress": device["ip"]},
                    {"macAddress": device.get("mac")}
                ]
            })
            
            if existing:
                # Update
                await db.network_devices.update_one(
                    {"_id": existing["_id"]},
                    {"$set": {
                        "lastSeen": device["lastSeen"],
                        "status": "Up",
                        "hostname": device["hostname"]
                    }}
                )
            else:
                # Insert new
                new_dev = {
                    "id": f"net-dev-{uuid.uuid4().hex[:12]}",
                    "tenantId": tenant_id,
                    "hostname": device["hostname"],
                    "ipAddress": device["ip"],
                    "macAddress": device.get("mac"),
                    "deviceType": device["device_type"],
                    "model": "Unknown",
                    "status": "Up",
                    "lastSeen": device["lastSeen"],
                    "interfaces": [],
                    "configBackups": [],
                    "vulnerabilities": []
                }
                await db.network_devices.insert_one(new_dev)
                
        return {"status": "success", "devices_found": len(results)}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
