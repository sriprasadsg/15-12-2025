from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Optional
from datetime import datetime
import uuid
from pydantic import BaseModel

from database import get_database

router = APIRouter(prefix="/api/agents", tags=["Agentic AI"])

# In-memory storage for demo purposes
# Real implementation would use MongoDB
PENDING_APPROVALS = {}
ACTION_HISTORY = []

@router.get("/")
async def get_all_agents():
    """
    Get all registered agents from the database.
    """
    try:
        db = get_database()
        agents = await db.agents.find({}, {"_id": 0}).to_list(length=None)
        return agents
    except Exception as e:
        print(f"Error fetching agents: {e}")
        return []

class ApprovalRequest(BaseModel):
    agent_id: str
    action_type: str
    description: str
    risk_score: float
    reasoning: str
    details: Dict

class ApprovalDecision(BaseModel):
    decision: str # "approve" or "reject"
    reason: Optional[str] = None

@router.post("/{agent_id}/approval-request")
async def request_approval(agent_id: str, request: ApprovalRequest):
    """
    Agent requests approval for an autonomous action.
    """
    request_id = str(uuid.uuid4())
    approval_entry = {
        "id": request_id,
        "agent_id": agent_id,
        "action_type": request.action_type,
        "description": request.description,
        "risk_score": request.risk_score,
        "reasoning": request.reasoning,
        "details": request.details,
        "status": "pending",
        "timestamp": datetime.now().isoformat()
    }
    
    PENDING_APPROVALS[request_id] = approval_entry
    return {"status": "queued", "request_id": request_id}

@router.get("/approvals/pending")
async def get_pending_approvals():
    """
    Get all pending approval requests for the dashboard.
    """
    return list(PENDING_APPROVALS.values())

@router.post("/approvals/{request_id}/decide")
async def decide_approval(request_id: str, decision: ApprovalDecision):
    """
    Approve or Reject a pending request.
    """
    if request_id not in PENDING_APPROVALS:
        raise HTTPException(status_code=404, detail="Request not found")
        
    approval = PENDING_APPROVALS[request_id]
    approval["status"] = decision.decision
    approval["decision_timestamp"] = datetime.now().isoformat()
    approval["decision_reason"] = decision.reason
    
    # Move to history
    ACTION_HISTORY.append(approval)
    del PENDING_APPROVALS[request_id]
    
    return {"status": "success", "decision": decision.decision}

@router.get("/{agent_id}/goals")
async def get_agent_goals(agent_id: str):
    """
    Get current high-level goals for an agent.
    """
    # Mock data for now
    return [
        {"name": "security_score", "target": 95.0, "current": 87.5, "status": "active"},
        {"name": "patch_compliance", "target": 100.0, "current": 92.0, "status": "active"}
    ]
