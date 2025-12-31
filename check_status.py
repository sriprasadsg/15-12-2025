import requests
import json

# Check tenants
print("=== TENANTS ===")
response = requests.get("http://localhost:8000/api/tenants")
tenants = response.json()
for tenant in tenants:
    print(f"ID: {tenant['id']}, Name: {tenant['name']}, Tier: {tenant.get('subscriptionTier', 'N/A')}")

print("\n=== AGENTS ===")
# Check agents
response = requests.get("http://localhost:8000/api/agents")
agents = response.json()
for agent in agents:
    print(f"ID: {agent['id']}, Hostname: {agent['hostname']}, Tenant: {agent.get('tenantId', 'N/A')}, Status: {agent.get('status', 'N/A')}")

print("\n=== ASSETS (EILT) ===")
# Check assets with EILT
response = requests.get("http://localhost:8000/api/assets")
assets = response.json()
for asset in assets:
    if 'EILT' in asset.get('hostname', ''):
        software_count = len(asset.get('installedSoftware', []))
        print(f"ID: {asset['id']}, Hostname: {asset['hostname']}, Tenant: {asset.get('tenantId', 'N/A')}, Software: {software_count} packages")
