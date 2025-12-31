
import requests
import json

BASE_URL = "http://localhost:5000"
TOKEN_FILE = "token.txt"

def verify_compliance():
    try:
        with open(TOKEN_FILE, "r") as f:
            token = f.read().strip()
    except FileNotFoundError:
        print("Error: token.txt not found.")
        return

    headers = {"Authorization": f"Bearer {token}"}
    
    print("Fetching agent details...")
    resp = requests.get(f"{BASE_URL}/api/agents", headers=headers)
    if resp.status_code != 200:
        print(f"Error: {resp.status_code}")
        return

    agents = resp.json()
    items = agents.get("items", agents) if isinstance(agents, dict) else agents
    
    if not items:
        print("No agents found.")
        return

    agent = items[0]
    print(f"Agent: {agent['hostname']}")
    
    # Check for compliance data in 'meta'
    meta = agent.get("meta", {})
    comp_data = meta.get("compliance_enforcement", {})
    
    print("\nCompliance Data Found:")
    print(json.dumps(comp_data, indent=2))
    
    checks = comp_data.get("compliance_checks", [])
    if checks:
        print(f"\nSUCCESS: Found {len(checks)} compliance checks.")
        for c in checks:
            print(f"- [{c.get('status')}] {c.get('check')}")
    else:
        print("\nWARNING: No compliance checks found yet. (Has the agent run a collection cycle?)")

if __name__ == "__main__":
    verify_compliance()
