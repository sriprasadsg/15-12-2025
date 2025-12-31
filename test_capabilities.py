
import requests
import uuid
import json

BASE_URL = "http://localhost:5000"

def test_capability_persistence():
    # 1. Register a dummy tenant/agent or use existing if known.
    # We will try to update an existing agent if we can find one, or just hit the heartbeat endpoint directly with a new ID.
    
    agent_id = f"test-agent-{uuid.uuid4().hex[:6]}"
    tenant_id = "test-tenant-123"
    
    print(f"Testing with Agent ID: {agent_id}")
    
    # 2. Send Heartbeat with Capabilities
    heartbeat_payload = {
        "hostname": "test-host",
        "tenantId": tenant_id,
        "status": "Online",
        "platform": "Linux",
        "version": "1.0.0",
        "ipAddress": "192.168.1.1",
        "meta": {
            "capabilities": [
                "metrics_collection", 
                "vulnerability_scanning",
                "custom_feature_x"
            ]
        }
    }
    
    hb_url = f"{BASE_URL}/api/agents/{agent_id}/heartbeat"
    print(f"Sending heartbeat to {hb_url}...")
    try:
        resp = requests.post(hb_url, json=heartbeat_payload)
        print(f"Heartbeat Status: {resp.status_code}")
        print(f"Heartbeat Response: {resp.text}")
    except Exception as e:
        print(f"Heartbeat failed: {e}")
        return

    # 3. Fetch Agent from API to check capabilities
    # We need to simulate being a user to list agents?
    # Or just check the DB directly if we could? 
    # But checking API is better to verify end-to-end for frontend.
    # To call /api/agents, we need auth.
    # I'll try to use the bypass login flow to get a token first.
    
    # Login to get token
    login_payload = {
        "email": "bypass@omni.ai",
        "password": "password123"
    }
    try:
        auth_resp = requests.post(f"{BASE_URL}/api/auth/login", json=login_payload)
        if auth_resp.status_code != 200:
            print("Failed to login to verify results via API.")
            return
        
        token = auth_resp.json().get("access_token")
        headers = {"Authorization": f"Bearer {token}"}
        
        # Fetch agent list (assuming our test agent appears or we search for it)
        # Note: Regular user only determines tenant query.
        # If 'bypass@omni.ai' is in 'tenant_c351aea2a1bd', it won't see 'test-tenant-123'.
        # So I must use the SAME tenant ID as the user.
        user_tenant = auth_resp.json().get("user", {}).get("tenantId")
        print(f"User Tenant: {user_tenant}")
        
        # Re-send heartbeat with CORRECT tenant
        heartbeat_payload["tenantId"] = user_tenant
        requests.post(hb_url, json=heartbeat_payload)
        
        # Now fetch agents
        list_url = f"{BASE_URL}/api/agents"
        list_resp = requests.get(list_url, headers=headers)
        
        if list_resp.status_code == 200:
            agents = list_resp.json().get("items", [])
            target_agent = next((a for a in agents if a["id"] == agent_id), None)
            
            if target_agent:
                print("Found Agent in API.")
                caps = target_agent.get("capabilities")
                print(f"Agent Capabilities: {caps}")
                
                if caps and "custom_feature_x" in caps:
                    print("SUCCESS: Capabilities are persisting and served.")
                else:
                    print("FAILURE: Capabilities missing or incorrect.")
            else:
                print("Agent not found in list (might be pagination or tenant mismatch).")
        else:
            print(f"Failed to list agents: {list_resp.status_code}")

    except Exception as e:
        print(f"Verification failed: {e}")

if __name__ == "__main__":
    test_capability_persistence()
