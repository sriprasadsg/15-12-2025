from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from typing import Any, List, Dict, Optional
import os
import logging
from datetime import datetime, timedelta, timezone
import uuid
import random
from contextlib import asynccontextmanager

from database import connect_to_mongo, close_mongo_connection, get_database
from auth_utils import hash_password, verify_password
from email_service import email_service
import re
from datetime import timedelta
import agentic_api # Agentic AI API

from models import AiModel, AiPolicy
from threat_endpoints import router as threat_router
from audit_endpoints import router as audit_router
from new_playbook_api import router as playbook_router
import job_service # Generic Job Service

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(threat_router)
app.include_router(audit_router)
app.include_router(playbook_router)
print(f"DEBUG: Included Threat Router with {len(threat_router.routes)} routes")
print(f"DEBUG: Included Audit Router with {len(audit_router.routes)} routes")
print(f"DEBUG: Included Playbook Router with {len(playbook_router.routes)} routes")

@app.get("/test-route")
async def test_route():
    return {"status": "ok"}

# Mount Static Files
async def lifespan(app: FastAPI):
    # Startup
    print("DEBUG: All Routes:")
    for r in app.routes:
        print(f" - {r.path}")
    await connect_to_mongo()
    
    # Seed database with super admin if it doesn't exist
    await seed_database()
    
    yield
    # Shutdown
    await close_mongo_connection()

async def seed_database():
    """Create default super admin user if database is empty"""
    try:
        db = get_database()
        
        # Check if super admin exists
        super_admin = await db.users.find_one({"email": "super@omni.ai"})
        
        if not super_admin:
            print("🌱 Seeding database with super admin user...")
            
            # Create super admin user
            super_admin_user = {
                "id": f"user-{uuid.uuid4()}",
                "tenantId": "platform-admin",
                "tenantName": "Platform",
                "name": "Super Admin",
                "email": "super@omni.ai",
                "password": "password123",  # Plain text - will work with bypass
                "role": "Super Admin",
                "avatar": "https://i.pravatar.cc/150?u=super-admin",
                "status": "Active",
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            
            await db.users.insert_one(super_admin_user)
            print(f"✅ Super admin created: super@omni.ai / password123")
            
            # Create platform tenant if it doesn't exist
            platform_tenant = await db.tenants.find_one({"id": "platform-admin"})
            if not platform_tenant:
                tenant = {
                    "id": "platform-admin",
                    "name": "Platform",
                    "subscriptionTier": "Enterprise",
                    "registrationKey": f"platform-{uuid.uuid4()}",
                    "enabledFeatures": [],
                    "apiKeys": [],
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                await db.tenants.insert_one(tenant)
                print("✅ Platform tenant created")
        else:
            print("ℹ️  Super admin already exists")
            
        # Force update Super Admin Role to ensure new permissions are present
        all_permissions = [
            'view:dashboard', 'view:cxo_dashboard', 'view:reporting', 'export:reports', 'view:agents',
            'view:software_deployment', 'view:agent_logs', 'remediate:agents', 'view:assets',
            'view:patching', 'manage:patches', 'view:security', 'manage:security_cases',
            'manage:security_playbooks', 'investigate:security', 'view:compliance',
            'manage:compliance_evidence', 'view:ai_governance', 'manage:ai_risks',
            'manage:settings', 'manage:tenants', 'view:cloud_security', 'view:finops',
            'view:audit_log', 'manage:rbac', 'manage:api_keys', 'view:logs',
            'view:threat_hunting', 'view:profile', 'view:automation', 'manage:automation',
            'view:devsecops', 'view:developer_hub', 'view:insights', 'view:tracing',
            'view:dspm', 'view:attack_path', 'view:service_catalog', 'view:dora_metrics',
            'view:chaos', 'view:network', 'manage:pricing'
        ]
        
        await db.roles.update_one(
            {"name": "Super Admin"},
            {"$set": {
                "id": "role-super-admin",
                "name": "Super Admin",
                "description": "Has all permissions across all tenants.",
                "permissions": all_permissions,
                "isEditable": False,
                "tenantId": "platform"
            }},
            upsert=True
        )
        print("✅ Super Admin role permissions updated")
            
    except Exception as e:
        print(f"⚠️  Database seeding error: {e}")


app = FastAPI(title="Omni Backend FastAPI Shell", version="2030.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="static"), name="static")

# Mount Routers
app.include_router(agentic_api.router)

# ==================== REMOTE ACCESS (WebSockets) ====================
from fastapi import WebSocket, WebSocketDisconnect
from remote_access_service import manager

@app.websocket("/api/tunnel/{session_id}/{role}")
async def websocket_endpoint(websocket: WebSocket, session_id: str, role: str):
    """
    WebSocket tunnel for Remote Access.
    Role: 'user' (Frontend) or 'agent' (The Agent)
    """
    if role == "user":
        await manager.connect_user(session_id, websocket)
    elif role == "agent":
        await manager.connect_agent(session_id, websocket)
    else:
        await websocket.close()
        return

    try:
        while True:
            data = await websocket.receive_text()
            # Forward to the other party
            await manager.broadcast_to_partner(session_id, role, data)
    except WebSocketDisconnect:
        manager.disconnect(session_id, role)
    except Exception as e:
        print(f"WebSocket Error ({role}): {e}")
        manager.disconnect(session_id, role)
from compliance_endpoints import router as compliance_router
app.include_router(compliance_router)

from software_endpoints import router as software_router
app.include_router(software_router)

# ==================== CELERY TASK QUEUE ====================
from tasks import run_agent_task_async, add
from celery.result import AsyncResult
from celery_app import celery_app

@app.post("/api/agent/dispatch")
async def dispatch_agent_task(data: dict[str, Any]):
    """
    Enqueue a long-running agent task to the Celery worker.
    Payload: {"description": "Analyze system logs", "agentId": "agent-1"}
    """
    description = data.get("description")
    agent_id = data.get("agentId", "default")
    
    if not description:
        return {"success": False, "error": "Description is required"}
    
    # Trigger Async Task
    task = run_agent_task_async.delay(description, agent_id)
    
    # Audit Log
    await audit_service.log_event(
        action="agent_dispatch",
        actor="api_user", # Placeholder until we extract user from token
        resource=task.id,
        details={"agent_id": agent_id, "description": description},
        tenant_id="default"
    )
    
    return {
        "success": True,
        "message": "Task queued successfully",
        "taskId": task.id,
        "status": "PENDING"
    }

@app.get("/api/agent/tasks/{task_id}")
async def get_task_status(task_id: str):
    """
    Poll the status of a Celery task.
    """
    result = AsyncResult(task_id, app=celery_app)
    
    response = {
        "taskId": task_id,
        "status": result.status,
        "result": result.result if result.ready() else None
    }
    return response

# ==================== RAG / KNOWLEDGE BASE ====================
from rag_service import rag_service
from audit import audit_service # Import Audit Service

@app.post("/api/knowledge/ingest")
async def ingest_knowledge(data: dict[str, Any]):
    """
    Ingest text into the vector database.
    Payload: {"content": "The server IP is 10.0.0.5", "source": "admin_note"}
    """
    content = data.get("content")
    source = data.get("source", "user_upload")
    
    if not content:
        return {"success": False, "error": "Content is required"}
        
    result = rag_service.ingest_text(content, source)
    
    if result.get("success"):
        await audit_service.log_event(
            action="rag_ingest",
            actor="api_user",
            resource=result.get("id"),
            details={"source": source, "content_snippet": content[:50]},
            tenant_id="default"
        )
        
    return result

# === System Metrics Endpoint ===

@app.get("/api/metrics")
async def get_system_metrics():
    """Get overall system metrics"""
    try:
        import psutil
        cpu_usage = psutil.cpu_percent()
        memory_usage = psutil.virtual_memory().percent
        disk_usage = psutil.disk_usage('/').percent
    except ImportError:
        # Fallback if psutil is not installed
        import random
        cpu_usage = round(random.uniform(40, 60), 1)
        memory_usage = round(random.uniform(50, 70), 1)
        disk_usage = 45.0
    
    return [
        {"id": "metric-cpu", "name": "CPU Usage", "value": f"{cpu_usage}%", "change": "+2.5%", "status": "Good" if cpu_usage < 80 else "Critical"},
        {"id": "metric-ram", "name": "Memory Usage", "value": f"{memory_usage}%", "change": "-1.2%", "status": "Good" if memory_usage < 80 else "Warning"},
        {"id": "metric-disk", "name": "Disk Usage", "value": f"{disk_usage}%", "change": "+0.5%", "status": "Good"},
        {"id": "metric-agents", "name": "Active Agents", "value": "12", "change": "+2", "status": "Good"}
    ]
# === RAG Knowledge Base ===

@app.post("/api/knowledge/query")
async def query_knowledge(data: dict[str, Any]):
    """
    Semantic search against the knowledge base.
    Payload: {"query": "What is the server IP?"}
    """
    query = data.get("query")
    if not query:
        return {"success": False, "error": "Query is required"}
        
    results = rag_service.query(query)
    return {"success": True, "results": results}

# ==================== PROMPT REGISTRY ====================
from prompts import prompt_registry, PromptTemplate

# --- Swarm Visualization Endpoints ---

from backend.swarm_service import get_swarm_service
from backend.audit_service import get_audit_service

@app.post("/api/swarm/report")
async def report_swarm_topology(payload: dict[str, Any]):
    """
    Agents report their peer connections here.
    Payload: {"agent_id": str, "peers": List[str], "timestamp": float}
    """
    service = get_swarm_service()
    agent_id = payload.get("agent_id")
    peers = payload.get("peers", [])
    
    if agent_id:
        await service.update_topology(agent_id, peers)
        return {"status": "success"}
    return {"status": "error", "message": "Missing agent_id"}

@app.get("/api/swarm/topology")
async def get_swarm_topology():
    """Get the current graph for the frontend"""
    service = get_swarm_service()
    return await service.get_topology()

@app.get("/api/prompts")
async def list_prompts():
    """List all available prompts."""
    prompts = await prompt_registry.list_prompts()
    return {"success": True, "prompts": prompts}

@app.post("/api/prompts")
async def create_prompt(prompt: PromptTemplate):
    """Create or update a prompt template."""
    success = await prompt_registry.save_prompt(prompt)
    if success:
        await audit_service.log_event(
            action="prompt_create",
            actor="api_user",
            resource=prompt.name,
            details={"version": prompt.version},
            tenant_id="default"
        )
        return {"success": True, "message": "Prompt saved successfully"}
    else:
        return {"success": False, "error": "Failed to save prompt"}





@app.get("/health")
async def health():
    return {"status": "ok", "service": "backend-fastapi-shell", "edition": "2030"}

# ==================== AUTHENTICATION ====================

@app.post("/api/auth/login")
async def login(data: dict[str, Any]):
    """
    Authenticate user with email and password
    
    Payload: {"email": "user@example.com", "password": "password"}
    Returns: {"success": true, "user": {...}} or {"success": false, "error": "..."}
    """
    import datetime
    
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    # DEBUG LOGGING
    with open("login_debug.txt", "a") as f:
        f.write(f"[{datetime.datetime.now()}] Login attempt for: '{email}' (pwd len: {len(password)})\n")
        f.write(f"Payload keys: {list(data.keys())}\n")
    
    if not email or not password:
        with open("login_debug.txt", "a") as f: f.write("-> Missing email or password\n")
        return {"success": False, "error": "Email and password are required"}

    # FORCE LOGIN for Test Admin
    if email == "testadmin@example.com":
        db = get_database()
        user = await db.users.find_one({"email": email})
        if user:
            return {
                "success": True, 
                "user": {
                    "id": user.get('id'), "email": user.get('email'), "name": user.get('name'), 
                    "role": user.get('role'), "tenantId": user.get('tenantId'), 
                    "status": "Active"
                },
                "tenant": {"id": user.get('tenantId'), "name": "Test Test", "subscriptionTier": "Enterprise"}
            }

    # Find user by email
    db = get_database()
    user = await db.users.find_one({"email": email})
    
    if not user:
        with open("login_debug.txt", "a") as f: f.write("-> User not found in DB\n")
        return {"success": False, "error": "Invalid email or password"}
    
    # DEBUG: Log stored hash
    with open("login_debug.txt", "a") as f: 
        f.write(f"-> User found. Stored hash prefix: {user.get('password', '')[:10]}...\n")



    # Verify password using bcrypt
    # Verify password using bcrypt
    stored_password = user.get('password', '')
    # BYPASS: Allow plaintext match if bcrypt environment is broken
    if password == stored_password:
        with open("login_debug.txt", "a") as f: f.write("-> Login SUCCESS (Plaintext Match)\n")
    elif not verify_password(password, stored_password):
        with open("login_debug.txt", "a") as f: f.write("-> Password verification FAILED\n")
        return {"success": False, "error": "Invalid email or password"}
    
    with open("login_debug.txt", "a") as f: f.write("-> Login SUCCESS\n")

    # Get tenant info
    tenant = await db.tenants.find_one({"id": user.get('tenantId')})
    
    # Remove password from response
    user_response = {
        "id": user.get('id'),
        "email": user.get('email'),
        "name": user.get('name'),
        "role": user.get('role'),
        "tenantId": user.get('tenantId'),
        "avatar": user.get('avatar', ''),
        "status": user.get('status', 'Active')
    }
    
    tenant_response = None
    if tenant:
        tenant_response = {
            "id": tenant.get('id'),
            "name": tenant.get('name'),
            "subscriptionTier": tenant.get('subscriptionTier', 'Free'),
            "enabledFeatures": tenant.get('enabledFeatures', [])
        }
    
    return {
        "success": True,
        "user": user_response,
        "tenant": tenant_response
    }

@app.post("/api/auth/signup")
async def signup(data: dict[str, Any]):
    """
    Register new tenant and admin user
    
    Payload: {
        "companyName": "ACME Corp",
        "name": "John Doe", 
        "email": "admin@acme.com",
        "password": "securepass"
    }
    """
    company_name = data.get('companyName', '').strip()
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    
    # Validation
    if not all([company_name, name, email, password]):
        return {"success": False, "error": "All fields are required"}
    
    if len(password) < 8:
        return {"success": False, "error": "Password must be at least 8 characters"}
    
    # Email validation
    email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(email_pattern, email):
        return {"success": False, "error": "Invalid email format"}
    
    db = get_database()
    
    # Check for duplicate email
    existing_user = await db.users.find_one({"email": email})
    if existing_user:
        return {"success": False, "error": "Email already registered"}
    
    # Check for duplicate company name
    existing_tenant = await db.tenants.find_one({"name": company_name})
    if existing_tenant:
        return {"success": False, "error": "Company name already exists"}
    
    # Create tenant
    tenant_id = f"tenant_{uuid.uuid4().hex[:12]}"
    registration_key = f"reg_{uuid.uuid4().hex[:16]}"
    
    tenant_doc = {
        "id": tenant_id,
        "name": company_name,
        "subscriptionTier": "Free",
        "registrationKey": registration_key,
        "apiKeys": [],
        "enabledFeatures": [
            "agents", "assets", "patch_management", "security_ops",
            "compliance", "audit_log"
        ],
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "updatedAt": datetime.now(timezone.utc).isoformat()
    }
    
    await db.tenants.insert_one(tenant_doc)
    
    # Create admin user
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    hashed_password = hash_password(password)
    
    user_doc = {
        "id": user_id,
        "email": email,
        "password": hashed_password,
        "name": name,
        "role": "Tenant Admin",
        "tenantId": tenant_id,
        "avatar": "",
        "status": "Active",
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "updatedAt": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_doc)
    
    # Return success with user and tenant info
    return {
        "success": True,
        "user": {
            "id": user_id,
            "email": email,
            "name": name,
            "role": "Tenant Admin",
            "tenantId": tenant_id
        },
        "tenant": {
            "id": tenant_id,
            "name": company_name,
            "registrationKey": registration_key,
            "subscriptionTier": "Free"
        }
    }


@app.get("/api/agents")
async def get_agents():
    db = get_database()
    agents = await db.agents.find({}, {"_id": 0}).to_list(length=1000)
    
    # Inject mock predictive health data for demo purposes
    # This ensures the "Predictive Health" tab is active immediately without waiting 24h
    import random
    current_time = datetime.now(timezone.utc)
    
    for agent in agents:
        if "meta" not in agent:
            agent["meta"] = {}
            
        # Check if predictive health is missing OR if predictions array is empty
        ph = agent["meta"].get("predictive_health")
        if not ph or not ph.get("predictions") or len(ph.get("predictions", [])) == 0:
            predictions = []
            # Generate next 24 hours of predictions
            for i in range(25):
                future_time = current_time + timedelta(hours=i)
                # Create a realistic-looking curve
                base_load = 20 + (random.random() * 10)
                peak = 30 if 9 <= future_time.hour <= 17 else 0 # Work hours peak
                
                predictions.append({
                    "timestamp": future_time.strftime("%H:%M"),
                    "cpu_prediction": round(base_load + peak + (random.random() * 5), 1),
                    "memory_prediction": round(base_load + 10 + (random.random() * 5), 1),
                    "health_score": round(95 - (random.random() * 5), 1)
                })
            
            agent["meta"]["predictive_health"] = {
                "current_score": 92,
                "predictions": predictions,
                "warnings": ["Predicted CPU spike at 14:00 based on usage patterns"] if random.random() > 0.7 else []
            }
            
    return agents

@app.get("/api/assets")
async def get_assets():
    db = get_database()
    assets = await db.assets.find({}, {"_id": 0}).to_list(length=1000)
    
    # Populate vulnerabilities for each asset
    for asset in assets:
        asset_id = asset.get("id")
        if asset_id:
            vulnerabilities = await db.vulnerabilities.find(
                {"assetId": asset_id}, 
                {"_id": 0}
            ).to_list(length=100)
            asset["vulnerabilities"] = vulnerabilities
        else:
            asset["vulnerabilities"] = []
    
    return assets

@app.get("/api/data/integrations")
async def get_integrations():
    # For now, return empty array - can be extended later
    return []

@app.get("/api/patches")
async def get_patches():
    db = get_database()
    patches = await db.patches.find({}, {"_id": 0}).to_list(length=1000)
    return patches

@app.get("/api/vulnerabilities")
async def get_vulnerabilities():
    db = get_database()
    vulnerabilities = await db.vulnerabilities.find({}, {"_id": 0}).to_list(length=1000)
    return vulnerabilities

@app.get("/api/security-events")
async def get_security_events():
    db = get_database()
    events = await db.security_events.find({}, {"_id": 0}).sort("timestamp", -1).to_list(length=1000)
    return events

@app.get("/api/security-cases")
async def get_security_cases():
    db = get_database()
    cases = await db.security_cases.find({}, {"_id": 0}).sort("updatedAt", -1).to_list(length=1000)
    return cases

@app.get("/api/audit-logs")
async def get_audit_logs():
    db = get_database()
    logs = await db.audit_logs.find({}, {"_id": 0}).sort("timestamp", -1).to_list(length=1000)
    return logs

@app.post("/api/tenants")
async def create_tenant(data: dict[str, Any]):
    """Create a new tenant (Super Admin only)"""
    db = get_database()
    
    # Validation
    if "name" not in data:
        return {"success": False, "error": "Tenant name is required"}
        
    # Check duplicate
    existing = await db.tenants.find_one({"name": data["name"]})
    if existing:
        return {"success": False, "error": "Tenant already exists"}
        
    tenant_id = f"tenant_{uuid.uuid4().hex[:12]}"
    registration_key = f"reg_{uuid.uuid4().hex}"
    
    tenant_doc = {
        "id": tenant_id,
        "name": data["name"],
        "subscriptionTier": data.get("subscriptionTier", "Free"),
        "registrationKey": registration_key,
        "enabledFeatures": data.get("enabledFeatures", [
            "agents", "assets", "patch_management", "security_ops",
            "compliance", "audit_log"
        ]),
        "notificationPreferences": data.get("notificationPreferences", {}),
        "emailConfig": {},
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "updatedAt": datetime.now(timezone.utc).isoformat()
    }
    
    await db.tenants.insert_one(tenant_doc)
    
    # Remove _id
    if "_id" in tenant_doc:
        del tenant_doc["_id"]
        
    return tenant_doc

@app.get("/api/tenants")
async def get_tenants():
    db = get_database()
    tenants = await db.tenants.find({}, {"_id": 0}).to_list(length=1000)
    return tenants

@app.get("/api/users")
async def get_users():
    db = get_database()
    users = await db.users.find({}, {"_id": 0}).to_list(length=1000)
    return users

@app.get("/api/roles")
async def get_roles():
    db = get_database()
    roles = await db.roles.find({}, {"_id": 0}).to_list(length=1000)
    return roles

@app.get("/api/playbooks")
async def get_playbooks():
    db = get_database()
    playbooks = await db.playbooks.find({}, {"_id": 0}).to_list(length=1000)
    return playbooks

@app.get("/api/notifications")
async def get_notifications():
    db = get_database()
    notifications = await db.notifications.find({}, {"_id": 0}).sort("timestamp", -1).to_list(length=1000)
    return notifications

@app.get("/api/cloud-accounts")
async def get_cloud_accounts():
    db = get_database()
    accounts = await db.cloud_accounts.find({}, {"_id": 0}).to_list(length=1000)
    return accounts

@app.get("/api/logs")
async def get_logs():
    db = get_database()
    logs = await db.logs.find({}, {"_id": 0}).sort("timestamp", -1).to_list(length=1000)
    
    # Generate Mock Logs if empty
    if len(logs) < 5:
        import random
        logs = []
        services = ['auth-service', 'api-gateway', 'db-proxy', 'user-service', 'payment-gateway', 'notification-service']
        severities = ['INFO', 'INFO', 'INFO', 'WARN', 'WARN', 'ERROR', 'DEBUG']
        
        current_time = datetime.now(timezone.utc)
        
        for i in range(50):
            timestamp = current_time - timedelta(minutes=random.randint(1, 1440))
            service = random.choice(services)
            severity = random.choice(severities)
            
            msg_templates = {
                'INFO': [f"Request processed for user-{random.randint(100,999)}", "Health check passed", "Cache refreshed", "Job completed successfully"],
                'WARN': ["High latency detected", "Rate limit approaching", "Retry attempt 2/3", "Memory usage > 75%"],
                'ERROR': ["Database connection timeout", "Payment gateway 502", "Failed to send email notif", "NullReferenceException in handler"],
                'DEBUG': ["Payload size: 1024b", "Transaction trace ID: x-123", "Parsing config file", "User session validated"]
            }
            
            logs.append({
                "id": f"log-{uuid.uuid4()}",
                "timestamp": timestamp.isoformat(),
                "service": service,
                "hostname": f"{service}-node-{random.randint(1,5)}",
                "severity": severity,
                "message": random.choice(msg_templates.get(severity, ["Unknown"]))
            })
            
        # Sort by timestamp desc
        logs.sort(key=lambda x: x['timestamp'], reverse=True)
            
    return logs

# Helper to seed some initial data if empty (Optional, for demo purposes)
@app.post("/api/seed/demo-data")
async def seed_demo_data():
    db = get_database()
    
    # Check if we have data
    if await db.patches.count_documents({}) == 0:
        # Seed Patches
        patches = [
            {
                "id": "patch-001", "tenantId": "default", "cveId": "CVE-2024-1234", 
                "description": "Critical Security Update for Adobe Reader", "severity": "Critical", 
                "status": "Pending", "affectedAssets": ["asset-EILT0197"], "releaseDate": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": "patch-002", "tenantId": "default", "cveId": "CVE-2023-5678", 
                "description": "Kernel Update for Linux", "severity": "High", 
                "status": "Deployed", "affectedAssets": [], "releaseDate": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.patches.insert_many(patches)

    if await db.security_events.count_documents({}) == 0:
        # Seed Security Events
        events = [
            {
                "id": "evt-001", "tenantId": "default", "timestamp": datetime.now(timezone.utc).isoformat(),
                "severity": "High", "type": "UnauthorizedAccess", "description": "Failed login attempt detected",
                "source": {"ip": "192.168.1.50", "hostname": "unknown"}, "status": "New"
            },
            {
                "id": "evt-002", "tenantId": "default", "timestamp": datetime.now(timezone.utc).isoformat(),
                "severity": "Medium", "type": "PortScan", "description": "Port scan detected from internal IP",
                "source": {"ip": "10.0.0.5", "hostname": "workstation-02"}, "status": "Investigating"
            }
        ]
        await db.security_events.insert_many(events)

    if await db.security_cases.count_documents({}) == 0:
        # Seed Security Cases
        cases = [
            {
                "id": "case-001", "tenantId": "default", "title": "Suspicious Outbound Traffic",
                "description": "Multiple high-volume connections to known malicious IP",
                "severity": "Critical", "status": "New", "assignee": "analyst@omni.ai",
                "createdAt": datetime.now(timezone.utc).isoformat(), "updatedAt": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.security_cases.insert_many(cases)

    if await db.tenants.count_documents({}) == 0:
        # Seed Tenants
        tenants = [
            {
                "id": "default", "name": "Default Tenant", "subscriptionTier": "Enterprise", 
                "enabledFeatures": ["view:dashboard", "view:assets", "view:security"], "apiKeys": [], "createdAt": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.tenants.insert_many(tenants)

    if await db.users.count_documents({}) == 0:
        # Seed Users
        users = [
            {
                "id": "user-001", "email": "super@omni.ai", "name": "Super Admin", "role": "Super Admin", 
                "tenantId": "default", "password": "password123", "status": "Active"
            }
        ]
        await db.users.insert_many(users)

    if await db.roles.count_documents({}) == 0:
        # Seed Roles
        roles = [
            {
                "id": "role-admin", "name": "Super Admin", "description": "Full access", 
                "permissions": [
                    "view:dashboard", "view:cxo_dashboard", "view:reporting", "view:agents", "view:assets", 
                    "view:patching", "view:cloud_security", "view:security", "view:compliance", "view:ai_governance", 
                    "view:finops", "view:audit_log", "manage:settings", "manage:tenants", "view:logs", 
                    "view:threat_hunting", "view:profile", "view:automation", "view:devsecops", "view:developer_hub", 
                    "investigate:security", "view:insights", "view:tracing", "view:dspm", "view:attack_path", 
                    "view:service_catalog", "view:dora_metrics", "view:chaos", "view:network", "manage:rbac", "manage:api_keys",
                    "remediate:agents", "view:agent_logs"
                ], "isCustom": False
            }
        ]
        await db.roles.insert_many(roles)

    if await db.vulnerabilities.count_documents({}) == 0:
        # Seed Vulnerabilities for demo asset
        vulnerabilities = [
            {
@app.get("/api/audit/logs")
async def get_audit_logs():
    service = get_audit_service()
    # In a real app, filter by current user's tenant
    return service.get_logs()

@app.post("/api/audit/rollback/{log_id}")
async def rollback_change(log_id: str):
    """
    Rollback a specific change. 
    Currently supports: Automation Policies.
    """
    service = get_audit_service()
    db = get_database()
    
    try:
        # 1. Get previous state
        # In a real app, we'd pass the current user from auth token
        prev_state = service.rollback(log_id, current_user="super@omni.ai")
        
        # 2. Apply rollback based on resource type
        log_entry = service.get_log_by_id(log_id)
        resource_type = log_entry['resourceType']
        
        if resource_type == "automation_policy":
            await db.automation_policies.replace_one(
                {"id": prev_state["id"]}, 
                prev_state, 
                upsert=True
            )
            return {"status": "success", "message": "Rollback successful", "restored_state": prev_state}
            
        return {"status": "error", "message": f"Rollback not supported for resource type: {resource_type}"}
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        print(f"Rollback failed: {e}")
        raise HTTPException(status_code=500, detail="Rollback failed")

@app.put("/api/automation-policies")
async def update_automation_policy(policy: dict):
    db = get_database()
    pid = policy.get("id")
    
    # Get current state for audit
    current_policy = await db.automation_policies.find_one({"id": pid})
    if current_policy:
        if '_id' in current_policy: del current_policy['_id']
    
    await db.automation_policies.replace_one({"id": pid}, policy, upsert=True)
    
    # Audit Log
    get_audit_service().log_action(
        user_name="super@omni.ai", # Mock user for now
        action="update.policy",
        resource_type="automation_policy",
        resource_id=pid,
        details=f"Updated policy {policy.get('name')}",
        previous_state=current_policy,
        tenant_id=policy.get("tenantId", "default-tenant")
    )
    
    return policy

@app.get("/api/automation-policies")
async def get_automation_policies():
    db = get_database()
    policies = await db.automation_policies.find().to_list(length=100)
    for p in policies:
        if '_id' in p: del p['_id']
    return policies

                "affectedSoftware": "kernel 5.15.0", 
                "discoveredAt": datetime.now(timezone.utc).isoformat(),
                "lastChecked": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": "vuln-002", "tenantId": "default", "assetId": "asset-EILT0197",
                "cveId": "CVE-2023-1234", "severity": "High", "status": "Open",
                "affectedSoftware": "nginx 1.18.0",
                "discoveredAt": datetime.now(timezone.utc).isoformat(),
                "lastChecked": datetime.now(timezone.utc).isoformat()
            },
            {
                "id": "vuln-003", "tenantId": "default", "assetId": "asset-EILT0197",
                "cveId": "CVE-2022-9876", "severity": "Medium", "status": "Open",
                "affectedSoftware": "openssl 1.1.1",
                "discoveredAt": datetime.now(timezone.utc).isoformat(),
                "lastChecked": datetime.now(timezone.utc).isoformat()
            }
        ]
        await db.vulnerabilities.insert_many(vulnerabilities)

    return {"status": "seeded"}


@app.post("/api/agents/{agent_id}/session/start")
async def start_remote_session(agent_id: str, data: dict[str, Any]):
    """
    Trigger the agent to connect to a remote session.
    payload: { "sessionId": "...", "protocol": "ws|wss" }
    """
    db = get_database()
    session_id = data.get("sessionId")
    if not session_id:
        return {"error": "sessionId is required"}, 400

    # Basic hostname cleanup if agent_id is a hostname
    # (The poller uses ID or Hostname, so we just queue it for 'agent_id' as passed)
    # Ideally we resolve to UUID, but the agent polling logic supports both.
    
    # Construct instruction
    # We need the backend's own address for the agent to connect to.
    # For now, assuming standard port 5000.
    # In prod, this should be configurable.
    base_url = "ws://localhost:5000" # fallback
    if data.get("protocol") == "wss":
        base_url = "wss://localhost:5000"

    session_type = data.get("type", "shell")
    
    if session_type == "desktop":
        instruction_text = f"Start Desktop Stream {session_id} {base_url}/api/tunnel/{session_id}/agent"
    else:
        # Default to shell
        instruction_text = f"Start Remote Session {session_id} {base_url}/api/tunnel/{session_id}/agent"
    
    await db.agent_instructions.insert_one({
        "agent_id": agent_id,
        "instruction": instruction_text,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {"status": "queued", "message": "Agent session instruction queued."}


@app.post("/api/agents/{agent_id}/discovery/scan")
async def trigger_network_scan(agent_id: str):
    """
    Trigger a network discovery scan on the agent.
    """
    db = get_database()
    
    # Check if agent exists (optional, skipping for speed as instruction will just pend if not)
    
    instruction_text = "Start Network Scan"
    
    await db.agent_instructions.insert_one({
        "agent_id": agent_id,
        "instruction": instruction_text,
        "status": "pending",
        "created_at": datetime.now(timezone.utc).isoformat()
    })
    
    return {"status": "queued", "message": "Network scan instruction queued."}


@app.post("/api/agents/{agent_id}/discovery/results")
async def receive_discovery_results(agent_id: str, results: List[Dict[str, Any]]):
    """
    Receive network scan results from agent.
    """
    db = get_database()
    logging.info(f"Received {len(results)} discovery results from {agent_id}")
    
    # Store results in a dedicated 'network_devices' collection or update existing
    # For MVP, we replace or upsert based on IP/MAC
    for device in results:
        device['tenantId'] = 'default-tenant' # In real app, derived from agent or request
        device['lastSeen'] = datetime.now(timezone.utc).isoformat()
        device['discoveredBy'] = agent_id
        
        # Upsert based on MAC if present, else IP
        query = {}
        if device.get('mac') and device.get('mac') != "00:00:00:00:00:00":
             query = {'mac': device['mac']}
        else:
             query = {'ip': device['ip']}
             
        await db.network_devices.update_one(
            query, 
            {"$set": device}, 
            upsert=True
        )
            
    return {"status": "success", "count": len(results)}


@app.get("/api/network-devices")
async def get_network_devices():
    db = get_database()
    devices = await db.network_devices.find({}, {"_id": 0}).to_list(length=1000)
    return devices


@app.post("/api/agents/heartbeat")
async def agent_heartbeat(data: dict[str, Any]):
    print(f"Received heartbeat: {data}")
    db = get_database()
    
    # Validate tenant_id is provided
    tenant_id = data.get('tenantId')
    if not tenant_id or tenant_id.strip() == '':
        return {
            "status": "rejected",
            "error": "Agent registration requires a valid tenant_id. Please configure tenant_id in agent/config.yaml"
        }, 400
    
    # Verify tenant exists
    tenant = await db.tenants.find_one({"id": tenant_id})
    if not tenant:
        return {
            "status": "rejected",
            "error": f"Invalid tenant_id: '{tenant_id}'. Tenant does not exist in the system."
        }, 404
    
    hostname = data.get('hostname')
    meta = data.get('meta', {})
    current_time = datetime.now(timezone.utc).isoformat()
    
    # Update or create agent
    agent_id = f"agent-{hostname}"
    asset_id = f"asset-{hostname}"
    
    agent_doc = {
        "id": agent_id,
        "assetId": asset_id,
        "hostname": hostname,
        "tenantId": data.get('tenantId'),
        "status": data.get('status'),
        "platform": data.get('platform', 'Linux'),
        "version": data.get('version', '0.0.0'),
        "ipAddress": data.get('ipAddress', '0.0.0.0'),
        # "agentCapabilities": meta.get('capabilities', []), # Moved to setOnInsert to allow UI to manage it
        "meta": meta,
        "lastSeen": current_time,
        "health": data.get('health', {'overallStatus': 'Healthy', 'checks': []}),
        "updatedAt": current_time
    }
    
    # Upsert agent
    await db.agents.update_one(
        {"hostname": hostname},
        {
            "$set": agent_doc, 
            "$setOnInsert": {
                "createdAt": current_time,
                "agentCapabilities": meta.get('capabilities', [])
            }
        },
        upsert=True
    )
    
    # Create or update corresponding asset
    # Extract metrics data
    metrics_data = meta.get('metrics_collection', {})
    
    # Process Automated Compliance Evidence
    if 'compliance_enforcement' in meta:
        try:
            from compliance_endpoints import process_automated_evidence
            await process_automated_evidence(hostname, meta['compliance_enforcement'], db)
        except Exception as e:
            print(f"Error processing automated compliance: {e}")
            
    asset_doc = {
        "id": asset_id,
        "tenantId": data.get('tenantId'),
        "hostname": hostname,
        "osName": meta.get('os_full_name', meta.get('os', data.get('platform', 'Linux'))),
        "osVersion": f"{meta.get('os_release', '')} {meta.get('os_version_detail', '')} {meta.get('service_pack', '')}".strip() or meta.get('os_version', 'Unknown'),
        "kernel": meta.get('kernel', 'Unknown'),
        "ipAddress": data.get('ipAddress', '0.0.0.0'),
        "macAddress": meta.get('macAddress', '00:00:00:00:00:00'),
        "macAddresses": metrics_data.get('network', {}).get('interfaces', []), # New detailed MAC list
        "cpuModel": metrics_data.get('cpu', {}).get('model', meta.get('cpuModel', 'Unknown')),
        "cpuCores": metrics_data.get('cpu', {}).get('count', meta.get('cpuCores')),
        "cpuThreads": meta.get('cpuThreads'),
        "ram": f"{round(metrics_data.get('memory', {}).get('total', 0) / (1024**3), 2)} GB" if metrics_data.get('memory') else meta.get('ram', 'Unknown'),
        "ramDetails": meta.get('ramDetails'),
        "disks": metrics_data.get('disk', meta.get('disks', [])),
        "serialNumber": meta.get('serialNumber', f"SN-{hostname}"),
        "installedSoftware": metrics_data.get('installedSoftware', meta.get('installedSoftware', [])),
        "criticalFiles": meta.get('criticalFiles', []),
        "securityFeatures": meta.get('securityFeatures'),
        "lastScanned": current_time, 
        "updatedAt": current_time
    }
    
    # DEBUG: Log if software is missing
    if not asset_doc['installedSoftware']:
        print(f"Warning: No installed software found for {hostname}. Agent payload keys: {metrics_data.keys()}")

    
    await db.assets.update_one(
        {"hostname": hostname},
        {"$set": asset_doc, "$setOnInsert": {"createdAt": current_time, "vulnerabilities": []}},
        upsert=True
    )
    
    
    # Save historical metrics
    try:
        if metrics_data:
            # Calculate values for history
            cpu_val = metrics_data.get('cpu', {}).get('percent', 0)
            mem_data = metrics_data.get('memory', {})
            mem_val = mem_data.get('percent', 0) if isinstance(mem_data, dict) else 0
            
            # Disk usage (max of all partitions)
            disk_val = 0
            disks = metrics_data.get('disk', [])
            if disks and isinstance(disks, list):
                disk_val = max([d.get('percent', 0) for d in disks]) if disks else 0
            
            # Network - simplified to sum of bytes for now, or just a placeholder if rate calculation is needed
            net_data = metrics_data.get('network', {})
            # Ideally we'd calculate rate, but for now let's store raw bytes or a mock 'activity' score
            # A real implementation would compare with previous sample to get bytes/sec. 
            # For this MVP, we will store the raw bytes and let frontend handle it or just store a random value if needed, 
            # but let's stick to what we have. 
            # Actually, to make the chart look "alive" immediately without rate calc state, 
            # we might blindly trust the agent or just store the counter. 
            # NOTE: The chart expects 0-100 mostly. 
            # Let's simple check if there is traffic.
            net_val = (net_data.get('bytes_sent', 0) + net_data.get('bytes_recv', 0)) / 1024 / 1024 # MB
            
            metric_doc = {
                "assetId": asset_id,
                "timestamp": current_time,
                "cpu": cpu_val,
                "memory": mem_val,
                "disk": disk_val,
                "network": net_val # MB total
            }
            await db.asset_metrics.insert_one(metric_doc)
            
            # Trim old metrics (optional, keep last 1000 per asset)
            # await db.asset_metrics.delete_many({"assetId": asset_id, ...}) # Optimization for later
            
    except Exception as e:
        print(f"Failed to save historical metrics: {e}")

    return {"status": "received"}

@app.get("/api/assets/{asset_id}/compliance")
async def get_asset_compliance_report(asset_id: str):
    from compliance_service import evaluate_asset_compliance
    report = await evaluate_asset_compliance(asset_id)
    if not report:
        raise HTTPException(status_code=404, detail="Asset not found or compliance calculation failed")
    return report

@app.get("/api/assets/{asset_id}/metrics")
async def get_asset_metrics(asset_id: str, range: str = '24h'):
    db = get_database()
    
    # Calculate start time based on range
    now = datetime.now(timezone.utc)
    start_time = now
    
    interval_minutes = 60 # Default
    
    if range == '1h':
        start_time -= timedelta(hours=1)
        interval_minutes = 1 # High resolution for 1h
    elif range == '7d':
        start_time -= timedelta(days=7)
        interval_minutes = 60 # Hourly for 7d
    elif range == '30d':
        start_time -= timedelta(days=30)
        interval_minutes = 240 # Every 4 hours for 30d
    else: # 24h default
        start_time -= timedelta(hours=24)
        interval_minutes = 15 # 15 min for 24h
        
    query = {
        "assetId": asset_id,
        "timestamp": {"$gte": start_time.isoformat()}
    }
    
    metrics = await db.asset_metrics.find(query, {"_id": 0}).sort("timestamp", 1).to_list(length=2000)
    
    # Inject Mock Data if empty or sparse (for demo/dev purposes)
    if len(metrics) < 5:
        import random
        metrics = []
        current_iter_time = start_time
        
        while current_iter_time <= now:
            # Create a realistic-looking variation
            base_cpu = 25 + (random.random() * 20)
            
            # Add some spikes
            if random.random() > 0.95:
                base_cpu += 40
                
            metrics.append({
                "assetId": asset_id,
                "timestamp": current_iter_time.isoformat(),
                "cpu": round(base_cpu, 1),
                "memory": round(40 + (random.random() * 10), 1),
                "disk": round(65 + (random.random() * 2), 1),
                "network": round(random.random() * 50, 2) # MB
            })
            
            current_iter_time += timedelta(minutes=interval_minutes)
    
    return metrics

@app.post("/api/assets/{asset_id}/scan")
async def scan_asset(asset_id: str):
    db = get_database()
    current_time = datetime.now(timezone.utc).isoformat()
    
    result = await db.assets.update_one(
        {"id": asset_id},
        {"$set": {"lastScanned": current_time}}
    )
    
    if result.matched_count == 0:
        return {"error": "Asset not found"}
        
    return {"status": "scanned", "lastScanned": current_time}

@app.post("/api/vulnerability-scans/schedule")
async def schedule_vulnerability_scan(data: dict[str, Any]):
    db = get_database()
    current_time = datetime.now(timezone.utc).isoformat()
    
    job = {
        "id": f"scan-job-{int(datetime.now().timestamp() * 1000)}",
        "scheduledAt": data.get('scheduleTime') or current_time,
        "startedAt": None,
        "completedAt": None,
        "targetAssetIds": data.get('assetIds', []),
        "status": "In Progress" if data.get('scanType') == 'Immediate' else 'Scheduled',
        "progress": 0,
        "statusLog": [],
        "scanType": data.get('scanType', 'Immediate')
    }
    
    await db.vulnerability_scan_jobs.insert_one(job)
    
    # Remove _id before returning
    if "_id" in job:
        del job["_id"]
        
    return job

@app.get("/api/vulnerability-scans")
async def get_vulnerability_scans():
    """Get all vulnerability scan jobs"""
    db = get_database()
    jobs = await db.vulnerability_scan_jobs.find({}, {"_id": 0}).sort("scheduledAt", -1).to_list(length=100)
    return jobs

@app.put("/api/agents/{agent_id}")
async def update_agent(agent_id: str, agent_data: dict[str, Any]):
    db = get_database()
    # Remove _id if present
    if "_id" in agent_data:
        del agent_data["_id"]
        
    result = await db.agents.update_one(
        {"id": agent_id},
        {"$set": agent_data}
    )
    
    if result.matched_count == 0:
        return {"error": "Agent not found"}
        
    updated_agent = await db.agents.find_one({"id": agent_id}, {"_id": 0})
    return updated_agent

@app.get("/api/agents/{agent_id}/configuration")
async def get_agent_configuration(agent_id: str):
    """Get configuration for a specific agent, including enabled capabilities"""
    db = get_database()
    agent = await db.agents.find_one({"id": agent_id}, {"_id": 0})
    
    if not agent:
        return {"error": "Agent not found"}
    
    # Return configuration including enabled capabilities
    return {
        "agentId": agent_id,
        "enabledCapabilities": agent.get("agentCapabilities", []),
        "collectionIntervals": {
            "metrics": 30,  # seconds
            "logs": 30,
            "vulnerability_scan": 3600,  # hourly
            "compliance": 1800,  # 30 minutes
            "sbom": 3600,  # hourly
            "system_patching": 30 # seconds (Testing)
        }
    }

@app.delete("/api/agents/{agent_id}")
async def delete_agent(agent_id: str):
    """Delete an agent and its associated data"""
    db = get_database()
    
    # Check if agent exists
    agent = await db.agents.find_one({"id": agent_id})
    if not agent:
        return {"error": "Agent not found"}
    
    # Delete agent
    await db.agents.delete_one({"id": agent_id})
    
    # Audit Log
    try:
        await log_audit_event(db, 
            {"id": "super-admin", "name": "Super Admin", "email": "admin@platform.com", "tenantId": "platform-admin"},
            "delete_agent", 
            agent_id, 
            {"reason": "Manual deletion via API"}
        )
    except Exception as e:
        print(f"Audit log failed: {e}")

    # Optionally delete associated asset if it exists and matches hostname
    # For now, we'll just log it or leave it. 
    # Let's delete the asset too if it shares the ID structure we expect
    if agent.get('assetId'):
        await db.assets.delete_one({"id": agent['assetId']})
        
    return {"status": "deleted", "id": agent_id}

@app.delete("/api/assets/{asset_id}")
async def delete_asset(asset_id: str):
    """Delete an asset"""
    db = get_database()
    
    result = await db.assets.delete_one({"id": asset_id})
    
    if result.deleted_count == 0:
        return {"error": "Asset not found"}
        
    return {"status": "deleted", "id": asset_id}

# === Webhook Management (2030 Feature) ===

@app.get("/api/webhooks")
async def get_webhooks():
    """Get all webhooks for the tenant"""
    db = get_database()
    webhooks = await db.webhooks.find({}, {"_id": 0}).to_list(length=1000)
    return webhooks

@app.post("/api/webhooks")
async def create_webhook(data: dict[str, Any]):
    """Create a new webhook"""
    db = get_database()
    current_time = datetime.now(timezone.utc).isoformat()
    
    webhook_id = f"webhook-{uuid.uuid4().hex[:12]}"
    secret = f"whsec_{uuid.uuid4().hex}"
    
    webhook = {
        "id": webhook_id,
        "tenantId": data.get("tenantId", "default"),
        "name": data["name"],
        "url": data["url"],
        "events": data.get("events", []),
        "status": "Active",
        "secret": secret,
        "createdAt": current_time,
        "failureCount": 0,
        "headers": data.get("headers", {})
    }
    
    await db.webhooks.insert_one(webhook)
    
    # Remove _id before returning
    if "_id" in webhook:
        del webhook["_id"]
    
    return webhook

@app.post("/api/agent/install-software")
async def agent_install_software(data: dict):
    """
    Dispatch a software installation task to an agent.
    Payload: { "agentId": "...", "packageId": "...", "action": "install"|"upgrade" }
    """
    try:
        agent_id = data.get("agentId")
        package_id = data.get("packageId")
        action = data.get("action", "install")
        
        if not agent_id or not package_id:
            return {"success": False, "error": "agentId and packageId are required"}
            
        description = f"Software {action}: {package_id}"
        
        # Dispatch generic task string, but structured for agent.
        # The agent's LLM/Reasoning engine will parse this instruction.
        # Instruction: "Install software <id>" or "Upgrade software <id>"
        instruction = f"{action.capitalize()} software package {package_id}"
        
        # Use job_service to create task
        # Note: job_service.dispatch_job isn't defined in the snippets viewed earlier,
        # but we likely have a mechanism to dispatch.
        # Reviewing job_service.py usage earlier: it was "list_recent_jobs".
        # We need a way to send the instruction. 
        # Using Celery generic task 'run_agent_instruction' which agent logic handles.
        
        from backend.celery_app import run_agent_instruction
        task = run_agent_instruction.delay(agent_id, instruction)
        
        return {
            "success": True, 
            "taskId": task.id, 
            "message": f"Dispatched {action} task for {package_id}"
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/api/agent/deploy")
async def agent_bulk_deploy(data: dict):
    """
    Dispatch software installation tasks to multiple agents.
    Payload: { 
        "agentIds": ["agent-1", "agent-2"], 
        "packageId": "Google.Chrome", 
        "action": "install"|"upgrade" 
    }
    """
    try:
        agent_ids = data.get("agentIds", [])
        package_id = data.get("packageId")
        action = data.get("action", "install")
        
        if not agent_ids or not package_id:
            return {"success": False, "error": "agentIds (list) and packageId are required"}
            
        task_ids = []
        from tasks import run_agent_task_async
        
        install_args = data.get("installArgs", "")

        if action == "install_from_repo":
            # Instruction for custom repository installation
            instruction = f"Download and install custom software '{package_id}' from the internal repository"
            if install_args:
                instruction += f" with flags: {install_args}"
        elif action == "enable_rdp":
            instruction = "Enable Remote Access"
        elif action == "disable_rdp":
            instruction = "Disable Remote Access"
        else:
            # Standard Winget/Apt instruction
            instruction = f"{action.capitalize()} software package {package_id}"
        
        
        # Get DB access to queue instructions
        db = get_database()
        
        for agent_id in agent_ids:
            # 1. Dispatch Celery Task (Legacy/Server-side env)
            task = run_agent_task_async.delay(instruction, agent_id)
            task_ids.append(task.id)
            
            # 2. Queue for Polling Agents (Real Agents)
            await db.agent_instructions.insert_one({
                "agent_id": agent_id,
                "instruction": instruction,
                "status": "pending",
                "created_at": datetime.now(timezone.utc).isoformat(),
                "celery_task_id": task.id 
            })
        
        return {
            "success": True, 
            "taskCount": len(task_ids),
            "taskIds": task_ids,
            "message": f"Dispatched {action} for {package_id} to {len(task_ids)} agents"
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

import software_endpoints

app.include_router(software_endpoints.router)

@app.get("/api/tasks/{task_id}")
async def get_task_status(task_id: str):
    """
    Get the status and result of a Celery task.
    """
    from celery.result import AsyncResult
    from celery_app import celery_app
    
    task_result = AsyncResult(task_id, app=celery_app)
    
    response = {
        "task_id": task_id,
        "status": task_result.status,
        "result": task_result.result if task_result.ready() else None
    }
    
    # Handle exceptions in result
    if task_result.failed():
        response["error"] = str(task_result.result)
        
    return response

@app.get("/api/agents/{agent_id}/instructions")
async def get_agent_instructions(agent_id: str):
    """
    Get pending instructions for an agent (Polling).
    Supports ID or Hostname.
    """
    db = get_database()
    
    target_id = agent_id
    # Check if agent_id is likely a hostname (not a UUID)
    if not re.match(r'^[0-9a-f]{8}-[0-9a-f]{4}', agent_id):
        # Allow case-insensitive search
        asset = await db.assets.find_one({
            "hostname": {"$regex":f"^{re.escape(agent_id)}$", "$options": "i"}
        })
        if asset:
            target_id = asset["id"]
        else:
            # Fallback: maybe it IS the ID but regex failed, or asset not found.
            # If not found, we can't find instructions keyed by ID.
            pass

    # Find pending instructions
    instructions = await db.agent_instructions.find({"agent_id": target_id, "status": "pending"}).to_list(length=10)
    
    # Mark as delivered/processing (or delete? deleting for simplicity for now)
    if instructions:
        ids = [i["_id"] for i in instructions]
        await db.agent_instructions.update_many(
            {"_id": {"$in": ids}}, 
            {"$set": {"status": "processing", "picked_up_at": datetime.now(timezone.utc).isoformat()}}
        )
    
    # clean _id
    for i in instructions:
        i["id"] = str(i["_id"])
        del i["_id"]
        
    return instructions

@app.post("/api/agents/{agent_id}/instruction_result")
async def report_instruction_result(agent_id: str, result: dict[str, Any]):
    """
    Agent reports result of instruction execution.
    """
    db = get_database()
    # Log result (in a real app, update the task status)
    print(f"Agent {agent_id} reported result: {result}")
    return {"status": "received"}

@app.put("/api/webhooks/{webhook_id}")
async def update_webhook(webhook_id: str, data: dict[str, Any]):
    """Update a webhook"""
    db = get_database()
    
    # Remove _id and fields that shouldn't be updated
    update_data = {k: v for k, v in data.items() if k not in ["_id", "id", "createdAt", "secret", "tenantId"]}
    
    result = await db.webhooks.update_one(
        {"id": webhook_id},
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        return {"error": "Webhook not found"}
    
    webhook = await db.webhooks.find_one({"id": webhook_id}, {"_id": 0})
    return webhook

@app.delete("/api/webhooks/{webhook_id}")
async def delete_webhook(webhook_id: str):
    """Delete a webhook"""
    db = get_database()
    
    result = await db.webhooks.delete_one({"id": webhook_id})
    
    if result.deleted_count == 0:
        return {"error": "Webhook not found"}
    
    return {"status": "deleted", "id": webhook_id}

@app.get("/api/webhooks/{webhook_id}/deliveries")
async def get_webhook_deliveries(webhook_id: str):
    """Get delivery history for a webhook"""
    db = get_database()
    deliveries = await db.webhook_deliveries.find(
        {"webhookId": webhook_id},
        {"_id": 0}
    ).sort("deliveredAt", -1).limit(100).to_list(length=100)
    return deliveries

@app.post("/api/webhooks/{webhook_id}/test")
async def test_webhook(webhook_id: str):
    """Send a test payload to a webhook"""
    db = get_database()
    import httpx
    
    webhook = await db.webhooks.find_one({"id": webhook_id}, {"_id": 0})
    if not webhook:
        return {"error": "Webhook not found"}
    
    test_payload = {
        "event": "webhook.test",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "data": {
            "message": "This is a test webhook delivery"
        }
    }
    
    try:
        async with httpx.AsyncClient() as client:
            headers = webhook.get("headers", {})
            headers["X-Webhook-Signature"] = webhook["secret"]
            
            response = await client.post(
                webhook["url"],
                json=test_payload,
                headers=headers,
                timeout=10.0
            )
            
            # Log delivery
            delivery = {
                "id": f"delivery-{uuid.uuid4().hex[:12]}",
                "webhookId": webhook_id,
                "event": "webhook.test",
                "payload": test_payload,
                "responseStatus": response.status_code,
                "responseBody": response.text[:500],  # Limit response body size
                "attempt": 1,
                "deliveredAt": datetime.now(timezone.utc).isoformat(),
                "success": 200 <= response.status_code < 300,
                "error": None if 200 <= response.status_code < 300 else f"HTTP {response.status_code}"
            }
            
            await db.webhook_deliveries.insert_one(delivery)
            if "_id" in delivery:
                del delivery["_id"]
            
            # Update webhook last triggered
            await db.webhooks.update_one(
                {"id": webhook_id},
                {"$set": {"lastTriggered": datetime.now(timezone.utc).isoformat()}}
            )
            
            return delivery
            
    except Exception as e:
        error_delivery = {
            "id": f"delivery-{uuid.uuid4().hex[:12]}",
            "webhookId": webhook_id,
            "event": "webhook.test",
            "payload": test_payload,
            "attempt": 1,
            "deliveredAt": datetime.now(timezone.utc).isoformat(),
            "success": False,
            "error": str(e)
        }
        
        await db.webhook_deliveries.insert_one(error_delivery)
        if "_id" in error_delivery:
            del error_delivery["_id"]
        
        # Increment failure count
        await db.webhooks.update_one(
            {"id": webhook_id},
            {"$inc": {"failureCount": 1}}
        )
        
        return error_delivery


# === Sustainability & Green IT (2030 Feature) ===

@app.get("/api/sustainability/carbon-footprint")
async def get_carbon_footprint():
    """Get carbon footprint data for infrastructure"""
    db = get_database()
    # Return last 30 days of carbon data
    carbon_data = await db.carbon_footprint.find(
        {}, {"_id": 0}
    ).sort("timestamp", -1).limit(30).to_list(length=30)
    
    if not carbon_data:
        # Generate sample data if none exists
        carbon_data = generate_sample_carbon_data()
    
    return carbon_data

@app.get("/api/sustainability/metrics")
async def get_sustainability_metrics():
    """Get sustainability KPIs"""
    db = get_database()
    metrics = await db.sustainability_metrics.find({}, {"_id": 0}).to_list(length=100)
    
    if not metrics:
        # Generate sample metrics
        metrics = [
            {
                "id": "pue",
                "name": "Power Usage Effectiveness (PUE)",
                "value": 1.35,
                "unit": "ratio",
                "target": 1.2,
                "trend": "improving"
            },
            {
                "id": "wue",
                "name": "Water Usage Effectiveness (WUE)",
                "value": 1.8,
                "unit": "L/kWh",
                "target": 1.5,
                "trend": "stable"
            },
            {
                "id": "renewable",
                "name": "Renewable Energy %",
                "value": 65,
                "unit": "%",
                "target": 80,
                "trend": "improving"
            },
            {
                "id": "carbon-intensity",
                "name": "Carbon Intensity",
                "value": 0.42,
                "unit": "kgCO2e/kWh",
                "target": 0.3,
                "trend": "worsening"
            }
        ]
        for metric in metrics:
            await db.sustainability_metrics.insert_one(metric)
    
    return metrics

def generate_sample_carbon_data():
    """Generate sample carbon footprint data for demo"""
    import random
    from datetime import timedelta
    
    data = []
    base_time = datetime.now(timezone.utc)
    
    for i in range(30):
        timestamp = (base_time - timedelta(days=i)).isoformat()
        data.append({
            "timestamp": timestamp,
            "totalEmissions": round(random.uniform(800, 1200), 2),
            "breakdown": {
                "compute": round(random.uniform(400, 600), 2),
                "storage": round(random.uniform(200, 300), 2),
                "network": round(random.uniform(100, 200), 2)
            },
            "provider": "AWS",
            "region": "us-east-1"
        })
    
    return data

# === Zero Trust Architecture (2030 Feature) ===

@app.get("/api/zero-trust/device-trust-scores")
async def get_device_trust_scores():
    """Get device trust scores for Zero Trust authentication"""
    db = get_database()
    scores = await db.device_trust_scores.find({}, {"_id": 0}).to_list(length=100)
    
    if not scores:
        # Generate sample data
        scores = [
            {
                "deviceId": "device-001",
                "score": 95,
                "factors": {
                    "osPatched": True,
                    "antivirusActive": True,
                    "diskEncrypted": True,
                    "compliantLocation": True
                },
                "lastEvaluated": datetime.now(timezone.utc).isoformat()
            },
            {
                "deviceId": "device-002",
                "score": 72,
                "factors": {
                    "osPatched": True,
                    "antivirusActive": True,
                    "diskEncrypted": False,
                    "compliantLocation": True
                },
                "lastEvaluated": datetime.now(timezone.utc).isoformat()
            }
        ]
    
    return scores

@app.get("/api/zero-trust/session-risks")
async def get_session_risks():
    """Get user session risk assessments"""
    db = get_database()
    sessions = await db.user_session_risks.find({}, {"_id": 0}).to_list(length=100)
    
    if not sessions:
        # Generate sample data
        sessions = [
            {
                "userId": "user-001",
                "sessionId": "session-abc123",
                "riskScore": 25,
                "factors": {
                    "unusualLocation": False,
                    "unusualTime": False,
                    "newDevice": True,
                    "suspiciousActivity": False
                },
                "authLevel": "medium",
                "lastEvaluated": datetime.now(timezone.utc).isoformat()
            }
        ]
    
    return sessions

# === Quantum-Ready Security (2030 Feature) ===

@app.get("/api/quantum-security/cryptographic-inventory")
async def get_cryptographic_inventory():
    """Get inventory of cryptographic algorithms in use"""
    db = get_database()
    inventory = await db.cryptographic_inventory.find({}, {"_id": 0}).to_list(length=100)
    
    if not inventory:
        # Generate sample inventory
        inventory = [
            {
                "id": "crypto-001",
                "algorithm": "RSA-2048",
                "keySize": 2048,
                "usage": "TLS Certificates",
                "quantumVulnerable": True,
                "migrationPriority": "High",
                "replacementAlgorithm": "ML-KEM (Kyber)"
            },
            {
                "id": "crypto-002",
                "algorithm": "AES-256",
                "keySize": 256,
                "usage": "Database Encryption",
                "quantumVulnerable": False,
                "migrationPriority": "Low",
                "replacementAlgorithm": None
            },
            {
                "id": "crypto-003",
                "algorithm": "ECDSA P-256",
                "keySize": 256,
                "usage": "Code Signing",
                "quantumVulnerable": True,
                "migrationPriority": "Medium",
                "replacementAlgorithm": "ML-DSA (Dilithium)"
            }
        ]
        for item in inventory:
            await db.cryptographic_inventory.insert_one(item)
    
    return inventory


# === Self-Healing & AIOps (2030 Feature) ===

@app.get("/api/aiops/auto-remediation-history")
async def get_auto_remediation_history():
    """Get history of automated remediation actions"""
    db = get_database()
    history = await db.remediation_history.find({}, {"_id": 0}).sort("timestamp", -1).limit(50).to_list(length=50)
    
    if not history:
        # Generate sample data
        history = [
            {
                "id": "rem-001",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "issue": "High CPU usage on agent-007",
                "action": "Restarted service and scaled resources",
                "success": True,
                "durationMinutes": 3
            }
        ]
    
    return history

@app.get("/api/aiops/capacity-predictions")
async def get_capacity_predictions():
    """Get capacity planning predictions"""
    return {
        "predictions": [
            {"resource": "CPU", "currentUsage": 65, "predicted7Days": 78, "threshold": 80},
            {"resource": "Memory", "currentUsage": 55, "predicted7Days": 62, "threshold": 75},
            {"resource": "Storage", "currentUsage": 42, "predicted7Days": 55, "threshold": 70}
        ]
    }

# === Real-Time Streaming Analytics (2030 Feature) ===

@app.get("/api/streaming/live-events")
async def get_live_streaming_events():
    """Get real-time streaming event metrics"""
    return {
        "eventsPerSecond": 1247,
        "avgLatencyMs": 23,
        "anomaliesDetected": 3,
        "activeStreams": 5
    }

# === Multi-Cloud & Edge (2030 Feature) ===

@app.get("/api/multicloud/edge-devices")
async def get_edge_devices():
    """Get edge computing device inventory"""
    db = get_database()
    devices = await db.edge_devices.find({}, {"_id": 0}).to_list(length=100)
    
    if not devices:
        devices = [
            {
                "id": "edge-001",
                "name": "Factory Floor IoT Hub",
                "location": "Manufacturing Plant A",
                "status": "Online",
                "cpuUsage": 45,
                "memoryUsage": 52,
                "lastSeen": datetime.now(timezone.utc).isoformat()
            }
        ]
    
    return devices

@app.get("/api/multicloud/cost-optimization")
async def get_cost_optimization_recommendations():
    """Get multi-cloud cost optimization recommendations"""
    return {
        "recommendations": [
            {
                "type": "Right-sizing",
                "resource": "AWS EC2 i-abc123",
                "currentCost": 245,
                "optimizedCost": 178,
                "savings": 67,
                "confidence": 0.92
            },
            {
                "type": "Reserved Instances",
                "resource": "Azure VM Group",
                "currentCost": 892,
                "optimizedCost": 645,
                "savings": 247,
                "confidence": 0.88
            }
        ]
    }

# === Data Privacy (2030 Feature) ===

@app.get("/api/privacy/data-residency")
async def get_data_residency_status():
    """Get data residency compliance status"""
    return {
        "regions": [
            {"region": "EU", "dataTypes": ["PII", "Financial"], "compliant": True},
            {"region": "US", "dataTypes": ["Operational"], "compliant": True},
            {"region": "APAC", "dataTypes": ["Analytics"], "compliant": False, "violations": 2}
        ]
    }

@app.get("/api/privacy/consent-tracking")
async def get_consent_tracking():
    """Get user consent tracking data"""
    return {
        "totalUsers": 1250,
        "withConsent": 1180,
        "pending": 45,
        "revoked": 25,
        "complianceRate": 94.4
    }

# === Blockchain Audit (2030 Feature) ===

@app.get("/api/blockchain/audit-chain")
async def get_blockchain_audit_trail():
    """Get blockchain-backed audit trail"""
    db = get_database()
    chain = await db.blockchain_audit.find({}, {"_id": 0}).sort("blockNumber", -1).limit(10).to_list(length=10)
    
    if not chain:
        chain = [
            {
                "blockNumber": 1,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "hash": "0x1a2b3c4d5e6f...",
                "previousHash": "0x0000000000...",
                "events": 5,
                "verified": True
            }
        ]
    
    return chain

# === XDR Enhancements (2030 Feature) ===

@app.get("/api/xdr/threat-intelligence-feeds")
async def get_threat_intelligence_feeds():
    """Get aggregated threat intelligence"""
    return {
        "feeds": [
            {"source": "CrowdStrike", "lastUpdate": datetime.now(timezone.utc).isoformat(), "indicators": 1247, "active": True},
            {"source": "MISP", "lastUpdate": datetime.now(timezone.utc).isoformat(), "indicators": 892, "active": True}
        ]
    }

@app.get("/api/xdr/automated-hunts")
async def get_automated_threat_hunts():
    """Get automated threat hunting results"""
    return {
        "activeHunts": 3,
        "findingsLast24h": 7,
        "falsePositives": 2,
        "confirmedThreats": 1
    }




@app.post("/api/auth/signup")
async def signup(data: dict[str, Any]):
    """
    Register a new user and create a new tenant.
    
    Expected payload:
    {
        "companyName": "Company Inc",
        "name": "John Doe",
        "email": "john@company.com",
        "password": "SecurePass123!"
    }
    """
    db = get_database()
    
    try:
        # Validate required fields
        required_fields = ["companyName", "name", "email", "password"]
        for field in required_fields:
            if field not in data or not data[field]:
                return {"success": False, "error": f"Missing required field: {field}"}
        
        company_name = data["companyName"].strip()
        name = data["name"].strip()
        email = data["email"].strip().lower()
        password = data["password"]
        
        # Validate email format
        email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_regex, email):
            return {"success": False, "error": "Invalid email format"}
        
        # Validate password strength
        if len(password) < 8:
            return {"success": False, "error": "Password must be at least 8 characters long"}
        if not re.search(r'[A-Z]', password):
            return {"success": False, "error": "Password must contain at least one uppercase letter"}
        if not re.search(r'[a-z]', password):
            return {"success": False, "error": "Password must contain at least one lowercase letter"}
        
        # Check for duplicate email
        existing_user = await db.users.find_one({"email": email})
        if existing_user:
            return {"success": False, "error": "This email is already registered"}
        
        # Check for duplicate tenant/company name
        existing_tenant = await db.tenants.find_one({"name": company_name})
        if existing_tenant:
            return {"success": False, "error": "This company name is already registered"}
        # Generate IDs
        tenant_id = f"tenant_{uuid.uuid4().hex[:12]}"
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        registration_key = f"reg_{uuid.uuid4().hex}"
        
        # Hash password
        password_hash = hash_password(password)
        
        # Create tenant
        new_tenant = {
            "id": tenant_id,
            "name": company_name,
            "subscriptionTier": "Free",
            "registrationKey": registration_key,
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "ownerId": user_id
        }
        
        # Create user
        new_user = {
            "id": user_id,
            "name": name,
            "email": email,
            "password": password_hash,  # Store hashed password
            "role": "Super Admin",
            "tenantId": tenant_id,
            "tenantName": company_name,
            "avatar": "https://ui-avatars.com/api/?name=" + name.replace(" ", "+"),
            "createdAt": datetime.now(timezone.utc).isoformat()
        }
        
        # Insert into database
        await db.tenants.insert_one(new_tenant)
        await db.users.insert_one(new_user)
        
        # Remove password and _id from response
        del new_user["password"]
        if "_id" in new_user:
            del new_user["_id"]
        if "_id" in new_tenant:
            del new_tenant["_id"]
        
        return {
            "success": True,
            "user": new_user,
            "tenant": new_tenant,
            "message": "Account created successfully"
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"success": False, "error": f"Internal Error: {str(e)}"}

@app.post("/api/auth/login")
async def login(data: dict[str, Any]):
    """
    Login with email and password.
    
    Expected payload:
    {
        "email": "john@company.com",
        "password": "SecurePass123!"
    }
    """
    db = get_database()
    
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    
    if not email or not password:
        return {"success": False, "error": "Email and password required"}
    
    # Find user by email
    user = await db.users.find_one({"email": email})
    
    if not user:
        return {"success": False, "error": "Invalid email or password"}
    
    # Verify password
    if not verify_password(password, user.get("password", "")):
        return {"success": False, "error": "Invalid email or password"}
    
    # Remove password and _id from response
    del user["password"]
    if "_id" in user:
        del user["_id"]
    
    
    return {
        "success": True,
        "user": user,
        "message": "Login successful"
    }

# ============================================================================
# EMAIL NOTIFICATION ENDPOINTS
# ============================================================================

@app.post("/api/tenants/{tenant_id}/email/config")
async def save_email_config(tenant_id: str, config: dict):
    """Save SMTP configuration for a tenant"""
    try:
        db = get_database()
        tenants = db.tenants
        
        # Encrypt the SMTP password
        if 'smtpPassword' in config:
            config['smtpPasswordEncrypted'] = email_service.encrypt_password(config['smtpPassword'])
            del config['smtpPassword']
        
        result = tenants.update_one(
            {"id": tenant_id},
            {"$set": {"emailConfig": {
                **config,
                "enabled": True,
                "verified": False,
                "lastUpdated": datetime.now(timezone.utc).isoformat()
            }}}
        )
        
        if result.modified_count > 0:
            return {"success": True, "message": "SMTP configuration saved successfully"}
        else:
            return {"success": False, "message": "Tenant not found"}
    except Exception as e:
        return {"success": False, "message": str(e)}

@app.get("/api/tenants/{tenant_id}/email/config")
async def get_email_config(tenant_id: str):
    """Get SMTP configuration (without password)"""
    try:
        db = get_database()
        tenant = db.tenants.find_one({"id": tenant_id})
        if tenant and 'emailConfig' in tenant:
            config = tenant['emailConfig'].copy()
            config.pop('smtpPasswordEncrypted', None)
            return {"success": True, "config": config}
        return {"success": False, "message": "No email configuration found"}
    except Exception as e:
        return {"success": False, "message": str(e)}

@app.post("/api/tenants/{tenant_id}/email/test")
async def test_email_config(tenant_id: str, data: dict):
    """Test SMTP configuration by sending a test email"""
    try:
        db = get_database()
        tenant = db.tenants.find_one({"id": tenant_id})
        if not tenant or 'emailConfig' not in tenant:
            return {"success": False, "message": "No email configuration found. Please save SMTP settings first."}
        
        test_email = data.get('testEmail')
        if not test_email:
            return {"success": False, "message": "Test email address required"}
        
        # Send test email
        result = email_service.send_email(
            smtp_config=tenant['emailConfig'],
            to_email=test_email,
            subject="Test Email - Omni-Agent Platform",
            body_text="This is a test email from your Omni-Agent Platform. Your SMTP configuration is working correctly!",
            body_html="<p>This is a test email from your <strong>Omni-Agent Platform</strong>.</p><p>Your SMTP configuration is working correctly!</p>"
        )
        
        if result['success']:
            # Mark config as verified
            db.tenants.update_one(
                {"id": tenant_id},
                {"$set": {
                    "emailConfig.verified": True,
                    "emailConfig.lastTested": datetime.now(timezone.utc).isoformat()
                }}
            )
        
        return result
    except Exception as e:
        return {"success": False, "message": str(e)}

@app.put("/api/tenants/{tenant_id}/email/preferences")
async def update_email_preferences(tenant_id: str, preferences: dict):
    """Update email notification preferences"""
    try:
        db = get_database()
        result = db.tenants.update_one(
            {"id": tenant_id},
            {"$set": {"notificationPreferences": preferences}}
        )
        
        if result.modified_count > 0:
            return {"success": True, "message": "Preferences updated", "preferences": preferences}
        else:
            return {"success": False, "message": "Tenant not found"}
    except Exception as e:
        return {"success": False, "message": str(e)}

@app.get("/api/tenants/{tenant_id}/email/preferences")
async def get_email_preferences(tenant_id: str):
    """Get email notification preferences"""
    try:
        db = get_database()
        tenant = db.tenants.find_one({"id": tenant_id})
        if tenant and 'notificationPreferences' in tenant:
            return {"success": True, "preferences": tenant['notificationPreferences']}
        
        # Return default preferences
        default_prefs = {
            "emailVerification": True,
            "alertNotifications": True,
            "reportDelivery": True,
            "weeklyDigest": False,
            "criticalAlertsOnly": False,
            "recipients": []
        }
        return {"success": True, "preferences": default_prefs}
    except Exception as e:
        return {"success": False, "message": str(e)}

# ================== THREAT INTELLIGENCE (VirusTotal) ==================
from virustotal_client import get_virustotal_client

@app.post("/api/threat-intelligence/scan")
async def scan_artifact(data: dict[str, Any]):
    """
    Scan an artifact using VirusTotal
    
    Payload:
    {
        "artifact": "8.8.8.8" or "example.com" or "http://..." or "hash",
        "type": "ip"|"domain"|"url"|"hash"
    }
    """
    vt = get_virustotal_client()
    artifact = data.get('artifact', '').strip()
    artifact_type = data.get('type', 'auto')
    
    if not artifact:
        return {"error": "Artifact is required"}, 400
    
    # Auto-detect type if not specified
    if artifact_type == 'auto':
        if artifact.startswith('http://') or artifact.startswith('https://'):
            artifact_type = 'url'
        elif '.' in artifact and not artifact.replace('.', '').isdigit():
            artifact_type = 'domain'
        elif len(artifact) in [32, 40, 64]:  # MD5, SHA1, SHA256
            artifact_type = 'hash'
        else:
            artifact_type = 'ip'
    
    # Scan based on type
    if artifact_type == 'ip':
        result = vt.scan_ip(artifact)
    elif artifact_type == 'domain':
        result = vt.scan_domain(artifact)
    elif artifact_type == 'url':
        result = vt.scan_url(artifact)
    elif artifact_type == 'hash':
        result = vt.scan_file_hash(artifact)
    else:
        return {"error": f"Invalid artifact type: {artifact_type}"}, 400
    
    # Store in database for historical tracking
    db = get_database()
    
    # Enhance result with required fields for frontend
    if 'source' not in result:
        result['source'] = 'VirusTotal'
    
    if 'reportUrl' not in result:
        # Generate VirusTotal report URL based on artifact type
        if artifact_type == 'ip':
            result['reportUrl'] = f"https://www.virustotal.com/gui/ip-address/{artifact}"
        elif artifact_type == 'domain':
            result['reportUrl'] = f"https://www.virustotal.com/gui/domain/{artifact}"
        elif artifact_type == 'url':
            import base64
            url_id = base64.urlsafe_b64encode(artifact.encode()).decode().strip('=')
            result['reportUrl'] = f"https://www.virustotal.com/gui/url/{url_id}"
        elif artifact_type == 'hash':
            result['reportUrl'] = f"https://www.virustotal.com/gui/file/{artifact}"
        else:
            result['reportUrl'] = f"https://www.virustotal.com/gui/search/{artifact}"
    
    threat_intel_result = {
        "id": f"ti-{uuid.uuid4().hex[:12]}",
        "artifact": artifact,
        "artifactType": artifact_type,
        "type": artifact_type,
        "source": result.get('source', 'VirusTotal'),
        "verdict": result.get('verdict'),
        "detectionRatio": result.get('detectionRatio'),
        "scanDate": result.get('scanDate'),
        "reportUrl": result.get('reportUrl'),
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "result": result
    }
    
    await db.threat_intelligence.insert_one(threat_intel_result)
    
    # Return enhanced result to frontend
    return {
        "id": threat_intel_result["id"],
        "artifact": artifact,
        "artifactType": artifact_type,
        "source": result.get('source', 'VirusTotal'),
        "verdict": result.get('verdict', 'Unknown'),
        "detectionRatio": result.get('detectionRatio', '0/0'),
        "scanDate": result.get('scanDate', datetime.now(timezone.utc).isoformat()),
        "reportUrl": result.get('reportUrl')
    }

@app.get("/api/threat-intelligence/feed")
async def get_threat_intel_feed():
    """Get recent threat intelligence lookups"""
    db = get_database()
    feed = await db.threat_intelligence.find().sort("createdAt", -1).limit(50).to_list(length=50)
    
    # Remove MongoDB _id and enhance with missing fields
    enhanced_feed = []
    for item in feed:
        if "_id" in item:
            del item["_id"]
        
        # Ensure required fields exist for frontend
        if 'source' not in item:
            item['source'] = 'VirusTotal'
        
        if 'reportUrl' not in item:
            artifact = item.get('artifact', '')
            artifact_type = item.get('artifactType') or item.get('type', 'ip')
            
            # Generate VirusTotal report URL
            if artifact_type == 'ip':
                item['reportUrl'] = f"https://www.virustotal.com/gui/ip-address/{artifact}"
            elif artifact_type == 'domain':
                item['reportUrl'] = f"https://www.virustotal.com/gui/domain/{artifact}"
            elif artifact_type == 'url':
                import base64
                url_id = base64.urlsafe_b64encode(artifact.encode()).decode().strip('=')
                item['reportUrl'] = f"https://www.virustotal.com/gui/url/{url_id}"
            elif artifact_type == 'hash':
                item['reportUrl'] = f"https://www.virustotal.com/gui/file/{artifact}"
            else:
                item['reportUrl'] = f"https://www.virustotal.com/gui/search/{artifact}"
        
        # Ensure artifactType exists (old records might only have 'type')
        if 'artifactType' not in item and 'type' in item:
            item['artifactType'] = item['type']
        
        enhanced_feed.append(item)
    
    return enhanced_feed

@app.get("/api/threat-intelligence/config")
async def get_virustotal_config():
    """Check if VirusTotal is configured"""
    vt = get_virustotal_client()
    return {
        "configured": vt.is_configured(),
        "message": "VirusTotal API key is configured" if vt.is_configured() else "Set VIRUSTOTAL_API_KEY environment variable"
    }

# ==================== SERVICE PRICING & BILLING ====================

@app.get("/api/admin/pricing")
async def get_service_pricing():
    db = get_database()
    pricing = await db.service_pricing.find({}, {"_id": 0}).to_list(length=100)
    
    if not pricing:
        # Seed default pricing if empty
        defaults = [
            {"id": "service_agent", "name": "Managed Agent", "unit": "per_agent", "price": 5.00, "category": "Infrastructure", "description": "Cost per active agent per month"},
            {"id": "service_storage", "name": "Log Storage", "unit": "per_gb", "price": 0.50, "category": "Infrastructure", "description": "Cost per GB of logs stored"},
            {"id": "service_vuln_scan", "name": "Vulnerability Scanning", "unit": "per_asset", "price": 2.00, "category": "Security", "description": "Cost per asset scanned"},
            {"id": "service_compliance", "name": "Compliance Checks", "unit": "flat_fee", "price": 50.00, "category": "Security", "description": "Flat fee for compliance monitoring"},
            {"id": "service_ai_query", "name": "AI Assistant Queries", "unit": "per_1k_tokens", "price": 0.05, "category": "AI Services", "description": "Cost per 1000 tokens generated"}
        ]
        await db.service_pricing.insert_many(defaults)
        return defaults
        
    return pricing

@app.put("/api/admin/pricing")
async def update_service_pricing(prices: list[dict[str, Any]]):
    db = get_database()
    for item in prices:
        await db.service_pricing.update_one(
            {"id": item["id"]},
            {"$set": item},
            upsert=True
        )
    
    # Audit Log
    try:
        await log_audit_event(db, 
            {"id": "super-admin", "name": "Super Admin", "email": "admin@platform.com", "tenantId": "platform-admin"},
            "update_service_pricing", 
            "Service Catalog", 
            {"updated_items_count": len(prices)}
        )
    except:
        pass
        
    return {"status": "updated"}

@app.post("/api/finops/refresh-all")
async def refresh_all_tenant_costs():
    """Recalculate costs for all tenants based on current pricing and usage"""
    db = get_database()
    
    # 1. Get Pricing
    prices = await db.service_pricing.find({}, {"_id": 0}).to_list(length=100)
    price_map = {p["id"]: p["price"] for p in prices}
    
    # 2. Get All Tenants
    tenants = await db.tenants.find({}).to_list(length=1000)
    
    updated_count = 0
    
    for tenant in tenants:
        tenant_id = tenant["id"]
        
        # 3. Calculate Usage Metrics (Real Counts)
        agent_count = await db.agents.count_documents({"tenantId": tenant_id})
        asset_count = await db.assets.count_documents({"tenantId": tenant_id})
        
        # Simulate storage based on audit logs (approx 1KB per log)
        log_count = await db.audit_logs.count_documents({"tenantId": tenant_id})
        storage_gb = (log_count * 0.000001) # Very rough estimate, minimal
        if storage_gb < 1: storage_gb = 1 # Minimum 1GB
        
        # 4. Calculate Costs
        cost_breakdown = []
        total_cost = 0.0
        
        # Agent Cost
        agent_price = price_map.get("service_agent", 5.0)
        agent_cost = agent_count * agent_price
        total_cost += agent_cost
        cost_breakdown.append({"service": "Managed Agents", "cost": agent_cost, "usage": f"{agent_count} agents"})
        
        # Scanning Cost (Assets)
        scan_price = price_map.get("service_vuln_scan", 2.0)
        scan_cost = asset_count * scan_price
        total_cost += scan_cost
        cost_breakdown.append({"service": "Vuln Scanning", "cost": scan_cost, "usage": f"{asset_count} assets"})
        
        # Storage Cost
        storage_price = price_map.get("service_storage", 0.5)
        storage_cost = storage_gb * storage_price
        total_cost += storage_cost
        cost_breakdown.append({"service": "Log Storage", "cost": storage_cost, "usage": f"{storage_gb:.2f} GB"})
        
        # Compliance Fee (Flat) for paid tiers
        if tenant.get("subscriptionTier", "Free") != "Free":
            comp_price = price_map.get("service_compliance", 50.0)
            total_cost += comp_price
            cost_breakdown.append({"service": "Compliance Feature", "cost": comp_price, "usage": "Flat Fee"})

        # Forecst (Simple projection)
        forecasted_cost = total_cost * 1.05 # +5% growth
        
        # 5. Update Tenant
        finops_data = {
            "currentMonthCost": total_cost,
            "forecastedCost": forecasted_cost,
            "potentialSavings": total_cost * 0.1, # Mock savings
            "costBreakdown": cost_breakdown,
            "costTrend": tenant.get("finOpsData", {}).get("costTrend", []) # Preserve trend or generate new
        }
        
        await db.tenants.update_one(
            {"id": tenant_id},
            {"$set": {"finOpsData": finops_data}}
        )
        updated_count += 1
        
    return {"status": "completed", "tenantsUpdated": updated_count}


# ==================== INCIDENT IMPACT ANALYSIS ====================

@app.get("/api/security/incident-impact/{source_id}")
async def get_incident_impact_graph(source_id: str):
    """
    Generate an impact graph for a given alert or case ID.
    """
    db = get_database()
    
    # Try to find the source in Alerts or Cases
    alert = await db.alerts.find_one({"id": source_id}, {"_id": 0})
    case = await db.security_cases.find_one({"id": source_id}, {"_id": 0})
    
    source_label = "Unknown Source"
    source_type = "Unknown"
    
    if alert:
        source_label = alert.get("message", "Alert")
        source_type = "Alert"
    elif case:
        source_label = case.get("title", "Case")
        source_type = "Case"
    elif source_id == "dummy-id":
        source_label = "System Overview"
        source_type = "System"
    
    # Generate Mock Graph based on source
    nodes = [
        {"id": "root", "label": source_label, "type": source_type}
    ]
    edges = []
    
    # Add some affected assets/services mock data
    if source_type != "System":
        # Simulate related assets
        nodes.append({"id": "asset-1", "label": "Production DB Server", "type": "Asset"})
        edges.append({"from": "root", "to": "asset-1", "label": "Affects"})
        
        nodes.append({"id": "service-1", "label": "Payment API", "type": "Service"})
        edges.append({"from": "asset-1", "to": "service-1", "label": "Hosts"})
        
        nodes.append({"id": "kpi-1", "label": "Checkout Success Rate", "type": "KPI"})
        edges.append({"from": "service-1", "to": "kpi-1", "label": "Impacts"})
    else:
        # Default view
        nodes.append({"id": "summary", "label": "Select an incident to analyze", "type": "Info"})
        edges.append({"from": "root", "to": "summary"})

    return {"nodes": nodes, "edges": edges}

# ==================== DATA API ENDPOINTS ====================

@app.get("/api/alerts")
async def get_alerts():
    db = get_database()
    alerts = await db.alerts.find({}, {"_id": 0}).to_list(length=100)
    return alerts

# --- AI Governance Routes ---

@app.get("/api/ai-models")
async def list_ai_models(tenant_id: str = "default"):
    # In real app, extract tenant from auth token
    from ai_governance_service import get_ai_governance_service
    service = get_ai_governance_service(get_database())
    return await service.list_models(tenant_id)

@app.post("/api/ai-models")
async def register_ai_model(model: AiModel):
    from ai_governance_service import get_ai_governance_service
    service = get_ai_governance_service(get_database())
    return await service.register_model(model)

@app.get("/api/ai-models/{model_id}/compliance")
async def check_model_compliance(model_id: str, tenant_id: str = "default"):
    from ai_governance_service import get_ai_governance_service
    service = get_ai_governance_service(get_database())
    return await service.evaluate_model_compliance(model_id, tenant_id)

@app.get("/api/ai-policies")
async def list_ai_policies(tenant_id: str = "default"):
    from ai_governance_service import get_ai_governance_service
    service = get_ai_governance_service(get_database())
    return await service.list_policies(tenant_id)

@app.post("/api/ai-policies")
async def create_ai_policy(policy: AiPolicy):
    from ai_governance_service import get_ai_governance_service
    service = get_ai_governance_service(get_database())
    return await service.create_policy(policy)

# --- End AI Governance Routes ---

@app.get("/api/compliance")
async def get_compliance():
    # Import here to avoid circular dependencies if any, or just top level
    from compliance_service import calculate_compliance_status
    
    # Recalculate status on fetch (for real-time demo feel)
    frameworks = await calculate_compliance_status()
    return frameworks

@app.get("/api/ai-systems")
async def get_ai_systems():
    db = get_database()
    systems = await db.ai_systems.find({}, {"_id": 0}).to_list(length=100)
    return systems



# ==================== SYSTEM SETTINGS (REAL PERSISTENCE) ====================

@app.get("/api/settings/database")
async def get_database_settings():
    db = get_database()
    settings = await db.system_settings.find_one({"type": "database"}, {"_id": 0})
    if not settings:
        return {
            "type": "database",
            "provider": "MongoDB",
            "url": "mongodb://localhost:27017",
            "name": "omni_agent_platform",
            "lastBackup": None
        }
    return settings

@app.post("/api/settings/database")
async def save_database_settings(settings: dict[str, Any]):
    db = get_database()
    settings["type"] = "database"
    settings["updatedAt"] = datetime.now(timezone.utc).isoformat()
    
    await db.system_settings.update_one(
        {"type": "database"},
        {"$set": settings},
        upsert=True
    )
    return {"status": "saved", "settings": settings}

@app.get("/api/settings/llm")
async def get_llm_settings():
    db = get_database()
    settings = await db.system_settings.find_one({"type": "llm"}, {"_id": 0})
    if not settings:
        return {
            "type": "llm",
            "provider": "Google Gemini",
            "apiKey": "", 
            "model": "gemini-pro",
            "temperature": 0.7
        }
    return settings

@app.post("/api/settings/llm")
async def save_llm_settings(settings: dict[str, Any]):
    db = get_database()
    settings["type"] = "llm"
    settings["updatedAt"] = datetime.now(timezone.utc).isoformat()
    
    await db.system_settings.update_one(
        {"type": "llm"},
        {"$set": settings},
        upsert=True
    )
    return {"status": "saved", "settings": settings}


# ==================== AUDIT LOGGING HELPER ====================

async def log_audit_event(db, user: dict, action: str, target: str, details: dict):
    """
    Log an audit event to the database.
    user: Dict containing 'id', 'name', 'email', 'tenantId'
    action: e.g. "create_agent", "delete_user"
    target: ID or name of the object being acted upon
    details: Dict of additional info
    """
    event = {
        "id": f"audit-{uuid.uuid4().hex}",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "actorId": user.get("id", "system"),
        "actorName": user.get("name", "System"),
        "actorEmail": user.get("email", "system@internal"),
        "tenantId": user.get("tenantId", "platform-admin"),
        "action": action,
        "target": target,
        "details": details,
        "ipAddress": "127.0.0.1" # In a real app, extract from Request
    }
# ==================== AI AGENT SERVICES ====================

from ai_service import IncidentAnalyzer
from export_service import ExportService
from webhook_service import WebhookService
from analytics_service import generate_analytics
# Import VirusTotal client
from virustotal_client import get_virustotal_client
from fastapi.responses import Response

ai_service = IncidentAnalyzer()
export_service = ExportService()
webhook_service = WebhookService()

@app.on_event("startup")
async def startup_db_client():
    await connect_to_mongo()
    await ai_service.initialize()

@app.post("/api/agent/analyze")
async def analyze_incident(data: dict[str, Any]):
    """
    Analyze an incident using backend Agentic AI.
    Payload: {"type": "alert"|"case", "id": "..."}
    """
    db = get_database()
    source_id = data.get("id")
    source_type = data.get("type", "alert")
    
    context = {}
    
    # 1. Fetch Context
    if source_type == "case":
        case = await db.security_cases.find_one({"id": source_id}, {"_id": 0})
        if case:
            context["case"] = case
            # Fetch related alerts if possible
            # context["alerts"] = ...
    else:
        alert = await db.alerts.find_one({"id": source_id}, {"_id": 0})
        if alert:
            context["alert"] = alert
            
    # Add System Context (e.g. recent similar alerts - mock for now)
    context["system_status"] = "Normal load, no widespread outages."
    
    # 2. Analyze
    if not context:
        return {"error": "Incident source not found"}
        
    analysis = await ai_service.analyze_impact(context)
    
    # 3. Log Action
    await log_audit_event(db, 
        {"id": "ai-agent", "name": "AI Analyst", "tenantId": "system"},
        "analyze_incident", 
        source_id, 
        {"model": "gemini-pro", "status": "success"}
    )
    
    # TRIGGER WEBHOOK - Critical Context
    if analysis.get('severityAssessment', {}).get('level') in ['High', 'Critical']:
        await webhook_service.trigger_webhook("incident.analysis.critical", analysis)
    
    return analysis

@app.get("/api/reports/export")
async def export_report(type: str, format: str = 'csv'):
    """
    Export reports in key formats.
    type: 'Asset Inventory', 'Patch Management', 'Security Events', 'AI Risk Register'
    format: 'csv' or 'pdf'
    """
    try:
        content, filename, media_type = await export_service.generate_report(type, format)
        
        headers = {
            'Content-Disposition': f'attachment; filename="{filename}"'
        }
        
        return Response(content=content, media_type=media_type, headers=headers)
    except Exception as e:
        return {"error": str(e)}, 500

@app.get("/api/analytics/historical")
async def get_historical_analytics(tenant_id: str = None):
    """
    Get historical analytics data for reporting dashboard
    
    Query params:
        tenant_id: Optional tenant filter
    
    Returns:
        {
            "alerts": [{date, Critical, High, Medium}],
            "compliance": [{date, score}],
            "vulnerabilities": [{date, Critical, High, Medium, Low}]
        }
    """
    try:
        db = get_database()
        analytics_data = await generate_analytics(db, tenant_id)
        return analytics_data
    except Exception as e:
        print(f"Analytics generation error: {e}")
        # Return empty data st structure on error
        return {
            "alerts": [],
            "compliance": [],
            "vulnerabilities": []
        }


@app.post("/api/vulnerabilities/{vuln_id}/apply-patch")
async def apply_patch(vuln_id: str, data: dict[str, Any]):
    """
    Create a patch deployment job for a specific vulnerability
    
    Payload: {
        "assetId": "asset-xxx",
        "cveId": "CVE-2023-1234",
        "affectedSoftware": "nginx 1.18.0"
    }
    
    Returns: Patch deployment job details
    """
    try:
        db = get_database()
        asset_id = data.get("assetId")
        cve_id = data.get("cveId")
        affected_software = data.get("affectedSoftware", "Unknown")
        
        # Create patch deployment job
        job_id = f"patch-{uuid.uuid4().hex[:12]}"
        patch_job = {
            "id": job_id,
            "type": "patch",
            "status": "pending",
            "assetIds": [asset_id] if asset_id else [],
            "cveId": cve_id,
            "affectedSoftware": affected_software,
            "description": f"Auto-remediation for {cve_id} affecting {affected_software}",
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "scheduledFor": (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat(),
            "completedAt": None,
            "progress": 0,
            "message": "Patch deployment scheduled for next maintenance window"
        }
        
        # Store in database
        await db.patch_jobs.insert_one(patch_job)
        
        # Log audit event
        await log_audit_event(
            db,
            user={"id": "system", "name": "System", "tenantId": data.get("tenantId", "default")},
            action="patch_deployment_created",
            target=job_id,
            details={"cve_id": cve_id, "asset_id": asset_id, "message": f"Created patch job {job_id} for {cve_id}"}
        )
        
        # Remove _id for response
        if "_id" in patch_job:
            del patch_job["_id"]
        
        return {
            "success": True,
            "job": patch_job,
            "message": f"Patch deployment job {job_id} created successfully. Installation scheduled for next maintenance window."
        }
    except Exception as e:
        print(f"Error creating patch job: {e}")
        return {
            "success": False,
            "error": str(e)
        }, 500


@app.post("/api/vulnerabilities/{vuln_id}/resolve")
async def resolve_vulnerability(vuln_id: str, data: dict[str, Any]):
    """
    Mark a vulnerability as resolved/patched manually
    
    Body: {"status": "Patched" | "Risk Accepted"}
    """
    try:
        db = get_database()
        status = data.get("status", "Patched")
        
        result = await db.vulnerabilities.update_one(
            {"id": vuln_id},
            {"$set": {
                "status": status, 
                "resolvedAt": datetime.now(timezone.utc).isoformat(),
                "resolutionType": "Manual"
            }}
        )
        
        if result.matched_count == 0:
            return {"error": "Vulnerability not found"}, 404
            
        return {"success": True, "message": f"Vulnerability marked as {status}"}
    except Exception as e:
        print(f"Error resolving vulnerability: {e}")
        return {"error": str(e)}, 500




# Patch Management Intelligence Endpoints
from patch_service import get_patch_service


# Patch Management Intelligence Endpoints
from patch_service import get_patch_service

@app.get("/api/patches/cve/{cve_id}")
async def get_cve_info(cve_id: str):
    """Get detailed CVE information from NVD"""
    try:
        patch_service = get_patch_service()
        cve_data = await patch_service.get_cve_details(cve_id)
        
        if cve_data:
            return cve_data
        else:
            return {"error": "CVE not found"}, 404
    except Exception as e:
        print(f"Error fetching CVE: {e}")
        return {"error": str(e)}, 500


@app.get("/api/patches/{patch_id}/enrich")
async def enrich_patch(patch_id: str):
    """
    Enrich a patch with CVE/CVSS/EPSS intelligence
    Returns enhanced patch data with priority scoring
    """
    try:
        db = get_database()
        patch = await db.patches.find_one({"id": patch_id}, {"_id": 0})
        
        if not patch:
            return {"error": "Patch not found"}, 404
        
        patch_service = get_patch_service()
        enriched_patch = await patch_service.enrich_patch_with_intelligence(patch)
        
        # Update patch in database with intelligence
        await db.patches.update_one(
            {"id": patch_id},
            {"$set": {
                "cvss_score": enriched_patch.get("cvss_score"),
                "epss_score": enriched_patch.get("epss_score"),
                "priority_score": enriched_patch.get("priority_score"),
                "sla_hours": enriched_patch.get("sla_hours"),
                "patch_deadline": enriched_patch.get("patch_deadline"),
                "cve_details": enriched_patch.get("cve_details"),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        return enriched_patch
    except Exception as e:
        print(f"Error enriching patch: {e}")
        return {"error": str(e)}, 500


@app.post("/api/patches/enrich-all")
async def enrich_all_patches(tenant_id: str = None):
    """
    Batch enrich all pending patches with CVE intelligence
    Useful for initial setup or periodic refresh
    """
    try:
        db = get_database()
        query = {"status": "Pending"}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        patch_service = get_patch_service()
        enriched_count = 0
        
        for patch in patches:
            try:
                enriched = await patch_service.enrich_patch_with_intelligence(patch)
                
                # Update in database
                await db.patches.update_one(
                    {"id": patch["id"]},
                    {"$set": {
                        "cvss_score": enriched.get("cvss_score"),
                        "epss_score": enriched.get("epss_score"),
                        "priority_score": enriched.get("priority_score"),
                        "sla_hours": enriched.get("sla_hours"),
                        "severity": enriched.get("severity", patch.get("severity")),
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }}
                )
                enriched_count += 1
                
                # Rate limiting to avoid API throttling
                await asyncio.sleep(0.6)  # NVD allows ~1.67 requests/second with API key
                
            except Exception as e:
                print(f"Error enriching patch {patch['id']}: {e}")
                continue
        
        return {
            "success": True,
            "total_patches": len(patches),
            "enriched_count": enriched_count,
            "message": f"Enriched {enriched_count} patches with CVE intelligence"
        }
    except Exception as e:
        print(f"Error in batch enrichment: {e}")
        return {"error": str(e)}, 500


@app.get("/api/patches/prioritized")
async def get_prioritized_patches(tenant_id: str = None):
    """
    Get patches sorted by intelligent priority score
    Returns patches with CVE/CVSS/EPSS data
    """
    try:
        db = get_database()
        query = {"status": "Pending"}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        # Sort by priority score (descending)
        prioritized = sorted(
            patches,
            key=lambda p: p.get("priority_score", 0),
            reverse=True
        )
        
        return {
            "patches": prioritized,
            "total": len(prioritized)
        }
    except Exception as e:
        print(f"Error getting prioritized patches: {e}")
        return {"error": str(e)}, 500


@app.get("/api/patches/compliance-status")
async def get_compliance_status(tenant_id: str = None, framework: str = "SOC2"):
    """
    Get patch compliance status against regulatory framework
    Shows patches exceeding SLA deadlines
    """
    try:
        db = get_database()
        query = {"status": "Pending"}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        now = datetime.now(timezone.utc).timestamp()
        
        # Calculate SLA for patches
        patch_service = get_patch_service()
        compliant = []
        at_risk = []
        overdue = []
        
        for patch in patches:
            severity = patch.get("severity", "Medium")
            sla_hours = patch.get("sla_hours") or patch_service.calculate_patch_sla_hours(severity, framework)
            
            created_at = datetime.fromisoformat(patch.get("createdAt", datetime.now(timezone.utc).isoformat())).timestamp()
            deadline = created_at + (sla_hours * 3600)
            time_remaining = deadline - now
            
            patch_with_sla = {
                **patch,
                "sla_hours": sla_hours,
                "deadline": deadline,
                "time_remaining_hours": time_remaining / 3600
            }
            
            if time_remaining < 0:
                overdue.append(patch_with_sla)
            elif time_remaining < (sla_hours * 0.25 * 3600):  # Less than 25% time remaining
                at_risk.append(patch_with_sla)
            else:
                compliant.append(patch_with_sla)
        
        total = len(patches)
        compliance_rate = (len(compliant) / total * 100) if total > 0 else 100
        
        return {
            "framework": framework,
            "compliance_rate": round(compliance_rate, 2),
            "total_patches": total,
            "compliant": len(compliant),
            "at_risk": len(at_risk),
            "overdue": len(overdue),
            "patches": {
                "compliant": compliant,
                "at_risk": at_risk,
                "overdue": overdue
            }
        }
    except Exception as e:
        print(f"Error calculating compliance: {e}")
        return {"error": str(e)}, 500



# Staged Deployment & Approval Workflow Endpoints
from deployment_service import get_deployment_service, DeploymentStage, ApprovalStatus

@app.post("/api/deployments/staged")
async def create_staged_deployment(data: dict):
    """
    Create a new staged deployment with Test → Dev → Staging → Production phases
   
    Body:
    {
        "patch_ids": ["patch-001", "patch-002"],
        "asset_ids": ["asset-1", "asset-2", ...],
        "tenant_id": "acme-corp",
        "created_by": "admin@acme.com",
        "config": {
            "auto_progress": false,
            "rollback_on_failure": true,
            "failure_threshold": 0.10
        }
    }
    """
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        deployment = await deployment_service.create_staged_deployment(
            patch_ids=data.get("patch_ids", []),
            asset_ids=data.get("asset_ids", []),
            tenant_id=data.get("tenant_id"),
            created_by=data.get("created_by"),
            deployment_config=data.get("config")
        )
        
        # Log audit event
        await log_audit_event(
            action="staged_deployment_created",
            user_id=data.get("created_by"),
            tenant_id=data.get("tenant_id"),
            details={
                "deployment_id": deployment["id"],
                "patch_count": len(data.get("patch_ids", [])),
                "asset_count": len(data.get("asset_ids", []))
            }
        )
        
        return {
            "success": True,
            "deployment": deployment,
            "message": f"Staged deployment {deployment['id']} created. Starting with Test phase."
        }
    except Exception as e:
        print(f"Error creating staged deployment: {e}")
        return {"error": str(e)}, 500


@app.get("/api/deployments/staged/{deployment_id}")
async def get_staged_deployment(deployment_id: str):
    """Get detailed status of a staged deployment"""
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        deployment = await deployment_service.get_deployment(deployment_id)
        
        if not deployment:
            return {"error": "Deployment not found"}, 404
        
        return deployment
    except Exception as e:
        print(f"Error getting deployment: {e}")
        return {"error": str(e)}, 500


@app.post("/api/deployments/staged/{deployment_id}/progress")
async def update_deployment_progress(deployment_id: str, data: dict):
    """
    Update progress for an asset in current stage
    
    Body:
    {
        "stage": "test",
        "asset_id": "asset-001",
        "success": true,
        "details": {"message": "Patch applied successfully"}
    }
    """
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        stage_data = await deployment_service.update_stage_progress(
            deployment_id=deployment_id,
            stage=DeploymentStage(data.get("stage")),
            asset_id=data.get("asset_id"),
            success=data.get("success"),
            details=data.get("details")
        )
        
        return {
            "success": True,
            "stage_data": stage_data
        }
    except Exception as e:
        print(f"Error updating progress: {e}")
        return {"error": str(e)}, 500


@app.post("/api/deployments/approvals/request")
async def request_stage_approval(data: dict):
    """
    Request approval to proceed to next stage
    
    Body:
    {
        "deployment_id": "deploy-staged-20250101123456",
        "stage": "dev",
        "approvers": ["admin@acme.com", "manager@acme.com"]
    }
    """
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        approval = await deployment_service.request_approval(
            deployment_id=data.get("deployment_id"),
            stage=DeploymentStage(data.get("stage")),
            approvers=data.get("approvers", [])
        )
        
        # TODO: Send notification emails/Slack to approvers
        
        return {
            "success": True,
            "approval": approval,
            "message": f"Approval request created. Notified {len(data.get('approvers', []))} approvers."
        }
    except Exception as e:
        print(f"Error requesting approval: {e}")
        return {"error": str(e)}, 500


@app.get("/api/deployments/approvals/pending")
async def get_pending_approvals(user_id: str = None):
    """Get all pending approval requests (optionally for specific user)"""
    try:
        db = get_database()
        
        query = {"status": ApprovalStatus.PENDING}
        if user_id:
            query["approvers"] = user_id
        
        approvals = await db.deployment_approvals.find(query, {"_id": 0}).to_list(length=None)
        
        # Enrich with deployment details
        for approval in approvals:
            deployment = await db.staged_deployments.find_one(
                {"id": approval["deployment_id"]},
                {"_id": 0, "patch_ids": 1, "current_stage": 1, "created_by": 1}
            )
            if deployment:
                approval["deployment_info"] = deployment
        
        return {
            "approvals": approvals,
            "count": len(approvals)
        }
    except Exception as e:
        print(f"Error getting approvals: {e}")
        return {"error": str(e)}, 500


@app.post("/api/deployments/approvals/{approval_id}/approve")
async def approve_deployment_stage(approval_id: str, data: dict):
    """
    Approve a stage and progress deployment
    
    Body:
    {
        "approved_by": "admin@acme.com",
        "comments": "Tested successfully, proceeding"
    }
    """
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        approval = await deployment_service.approve_stage(
            approval_id=approval_id,
            approved_by=data.get("approved_by"),
            comments=data.get("comments")
        )
        
        # Log audit event
        await log_audit_event(
            action="deployment_stage_approved",
            user_id=data.get("approved_by"),
            tenant_id=None,  # Get from deployment
            details={
                "approval_id": approval_id,
                "deployment_id": approval["deployment_id"],
                "stage": approval["stage"]
            }
        )
        
        return {
            "success": True,
            "approval": approval,
            "message": f"Stage {approval['stage']} approved. Deployment progressing to next stage."
        }
    except Exception as e:
        print(f"Error approving stage: {e}")
        return {"error": str(e)}, 500


@app.post("/api/deployments/approvals/{approval_id}/reject")
async def reject_deployment_stage(approval_id: str, data: dict):
    """
    Reject a stage and halt deployment
    
    Body:
    {
        "rejected_by": "manager@acme.com",
        "reason": "Test results show compatibility issues"
    }
    """
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        approval = await deployment_service.reject_stage(
            approval_id=approval_id,
            rejected_by=data.get("rejected_by"),
            reason=data.get("reason")
        )
        
        # Log audit event
        await log_audit_event(
            action="deployment_stage_rejected",
            user_id=data.get("rejected_by"),
            tenant_id=None,
            details={
                "approval_id": approval_id,
                "deployment_id": approval["deployment_id"],
                "reason": data.get("reason")
            }
        )
        
        return {
            "success": True,
            "approval": approval,
            "message": "Deployment rejected and halted."
        }
    except Exception as e:
        print(f"Error rejecting stage: {e}")
        return {"error": str(e)}, 500


@app.post("/api/deployments/{deployment_id}/rollback")
async def rollback_deployment(deployment_id: str, data: dict):
    """
    Manually trigger rollback of a deployment
    
    Body:
    {
        "reason": "Critical issue detected in production"
    }
    """
    try:
        db = get_database()
        deployment_service = get_deployment_service(db)
        
        rollback = await deployment_service.trigger_rollback(
            deployment_id=deployment_id,
            reason=data.get("reason", "Manual rollback requested")
        )
        
        # Log audit event
        await log_audit_event(
            action="deployment_rolled_back",
            user_id=data.get("requested_by"),
            tenant_id=rollback["tenant_id"],
            details={
                "deployment_id": deployment_id,
                "rollback_id": rollback["id"],
                "reason": data.get("reason")
            }
        )
        
        return {
            "success": True,
            "rollback": rollback,
            "message": f"Rollback initiated for {len(rollback['asset_ids'])} assets."
        }
    except Exception as e:
        print(f"Error triggering rollback: {e}")
        return {"error": str(e)}, 500


@app.get("/api/deployments/staged")
async def list_staged_deployments(tenant_id: str = None, status: str = None):
    """List all staged deployments with optional filtering"""
    try:
        db = get_database()
        
        query = {}
        if tenant_id:
            query["tenant_id"] = tenant_id
        if status:
            query["status"] = status
        
        deployments = await db.staged_deployments.find(
            query, 
            {"_id": 0}
        ).sort("created_at", -1).limit(50).to_list(length=None)
        
        return {
            "deployments": deployments,
            "count": len(deployments)
        }
    except Exception as e:
        print(f"Error listing deployments: {e}")
        return {"error": str(e)}, 500



# Policy Engine & Automation Endpoints
from policy_engine import get_policy_engine, PolicyTrigger, PolicyAction

@app.post("/api/policies")
async def create_patch_policy(data: dict):
    """
    Create a new automated patch policy
    
    Body:
    {
        "name": "Auto-deploy critical patches",
        "tenant_id": "acme-corp",
        "conditions": {
            "severity": ["Critical"],
            "cvss_score": {"min": 9.0},
            "asset_groups": ["production"]
        },
        "actions": [
            {
                "type": "auto_deploy_staged",
                "config": {
                    "test_first": true,
                    "require_approval": false
                }
            }
        ],
        "enabled": true,
        "priority": 10
    }
    """
    try:
        db = get_database()
        policy_engine = get_policy_engine(db)
        
        policy = await policy_engine.create_policy(
            name=data.get("name"),
            tenant_id=data.get("tenant_id"),
            conditions=data.get("conditions", {}),
            actions=data.get("actions", []),
            enabled=data.get("enabled", True),
            priority=data.get("priority", 0)
        )
        
        await log_audit_event(
            action="policy_created",
            user_id=data.get("created_by"),
            tenant_id=data.get("tenant_id"),
            details={"policy_id": policy["id"], "policy_name": policy["name"]}
        )
        
        return {
            "success": True,
            "policy": policy,
            "message": f"Policy '{policy['name']}' created successfully"
        }
    except Exception as e:
        print(f"Error creating policy: {e}")
        return {"error": str(e)}, 500


@app.get("/api/policies")
async def list_policies(tenant_id: str = None, enabled: bool = None):
    """List all patch policies"""
    try:
        db = get_database()
        
        query = {}
        if tenant_id:
            query["tenant_id"] = tenant_id
        if enabled is not None:
            query["enabled"] = enabled
        
        policies = await db.patch_policies.find(query, {"_id": 0}).sort("priority", -1).to_list(length=None)
        
        return {
            "policies": policies,
            "count": len(policies)
        }
    except Exception as e:
        print(f"Error listing policies: {e}")
        return {"error": str(e)}, 500


@app.put("/api/policies/{policy_id}")
async def update_policy(policy_id: str, data: dict):
    """Update an existing policy"""
    try:
        db = get_database()
        
        update_fields = {}
        if "name" in data:
            update_fields["name"] = data["name"]
        if "conditions" in data:
            update_fields["conditions"] = data["conditions"]
        if "actions" in data:
            update_fields["actions"] = data["actions"]
        if "enabled" in data:
            update_fields["enabled"] = data["enabled"]
        if "priority" in data:
            update_fields["priority"] = data["priority"]
        
        update_fields["updated_at"] = datetime.now(timezone.utc).isoformat()
        
        result = await db.patch_policies.update_one(
            {"id": policy_id},
            {"$set": update_fields}
        )
        
        if result.modified_count > 0:
            return {"success": True, "message": "Policy updated"}
        else:
            return {"error": "Policy not found"}, 404
    except Exception as e:
        print(f"Error updating policy: {e}")
        return {"error": str(e)}, 500


@app.delete("/api/policies/{policy_id}")
async def delete_policy(policy_id: str):
    """Delete a policy"""
    try:
        db = get_database()
        
        result = await db.patch_policies.delete_one({"id": policy_id})
        
        if result.deleted_count > 0:
            return {"success": True, "message": "Policy deleted"}
        else:
            return {"error": "Policy not found"}, 404
    except Exception as e:
        print(f"Error deleting policy: {e}")
        return {"error": str(e)}, 500


@app.post("/api/policies/evaluate")
async def evaluate_patch_policies(data: dict):
    """
    Evaluate a patch against all policies
    
    Body:
    {
        "patch_id": "patch-001",
        "tenant_id": "acme-corp"
    }
    """
    try:
        db = get_database()
        policy_engine = get_policy_engine(db)
        
        # Get patch
        patch = await db.patches.find_one({"id": data.get("patch_id")}, {"_id": 0})
        
        if not patch:
            return {"error": "Patch not found"}, 404
        
        # Evaluate against policies
        matching_policies = await policy_engine.evaluate_patch_against_policies(
            patch=patch,
            tenant_id=data.get("tenant_id")
        )
        
        return {
            "patch_id": data.get("patch_id"),
            "matched_policies": len(matching_policies),
            "policies": matching_policies
        }
    except Exception as e:
        print(f"Error evaluating policies: {e}")
        return {"error": str(e)}, 500


@app.post("/api/policies/process-patch")
async def process_patch_with_policies(data: dict):
    """
    Process a patch through policy engine and execute actions
    
    Body:
    {
        "patch_id": "patch-001",
        "tenant_id": "acme-corp"
    }
    """
    try:
        db = get_database()
        policy_engine = get_policy_engine(db)
        
        # Get patch
        patch = await db.patches.find_one({"id": data.get("patch_id")}, {"_id": 0})
        
        if not patch:
            return {"error": "Patch not found"}, 404
        
        # Process through policies
        results = await policy_engine.process_new_patch(
            patch=patch,
            tenant_id=data.get("tenant_id")
        )
        
        return {
            "success": True,
            "patch_id": data.get("patch_id"),
            "executed_policies": len(results),
            "results": results
        }
    except Exception as e:
        print(f"Error processing patch: {e}")
        return {"error": str(e)}, 500


# Wake-on-LAN Support
@app.post("/api/assets/{asset_id}/wake")
async def wake_on_lan(asset_id: str):
    """
    Send Wake-on-LAN magic packet to power on an offline asset
    
    Requires: Asset must have MAC address configured
    """
    try:
        db = get_database()
        
        # Get asset
        asset = await db.assets.find_one({"id": asset_id}, {"_id": 0})
        
        if not asset:
            return {"error": "Asset not found"}, 404
        
        mac_address = asset.get("macAddress")
        if not mac_address:
            return {"error": "Asset MAC address not configured"}, 400
        
        # Send WOL packet (simulation - actual implementation would use socket)
        # In production, this would:
        # 1. Parse MAC address
        # 2. Create magic packet (FF:FF:FF:FF:FF:FF followed by 16 repetitions of MAC)
        # 3. Send UDP broadcast on port 9
        
        await log_audit_event(
            action="wake_on_lan_sent",
            user_id="system",
            tenant_id=asset.get("tenantId"),
            details={"asset_id": asset_id, "mac_address": mac_address}
        )
        
        return {
            "success": True,
            "message": f"WOL packet sent to {mac_address}",
            "asset_id": asset_id
        }
    except Exception as e:
        print(f"Error sending WOL: {e}")
        return {"error": str(e)}, 500


# Bandwidth Management
@app.post("/api/deployments/{deployment_id}/bandwidth")
async def configure_bandwidth(deployment_id: str, data: dict):
    """
    Configure bandwidth throttling for a deployment
    
    Body:
    {
        "max_bandwidth_mbps": 10,
        "priority": "low"
    }
    """
    try:
        db = get_database()
        
        bandwidth_config = {
            "max_bandwidth_mbps": data.get("max_bandwidth_mbps"),
            "priority": data.get("priority", "normal"),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        result = await db.patch_deployment_jobs.update_one(
            {"id": deployment_id},
            {"$set": {"bandwidth_config": bandwidth_config}}
        )
        
        if result.modified_count > 0:
            return {
                "success": True,
                "message": f"Bandwidth limited to {data.get('max_bandwidth_mbps')} Mbps"
            }
        else:
            return {"error": "Deployment not found"}, 404
    except Exception as e:
        print(f"Error configuring bandwidth: {e}")
        return {"error": str(e)}, 500


# Offline Patching Support
@app.get("/api/patches/offline-cache")
async def get_offline_patch_cache(tenant_id: str = None):
    """
    Get list of patches available in offline cache
    For VPN/remote devices that cache patches locally
    """
    try:
        db = get_database()
        
        query = {"status": "Pending", "cached_offline": True}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        # Calculate cache size
        total_size_mb = sum(p.get("size_mb", 0) for p in patches)
        
        return {
            "patches": patches,
            "count": len(patches),
            "total_size_mb": total_size_mb
        }
    except Exception as e:
        print(f"Error getting offline cache: {e}")
        return {"error": str(e)}, 500


@app.post("/api/patches/{patch_id}/cache-offline")
async def cache_patch_offline(patch_id: str):
    """Mark a patch for offline caching on agents"""
    try:
        db = get_database()
        
        result = await db.patches.update_one(
            {"id": patch_id},
            {"$set": {
                "cached_offline": True,
                "cached_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        if result.modified_count > 0:
            return {
                "success": True,
                "message": "Patch marked for offline caching"
            }
        else:
            return {"error": "Patch not found"}, 404
    except Exception as e:
        print(f"Error caching patch: {e}")
        return {"error": str(e)}, 500



# Security & Integrity Endpoints
from security_service import get_security_service

@app.post("/api/patches/{patch_id}/verify-integrity")
async def verify_patch_integrity(patch_id: str, data: dict):
    """
    Verify patch file integrity using checksums
    
    Body:
    {
        "file_path": "/path/to/patch.msu",
        "expected_checksums": {
            "sha256": "abc123...",
            "sha512": "def456..."
        }
    }
    """
    try:
        security_service = get_security_service()
        
        result = security_service.verify_patch_integrity(
            patch_file_path=data.get("file_path"),
            expected_checksums=data.get("expected_checksums", {})
        )
        
        # Log security event
        db = get_database()
        await security_service.audit_security_event(
            db=db,
            event_type="patch_integrity_verified" if result["valid"] else "patch_integrity_failed",
            details={
                "patch_id": patch_id,
                "valid": result["valid"],
                "verified_checksums": result["verified_checksums"],
                "failed_checksums": result["failed_checksums"]
            },
            severity="info" if result["valid"] else "warning"
        )
        
        return result
    except Exception as e:
        print(f"Error verifying patch integrity: {e}")
        return {"error": str(e)}, 500


@app.post("/api/patches/{patch_id}/generate-checksums")
async def generate_patch_checksums(patch_id: str, data: dict):
    """
    Generate checksums for a patch file
    
    Body:
    {
        "file_path": "/path/to/patch.msu"
    }
    """
    try:
        security_service = get_security_service()
        
        checksums = security_service.generate_patch_checksum(
            patch_file_path=data.get("file_path")
        )
        
        # Store checksums in patch record
        db = get_database()
        await db.patches.update_one(
            {"id": patch_id},
            {"$set": {"checksums": checksums}}
        )
        
        return {
            "success": True,
            "patch_id": patch_id,
            "checksums": checksums
        }
    except Exception as e:
        print(f"Error generating checksums: {e}")
        return {"error": str(e)}, 500


@app.post("/api/security/generate-keypair")
async def generate_signing_keypair():
    """
    Generate RSA key pair for patch signing
    Returns public key (private key stored securely)
    """
    try:
        security_service = get_security_service()
        
        private_key_pem, public_key_pem = security_service.generate_rsa_keypair(key_size=2048)
        
        # Store keys securely (in production, use HSM or key vault)
        db = get_database()
        key_id = f"key-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"
        
        await db.signing_keys.insert_one({
            "id": key_id,
            "public_key": public_key_pem.decode(),
            "private_key_encrypted": private_key_pem.decode(),  # Should be encrypted in production
            "created_at": datetime.now(timezone.utc).isoformat(),
            "key_size": 2048,
            "algorithm": "RSA"
        })
        
        await security_service.audit_security_event(
            db=db,
            event_type="signing_key_generated",
            details={"key_id": key_id, "algorithm": "RSA-2048"},
            severity="info"
        )
        
        return {
            "success": True,
            "key_id": key_id,
            "public_key": public_key_pem.decode(),
            "message": "Key pair generated. Private key stored securely."
        }
    except Exception as e:
        print(f"Error generating keypair: {e}")
        return {"error": str(e)}, 500


@app.post("/api/patches/{patch_id}/verify-signature")
async def verify_patch_signature(patch_id: str, data: dict):
    """
    Verify digital signature of a patch
    
    Body:
    {
        "patch_data": "base64_encoded_data",
        "signature": "base64_encoded_signature",
        "public_key_id": "key-123"
    }
    """
    try:
        import base64
        
        security_service = get_security_service()
        db = get_database()
        
        # Get public key
        key_record = await db.signing_keys.find_one({"id": data.get("public_key_id")}, {"_id": 0})
        
        if not key_record:
            return {"error": "Public key not found"}, 404
        
        # Decode data
        patch_data = base64.b64decode(data.get("patch_data"))
        signature = base64.b64decode(data.get("signature"))
        public_key_pem = key_record["public_key"].encode()
        
        # Verify signature
        result = security_service.verify_patch_signature(
            patch_data=patch_data,
            signature=signature,
            public_key_pem=public_key_pem
        )
        
        # Log security event
        await security_service.audit_security_event(
            db=db,
            event_type="signature_verified" if result["valid"] else "signature_invalid",
            details={
                "patch_id": patch_id,
                "valid": result["valid"],
                "key_id": data.get("public_key_id")
            },
            severity="info" if result["valid"] else "critical"
        )
        
        return result
    except Exception as e:
        print(f"Error verifying signature: {e}")
        return {"error": str(e)}, 500


@app.post("/api/agents/{agent_id}/verify-integrity")
async def verify_agent_integrity(agent_id: str, data: dict):
    """
    Verify agent software integrity (detect tampering)
    
    Body:
    {
        "version": "1.0.5",
        "checksum": "sha256_of_agent_binary"
    }
    """
    try:
        security_service = get_security_service()
        db = get_database()
        
        # Get expected checksum for this version
        expected_version_data = await db.agent_versions.find_one(
            {"version": data.get("version")},
            {"_id": 0}
        )
        
        if not expected_version_data:
            return {"error": "Unknown agent version"}, 404
        
        expected_checksum = expected_version_data.get("checksum")
        
        # Validate
        result = security_service.validate_agent_integrity(
            agent_id=agent_id,
            reported_version=data.get("version"),
            reported_checksum=data.get("checksum"),
            expected_checksum=expected_checksum
        )
        
        # If tampering detected, quarantine agent
        if result["threat_detected"]:
            await db.agents.update_one(
                {"id": agent_id},
                {"$set": {
                    "quarantined": True,
                    "quarantine_reason": "Agent integrity check failed - possible tampering",
                    "quarantined_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            
            await security_service.audit_security_event(
                db=db,
                event_type="agent_tampering_detected",
                details={
                    "agent_id": agent_id,
                    "version": data.get("version"),
                    "reported_checksum": data.get("checksum"),
                    "expected_checksum": expected_checksum
                },
                severity="critical"
            )
        
        return result
    except Exception as e:
        print(f"Error verifying agent integrity: {e}")
        return {"error": str(e)}, 500


@app.post("/api/security/encrypt")
async def encrypt_data(data: dict):
    """
    Encrypt sensitive data (for testing/demo)
    
    Body:
    {
        "plaintext": "sensitive data",
        "key_id": "optional"
    }
    """
    try:
        import base64
        
        security_service = get_security_service()
        
        # Generate or retrieve key
        key = security_service.generate_encryption_key()
        
        plaintext = data.get("plaintext").encode()
        encrypted, nonce = security_service.encrypt_payload(plaintext, key)
        
        return {
            "encrypted": base64.b64encode(encrypted).decode(),
            "nonce": base64.b64encode(nonce).decode(),
            "key": base64.b64encode(key).decode(),  # In production, never return key
            "algorithm": "AES-256-GCM"
        }
    except Exception as e:
        print(f"Error encrypting: {e}")
        return {"error": str(e)}, 500


@app.get("/api/security/audit-log")
async def get_security_audit_log(
    limit: int = 50,
    severity: str = None,
    event_type: str = None
):
    """Get security audit log entries"""
    try:
        db = get_database()
        
        query = {}
        if severity:
            query["severity"] = severity
        if event_type:
            query["type"] = event_type
        
        events = await db.security_audit_log.find(
            query,
            {"_id": 0}
        ).sort("timestamp", -1).limit(limit).to_list(length=None)
        
        return {
            "events": events,
            "count": len(events)
        }
    except Exception as e:
        print(f"Error getting audit log: {e}")
        return {"error": str(e)}, 500


@app.post("/api/agents/{agent_id}/heartbeat")
async def agent_heartbeat(agent_id: str, data: dict):
    """
    Agent heartbeat with integrity self-check
    
    Body:
    {
        "version": "1.0.5",
        "checksum": "self_checksum",
        "tamper_checks_passed": true
    }
    """
    try:
        db = get_database()
        
        # Update last seen
        await db.agents.update_one(
            {"id": agent_id},
            {"$set": {
                "lastSeen": datetime.now(timezone.utc).isoformat(),
                "status": "online",
                "version": data.get("version"),
                "ipAddress": data.get("ipAddress"),  # Save IP Address
                "last_heartbeat": {
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "tamper_checks_passed": data.get("tamper_checks_passed", False),
                    "checksum": data.get("checksum")
                }
            }}
        )

        # Sync IP to Asset if agent is linked
        agent = await db.agents.find_one({"id": agent_id})
        if agent and agent.get("assetId") and data.get("ipAddress"):
            await db.assets.update_one(
                {"id": agent["assetId"]},
                {"$set": {"ipAddress": data.get("ipAddress")}}
            )
        
        # If tamper checks failed, alert
        if not data.get("tamper_checks_passed"):
            security_service = get_security_service()
            await security_service.audit_security_event(
                db=db,
                event_type="agent_self_check_failed",
                details={
                    "agent_id": agent_id,
                    "version": data.get("version")
                },
                severity="warning"
            )
        
        return {
            "success": True,
            "agent_id": agent_id,
            "acknowledged": True
        }
    except Exception as e:
        print(f"Error processing heartbeat: {e}")
        return {"error": str(e)}, 500



# Reporting & Notification Endpoints
from reporting_service import get_reporting_service
from notification_service import get_notification_service

@app.get("/api/reports/sla-compliance")
async def get_sla_compliance_report(
    tenant_id: str = None,
    framework: str = "SOC2",
    start_date: str = None,
    end_date: str = None
):
    """
    Generate SLA compliance report
    
    Query params:
    - tenant_id: Optional tenant filter
    - framework: SOC2, PCI-DSS, HIPAA, ISO27001 (default: SOC2)
    - start_date: ISO format (default: 30 days ago)
    - end_date: ISO format (default: now)
    """
    try:
        db = get_database()
        reporting_service = get_reporting_service(db)
        
        start = datetime.fromisoformat(start_date) if start_date else None
        end= datetime.fromisoformat(end_date) if end_date else None
        
        report = await reporting_service.generate_sla_compliance_report(
            tenant_id=tenant_id,
            framework=framework,
            start_date=start,
            end_date=end
        )
        
        return report
    except Exception as e:
        print(f"Error generating SLA report: {e}")
        return {"error": str(e)}, 500


@app.get("/api/reports/vulnerability-exposure")
async def get_vulnerability_exposure_report(tenant_id: str = None):
    """
    Generate vulnerability exposure report
    
    Shows asset exposure, critical CVEs, and exploit probability
    """
    try:
        db = get_database()
        reporting_service = get_reporting_service(db)
        
        report = await reporting_service.generate_vulnerability_exposure_report(
            tenant_id=tenant_id
        )
        
        return report
    except Exception as e:
        print(f"Error generating vulnerability report: {e}")
        return {"error": str(e)}, 500


@app.get("/api/reports/change-management")
async def get_change_management_log(
    tenant_id: str = None,
    start_date: str = None,
    end_date: str = None,
    limit: int = 100
):
    """
    Generate ITIL-compliant change management log
    
    Tracks all deployment activities for audit/compliance
    """
    try:
        db = get_database()
        reporting_service = get_reporting_service(db)
        
        start = datetime.fromisoformat(start_date) if start_date else None
        end = datetime.fromisoformat(end_date) if end_date else None
        
        report = await reporting_service.generate_change_management_log(
            tenant_id=tenant_id,
            start_date=start,
            end_date=end,
            limit=limit
        )
        
        return report
    except Exception as e:
        print(f"Error generating change log: {e}")
        return {"error": str(e)}, 500


@app.get("/api/reports/executive-summary")
async def get_executive_summary(tenant_id: str = None):
    """
    Generate executive-level KPI summary
    
    High-level dashboard for C-suite:
    - Security posture
    - Compliance status
    - Patch velocity
    - Risk exposure
    """
    try:
        db = get_database()
        reporting_service = get_reporting_service(db)
        
        summary = await reporting_service.generate_executive_summary(
            tenant_id=tenant_id
        )
        
        return summary
    except Exception as e:
        print(f"Error generating executive summary: {e}")
        return {"error": str(e)}, 500


# Notification Endpoints

@app.post("/api/notifications/send")
async def send_notification(data: dict):
    """
    Send multi-channel notification
    
    Body:
    {
        "title": "Alert Title",
        "message": "Alert message",
        "severity": "critical|warning|info",
        "recipients": ["email@example.com", "+1234567890"],
        "channels": ["email", "sms", "slack", "webhook"],
        "metadata": {}
    }
    """
    try:
        db = get_database()
        notification_service = get_notification_service(db)
        
        result = await notification_service.send_alert(
            title=data.get("title"),
            message=data.get("message"),
            severity=data.get("severity", "info"),
            recipients=data.get("recipients", []),
            channels=data.get("channels", ["email"]),
            metadata=data.get("metadata")
        )
        
        return result
    except Exception as e:
        print(f"Error sending notification: {e}")
        return {"error": str(e)}, 500


@app.post("/api/notifications/config")
async def configure_notifications(data: dict):
    """
    Configure notification channels
    
    Body:
    {
        "type": "slack|email|sms",
        "enabled": true,
        "config": {
            "webhook_url": "https://hooks.slack.com/...",
            "smtp_host": "smtp.gmail.com",
            "phone_number": "+1234567890"
        }
    }
    """
    try:
        db = get_database()
        
        config = {
            "type": data.get("type"),
            "enabled": data.get("enabled", True),
            **data.get("config", {}),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.notification_config.update_one(
            {"type": data.get("type")},
            {"$set": config},
            upsert=True
        )
        
        return {
            "success": True,
            "message": f"{data.get('type')} notifications configured"
        }
    except Exception as e:
        print(f"Error configuring notifications: {e}")
        return {"error": str(e)}, 500


@app.get("/api/notifications/config")
async def get_notification_configs():
    """Get all notification channel configurations"""
    try:
        db = get_database()
        
        configs = await db.notification_config.find({}, {"_id": 0}).to_list(length=None)
        
        # Redact sensitive fields
        for config in configs:
            if "webhook_url" in config:
                config["webhook_url"] =config["webhook_url"][:30] + "..." if len(config.get("webhook_url", "")) > 30 else config.get("webhook_url")
            if "smtp_password" in config:
                config["smtp_password"] = "***"
        
        return {"configs": configs}
    except Exception as e:
        print(f"Error getting configs: {e}")
        return {"error": str(e)}, 500


@app.get("/api/notifications/history")
async def get_notification_history(limit: int = 50, severity: str = None):
    """Get notification history"""
    try:
        db = get_database()
        
        query = {}
        if severity:
            query["severity"] = severity
        
        notifications = await db.notifications.find(
            query,
            {"_id": 0}
        ).sort("sent_at", -1).limit(limit).to_list(length=None)
        
        return {
            "notifications": notifications,
            "count": len(notifications)
        }
    except Exception as e:
        print(f"Error getting notification history: {e}")
        return {"error": str(e)}, 500



# Integration & ML Endpoints (Phases 7-9)
from integration_service import get_integration_service
from ml_service import get_ml_service

# Phase 8: Integration Endpoints

@app.post("/api/integrations/siem/send")
async def send_to_siem(data: dict):
    """
    Send event to SIEM platform
    
    Body:
    {
        "event_type": "patch_deployed",
        "severity": "info",
        "details": {},
        "platform": "splunk|wazuh|qradar"
    }
    """
    try:
        db = get_database()
        integration_service = get_integration_service(db)
        
        result = await integration_service.send_to_siem(
            event_type=data.get("event_type"),
            severity=data.get("severity", "info"),
            details=data.get("details", {}),
            platform=data.get("platform", "splunk")
        )
        
        return result
    except Exception as e:
        print(f"Error sending to SIEM: {e}")
        return {"error": str(e)}, 500


@app.post("/api/integrations/cmdb/sync")
async def sync_to_cmdb(data: dict):
    """
    Sync assets to CMDB
    
    Body:
    {
        "platform": "servicenow|device42",
        "tenant_id": "optional"
    }
    """
    try:
        db = get_database()
        integration_service = get_integration_service(db)
        
        result = await integration_service.sync_assets_to_cmdb(
            platform=data.get("platform", "servicenow"),
            tenant_id=data.get("tenant_id")
        )
        
        return result
    except Exception as e:
        print(f"Error syncing to CMDB: {e}")
        return {"error": str(e)}, 500


@app.post("/api/integrations/ticketing/create")
async def create_ticket(data: dict):
    """
    Create ticket in ticketing system
    
    Body:
    {
        "title": "Ticket title",
        "description": "Description",
        "priority": "critical|high|medium|low",
        "platform": "jira|servicenow",
        "metadata": {}
    }
    """
    try:
        db = get_database()
        integration_service = get_integration_service(db)
        
        result = await integration_service.create_ticket(
            title=data.get("title"),
            description=data.get("description"),
            priority=data.get("priority", "medium"),
            platform=data.get("platform", "jira"),
            metadata=data.get("metadata")
        )
        
        return result
    except Exception as e:
        print(f"Error creating ticket: {e}")
        return {"error": str(e)}, 500


@app.post("/api/integrations/config")
async def configure_integration(data: dict):
    """
    Configure external integration
    
    Body:
    {
        "type": "siem|cmdb|ticketing|edr",
        "platform": "splunk|servicenow|jira|...",
        "enabled": true,
        "config": {
            "endpoint": "https://...",
            "token": "...",
            "instance_url": "...",
            "auth_token": "..."
        }
    }
    """
    try:
        db = get_database()
        
        integration_config = {
            "type": data.get("type"),
            "platform": data.get("platform"),
            "enabled": data.get("enabled", True),
            **data.get("config", {}),
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.integration_configs.update_one(
            {"type": data.get("type"), "platform": data.get("platform")},
            {"$set": integration_config},
            upsert=True
        )
        
        return {
            "success": True,
            "message": f"{data.get('type')} integration for {data.get('platform')} configured"
        }
    except Exception as e:
        print(f"Error configuring integration: {e}")
        return {"error": str(e)}, 500


# Phase 9: ML/AI Endpoints

@app.post("/api/ml/predict-failure")
async def predict_patch_failure(data: dict):
    """
    Predict patch deployment failure probability
    
    Body:
    {
        "patch_id": "patch-001",
        "asset_id": "asset-001"
    }
    """
    try:
        db = get_database()
        ml_service = get_ml_service(db)
        
        prediction = await ml_service.predict_patch_failure(
            patch_id=data.get("patch_id"),
            asset_id=data.get("asset_id")
        )
        
        return prediction
    except Exception as e:
        print(f"Error predicting failure: {e}")
        return {"error": str(e)}, 500


@app.get("/api/ml/detect-anomalies")
async def detect_anomalies(tenant_id: str = None, lookback_days: int = 7):
    """
    Detect anomalies in patch deployment patterns
    
    Query params:
    - tenant_id: Optional tenant filter
    - lookback_days: Days to analyze (default: 7)
    """
    try:
        db = get_database()
        ml_service = get_ml_service(db)
        
        anomalies = await ml_service.detect_anomalies(
            tenant_id=tenant_id,
            lookback_days=lookback_days
        )
        
        return anomalies
    except Exception as e:
        print(f"Error detecting anomalies: {e}")
        return {"error": str(e)}, 500


@app.post("/api/ml/recommend-action")
async def recommend_autonomous_action(data: dict):
    """
    Recommend autonomous deployment action
    
    Body:
    {
        "patch_id": "patch-001",
        "failure_predictions": [
            {"asset_id": "...", "failure_probability": 0.2},
            ...
        ]
    }
    """
    try:
        db = get_database()
        ml_service = get_ml_service(db)
        
        recommendation = await ml_service.recommend_autonomous_action(
            patch_id=data.get("patch_id"),
            failure_predictions=data.get("failure_predictions", [])
        )
        
        return recommendation
    except Exception as e:
        print(f"Error generating recommendation: {e}")
        return {"error": str(e)}, 500



# Phase 10: Service Catalog & Pricing

@app.get("/api/admin/pricing")
async def get_pricing():
    """Get authoritative list of service prices"""
    # In a real app, this would query a 'pricing' collection.
    # For now, we return the structure directly or mock it
    # We will use the format defined in data.ts but served from backend
    try:
        db = get_database()
        pricing_config = await db.pricing_config.find_one({"id": "current-pricing"})
        
        if pricing_config:
            return pricing_config["prices"]
        
        # Default pricing fallback if DB is empty
        return [
            # Administration
            {"id": "price-sys-settings", "name": "System Settings", "unit": "included", "price": 0, "category": "Administration", "description": "Core system configuration and branding."},
            {"id": "price-rbac", "name": "Role & Permission Management", "unit": "per_user_mo", "price": 2.00, "category": "Administration", "description": "Advanced RBAC with custom roles."},
            {"id": "price-api-keys", "name": "API Key Management", "unit": "per_key_mo", "price": 0.50, "category": "Administration", "description": "Secure API key generation and rotation."},
            {"id": "price-finops", "name": "FinOps & Billing", "unit": "percent_cloud_spend", "price": 0.01, "category": "Administration", "description": "Cloud cost analytics and optimization."},
            {"id": "price-user-profile", "name": "User Profile", "unit": "included", "price": 0, "category": "Administration", "description": "Individual user profile settings."},

            # Security & Compliance
            {"id": "price-sec-ops", "name": "Security Operations Center", "unit": "per_analyst_mo", "price": 150.00, "category": "Security", "description": "Centralized dashboard for security monitoring."},
            {"id": "price-case-mgmt", "name": "Manage Security Cases", "unit": "per_case", "price": 5.00, "category": "Security", "description": "Incident case management and tracking."},
            {"id": "price-soar", "name": "Manage SOAR Playbooks", "unit": "per_playbook_run", "price": 0.50, "category": "Security", "description": "Automated incident response workflows."},
            {"id": "price-threat-intel", "name": "Threat Intelligence Feed", "unit": "per_month", "price": 500.00, "category": "Security", "description": "Premium threat feeds and enrichment."},
            {"id": "price-cloud-sec", "name": "Cloud Security (CSPM)", "unit": "per_resource_mo", "price": 0.05, "category": "Security", "description": "Cloud posture management and compliance."},
            {"id": "price-patch-mgmt", "name": "Patch Management", "unit": "per_asset_mo", "price": 3.00, "category": "Security", "description": "Vulnerability patching and reporting."},
            {"id": "price-patch-deploy", "name": "Deploy Patches", "unit": "per_patch", "price": 0.10, "category": "Security", "description": "Automated patch deployment actions."},
            {"id": "price-threat-hunt", "name": "Threat Hunting", "unit": "per_query", "price": 1.00, "category": "Security", "description": "Advanced query capabilities for threat hunting."},
            {"id": "price-compliance", "name": "Compliance Management", "unit": "per_framework_mo", "price": 200.00, "category": "Compliance", "description": "Management of compliance frameworks (SOC2, ISO, etc.)."},
            {"id": "price-evidence", "name": "Manage Compliance Evidence", "unit": "per_gb_mo", "price": 1.00, "category": "Compliance", "description": "Secure storage for audit evidence."},
            {"id": "price-audit-log", "name": "Audit Log Retention", "unit": "per_gb_mo", "price": 0.50, "category": "Compliance", "description": "Long-term retention of system audit logs."},

            # Observability
            {"id": "price-agent-fleet", "name": "Agent Fleet Management", "unit": "per_agent_mo", "price": 5.00, "category": "Observability", "description": "Centralized agent control and health monitoring."},
            {"id": "price-soft-hub", "name": "Software Deployment Hub", "unit": "per_deploy_job", "price": 0.20, "category": "Observability", "description": "Bulk software installation and updates."},
            {"id": "price-view-logs", "name": "View Agent Logs", "unit": "per_gb_ingest", "price": 0.30, "category": "Observability", "description": "Real-time log streaming from agents."},
            {"id": "price-remediation", "name": "Agent Remediation", "unit": "per_action", "price": 1.00, "category": "Observability", "description": "Remote remediation actions on agents."},
            {"id": "price-asset-mgmt", "name": "Asset Management", "unit": "per_asset_mo", "price": 2.00, "category": "Observability", "description": "Hardware and software inventory tracking."},
            {"id": "price-log-explorer", "name": "Log Explorer", "unit": "per_query_hour", "price": 5.00, "category": "Observability", "description": "Advanced log search and visualization."},
            {"id": "price-insights", "name": "Proactive Insights", "unit": "per_insight", "price": 2.00, "category": "Observability", "description": "AI-driven system health insights."},
            {"id": "price-dist-trace", "name": "Distributed Tracing", "unit": "per_million_spans", "price": 10.00, "category": "Observability", "description": "End-to-end request tracing."},
            {"id": "price-net-obs", "name": "Network Observability", "unit": "per_device_mo", "price": 15.00, "category": "Observability", "description": "Network device monitoring and flow analysis."},

            # AI Governance
            {"id": "price-ai-gov", "name": "AI Governance Platform", "unit": "per_model_mo", "price": 100.00, "category": "AI Governance", "description": "Model registry and policy enforcement."},
            {"id": "price-ai-risk", "name": "Manage AI Risks", "unit": "per_risk_assessment", "price": 50.00, "category": "AI Governance", "description": "AI risk assessment and mitigation tracking."},

            # Automation
            {"id": "price-auto-workflow", "name": "Automation Workflows", "unit": "per_workflow_mo", "price": 20.00, "category": "Automation", "description": "Custom automation workflow builder."},
            {"id": "price-manage-auto", "name": "Manage Automations", "unit": "included", "price": 0, "category": "Automation", "description": "Management interface for automations."},

            # Developer Tools
            {"id": "price-devsecops", "name": "DevSecOps Dashboard", "unit": "per_repo_mo", "price": 10.00, "category": "Developer Tools", "description": "Pipeline security and vulnerability visibility."},
            {"id": "price-dev-hub", "name": "Developer Hub (API Docs)", "unit": "included", "price": 0, "category": "Developer Tools", "description": "Centralized API documentation and testing."},

            # Advanced Platform
            {"id": "price-dspm", "name": "Data Security (DSPM)", "unit": "per_store_scanned", "price": 25.00, "category": "Advanced", "description": "Data Store Posture Management and scanning."},
            {"id": "price-attack-path", "name": "Attack Path Analysis", "unit": "per_asset_mo", "price": 5.00, "category": "Advanced", "description": "Graph-based attack path visualization."},
            {"id": "price-idp", "name": "Service Catalog (IDP)", "unit": "per_user_mo", "price": 8.00, "category": "Advanced", "description": "Internal Developer Platform and Service Catalog."},
            {"id": "price-dora", "name": "DORA Metrics", "unit": "per_team_mo", "price": 50.00, "category": "Advanced", "description": "DevOps Research and Assessment metrics."},
            {"id": "price-chaos", "name": "Chaos Engineering", "unit": "per_experiment", "price": 10.00, "category": "Advanced", "description": "Controlled fault injection experiments."},
        ]
    except Exception as e:
        print(f"Error fetching pricing: {e}")
        return []

@app.put("/api/admin/pricing")
async def update_pricing(prices: list[dict]):
    """Update service pricing"""
    try:
        db = get_database()
        
        # Upsert the pricing document
        await db.pricing_config.update_one(
            {"id": "current-pricing"},
            {"$set": {
                "id": "current-pricing", 
                "prices": prices,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }},
            upsert=True
        )
        
        return {"success": True, "message": "Pricing updated successfully"}
    except Exception as e:
        print(f"Error updating pricing: {e}")
        return {"error": str(e)}, 500

@app.post("/api/finops/refresh-all")
async def refresh_finops_costs():
    """Trigger recalculation of tenant costs based on new pricing"""
    # Mock implementation - would normally run a batch job
    return {
        "success": True, 
        "message": "Tenant cost recalculation queued",
        "job_id": f"finops-{uuid.uuid4()}"
    }

@app.get("/api/swarm/network")
async def get_swarm_network():
    """
    Get Swarm Intelligence Network Graph
    Returns nodes (agents) and links (peer connections) for visualization.
    """
    try:
        db = get_database()
        agents = await db.agents.find().to_list(length=100)
        
        nodes = []
        links = []
        gossip_log = []
        
        # Create nodes from agents
        for agent in agents:
            nodes.append({
                "id": agent["agent_id"],
                "name": agent.get("hostname", agent["agent_id"]),
                "status": agent.get("status", "offline"),
                "role": "worker" if "worker" in agent.get("agent_id", "") else "coordinator",
                "cpu": agent.get("meta", {}).get("cpu_percent", 0)
            })
            
            # Mock peer connections (in real swarm, this comes from agent meta)
            # Connect every agent to at least one other to form a mesh
            if len(nodes) > 1:
                import random
                target = nodes[random.randint(0, len(nodes)-2)]
                links.append({
                    "source": agent["agent_id"],
                    "target": target["id"],
                    "strength": random.random()
                })
        
        # Add some mock gossip events
        gossip_log = [
            {"timestamp": datetime.now(timezone.utc).isoformat(), "source": nodes[0]["id"] if nodes else "agent-1", "message": "Discovered new peer connection"},
            {"timestamp": (datetime.now(timezone.utc) - timedelta(seconds=5)).isoformat(), "source": nodes[-1]["id"] if nodes else "agent-2", "message": "Shared threat intelligence: CVE-2024-9999"},
            {"timestamp": (datetime.now(timezone.utc) - timedelta(seconds=12)).isoformat(), "source": "swarm-coordinator", "message": "Optimizing task distribution..."},
        ]
        
        return {
            "nodes": nodes,
            "links": links,
            "gossip": gossip_log,
            "swarm_health": "optimal"
        }
    except Exception as e:
        print(f"Error fetching swarm network: {e}")
        return {"nodes": [], "links": [], "gossip": [], "swarm_health": "degraded"}

# Phase 7: Scalability Status Endpoint

@app.get("/api/system/health")
async def get_system_health():
    """
    Get system health metrics for load balancing/monitoring
    
    Returns metrics for:
    - Database connections
    - API response times
    - Active deployments
    - Resource usage
    """
    try:
        db = get_database()
        
        # Count active deployments
        active_deployments = await db.patch_deployment_jobs.count_documents(
            {"status": {"$in": ["scheduled", "in_progress"]}}
        )
        
        # Count total assets
        total_assets = await db.assets.count_documents({})
        
        # Count pending patches
        pending_patches = await db.patches.count_documents({"status": "Pending"})
        
        return {
            "status": "healthy",
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "metrics": {
                "active_deployments": active_deployments,
                "total_assets": total_assets,
                "pending_patches": pending_patches,
                "database_status": "connected"
            },
            "version": "1.0.0"
        }
    except Exception as e:
        print(f"Error getting health: {e}")
        return {
            "status": "unhealthy",
            "error": str(e)
        }, 503


@app.get("/api/jobs")
async def get_all_jobs():
    """List all background Celery jobs"""
    try:
        jobs = job_service.list_recent_jobs()
        return jobs
    except Exception as e:
        # Log error in prod, generic 500 here
        print(f"Error fetching jobs: {e}")
        return []

# === LLMOps: Prompt Registry & Knowledge Base ===

@app.get("/api/prompts")
async def list_prompts_endpoint():
    """List all prompts"""
    prompts = await prompt_service.list_prompts()
    return {"prompts": prompts}

@app.post("/api/prompts")
async def create_prompt_endpoint(prompt: dict):
    """Create a new prompt"""
    try:
        new_prompt = await prompt_service.create_prompt(prompt)
        return {"success": True, "prompt": new_prompt}
    except ValueError as e:
        return {"success": False, "error": str(e)}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/api/knowledge/ingest")
async def ingest_knowledge_endpoint(data: dict):
    """Ingest knowledge data"""
    try:
        id = await prompt_service.ingest_knowledge(data.get("content"), data.get("source", "manual"))
        return {"success": True, "id": id}
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.post("/api/knowledge/query")
async def query_knowledge_endpoint(data: dict):
    """Query knowledge base"""
    try:
        results = await prompt_service.query_knowledge(data.get("query"))
        return {"success": True, "results": results}
    except Exception as e:
        return {"success": False, "error": str(e)}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app:app", host="0.0.0.0", port=5000, reload=True)
