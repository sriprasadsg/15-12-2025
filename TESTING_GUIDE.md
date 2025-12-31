# Complete Platform Testing Guide

**MongoDB Status:** ✅ Running on localhost:27017  
**Date:** December 5, 2025  
**Testing Type:** Comprehensive Feature Testing

---

## 🚀 STEP 1: START ALL SERVICES

You'll need **4 terminal windows** running simultaneously.

### Terminal 1: Backend API Server

```powershell
cd d:\Downloads\enterprise-omni-agent-ai-platform\backend
.\venv\Scripts\activate
python -m uvicorn app:app --reload --port 5000
```

**Expected Output:**
```
INFO:     Uvicorn running on http://127.0.0.1:5000
INFO:     Application startup complete.
Connecting to MongoDB at mongodb://localhost:27017
Connected to MongoDB database: omni_platform
```

**Keep this terminal open!**

---

### Terminal 2: Frontend Development Server

```powershell
cd d:\Downloads\enterprise-omni-agent-ai-platform
npm run dev
```

**Expected Output:**
```
VITE v6.4.1  ready in 791 ms

➜  Local:   http://localhost:3000/
➜  Network: http://192.168.x.x:3000/
```

**Keep this terminal open!**

---

### Terminal 3: Create Exafluence Tenant

```powershell
cd d:\Downloads\enterprise-omni-agent-ai-platform
python create_exafluence_tenant.py
```

**Expected Output:**
```
✅ Exafluence tenant created successfully!

Tenant ID: tenant_xxxxxxxxxxxx
...
```

**Then configure and start agent:**
```powershell
# Auto-configure agent with Exafluence tenant ID
$tenantId = Get-Content exafluence_tenant_id.txt
(Get-Content agent\config.yaml) -replace 'tenant_id: ".*"', "tenant_id: `"$tenantId`"" | Set-Content agent\config.yaml
Write-Host "✅ Agent configured for Exafluence tenant: $tenantId"
```

---

### Terminal 4: Start Agent

```powershell
cd d:\Downloads\enterprise-omni-agent-ai-platform\agent
python agent.py
```

**Expected Output:**
```
2025-12-05 15:10:00 - __main__ - INFO - Starting Omni Agent v2.0
...
2025-12-05 15:10:30 - __main__ - INFO - Heartbeat -> 200
```

**Keep this terminal open!**

---

## 🧪 STEP 2: COMPREHENSIVE BROWSER TESTING

Open browser to: **http://localhost:3000**

### Test Suite 1: Authentication & Login

| Test | Steps | Expected Result |
|------|-------|-----------------|
| **T1.1** | Navigate to http://localhost:3000 | Login page appears |
| **T1.2** | Login as `super@omni.ai` / `password123` | Successfully logs in to main dashboard |
| **T1.3** | Check user menu (top-right) | Shows "Super Admin" name |
| **T1.4** | Logout and login again | Works correctly |

---

### Test Suite 2: Main Dashboard & CXO Dashboard

| Test | Feature | Expected Result |
|------|---------|-----------------|
| **T2.1** | Dashboard view | Shows metrics, alerts, compliance summary |
| **T2.2** | Click CXO Dashboard | Executive-level insights display |
| **T2.3** | Charts render | All charts load without errors |
| **T2.4** | Dark mode toggle | Dashboard switches theme |

---

### Test Suite 3: Observability Features (7 features)

| Test | Navigation | Expected Result |
|------|-----------|-----------------|
| **T3.1** | Observability → Insights | Proactive insights dashboard loads |
| **T3.2** | Observability → Tracing | Distributed tracing view loads |
| **T3.3** | Observability → Reporting | Reporting dashboard with charts |
| **T3.4** | Observability → Log Explorer | Log search interface appears |
| **T3.5** | Observability → Network | Network observability dashboard |
| **T3.6** | Observability → Agents | **CRITICAL: Should show local agent!** |
| **T3.7** | Observability → Assets | Assets discovered by agent |

**CRITICAL TEST - Agents Dashboard:**
- ✅ Should see your local machine listed
- ✅ Status should be "Online" with green indicator
- ✅ Last seen should be < 1 minute ago
- ✅ Click agent to view details
- ✅ Check capabilities, metrics, logs tabs

---

### Test Suite 4: Security Features (8 features)

| Test | Navigation | Expected Result |
|------|-----------|-----------------|
| **T4.1** | Security → Patching | Patch management dashboard |
| **T4.2** | Security → Cloud Security | CSPM findings display |
| **T4.3** | Security → Security Ops | Security cases and events |
| **T4.4** | Security → Threat Hunting | UEBA findings interface |
| **T4.5** | Security → **Threat Intelligence** | **NEW! TI feed should load** |
| **T4.6** | Security → Incident Impact | Impact analysis dashboard |
| **T4.7** | Security → Data Security | DSPM findings |
| **T4.8** | Security → Attack Paths | Attack path visualization |

**NEW FEATURE TEST - Threat Intelligence:**
- ✅ Page loads (not blank!)
- ✅ Shows "Threat Intelligence" header
- ✅ ThreatIntelFeed component visible
- ✅ Shows message about VirusTotal (if not configured)
- ✅ No console errors

---

### Test Suite 5: Dev & Platform Features (5 features)

| Test | Navigation | Expected Result |
|------|-----------|-----------------|
| **T5.1** | Dev & Platform → DevSecOps | SBOM and SAST findings |
| **T5.2** | Dev & Platform → DORA Metrics | Deployment metrics |
| **T5.3** | Dev & Platform → Service Catalog | Service templates |
| **T5.4** | Dev & Platform → Chaos Engineering | Chaos experiments |
| **T5.5** | Dev & Platform → Developer Hub | API documentation |

---

### Test Suite 6: Governance Features (3 features)

| Test | Navigation | Expected Result |
|------|-----------|-----------------|
| **T6.1** | Governance → Compliance | Compliance frameworks |
| **T6.2** | Governance → AI Governance | AI systems inventory |
| **T6.3** | Governance → Automation | Automation policies |

---

### Test Suite 7: Administration Features (5 features)

| Test | Navigation | Expected Result |
|------|-----------|-----------------|
| **T7.1** | Administration → FinOps & Billing | Tenant cost tracking |
| **T7.2** | Administration → Audit Log | Activity logs display |
| **T7.3** | Administration → Webhooks | Webhook management |
| **T7.4** | Administration → Settings | Settings dashboard |
| **T7.5** | Administration → Tenants | Tenant management |

**Settings Deep Test:**
- ✅ Integrations tab
- ✅ Alert Rules tab
- ✅ Users & Roles tab
- ✅ API Keys tab (generate new key)
- ✅ Infrastructure tab (DB settings)
- ✅ Data Sources tab

**Tenant Management Test:**
- ✅ Should see Exafluence tenant
- ✅ Click "View Tenant" to see agents
- ✅ Should redirect to filtered agents view

---

### Test Suite 8: 2030 Vision Features (3 features)

| Test | Navigation | Expected Result |
|------|-----------|-----------------|
| **T8.1** | 2030 Vision → Sustainability | Sustainability dashboard |
| **T8.2** | 2030 Vision → Zero Trust & Quantum | Zero trust metrics |
| **T8.3** | 2030 Vision → Future Ops | Unified future ops |

---

### Test Suite 9: VirusTotal Integration (NEW!)

**Prerequisites:** Optional - Configure VT API key in `backend/.env`

```powershell
# In backend/.env
VIRUSTOTAL_API_KEY=your_key_here
```

**API Tests:**

```powershell
# Test 1: Check configuration
curl http://localhost:5000/api/threat-intelligence/config

# Expected: {"configured": true/false, "message": "..."}

# Test 2: Scan an IP address
curl -X POST http://localhost:5000/api/threat-intelligence/scan `
  -H "Content-Type: application/json" `
  -d '{\"artifact\":\"8.8.8.8\",\"type\":\"ip\"}'

# Expected: JSON with verdict, detectionRatio, etc.

# Test 3: Scan a domain
curl -X POST http://localhost:5000/api/threat-intelligence/scan `
  -H "Content-Type: application/json" `
  -d '{\"artifact\":\"google.com\",\"type\":\"domain\"}'

# Test 4: Auto-detect type
curl -X POST http://localhost:5000/api/threat-intelligence/scan `
  -H "Content-Type: application/json" `
  -d '{\"artifact\":\"http://example.com\",\"type\":\"auto\"}'

# Test 5: Get threat intel feed
curl http://localhost:5000/api/threat-intelligence/feed
```

**Expected Behavior:**
- Without API key: Returns mock "Harmless" results
- With API key: Returns real VirusTotal data

---

### Test Suite 10: Agent Validation (Tenant Enforcement)

**Test Invalid Tenant:**

1. Stop the running agent (Ctrl+C in Terminal 4)
2. Edit `agent/config.yaml`:
   ```yaml
   tenant_id: ""  # Empty tenant ID
   ```
3. Restart agent: `python agent.py`
4. **Expected:** Agent logs show ERROR, heartbeat rejected (400)

**Test Non-existent Tenant:**

1. Edit `agent/config.yaml`:
   ```yaml
   tenant_id: "invalid-tenant-123"
   ```
2. Restart agent
3. **Expected:** Agent rejected (404 error)

**Restore Valid Configuration:**
```powershell
$tenantId = Get-Content exafluence_tenant_id.txt
(Get-Content agent\config.yaml) -replace 'tenant_id: ".*"', "tenant_id: `"$tenantId`"" | Set-Content agent\config.yaml
```

---

## 📊 EXPECTED TEST RESULTS

### Success Criteria

✅ **All 34 navigation items load without errors**  
✅ **Agent appears in dashboard within 30 seconds**  
✅ **Threat Intelligence page loads (not blank)**  
✅ **VirusTotal API responds (mock or real)**  
✅ **Agent rejected without valid tenant_id**  
✅ **Dark mode works across all pages**  
✅ **No console errors in browser**  
✅ **MongoDB connection stable**

---

## 🐛 KNOWN ISSUES TO WATCH FOR

1. **"Backend Connection Lost"** banner
   - If you see this, backend isn't running
   - Check Terminal 1

2. **"No agents registered"** despite agent running
   - Check tenant_id matches in agent config
   - Verify agent logs show "Heartbeat -> 200"

3. **Blank Threat Intelligence page**
   - **FIXED!** Should now show ThreatIntelFeed
   - If blank, check browser console for errors

4. **Import errors in agent**
   - Ensure `pip install -r requirements.txt` was run
   - Check Python version (3.9+)

---

## 📝 TEST RESULTS TEMPLATE

Copy this and fill it out as you test:

```
## Test Execution Results
Date: 2025-12-05
Tester: [Your Name]

### Service Status
- [ ] MongoDB running (port 27017)
- [ ] Backend API running (port 5000)
- [ ] Frontend running (port 3000)
- [ ] Agent running and sending heartbeats

### Dashboard Tests (10/10)
- [ ] Main Dashboard
- [ ] CXO Dashboard
- [ ] Insights
- [ ] Tracing
- [ ] Reporting
- [ ] Log Explorer
- [ ] Network
- [ ] Agents (CRITICAL)
- [ ] Assets
- [ ] Repeating...

### Security Features (8/8)
- [ ] Patching
- [ ] Cloud Security
- [ ] Security Ops
- [ ] Threat Hunting
- [ ] Threat Intelligence (NEW!)
- [ ] Incident Impact
- [ ] Data Security
- [ ] Attack Paths

### New Features
- [ ] Threat Intelligence routing works
- [ ] VirusTotal API responds
- [ ] Agent tenant validation works

### Issues Found
1. [Describe any issues]
2. ...

### Overall Assessment
Grade: [ ] Pass [ ] Fail
Notes: 

```

---

## 🎯 VERIFICATION CHECKLIST

After completing all tests, verify:

- [ ] All 34 features accessible
- [ ] Agent shows as "Online"
- [ ] Threat Intelligence loads
- [ ] VirusTotal integration functional
- [ ] Agent rejected without tenant
- [ ] No critical console errors
- [ ] MongoDB contains data (agents, assets collections)
- [ ] Dark mode works
- [ ] Settings changes persist
- [ ] Logout works

---

## 📸 SCREENSHOT CHECKLIST

Take screenshots of:
1. Main Dashboard
2. Agents Dashboard (showing local agent)
3. Threat Intelligence page
4. VirusTotal scan result
5. Any errors encountered

---

**Ready to test!** Start with Terminal 1 (Backend), then Terminal 2 (Frontend), then Terminal 3 (Exafluence tenant), then Terminal 4 (Agent).

Good luck! 🚀
