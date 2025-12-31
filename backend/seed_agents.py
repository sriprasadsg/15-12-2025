import asyncio
import uuid
from datetime import datetime, timezone
from database import connect_to_mongo, get_database

AGENTS_DATA = [
    {
        "id": "agent-1",
        "tenantId": "tenant-acme-corp",
        "assetId": "asset-1",
        "hostname": "db-prod-01",
        "platform": "Linux",
        "status": "Online",
        "version": "2.1.0",
        "ipAddress": "10.0.1.10",
        "lastSeen": datetime.now(timezone.utc).isoformat(),
        "capabilities": ["metrics_collection", "log_collection", "fim", "predictive_health", "ebpf_tracing"],
        "health": {
            "overallStatus": "Healthy",
            "checks": [
                {"name": "Connectivity", "status": "Pass", "message": "Agent connected"},
                {"name": "Service Status", "status": "Pass", "message": "Service running"},
            ]
        }
    },
    {
        "id": "agent-2",
        "tenantId": "tenant-acme-corp",
        "assetId": "asset-2",
        "hostname": "web-server-03",
        "platform": "Windows",
        "status": "Error",
        "version": "2.0.5",
        "ipAddress": "10.0.2.15",
        "lastSeen": datetime.now(timezone.utc).isoformat(),
        "capabilities": ["metrics_collection", "vulnerability_scanning", "log_collection", "runtime_security"],
        "health": {
            "overallStatus": "Degraded",
            "checks": [
                {"name": "Connectivity", "status": "Pass", "message": "Agent connected"},
                {"name": "Service Status", "status": "Fail", "message": "High latency"},
            ]
        }
    },
    {
        "id": "agent-3",
        "tenantId": "tenant-initech",
        "assetId": "asset-3",
        "hostname": "dev-box-01",
        "platform": "Linux",
        "status": "Offline",
        "version": "2.1.0",
        "ipAddress": "192.168.1.50",
        "lastSeen": datetime.now(timezone.utc).isoformat(),
        "capabilities": ["metrics_collection", "vulnerability_scanning"],
        "health": {
            "overallStatus": "Unhealthy",
            "checks": []
        }
    },
    {
        "id": "agent-sri-1",
        "tenantId": "tenant-sriprasad",
        "assetId": "asset-sri-1",
        "hostname": "sri-server-01",
        "platform": "Windows",
        "status": "Online",
        "version": "2.1.0",
        "ipAddress": "192.168.10.5",
        "lastSeen": datetime.now(timezone.utc).isoformat(),
        "capabilities": ["metrics_collection", "log_collection"],
        "health": {
            "overallStatus": "Healthy",
            "checks": [
                {"name": "Connectivity", "status": "Pass", "message": "Agent connected"}
            ]
        }
    }
]

async def seed_agents():
    print("Connecting to MongoDB...")
    await connect_to_mongo()
    db = get_database()
    
    print("Clearing existing agents...")
    await db.agents.delete_many({})
    
    print(f"Seeding {len(AGENTS_DATA)} agents...")
    await db.agents.insert_many(AGENTS_DATA)
    
    print("Done!")

if __name__ == "__main__":
    asyncio.run(seed_agents())
