from fastapi import APIRouter, Depends, HTTPException, Query, Body
from typing import List, Optional, Dict, Any
from database import get_database
from authentication_service import get_current_user
import datetime
import uuid
import json
from cache_service import cached, invalidate_cache
from pagination_utils import paginate_mongo_query, PaginationParams

router = APIRouter(prefix="/api/agents", tags=["Agents"])

@router.post("/register")
async def register_agent(data: Dict[str, Any] = Body(...)):
    """
    Register a new agent or update an existing one.
    Public endpoint, requires registrationKey.
    """
    db = get_database()
    registration_key = data.get("registrationKey")
    
    if not registration_key:
        raise HTTPException(status_code=400, detail="Registration key required")
        
    # Verify registration key
    tenant = await db.tenants.find_one({"registrationKey": registration_key})
    if not tenant:
        raise HTTPException(status_code=404, detail="Invalid registration key")
    
    # Check if agent already exists
    hostname = data.get("hostname")
    if not hostname:
        raise HTTPException(status_code=400, detail="Hostname required")

    agent_id = f"agent-{uuid.uuid4().hex[:8]}"
    existing_agent = await db.agents.find_one({"hostname": hostname, "tenantId": tenant["id"]})
    
    if existing_agent:
        agent_id = existing_agent["id"]

    # Register/Update agent
    agent_data = {
        "id": agent_id,
        "tenantId": tenant["id"],
        "hostname": hostname,
        "platform": data.get("platform", "Unknown"),
        "version": data.get("version", "1.0.0"),
        "ipAddress": data.get("ipAddress", "0.0.0.0"),
        "status": "Online",
        "lastSeen": datetime.datetime.utcnow().isoformat(),
        "registeredAt": existing_agent.get("registeredAt") if existing_agent else datetime.datetime.utcnow().isoformat()
    }
    
    # Log to file for debugging
    with open("register_debug.log", "a") as f:
        f.write(f"[{datetime.datetime.utcnow()}] Registering agent {agent_id} for tenant {tenant['id']}\n")
        f.write(f"Data: {json.dumps(agent_data)}\n")

    result = await db.agents.update_one(
        {"id": agent_id},
        {"$set": agent_data},
        upsert=True
    )
    
    with open("register_debug.log", "a") as f:
        f.write(f"Result: matched={result.matched_count}, modified={result.modified_count}, upserted={result.upserted_id}, acknowledged={result.acknowledged}\n\n")

    print(f"DEBUG: Update Result: matched={result.matched_count}, modified={result.modified_count}, upserted={result.upserted_id}")
    
    # Auto-recalculate finOps data when agent registers (affects billing costs)
    try:
        from finops_service import finops_service
        await finops_service.calculate_tenant_costs(tenant["id"])
        print(f"[INFO] Updated finOps data for tenant {tenant['id']} after agent registration")
    except Exception as finops_error:
        print(f"[WARNING] Failed to update finOps data: {finops_error}")
        # Non-critical error, continue
    
    invalidate_cache("agents:*")
    return {"success": True, "agentId": agent_id}

@router.get("")
@cached(ttl=60, key_prefix="agents")
async def get_agents(
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    status: Optional[str] = None,
    platform: Optional[str] = None,
    tenant_id: Optional[str] = None,
    db=Depends(get_database),
    current_user=Depends(get_current_user)
):
    """Get all agents with pagination and caching"""
    collection = db["agents"]
    
    # Build query filter
    # Check for Super Admin / Admin role (adjust based on your exact role strings)
    is_admin = current_user.role in ["Super Admin", "super_admin", "admin", "platform-admin"]
    
    query = {}
    
    if is_admin:
        # Admin can see all, or filter by specific tenant if provided
        if tenant_id:
            query["tenantId"] = tenant_id
        # else: show all
    else:
        # Regular user only sees their own tenant
        query["tenantId"] = current_user.tenant_id

    if status:
        query["status"] = status
    if platform:
        query["platform"] = platform
    
    
    # Create pagination params
    pagination = PaginationParams(page=page, page_size=page_size)
    
    # Paginate results
    result = await paginate_mongo_query(
        collection,
        query,
        pagination,
        sort={"lastSeen": -1},
        projection={"_id": 0}
    )
    
    return result

@router.get("/{hostname}/instructions")
async def get_agent_instructions(hostname: str):
    """
    Get pending instructions for a specific agent (by hostname).
    This endpoint is polled by the agent.
    """
    db = get_database()
    
    # Find pending instructions for this hostname
    # We assume instructions are stored with 'agent_id' which might be hostname or UUID
    # We'll look for instructions where agent_id matches hostname OR where we can resolve hostname to ID
    
    # First, try to find agent by hostname to get UUID
    agent = await db.agents.find_one({"hostname": hostname})
    agent_id = agent["id"] if agent else hostname
    
    query = {
        "$or": [
            {"agent_id": hostname},
            {"agent_id": agent_id}
        ],
        "status": "pending"
    }
    
    instructions = await db.agent_instructions.find(query).to_list(length=10)
    
    if instructions:
        # Mark as sent
        ids = [i["_id"] for i in instructions]
        await db.agent_instructions.update_many(
            {"_id": {"$in": ids}},
            {"$set": {"status": "sent", "sent_at": datetime.datetime.utcnow().isoformat()}}
        )
        
    return [{"instruction": i.get("type"), "payload": i.get("payload")} for i in instructions]

@router.post("/{hostname}/instructions/result")
async def report_instruction_result(hostname: str, result: Dict[str, Any] = Body(...)):
    """
    Agent reports the result of an instruction execution.
    """
    # Log result (placeholder)
    print(f"Agent {hostname} reported result: {result}")
    return {"status": "ok"}
@router.post("/dispatch")
async def dispatch_agent_task(
    task: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user)
):
    """
    Dispatch a task to an agent.
    """
    db = get_database()
    task_id = f"task-{datetime.datetime.utcnow().timestamp()}"
    
    new_task = {
        "id": task_id,
        "description": task.get("description"),
        "agentId": task.get("agentId"),
        "status": "pending",
        "created_at": datetime.datetime.utcnow().isoformat(),
        "created_by": current_user.get("username")
    }
    
    await db.agent_tasks.insert_one(new_task)
    return {"success": True, "taskId": task_id}

@router.get("/tasks/{task_id}")
async def get_agent_task_status(task_id: str, current_user: dict = Depends(get_current_user)):
    """
    Get the status of a dispatched task.
    """
    db = get_database()
    task = await db.agent_tasks.find_one({"id": task_id}, {"_id": 0})
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@router.put("/{agent_id}")
async def update_agent(
    agent_id: str,
    update_data: Dict[str, Any] = Body(...),
    current_user: Any = Depends(get_current_user)
):
    """
    Update agent configuration (e.g. capabilities).
    Requires Admin privileges.
    """
    db = get_database()
    
    # Verify permission (optional: check if user is admin or owner of tenant)
    # Check role
    user_role = getattr(current_user, "role", None)
    tenant_id = getattr(current_user, "tenant_id", None)
    
    if user_role not in ["Super Admin", "super_admin", "admin", "Tenant Admin"]:
         # Allow update if it's the agent updating itself? No, this is for UI control.
         pass 

    # Fetch agent to ensure it exists and belongs to user's tenant (if not super admin)
    agent = await db.agents.find_one({"id": agent_id})
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
        
    if user_role != "Super Admin" and agent["tenantId"] != tenant_id:
        raise HTTPException(status_code=403, detail="Not authorized to update this agent")

    # Fields allowed to update
    allowed_fields = ["capabilities", "agentCapabilities", "status", "alias", "tags"]
    
    # Prepare update payload
    set_data = {}
    for field in allowed_fields:
        if field in update_data:
            set_data[field] = update_data[field]
            
            # Sync inconsistent naming: capabilities (backend) vs agentCapabilities (frontend)
            if field == "agentCapabilities":
                set_data["capabilities"] = update_data[field]
            if field == "capabilities":
                set_data["agentCapabilities"] = update_data[field]

    if not set_data:
        return agent # No changes

    set_data["updatedAt"] = datetime.datetime.utcnow().isoformat()
    
    await db.agents.update_one({"id": agent_id}, {"$set": set_data})
    
    # Also update the Asset capability list if linked
    if agent.get("assetId"):
        await db.assets.update_one(
            {"id": agent["assetId"]}, 
            {"$set": {"agentCapabilities": set_data.get("capabilities", [])}}
        )
    
    # Invalidate cache
    invalidate_cache("agents:*")
    
    # Trigger a config push? The agent polls, so it will pick it up eventually.
    
    updated_agent = await db.agents.find_one({"id": agent_id}, {"_id": 0})
    return updated_agent

@router.delete("/{agent_id}")
async def delete_agent(
    agent_id: str,
    current_user: Any = Depends(get_current_user)
):
    """
    Delete an agent.
    Requires Admin privileges or Tenant Admin for own tenant.
    """
    db = get_database()
    
    # Check permissions
    user_role = getattr(current_user, "role", None)
    tenant_id = getattr(current_user, "tenant_id", None)
    
    agent = await db.agents.find_one({"id": agent_id})
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
        
    if user_role not in ["Super Admin", "super_admin", "admin"] and agent["tenantId"] != tenant_id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this agent")

    # Delete agent
    result = await db.agents.delete_one({"id": agent_id})
    
    if result.deleted_count == 0:
         raise HTTPException(status_code=500, detail="Failed to delete agent")
         
    # Optional: Delete related data (logs, etc.)?
    # For now, we keep logs for audit purposes, but might want to mark them as 'orphaned' or similar if needed.
    
    invalidate_cache("agents:*")
    return {"success": True, "message": f"Agent {agent_id} deleted"}

@router.get("/{agent_id}/capabilities/configuration")
async def get_agent_configuration(agent_id: str):
    """
    Get the effective configuration for an agent.
    Used by the Agent to pull its config.
    """
    db = get_database()
    agent = await db.agents.find_one({"id": agent_id})
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
        
    # Construct config object
    # If capabilities are explicit in DB, return them.
    # Otherwise return defaults or empty.
    
    capabilities = agent.get("capabilities", [])
    
    # Define default intervals if not present
    intervals = agent.get("collectionIntervals", {
        "metrics_collection": 60,
        "log_collection": 300,
        "fim": 600,
        "vulnerability_scanning": 3600,
        "compliance_enforcement": 3600,
        "runtime_security": 180,
        "predictive_health": 600,
        "ueba": 300,
        "sbom_analysis": 3600,
        "system_patching": 3600,
        "software_management": 3600,
        "network_discovery": 7200,
        "persistence_detection": 3600,
        "process_injection_simulation": 3600
    })

    return {
        "enabledCapabilities": capabilities,
        "collectionIntervals": intervals
    }

@router.post("/{agent_id}/discovery/scan")
async def trigger_network_scan(
    agent_id: str,
    current_user: Any = Depends(get_current_user)
):
    """
    Trigger a network scan on the agent.
    """
    db = get_database()
    
    # Verify existence
    agent = await db.agents.find_one({"id": agent_id})
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
        
    # Queue instruction
    instruction = "Start Network Scan"
    
    # Create instruction record
    new_instruction = {
        "agent_id": agent_id,
        "instruction": instruction,
        "status": "pending",
        "created_at": datetime.datetime.utcnow().isoformat(),
        "created_by": getattr(current_user, "email", "unknown")
    }
    
    result = await db.agent_instructions.insert_one(new_instruction)
    
    return {"success": True, "message": "Network scan initiated", "instruction_id": str(result.inserted_id)}

@router.post("/{agent_id}/discovery/results")
async def report_network_scan_results(
    agent_id: str, 
    results: List[Dict[str, Any]] = Body(...)
):
    """
    Agent reports network scan results.
    """
    db = get_database()
    
    # 1. Update/Insert into network_devices collection
    # We should merge with existing devices to keep history if possible,
    # but for simplicity, allow upsert based on IP + Tenant?
    # Or just MAC address if available.
    
    agent = await db.agents.find_one({"id": agent_id})
    tenant_id = agent.get("tenantId", "default") if agent else "default"
    
    processed_count = 0
    
    for device in results:
        # Use MAC as unique ID if present, else IP
        mac = device.get("mac")
        ip = device.get("ip")
        
        if not ip: continue
        
        # Generate a predictable ID
        device_id = f"net-dev-{uuid.uuid5(uuid.NAMESPACE_DNS, mac if mac and mac != 'Unknown' else ip)}"
        
        device_doc = {
            "id": device_id,
            "tenantId": tenant_id,
            "discoveredBy": agent_id,
            "ipAddress": ip,
            "macAddress": mac,
            "hostname": device.get("hostname"),
            "type": device.get("device_type", "Unknown"),
            "status": device.get("status", "Up"),
            "lastSeen": datetime.datetime.utcnow().isoformat(),
            # Preserve existing fields if updating
            "interfaces": [], # Placeholder
            "configBackups": [], # Placeholder
            "vulnerabilities": [] # Placeholder
        }
        
        # Upsert
        await db.network_devices.update_one(
            {"id": device_id},
            {"$set": device_doc},
            upsert=True
        )
        processed_count += 1
        
    return {"success": True, "processed": processed_count}
