import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
import os

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("MONGODB_DB_NAME", "omni_platform")

async def check():
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DB_NAME]
    
    print(f"Connected to {DB_NAME}")
    
    count = await db.agents.count_documents({})
    print(f"Total Agents in DB: {count}")
    
    user_count = await db.users.count_documents({})
    print(f"Total Users in DB: {user_count}")
    
    cursor = db.agents.find({})
    async for agent in cursor:
        print(f" - ID: {agent.get('id')} | Tenant: {agent.get('tenantId')} | Host: {agent.get('hostname')}")

if __name__ == "__main__":
    asyncio.run(check())
