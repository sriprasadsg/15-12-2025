from fastapi import APIRouter, HTTPException, Depends
from database import get_database
from authentication_service import get_current_user
from models import User
import uuid
import datetime

router = APIRouter(prefix="/api/remote", tags=["Remote Access"])

@router.post("/session/start")
async def start_remote_session(payload: dict, current_user: User = Depends(get_current_user)):
    """
    Start a remote session with an agent.
    Payload: {"agent_id": "uuid", "protocol": "ssh", "type": "shell"}
    """
    agent_id = payload.get("agent_id")
    protocol = payload.get("protocol", "ssh")
    session_type = payload.get("type", "shell")
    
    if not agent_id:
        raise HTTPException(status_code=400, detail="Agent ID is required")

    db = get_database()
    session_id = str(uuid.uuid4())
    
    # Get user identifier - try email first, fall back to id
    user_identifier = getattr(current_user, 'email', None) or getattr(current_user, 'id', 'unknown')
    
    # Create session record
    session_data = {
        "session_id": session_id,
        "agent_id": agent_id,
        "user_id": user_identifier,
        "protocol": protocol,
        "type": session_type,
        "status": "pending",
        "created_at": datetime.datetime.utcnow().isoformat()
    }
    await db.remote_sessions.insert_one(session_data)
    
    # Queue instruction for agent
    # We use the agent_id provided. The agent_endpoints logic handles mapping if needed.
    instruction = {
        "agent_id": agent_id,
        "type": "start_remote_session",
        "payload": {
            "session_id": session_id,
            "protocol": protocol,
            "url": f"ws://localhost:5000/api/tunnel/{session_id}/agent" 
        },
        "status": "pending",
        "created_at": datetime.datetime.utcnow().isoformat()
    }
    await db.agent_instructions.insert_one(instruction)
    
    return {"session_id": session_id, "status": "pending", "websocket_url": f"ws://localhost:5000/api/tunnel/{session_id}/user"}
