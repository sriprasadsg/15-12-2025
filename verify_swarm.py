
import requests
import sys

def verify_swarm():
    try:
        response = requests.get("http://localhost:5000/api/swarm/network")
        data = response.json()
        
        required_keys = ["nodes", "links", "gossip", "swarm_health"]
        missing = [k for k in required_keys if k not in data]
        
        if missing:
            print(f"FAILED: Missing keys {missing}")
            print(f"ACTUAL JSON: {data}")
            sys.exit(1)
            
        print(f"SUCCESS: Swarm Network API returned {len(data['nodes'])} nodes, {len(data['links'])} links.")
        print(f"Health: {data['swarm_health']}")
    except Exception as e:
        print(f"ERROR: {e}")
        sys.exit(1)

if __name__ == "__main__":
    verify_swarm()
