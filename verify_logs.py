import requests
import json

BASE_URL = "http://localhost:8000"

def verify_logs():
    print(f"Testing {BASE_URL}/api/logs...")
    try:
        response = requests.get(f"{BASE_URL}/api/logs")
        if response.status_code != 200:
            print(f"FAILED: Status code {response.status_code}")
            print(response.text)
            return

        logs = response.json()
        print(f"Success: Retrieved {len(logs)} logs.")
        
        if len(logs) <= 3:
            print("WARNING: Log count is small, might still be using static data or generation failed.")
        else:
            print("pASSED: Log count > 3, indicating dynamic generation.")

        # Check structure of a sample log
        if logs:
            sample = logs[0]
            print("\nSample Log Entry:")
            print(json.dumps(sample, indent=2))
            
            required_fields = ["id", "timestamp", "severity", "message", "service"]
            missing = [f for f in required_fields if f not in sample]
            if missing:
                print(f"FAILED: Missing fields in log entry: {missing}")
            else:
                print("PASSED: Log entry structure looks correct.")

    except Exception as e:
        print(f"FAILED: Exception occurred: {e}")

if __name__ == "__main__":
    verify_logs()
