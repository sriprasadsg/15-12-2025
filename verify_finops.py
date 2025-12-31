import requests
import time

BASE_URL = "http://localhost:5000"
TENANT_ID = "platform-admin"

def verify_finops():
    print("Verifying FinOps Recalculation...")
    
    try:
        # Login
        print("Logging in...")
        resp = requests.post(f"{BASE_URL}/api/auth/login", json={"email": "super@omni.ai", "password": "password123"})
        if resp.status_code == 200:
            token = resp.json()['access_token']
            headers = {"Authorization": f"Bearer {token}"}
            
            # Trigger Recalculation
            print(f"Triggering recalculation for {TENANT_ID}...")
            resp = requests.post(f"{BASE_URL}/api/finops/recalculate/{TENANT_ID}", headers=headers)
            
            if resp.status_code == 200:
                data = resp.json()
                print(f"✅ Recalculation successful!")
                print(f"Current Month Cost: ${data.get('currentMonthCost')}")
                print(f"Forecasted Cost: ${data.get('forecastedCost')}")
                print(f"Breakdown: {data.get('costBreakdown')}")
            else:
                print(f"❌ Recalculation failed: {resp.status_code} {resp.text}")
        else:
            print(f"❌ Login failed: {resp.status_code} {resp.text}")
            
    except Exception as e:
        print(f"❌ Error: {e}")

if __name__ == "__main__":
    verify_finops()
