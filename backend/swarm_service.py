import logging
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional

class SwarmService:
    """
    Manages the Swarm Topology (Nodes and Edges).
    For MVP, this uses an in-memory store. In production, this would use Redis/GraphDB.
    """
    
    def __init__(self):
        # Format: {agent_id: {data...}}
        self.nodes: Dict[str, Dict[str, Any]] = {}
        # Format: Set of tuples (source, target)
        self.edges: set = set()
        self.gossip_events: List[Dict[str, Any]] = []
        self.last_update = datetime.now(timezone.utc)

    async def update_topology(self, agent_id: str, peers: List[str], ip_address: Optional[str] = None):
        """
        Process a topology report from an agent.
        """
        current_time = datetime.now(timezone.utc).isoformat()
        
        # Upsert Node
        self.nodes[agent_id] = {
            "id": agent_id,
            "last_seen": current_time,
            "status": "active",
            "ip_address": ip_address,
            "role": "coordinator" if "coordinator" in agent_id else "worker"
        }
        
        # Update Edges
        # Clear old edges originating from this agent (simple approach)
        self.edges = {e for e in self.edges if e[0] != agent_id}
        
        for peer in peers:
            # Ensure peer node exists
            if peer not in self.nodes:
                self.nodes[peer] = {
                    "id": peer,
                    "last_seen": None,
                    "status": "unknown",
                    "ip_address": None,
                    "role": "unknown"
                }
            
            # Add edge
            self.edges.add((agent_id, peer))
            
            # Log Gossip Event
            self.gossip_events.append({
                "source": peer,
                "target": agent_id,
                "timestamp": current_time,
                "type": "state_sync"
            })
            
        # Keep only last 50 gossip events
        self.gossip_events = self.gossip_events[-50:]
            
        self.last_update = datetime.now(timezone.utc)
        logging.info(f"Updated Swarm Topology: {len(self.nodes)} nodes, {len(self.edges)} edges")

    async def get_peers(self, exclude_agent_id: str) -> List[Dict[str, Any]]:
        """
        Return a list of active peers with their IP addresses for gossip.
        """
        peers = []
        for agent_id, data in self.nodes.items():
            if agent_id != exclude_agent_id and data.get("status") == "active" and data.get("ip_address"):
                peers.append({
                    "id": agent_id,
                    "ip_address": data["ip_address"]
                })
        return peers

    async def get_topology(self) -> Dict[str, Any]:
        """
        Return the current graph structure for visualization.
        """
        nodes_list = list(self.nodes.values())
        links_list = [{"source": u, "target": v} for u, v in self.edges]
        
        return {
            "nodes": nodes_list,
            "links": links_list,
            "gossip": self.gossip_events,
            "timestamp": self.last_update.isoformat()
        }

# Global singleton for MVP
_swarm_service = SwarmService()

def get_swarm_service():
    return _swarm_service
