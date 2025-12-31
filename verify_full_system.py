
import requests
import json
import sys
import time

BASE_URL = "http://localhost:5000/api"

def log(msg, status="INFO"):
    print(f"[{status}] {msg}")

def check_endpoint(name, url_suffix):
    try:
        url = f"{BASE_URL}{url_suffix}"
        start = time.time()
        response = requests.get(url)
        duration = (time.time() - start) * 1000
        
        if response.status_code == 200:
            try:
                data = response.json()
                count = len(data) if isinstance(data, list) else len(data.keys())
                log(f"{name}: SUCCESS ({duration:.0f}ms) - Items: {count}", "PASS")
                return True
            except json.JSONDecodeError:
                log(f"{name}: FAILED (Invalid JSON)", "FAIL")
                return False
        else:
            log(f"{name}: FAILED (Status {response.status_code}) - {url}", "FAIL")
            # print(response.text[:200])
            return False
    except Exception as e:
        log(f"{name}: FAILED (Exception: {str(e)})", "FAIL")
        return False

def verify_system():
    log("Starting Full System Verification (Backend Endpoints)...", "INIT")
    
    results = []
    
    # 1. Swarm Intelligence (New Feature)
    results.append(check_endpoint("Swarm Network", "/swarm/network"))
    
    # 2. Administration & Pricing
    results.append(check_endpoint("Service Pricing", "/admin/pricing"))
    results.append(check_endpoint("Database Settings", "/settings/database"))
    
    # 3. Observability & Alerts
    results.append(check_endpoint("Alerts", "/alerts"))
    results.append(check_endpoint("Threat Intel Feed", "/threat-intelligence/feed"))
    
    # 4. Governance & AI
    results.append(check_endpoint("AI Systems", "/ai-systems"))
    results.append(check_endpoint("Compliance Status", "/compliance"))
    results.append(check_endpoint("AI Policies", "/ai-policies"))
    
    # 5. Agentic Core
    results.append(check_endpoint("Agent Approvals", "/agents/approvals/pending"))
    
    # Summary
    passed = results.count(True)
    total = len(results)
    
    print("-" * 50)
    log(f"Verification Summary: {passed}/{total} endpoints passed.", "SUMMARY")
    
    if passed == total:
        print("ALL SYSTEMS OPERATIONAL")
        sys.exit(0)
    else:
        print("PARTIAL FAILURE")
        sys.exit(1)

if __name__ == "__main__":
    verify_system()
