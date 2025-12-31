from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException, Depends
from typing import Dict
import logging
import asyncio
import uuid

# DISABLED: Old WebSocket conflicts with Socket.IO
# from websocket_manager import ws_manager
from authentication_service import get_current_user
from database import get_database
from auth_types import TokenData
from datetime import datetime
import json

router = APIRouter(prefix="/api/agents/remote", tags=["agent-remote-control"])
logger = logging.getLogger(__name__)

@router.websocket("/ws/agent/{agent_id}")
async def agent_websocket(websocket: WebSocket, agent_id: str):
    """WebSocket endpoint for agents to connect and receive commands"""
    await manager.connect_agent(websocket, agent_id)
    
    try:
        while True:
            # Receive responses from agent
            data = await websocket.receive_json()
            await handle_agent_response(agent_id, data)
    except WebSocketDisconnect:
        await manager.disconnect_agent(agent_id)
        logger.info(f"Agent {agent_id} disconnected from WebSocket")
    except Exception as e:
        logger.error(f"Error in agent WebSocket: {e}")
        await manager.disconnect_agent(agent_id)

@router.websocket("/ws/user/{user_id}")
async def user_websocket(websocket: WebSocket, user_id: str):
    """WebSocket endpoint for users to receive agent updates"""
    await manager.connect_user(websocket, user_id)
    
    try:
        while True:
            # Keep connection alive, receive pings
            data = await websocket.receive_text()
            # Echo back to keep alive
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        await manager.disconnect_user(websocket, user_id)
        logger.info(f"User {user_id} disconnected from WebSocket")
    except Exception as e:
        logger.error(f"Error in user WebSocket: {e}")
        await manager.disconnect_user(websocket, user_id)

@router.post("/{agent_id}/execute")
async def execute_command(
    agent_id: str,
    command: dict,
    current_user: TokenData = Depends(get_current_user)
):
    """Execute a shell command on the agent"""
    if not manager.is_agent_connected(agent_id):
        raise HTTPException(status_code=503, detail="Agent is not connected via WebSocket")
    
    # Verify agent exists and belongs to user's tenant
    db = get_database()
    agent = await db.agents.find_one({"id": agent_id})
    
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    # For non-super admins, verify tenant access
    if current_user.role != "Super Admin" and agent.get("tenantId") != current_user.tenant_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    command_id = str(uuid.uuid4())
    command_payload = {
        "type": "execute",
        "command_id": command_id,
        "command": command.get("command"),
        "args": command.get("args", []),
        "user_id": current_user.username  # This is actually the email/sub
    }
    
    success = await manager.send_to_agent(agent_id, command_payload)
    
    if not success:
        raise HTTPException(status_code=503, detail="Failed to send command to agent")
    
    # Log the command
    await db.agent_commands.insert_one({
        "id": command_id,
        "agent_id": agent_id,
        "user_id": current_user.username,
        "command": command.get("command"),
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    })
    
    return {
        "success": True,
        "command_id": command_id,
        "status": "sent"
    }

@router.post("/{agent_id}/restart")
async def restart_agent(
    agent_id: str,
    current_user: TokenData = Depends(get_current_user)
):
    """Restart the agent"""
    if not manager.is_agent_connected(agent_id):
        raise HTTPException(status_code=503, detail="Agent is not connected via WebSocket")
    
    # Verify agent exists and permissions
    db = get_database()
    agent = await db.agents.find_one({"id": agent_id})
    
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    if current_user.role != "Super Admin" and agent.get("tenantId") != current_user.tenant_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    command_id = str(uuid.uuid4())
    command_payload = {
        "type": "restart",
        "command_id": command_id,
        "user_id": current_user.username
    }
    
    success = await manager.send_to_agent(agent_id, command_payload)
    
    if not success:
        raise HTTPException(status_code=503, detail="Failed to send restart command")
    
    # Log the restart command
    await db.agent_commands.insert_one({
        "id": command_id,
        "agent_id": agent_id,
        "user_id": current_user.username,
        "command": "RESTART",
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    })
    
    return {"success": True, "status": "restart_initiated", "command_id": command_id}

@router.post("/{agent_id}/update-config")
async def update_config(
    agent_id: str,
    config: dict,
    current_user: TokenData = Depends(get_current_user)
):
    """Update agent configuration"""
    if not manager.is_agent_connected(agent_id):
        raise HTTPException(status_code=503, detail="Agent is not connected via WebSocket")
    
    # Verify agent exists and permissions
    db = get_database()
    agent = await db.agents.find_one({"id": agent_id})
    
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    
    if current_user.role != "Super Admin" and agent.get("tenantId") != current_user.tenant_id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    command_id = str(uuid.uuid4())
    command_payload = {
        "type": "update_config",
        "command_id": command_id,
        "config": config,
        "user_id": current_user.username
    }
    
    success = await manager.send_to_agent(agent_id, command_payload)
    
    if not success:
        raise HTTPException(status_code=503, detail="Failed to send config update")
    
    # Log the config update
    await db.agent_commands.insert_one({
        "id": command_id,
        "agent_id": agent_id,
        "user_id": current_user.username,
        "command": f"UPDATE_CONFIG: {json.dumps(config)}",
        "status": "pending",
        "created_at": datetime.utcnow().isoformat()
    })
    
    return {"success": True, "status": "config_update_sent", "command_id": command_id}

@router.get("/{agent_id)/status")
async def get_agent_connection_status(agent_id: str):
    """Check if agent is connected to WebSocket"""
    is_connected = manager.is_agent_connected(agent_id)
    connected_agents = manager.get_connected_agents()
    
    return {
        "agent_id": agent_id,
        "websocket_connected": is_connected,
        "total_connected_agents": len(connected_agents)
    }

@router.get("/connections")
async def get_all_connections(current_user: TokenData = Depends(get_current_user)):
    """Get all active WebSocket connections (admin only)"""
    if current_user.role != "Super Admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    connected_agents = manager.get_connected_agents()
    connected_users = manager.get_connected_users()
    
    return {
        "connected_agents": connected_agents,
        "connected_users": connected_users,
        "total_agents": len(connected_agents),
        "total_users": len(connected_users)
    }

async def handle_agent_response(agent_id: str, response: dict):
    """Process responses from agents"""
    response_type = response.get("type")
    command_id = response.get("command_id")
    
    logger.info(f"Received response from agent {agent_id}: {response_type}")
    
    # Update command status in database
    db = get_database()
    
    update_data = {
        "status": "completed" if response.get("success") else "failed",
        "completed_at": datetime.utcnow().isoformat()
    }
    
    if response.get("result"):
        update_data["result"] = response.get("result")
    if response.get("error"):
        update_data["error"] = response.get("error")
    if response.get("stdout"):
        update_data["stdout"] = response.get("stdout")
    if response.get("stderr"):
        update_data["stderr"] = response.get("stderr")
    if response.get("returncode") is not None:
        update_data["returncode"] = response.get("returncode")
    
    await db.agent_commands.update_one(
        {"id": command_id},
        {"$set": update_data}
    )
    
    # Broadcast result to user who initiated the command
    user_id = response.get("user_id")
    if user_id:
        await manager.send_to_user(user_id, {
            "type": "command_result",
            "agent_id": agent_id,
            "command_id": command_id,
            "result": response
        })
