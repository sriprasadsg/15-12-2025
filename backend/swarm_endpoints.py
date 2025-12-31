from fastapi import APIRouter, HTTPException, Depends
from typing import List, Dict, Any
import random
import uuid

router = APIRouter(prefix="/api/swarm", tags=["Swarm"])

@router.get("/topology")
async def get_swarm_topology():
    """Mock data for Swarm Topology"""
    # Create some mock nodes
    nodes = []
    roles = ["Leader", "Worker", "Inference", "Storage"]
    statuses = ["Active", "Idle", "Busy", "Offline"]
    
    for i in range(10):
        nodes.append({
            "id": f"node-{i}",
            "name": f"Agent-{i}",
            "role": random.choice(roles),
            "status": random.choice(statuses),
            "cpu": random.randint(10, 90),
            "memory": random.randint(20, 80)
        })
        
    # Create some mock links
    links = []
    for i in range(10):
        if i > 0:
            # Connect to previous node (chain)
            links.append({
                "source": f"node-{i}",
                "target": f"node-{i-1}",
                "value": random.randint(1, 5)
            })
        # Random connections
        if random.random() > 0.7:
            target = random.randint(0, 9)
            if target != i:
                links.append({
                    "source": f"node-{i}",
                    "target": f"node-{target}",
                    "value": random.randint(1, 5)
                })
                
    return {"nodes": nodes, "links": links}
