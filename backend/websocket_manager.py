import socketio
from typing import Dict, Set
from datetime import datetime, timezone
import asyncio

# Create Socket.IO server with CORS support
sio = socketio.AsyncServer(
    async_mode='asgi',
    cors_allowed_origins='*',  # Configure for production
    logger=True,
    engineio_logger=False
)

# Track connected clients by tenant
connected_clients: Dict[str, Set[str]] = {}  # {tenant_id: {sid1, sid2, ...}}

@sio.event
async def connect(sid, environ, auth):
    """
    Client connected - add to tenant room
    
    Auth payload should contain:
    - tenant_id: The tenant this client belongs to
    - token: JWT token for authentication (optional for now)
    """
    print(f"[WebSocket] Connection attempt from {sid}")
    
    if not auth or 'tenant_id' not in auth:
        print(f"[WebSocket] Rejected {sid} - missing tenant_id in auth")
        await sio.disconnect(sid)
        return False
    
    tenant_id = auth.get('tenant_id')
    
    # Add to tenant's connected clients
    if tenant_id not in connected_clients:
        connected_clients[tenant_id] = set()
    connected_clients[tenant_id].add(sid)
    
    print(f"[WebSocket] Client {sid} connected for tenant {tenant_id}")
    print(f"[WebSocket] Total clients for {tenant_id}: {len(connected_clients[tenant_id])}")
    
    # Send welcome message
    await sio.emit('connected', {
        'tenant_id': tenant_id,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'message': 'Connected to real-time notification service'
    }, room=sid)
    
    return True

@sio.event
async def disconnect(sid):
    """Client disconnected - remove from all tenant rooms"""
    print(f"[WebSocket] Client {sid} disconnected")
    
    # Remove from all tenant sets
    for tenant_id, clients in list(connected_clients.items()):
        if sid in clients:
            clients.remove(sid)
            print(f"[WebSocket] Removed {sid} from tenant {tenant_id}")
            if not clients:
                # No more clients for this tenant
                del connected_clients[tenant_id]
            break

@sio.event
async def ping(sid):
    """Keep-alive ping from client"""
    await sio.emit('pong', {'timestamp': datetime.now(timezone.utc).isoformat()}, room=sid)

# ===== BROADCAST FUNCTIONS =====

async def broadcast_notification(tenant_id: str, notification: dict):
    """
    Broadcast a general notification to all clients of a tenant
    
    Args:
        tenant_id: Target tenant ID
        notification: Notification data with keys: type, title, message, severity
    """
    if tenant_id not in connected_clients:
        print(f"[WebSocket] No clients connected for tenant {tenant_id}")
        return
    
    notification['timestamp'] = datetime.now(timezone.utc).isoformat()
    
    # Emit to all clients in this tenant
    for sid in connected_clients[tenant_id]:
        await sio.emit('notification', notification, room=sid)
    
    print(f"[WebSocket] Broadcast notification to {len(connected_clients[tenant_id])} clients")

async def broadcast_agent_status_change(tenant_id: str, agent_id: str, status: str, details: dict = None):
    """Broadcast agent status change"""
    if tenant_id not in connected_clients:
        return
    
    payload = {
        'type': 'agent_status',
        'agent_id': agent_id,
        'status': status,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'details': details or {}
    }
    
    for sid in connected_clients[tenant_id]:
        await sio.emit('agent_status_change', payload, room=sid)
    
    print(f"[WebSocket] Agent status change: {agent_id} → {status} for tenant {tenant_id}")

async def broadcast_security_event(tenant_id: str, event: dict):
    """Broadcast new security event"""
    if tenant_id not in connected_clients:
        return
    
    event['timestamp'] = event.get('timestamp', datetime.now(timezone.utc).isoformat())
    
    for sid in connected_clients[tenant_id]:
        await sio.emit('security_event', event, room=sid)
    
    print(f"[WebSocket] Security event broadcast to tenant {tenant_id}")

async def broadcast_compliance_alert(tenant_id: str, alert: dict):
    """Broadcast compliance-related alert"""
    if tenant_id not in connected_clients:
        return
    
    alert['timestamp'] = alert.get('timestamp', datetime.now(timezone.utc).isoformat())
    
    for sid in connected_clients[tenant_id]:
        await sio.emit('compliance_alert', alert, room=sid)

# Health check
async def get_connected_clients_count(tenant_id: str = None) -> int:
    """Get count of connected clients for a tenant or all tenants"""
    if tenant_id:
        return len(connected_clients.get(tenant_id, set()))
    return sum(len(clients) for clients in connected_clients.values())
