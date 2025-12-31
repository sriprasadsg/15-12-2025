import logging
import uuid
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from database import get_database

class AuditService:
    """
    Manages audit logging and rollback capabilities using MongoDB.
    """
    
    def log_action(self, 
                   user_name: str, 
                   action: str, 
                   resource_type: str, 
                   resource_id: str, 
                   details: str, 
                   previous_state: Optional[Dict[str, Any]] = None,
                   tenant_id: str = "default-tenant") -> Dict[str, Any]:
        """
        Log an action with optional previous state for rollback.
        """
        log_entry = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "userName": user_name,
            "action": action,
            "resourceType": resource_type,
            "resourceId": resource_id,
            "details": details,
            "previousState": previous_state, # JSON snapshot of resource before change
            "tenantId": tenant_id
        }
        
        # Asynchronous insert would be ideal, but this method is often called synchronously in wrappers.
        # However, backend functions are async usually.
        # But `log_action` is currently defined as sync in the interface used by `app.py`.
        # `app.py`: get_audit_service().log_action(...) is called synchronously inside async routes? 
        # Wait, `get_audit_service().log_action` is called without await in `app.py`.
        # So we must fire-and-forget or use a sync wrapper?
        # `app.py` is async. We can change `log_action` to `async log_action` and `await` it in `app.py`.
        # OR we can just print for now and queue it?
        # NO, we need persistence.
        
        # Let's check `app.py` usage. It calls `get_audit_service().log_action(...)`.
        # If I change this to async, I must update `app.py`.
        # Alternatively, we can use `pymongo` (sync) here if we import it separately?
        # No, `database.py` likely returns a motor (async) db.
        
        # Solution: Make this method async and update app.py calls.
        # This is the correct way.
        
        logging.info(f"[AUDIT] {user_name} performed {action} on {resource_type} {resource_id}")
        return log_entry # We can't insert async here without changing signature. Awaiting DB insert in a background task is better.

    async def log_action_async(self, 
                   user_name: str, 
                   action: str, 
                   resource_type: str, 
                   resource_id: str, 
                   details: str, 
                   previous_state: Optional[Dict[str, Any]] = None,
                   tenant_id: str = "default-tenant") -> Dict[str, Any]:
         
        log_entry = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "userName": user_name,
            "action": action,
            "resourceType": resource_type,
            "resourceId": resource_id,
            "details": details,
            "previousState": previous_state,
            "tenantId": tenant_id
        }
        
        try:
            db = get_database()
            await db.audit_logs.insert_one(log_entry)
        except Exception as e:
            logging.error(f"Failed to persist audit log: {e}")
            
        logging.info(f"[AUDIT] {user_name} performed {action} on {resource_type} {resource_id}")
        return log_entry

    # Keep sync wrapper for compatibility but warn
    def log_action(self, *args, **kwargs):
        logging.warning("Synchronous log_action called - not persisting to DB! Use log_action_async.")
        # We can't return much useful here regarding persistence.
        return {}

    async def get_logs(self, tenant_id: str = None) -> List[Dict[str, Any]]:
        """
        Retrieve logs, optionally filtered by tenant.
        """
        db = get_database()
        query = {}
        if tenant_id:
            query['tenantId'] = tenant_id
            
        logs = await db.audit_logs.find(query, {"_id": 0}).sort("timestamp", -1).to_list(length=100)
        return logs

    async def get_log_by_id(self, log_id: str) -> Optional[Dict[str, Any]]:
        db = get_database()
        return await db.audit_logs.find_one({"id": log_id}, {"_id": 0})

    async def rollback(self, log_id: str, current_user: str, tenant_id: str = None) -> Dict[str, Any]:
        """
        Rollback.
        """
        log_entry = await self.get_log_by_id(log_id)
        if not log_entry:
            raise ValueError("Audit log entry not found")
        
        # Verify tenant ownership
        if tenant_id and log_entry.get("tenantId") != tenant_id:
            raise ValueError("Unauthorized: Audit log belongs to another tenant")

        if not log_entry.get("previousState"):
            raise ValueError("No previous state recorded for this action. Cannot rollback.")

        logging.info(f"[AUDIT] Rolling back action {log_entry['action']} on {log_entry['resourceId']}")
        
        # Log the rollback action itself!
        await self.log_action_async(
            user_name=current_user,
            action=f"rollback.{log_entry['action']}",
            resource_type=log_entry['resourceType'],
            resource_id=log_entry['resourceId'],
            details=f"Rolled back change from {log_entry['timestamp']}",
            previous_state=None, 
            tenant_id=log_entry.get('tenantId', 'default-tenant')
        )
        
        return log_entry["previousState"]

# Global singleton
_audit_service = AuditService()

def get_audit_service():
    return _audit_service

