import requests
import time
import sys
import json

BASE_URL = "http://localhost:5000/api"
USERNAME = "super@omni.ai"
PASSWORD = "password123"

def login():
    print("[1] Logging in...")
    try:
        response = requests.post(f"{BASE_URL}/auth/login", json={
            "email": USERNAME,
            "password": PASSWORD
        }, timeout=5)
        response.raise_for_status()
        token = response.json()["access_token"]
        print(f"Logged in successfully.")
        return token
    except Exception as e:
        print(f"Login failed: {e}")
        sys.exit(1)

def trigger_scan(token):
    print("\n[2] Triggering Network Scan (Full Subnet)...")
    headers = {"Authorization": f"Bearer {token}"}
    try:
        start_time = time.time()
        response = requests.post(f"{BASE_URL}/network-devices/scan", headers=headers, timeout=30)
        duration = time.time() - start_time
        
        if response.status_code == 200:
            print(f"Scan completed in {duration:.2f} seconds.")
            results = response.json()
            print(f"Server returned {len(results)} devices immediately.")
            return True
        else:
            print(f"Scan failed: {response.status_code} - {response.text}")
            return False
    except Exception as e:
        print(f"Error triggering scan: {e}")
        return False

def get_devices(token):
    print("\n[3] Fetching Device Inventory...")
    headers = {"Authorization": f"Bearer {token}"}
    try:
        response = requests.get(f"{BASE_URL}/network-devices", headers=headers, timeout=10)
        if response.status_code == 200:
            devices = response.json()
            print(f"Found {len(devices)} total devices in database:")
            print("-" * 60)
            print(f"{'IP Address':<18} | {'Hostname':<20} | {'Status':<8}")
            print("-" * 60)
            for d in devices:
                print(f"{d.get('ipAddress', 'N/A'):<18} | {d.get('hostname', 'Unknown')[:20]:<20} | {d.get('status', 'Unknown'):<8}")
            print("-" * 60)
            
            # Check for realistic local IPs
            local_devices = [d for d in devices if d.get('ipAddress', '').startswith('192.168.') or d.get('ipAddress', '').startswith('10.')]
            if local_devices:
                print(f"\nSUCCESS: Detected {len(local_devices)} local LAN devices.")
            else:
                print("\nWARNING: No local LAN devices detected (only loopback?).")
                
            return True
        else:
            print(f"Failed to fetch devices: {response.status_code}")
            return False
    except Exception as e:
        print(f"Error fetching devices: {e}")
        return False

if __name__ == "__main__":
    token = login()
    if trigger_scan(token):
        get_devices(token)
    else:
        print("Scan step failed.")
