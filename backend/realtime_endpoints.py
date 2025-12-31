"""
Real-Time WebSocket Endpoints
Provides WebSocket connection for dashboard real-time updates
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
# DISABLED: Old WebSocket implementation - conflicts with new Socket.IO
# from websocket_manager import ws_manager
# from realtime_service import realtime_service, EventType
import logging
import json

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ws", tags=["websocket"])


@router.websocket("/dashboard/{tenant_id}")
async def dashboard_websocket(websocket: WebSocket, tenant_id: str):
    """WebSocket endpoint for dashboard real-time updates"""
    await ws_manager.connect_dashboard(tenant_id, websocket)
    
    try:
        # Send initial connection confirmation
        await websocket.send_json({
            "type": "connection",
            "status": "connected",
            "tenant_id": tenant_id
        })
        
        # Keep connection alive and listen for client messages
        while True:
            try:
                # Wait for messages from client (e.g., ping/pong for keep-alive)
                data = await websocket.receive_text()
                message = json.loads(data)
                
                # Handle ping
                if message.get("type") == "ping":
                    await websocket.send_json({"type": "pong"})
                    
            except WebSocketDisconnect:
                break
            except Exception as e:
                logger.error(f"Error in dashboard websocket: {e}")
                break
                
    finally:
        ws_manager.disconnect_dashboard(tenant_id, websocket)
