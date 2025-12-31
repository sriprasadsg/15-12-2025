from motor.motor_asyncio import AsyncIOMotorClient
from typing import Optional, Any, Dict
import os
from dotenv import load_dotenv
from tenant_context import get_tenant_id

class TenantIsolatedCollection:
    """
    Wrapper for Motor collection to automatically inject tenantId filter.
    """
    def __init__(self, collection):
        self._collection = collection

    def _inject_tenant_id(self, filter_query: Dict[str, Any]) -> Dict[str, Any]:
        tenant_id = get_tenant_id()
        if not tenant_id or tenant_id == "platform-admin":
            return filter_query
        
        # Inject tenantId into filter
        new_filter = filter_query.copy() if filter_query else {}
        new_filter["tenantId"] = tenant_id
        return new_filter

    def find(self, filter=None, *args, **kwargs):
        return self._collection.find(self._inject_tenant_id(filter), *args, **kwargs)

    async def find_one(self, filter=None, *args, **kwargs):
        return await self._collection.find_one(self._inject_tenant_id(filter), *args, **kwargs)

    async def insert_one(self, document, *args, **kwargs):
        tenant_id = get_tenant_id()
        if tenant_id and tenant_id != "platform-admin":
            document["tenantId"] = tenant_id
        return await self._collection.insert_one(document, *args, **kwargs)

    async def update_one(self, filter, update, *args, **kwargs):
        return await self._collection.update_one(self._inject_tenant_id(filter), update, *args, **kwargs)

    async def update_many(self, filter, update, *args, **kwargs):
        return await self._collection.update_many(self._inject_tenant_id(filter), update, *args, **kwargs)

    async def delete_one(self, filter, *args, **kwargs):
        return await self._collection.delete_one(self._inject_tenant_id(filter), *args, **kwargs)

    async def delete_many(self, filter, *args, **kwargs):
        return await self._collection.delete_many(self._inject_tenant_id(filter), *args, **kwargs)

    async def count_documents(self, filter, *args, **kwargs):
        return await self._collection.count_documents(self._inject_tenant_id(filter), *args, **kwargs)

    def __getattr__(self, name):
        # Fallback for other methods/attributes
        return getattr(self._collection, name)

class TenantIsolatedDatabase:
    """
    Wrapper for Motor database to return isolated collections.
    """
    def __init__(self, db):
        self._db = db

    def __getattr__(self, name):
        collection = getattr(self._db, name)
        # We only wrap actual collections, not internal methods
        if name.startswith("_") or name in ["client", "name", "codec_options", "read_preference", "write_concern", "read_concern"]:
            return collection
        return TenantIsolatedCollection(collection)

    def __getitem__(self, name):
        return TenantIsolatedCollection(self._db[name])

load_dotenv()

class MongoDB:
    client: Optional[AsyncIOMotorClient] = None
    db = None

mongodb = MongoDB()

async def connect_to_mongo():
    """Connect to MongoDB"""
    mongodb_url = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    mongodb_db_name = os.getenv("MONGODB_DB_NAME", "omni_platform")
    
    print(f"Connecting to MongoDB at {mongodb_url}")
    mongodb.client = AsyncIOMotorClient(mongodb_url)
    mongodb.db = mongodb.client[mongodb_db_name]
    
    # Create indexes for better query performance
    await mongodb.db.agents.create_index("hostname")
    await mongodb.db.agents.create_index("tenantId")
    await mongodb.db.assets.create_index("hostname")
    await mongodb.db.assets.create_index("tenantId")
    await mongodb.db.vulnerabilities.create_index("assetId")
    await mongodb.db.patches.create_index("tenantId")
    await mongodb.db.security_events.create_index("tenantId")
    await mongodb.db.security_events.create_index("timestamp")
    await mongodb.db.security_cases.create_index("tenantId")
    await mongodb.db.audit_logs.create_index("tenantId")
    await mongodb.db.audit_logs.create_index("tenantId")
    await mongodb.db.audit_logs.create_index("timestamp")
    await mongodb.db.tenants.create_index("id", unique=True)
    await mongodb.db.tenants.create_index("name", unique=True)
    await mongodb.db.users.create_index("email", unique=True)
    await mongodb.db.users.create_index("tenantId")
    await mongodb.db.playbooks.create_index("tenantId")
    await mongodb.db.notifications.create_index("tenantId")
    await mongodb.db.cloud_accounts.create_index("tenantId")

    
    print(f"Connected to MongoDB database: {mongodb_db_name}")

async def close_mongo_connection():
    """Close MongoDB connection"""
    if mongodb.client:
        mongodb.client.close()
        print("Closed MongoDB connection")

def get_database():
    """Get database instance with tenant isolation"""
    if mongodb.db is None:
        return None
    return TenantIsolatedDatabase(mongodb.db)
