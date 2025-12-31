"""
Real-Time Event Broadcasting Service
Extends WebSocket manager to broadcast events to connected users
"""

# DISABLED: Old WebSocket conflicts with Socket.IO
# from websocket_manager import ws_manager
import json
import logging
from typing import Dict, Any, List
from enum import Enum

logger = logging.getLogger(__name__)

class EventType(str, Enum):
    """Event types for broadcasting"""
    AGENT_STATUS_CHANGE = "agent_status_change"
    SECURITY_ALERT = "security_alert"
    PATCH_PROGRESS = "patch_progress"
    DEPLOYMENT_UPDATE ="deployment_update"
    VULNERABILITY_FOUND = "vulnerability_found"
    COMPLIANCE_CHANGE = "compliance_change"
    SYSTEM_NOTIFICATION = "system_notification"


class RealtimeService:
    """Service for real-time event broadcasting"""
    
    def __init__(self):
        self.subscribers = {}  # {user_id: [event_types]}
    
    async def broadcast_to_tenant(self, tenant_id: str, event_type: EventType, data: Dict[Any, Any]):
        """Broadcast event to all users in a tenant"""
        message = {
            "type": event_type.value,
            "data": data,
            "timestamp": self._get_timestamp()
        }
        await ws_manager.broadcast_to_tenant(tenant_id, message)
        logger.info(f"Broadcast {event_type.value} to tenant {tenant_id}")
    
    async def broadcast_agent_status_change(self, agent_id: str, tenant_id: str, old_status: str, new_status: str, agent_data: Dict):
        """Broadcast when agent status changes"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.AGENT_STATUS_CHANGE,
            {
                "agentId": agent_id,
                "oldStatus": old_status,
                "newStatus": new_status,
                "agent": agent_data
            }
        )
    
    async def broadcast_security_alert(self, tenant_id: str, alert: Dict):
        """Broadcast security alert to tenant"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.SECURITY_ALERT,
            alert
        )
    
    async def broadcast_patch_progress(self, tenant_id: str, job_id: str, progress: Dict):
        """Broadcast patch deployment progress"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.PATCH_PROGRESS,
            {
                "jobId": job_id,
                "progress": progress
            }
        )
    
    async def broadcast_deployment_update(self, tenant_id: str, deployment: Dict):
        """Broadcast deployment status update"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.DEPLOYMENT_UPDATE,
            deployment
        )
    
    async def broadcast_vulnerability_found(self, tenant_id: str, vulnerability: Dict):
        """Broadcast new vulnerability detection"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.VULNERABILITY_FOUND,
            vulnerability
        )
    
    async def broadcast_compliance_change(self, tenant_id: str, framework: str, control: str, old_status: str, new_status: str):
        """Broadcast compliance status change"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.COMPLIANCE_CHANGE,
            {
                "framework": framework,
                "control": control,
                "oldStatus": old_status,
                "newStatus": new_status
            }
        )
   
    async def broadcast_notification(self, tenant_id: str, notification: Dict):
        """Broadcast system notification"""
        await self.broadcast_to_tenant(
            tenant_id,
            EventType.SYSTEM_NOTIFICATION,
            notification
        )
    
    def _get_timestamp(self) -> str:
        """Get current timestamp in ISO format"""
        from datetime import datetime
        return datetime.utcnow().isoformat() + "Z"


# Global realtime service instance
realtime_service = RealtimeService()
