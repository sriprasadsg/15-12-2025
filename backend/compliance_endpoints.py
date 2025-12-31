from fastapi import APIRouter, File, UploadFile, HTTPException, Form
from typing import List, Optional
import shutil
import os
from datetime import datetime, timezone
from database import get_database

router = APIRouter()

UPLOAD_DIR = "static/evidence"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/api/assets/{asset_id}/compliance/evidence")
async def upload_compliance_evidence(
    asset_id: str,
    file: UploadFile = File(...),
    control_id: str = Form(...)
):
    try:
        # Save file to disk
        file_ext = os.path.splitext(file.filename)[1]
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        safe_filename = f"{asset_id}_{control_id}_{timestamp}{file_ext}"
        file_path = os.path.join(UPLOAD_DIR, safe_filename)
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        # File URL (assuming static mount)
        file_url = f"http://localhost:5000/static/evidence/{safe_filename}"
        
        # Create Evidence Record
        evidence_record = {
            "id": f"ev-{timestamp}",
            "name": file.filename,
            "url": file_url,
            "type": file.content_type,
            "uploadedAt": datetime.now(timezone.utc).isoformat(),
            "assetId": asset_id,
            "controlId": control_id
        }
        
        # Determine Status based on upload (Simple rule: Uploading evidence makes it "Pending Review" or "Compliant")
        # For now, let's mark as "Pending_Evidence_Review"
        
        db = get_database()
        
        # Update AssetCompliance document in DB
        # We need to find the specific compliance record for this asset + control
        # Since we don't have a dedicated collection for AssetCompliance yet (it's often in Asset or computed),
        # we will store it in a new collection 'compliance_evidence' OR update the Asset's meta.
        
        # Let's verify how frontend expects it. Frontend expects `complianceData` array.
        # We will update/insert into 'asset_compliance' collection.
        
        await db.asset_compliance.update_one(
            {"assetId": asset_id, "controlId": control_id},
            {
                "$set": {
                    "status": "Pending_Review",
                    "lastUpdated": datetime.now(timezone.utc).isoformat()
                },
                "$push": {
                    "evidence": evidence_record
                }
            },
            upsert=True
        )
        
        return {"success": True, "evidence": evidence_record}
        
    except Exception as e:
        print(f"Upload error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/api/compliance/evidence")
async def get_all_compliance_evidence():
    """
    Fetch all AssetCompliance records from the database.
    Used to populate the dashboard with real data.
    """
    db = get_database()
    cursor = db.asset_compliance.find({})
    records = []
    async for doc in cursor:
        doc["_id"] = str(doc["_id"])
        records.append(doc)
    return records

async def process_automated_evidence(agent_hostname: str, compliance_data: dict, db):
    """
    Called by Agent Heartbeat.
    Maps agent compliance checks to Control IDs and auto-generates evidence.
    """
    print(f"🤖 Processing Auto-Compliance for {agent_hostname}...")
    
    # 1. Resolve Asset ID (assuming asset-{hostname})
    asset_id = f"asset-{agent_hostname}"
    
    # 2. Define Mappings: Check Name -> [Control IDs]
    # Check names come from agent/capabilities/compliance.py
    # EXPANDED: Now covers ALL 36 agent checks (28 Windows + 8 Linux)
    MAPPINGS = {
        # Windows Checks (28 checks)
        "Windows Firewall Profiles": ["pci-dss-PCI-1.1.1", "nistcsf-PR.AC-1", "CC6.6", "PCI-1.1", "iso27001-A.13.1"],
        "Windows Defender Antivirus": ["iso27001-A.12.2.1", "pci-dss-PCI-5.1", "CC6.8", "iso27001-A.8.7", "nistcsf-DE.CM-4"],
        "Password Policy (Min Length)": ["iso27001-A.9.4.3", "pci-dss-PCI-8.1.1", "nistcsf-PR.AC-1", "iso27001-A.9.4.1", "CC6.1", "nistcsf-IA-5"],
        "Password Policy": ["iso27001-A.9.4.3", "pci-dss-PCI-8.1.1", "nistcsf-PR.AC-1", "iso27001-A.9.4.1", "CC6.1"],
        "Guest Account Disabled": ["iso27001-A.9.2.1", "pci-dss-PCI-8.1.1", "nistcsf-PR.AC-4", "CC6.1"],
        "Guest Account Status": ["iso27001-A.9.2.1", "pci-dss-PCI-8.1.1"],
        "RDP NLA Required": ["pci-dss-PCI-2.2.4", "nistcsf-PR.AC-1", "CC6.6", "iso27001-A.9.4.2"],
        "RDP Security": ["pci-dss-PCI-2.2.4", "nistcsf-PR.AC-1", "CC6.6"],
        "BitLocker Encryption": ["hipaa-164.312(a)(2)(iv)", "pci-dss-PCI-3.4", "iso27001-A.8.12", "nistcsf-PR.DS-1", "PCI-3.4", "CC6.1"],
        "Secure Boot": ["nistcsf-ID.AM-1", "iso27001-A.12.1.2", "CC7.2"],
        "Windows Update Service": ["pci-dss-PCI-6.2", "iso27001-A.12.6.1", "nistcsf-ID.AM-1", "CC7.3", "nistcsf-DE.CM-8"],
        "User Access Control": ["nistcsf-PR.AC-1", "iso27001-A.9.4.1", "CC6.1"],
        "Audit Logging Policy": ["pci-dss-PCI-10.1", "nistcsf-DE.AE-1", "iso27001-A.12.4.1", "CC9.2", "PCI-10.1", "nistcsf-DE.CM-1", "nistcsf-AU-2"],
        "Risky Network Ports": ["pci-dss-PCI-1.1", "iso27001-A.13.1", "CC6.6", "nistcsf-PR.AC-5"],
        "TLS Security Config": ["pci-dss-PCI-4.1", "hipaa-164.312(a)(2)(iv)", "CC6.7", "PCI-4.1", "nistcsf-PR.DS-2", "iso27001-A.10.1"],
        "Prohibited Software": ["iso27001-A.12.5", "iso27001-A.12.6.2", "nistcsf-ID.AM-1", "CC6.8"],
        "Maximum Password Age": ["nistcsf-IA-5", "iso27001-A.8.5", "pci-dss-PCI-8.2.4", "CC6.1"],
        "Account Lockout Policy": ["nistcsf-PR.AC-7", "pci-dss-PCI-8.1.6", "iso27001-A.9.4.2", "CC6.1", "nistcsf-AC-7"],
        "Password Complexity": ["nistcsf-IA-5", "iso27001-A.8.5", "pci-dss-PCI-8.2.3", "CC6.1"],
        "Password History": ["pci-dss-PCI-8.2.5", "nistcsf-IA-5", "iso27001-A.8.5", "CC6.1"],
        "Minimum Password Age": ["nistcsf-IA-5", "iso27001-A.8.5", "CC6.1"],
        "Remote Desktop Service": ["pci-dss-PCI-2.2.2", "nistcsf-PR.AC-3", "CC6.6"],
        "SMBv1 Protocol Disabled": ["CVE-2017-0143", "nistcsf-PR.IP-1", "CC7.2", "iso27001-A.12.6.1"],
        "LLMNR/NetBIOS Protection": ["nistcsf-PR.AC-5", "iso27001-A.13.1", "CC6.7"],
        "LLMNR Protection": ["nistcsf-PR.AC-5", "iso27001-A.13.1", "CC6.7"],
        "PowerShell Script Block Logging": ["nistcsf-DE.CM-1", "iso27001-A.12.4.1", "CC9.2", "nistcsf-AU-2"],
        "PowerShell Logging": ["nistcsf-DE.CM-1", "iso27001-A.12.4.1", "CC9.2", "nistcsf-AU-2"],
        "WinRM Service Status": ["pci-dss-PCI-2.2.2", "nistcsf-PR.AC-3"],
        "WinRM Status": ["pci-dss-PCI-2.2.2", "nistcsf-PR.AC-3"],
        "Credential Guard": ["nistcsf-PR.AC-1", "CC6.1", "iso27001-A.9.4.1"],
        "Device Guard/WDAC": ["nistcsf-PR.IP-1", "iso27001-A.12.5", "CC7.2"],
        "Device Guard": ["nistcsf-PR.IP-1", "iso27001-A.12.5", "CC7.2"],
        "Exploit Protection (DEP/ASLR)": ["nistcsf-PR.IP-1", "CC7.2", "iso27001-A.12.6.1"],
        "Exploit Protection": ["nistcsf-PR.IP-1", "CC7.2", "iso27001-A.12.6.1"],
        "Attack Surface Reduction": ["nistcsf-PR.IP-1", "CC7.2", "iso27001-A.12.2.1"],
        "Controlled Folder Access": ["nistcsf-PR.DS-1", "CC6.1", "iso27001-A.12.3.1"],
        
        # Linux Checks (8 checks)
        "UFW Firewall Enabled": ["pci-dss-PCI-1.1.1", "nistcsf-PR.AC-5", "CC6.6", "iso27001-A.13.1"],
        "Firewall Status": ["pci-dss-PCI-1.1.1", "nistcsf-PR.AC-5", "CC6.6", "iso27001-A.13.1"],
        "SSH Root Login Disabled": ["pci-dss-PCI-2.2.4", "nistcsf-PR.AC-4", "CC6.1", "iso27001-A.9.4.3"],
        "SSH Configuration": ["pci-dss-PCI-2.2.4", "nistcsf-PR.AC-4", "CC6.1", "iso27001-A.9.4.3"],
        "Automatic Security Updates": ["pci-dss-PCI-6.2", "iso27001-A.12.6.1", "nistcsf-DE.CM-8", "CC7.3"],
        "Automatic Updates": ["pci-dss-PCI-6.2", "iso27001-A.12.6.1", "nistcsf-DE.CM-8", "CC7.3"],
        "SELinux Status": ["nistcsf-PR.AC-4", "iso27001-A.9.4.1", "CC6.1"],
        "AppArmor Status": ["nistcsf-PR.AC-4", "iso27001-A.9.4.1", "CC6.1"],
        "MAC (SELinux/AppArmor)": ["nistcsf-PR.AC-4", "iso27001-A.9.4.1", "CC6.1"],
        "MAC Status": ["nistcsf-PR.AC-4", "iso27001-A.9.4.1", "CC6.1"],
        "Sudo Configuration": ["nistcsf-PR.AC-4", "iso27001-A.9.4.1", "CC6.1"],
        "Cron Security": ["iso27001-A.12.5.1", "nistcsf-PR.AC-4", "CC6.1"],
        "SSHD Hardening": ["pci-dss-PCI-2.2.4", "nistcsf-PR.AC-5", "CC6.6", "iso27001-A.13.1.1"],
        "Filesystem Permissions": ["nistcsf-PR.AC-4", "iso27001-A.9.4.5", "CC6.1"],
    }

    
    timestamp = datetime.now(timezone.utc).isoformat()
    
    for check in compliance_data.get('compliance_checks', []):
        check_name = check.get('check')
        status = check.get('status') # Pass / Fail
        details = check.get('details')
        
        # Determine Compliance Status
        compliance_status = "Compliant" if status == "Pass" else "Non-Compliant"
        
        # See if this check maps to any controls
        target_controls = MAPPINGS.get(check_name, [])
        
        if not target_controls:
            continue
            
        for raw_control_id in target_controls:
            # Strip framework prefixes to match frontend expectations
            control_id = raw_control_id
            for prefix in ["nistcsf-", "pci-dss-", "iso27001-", "hipaa-", "gdpr-"]:
                if control_id.startswith(prefix):
                    control_id = control_id[len(prefix):]
                    break
            
            # Generate Evidence Record
            evidence_id = f"auto-ev-{agent_hostname}-{control_id}-{timestamp}"
            
            # Create Markdown formatted evidence matching user request
            evidence_content = f"""# System Compliance Evidence
**Date:** {timestamp}
**Asset:** {agent_hostname}
**Control:** {control_id}
**Check Name:** {check_name}

## 1. Check Status
**Result:** {status}
**Details:** {details}

## 2. Automated Command Output
"""
            
            # Enrich with raw content if available (from agent enhancement)
            raw_content = check.get('evidence_content')
            if raw_content:
                # Simple heuristic for code block type
                lang = "json" if raw_content.strip().startswith("{") or raw_content.strip().startswith("[") else "text"
                evidence_content += f"```{lang}\n{raw_content}\n```"
            else:
                evidence_content += "*No raw command output captured.*"
            
            # --- Integrity Verification ---
            agent_hash = check.get('content_hash')
            if agent_hash:
                import hashlib
                # Verify
                server_hash = hashlib.sha256(raw_content.encode('utf-8')).hexdigest() if raw_content else "N/A"
                match = (agent_hash == server_hash)
                
                verification_text = "✅ Verified (Content Matches Agent Hash)" if match else f"❌ TAMPERING DETECTED (Agent: {agent_hash[:8]}... vs Server: {server_hash[:8]}...)"
                
                evidence_content += f"""

## 3. Evidence Integrity
**Agent Hash (SHA256):** `{agent_hash}`
**Backend Verification:** {verification_text}
"""
            else:
                 evidence_content += "\n\n## 3. Evidence Integrity\n*Integrity hash not provided by agent.*"
            
            evidence_record = {
                "id": evidence_id,
                "name": f"System Check: {check_name}",
                "url": "#", # System evidence doesn't necessarily have a file URL, or could generate one
                "type": "application/json",
                "uploadedAt": timestamp,
                "assetId": asset_id,
                "controlId": control_id,
                "systemGenerated": True,
                "content": evidence_content
            }
            
            # Deduplication: Remove existing evidence for this specific check name before adding the new one.
            # This ensures we only keep the latest result for "System Check: X"
            await db.asset_compliance.update_one(
                {"assetId": asset_id, "controlId": control_id},
                {"$pull": {"evidence": {"name": f"System Check: {check_name}"}}}
            )
            
            # Upsert into DB
            await db.asset_compliance.update_one(
                {"assetId": asset_id, "controlId": control_id},
                {
                    "$set": {
                        "status": compliance_status,
                        "lastUpdated": timestamp,
                        "lastAutomatedCheck": timestamp
                    },
                    "$push": {
                        "evidence": evidence_record
                    }
                },
                upsert=True
            )
            print(f"✅ Auto-mapped {check_name} -> {control_id} ({compliance_status})")
@router.get("/api/compliance")
async def get_compliance_frameworks():
    """Fetch all compliance frameworks"""
    db = get_database()
    frameworks = await db.compliance_frameworks.find({}, {"_id": 0}).to_list(length=100)
    
    # Seeding Logic (Mock for now if empty)
    if not frameworks:
        # We should ideally seed from a reliable source. 
        # For the demo, let's just return empty list or rely on a separate seed script.
        # But to make the frontend work immediately without breaking, we can return the mock structure
        # if the DB is empty. 
        # Actually, let's just return what's in DB.
        pass
        
    return frameworks

@router.post("/api/compliance/{framework_id}/controls")
async def add_compliance_control(framework_id: str, control: dict):
    """Add a new control to a framework"""
    db = get_database()
    
    # Validate payload
    if not control.get("id") or not control.get("name"):
        raise HTTPException(status_code=400, detail="Control ID and Name are required")
        
    # Ensure control has necessary fields
    new_control = {
        "id": control["id"],
        "name": control["name"],
        "description": control.get("description", ""),
        "category": control.get("category", "General"),
        "status": "Not Implemented",
        "lastReviewed": datetime.now(timezone.utc).date().isoformat(),
        "evidence": []
    }
    
    result = await db.compliance_frameworks.update_one(
        {"id": framework_id},
        {"$push": {"controls": new_control}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Framework not found")
        
    return new_control

@router.post("/api/compliance/{framework_id}/import")
async def import_compliance_controls_csv(framework_id: str, file: UploadFile = File(...)):
    """Import controls from a CSV file"""
    import csv
    import io
    
    db = get_database()
    
    # 1. Read file
    content = await file.read()
    decoded = content.decode('utf-8')
    reader = csv.DictReader(io.StringIO(decoded))
    
    new_controls = []
    
    for row in reader:
        # Expected headers: ID, Name, Description, Category
        # Allow some flexibility
        cid = row.get("ID") or row.get("id")
        name = row.get("Name") or row.get("name")
        desc = row.get("Description") or row.get("description") or ""
        cat = row.get("Category") or row.get("category") or "Imported"
        
        if cid and name:
            new_controls.append({
                "id": cid.strip(),
                "name": name.strip(),
                "description": desc.strip(),
                "category": cat.strip(),
                "status": "Not Implemented",
                "lastReviewed": datetime.now(timezone.utc).date().isoformat(),
                "evidence": []
            })
            
    if not new_controls:
        raise HTTPException(status_code=400, detail="No valid controls found in CSV")
        
    # 2. Update DB
    result = await db.compliance_frameworks.update_one(
        {"id": framework_id},
        {"$push": {"controls": {"$each": new_controls}}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Framework not found")
        
    return {"status": "success", "count": len(new_controls)}

 

from compliance_reporting_service import compliance_reporting_service
from fastapi import Request
from tenant_context import get_tenant_id

@router.post("/api/compliance/reports/generate")
async def generate_compliance_report(
    framework_id: str = Form(...)
):
    """Generate CSV compliance report"""
    tenant_id = get_tenant_id() or "platform-admin"
    
    try:
        report = await compliance_reporting_service.generate_report(tenant_id, framework_id)
        return {"success": True, "report": report}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/compliance/reports/generate/excel")
async def generate_excel_compliance_report(
    framework_id: str = Form(...)
):
    """Generate Excel compliance report with professional formatting"""
    tenant_id = get_tenant_id() or "platform-admin"
    
    try:
        report = await compliance_reporting_service.generate_excel_report(tenant_id, framework_id)
        return {"success": True, "report": report}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/compliance/reports/generate/pdf")
async def generate_pdf_compliance_report(
    framework_id: str = Form(...)
):
    """Generate PDF compliance report"""
    tenant_id = get_tenant_id() or "platform-admin"
    
    try:
        report = await compliance_reporting_service.generate_pdf_report(tenant_id, framework_id)
        return {"success": True, "report": report}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/api/compliance/reports/download/{filename}")
async def download_compliance_report(filename: str):
    """Download compliance report with proper Content-Disposition header"""
    from fastapi.responses import FileResponse
    
    reports_dir = "static/reports"
    file_path = os.path.join(reports_dir, filename)
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Report not found")
    
    # Determine media type based on file extension
    if filename.endswith('.pdf'):
        media_type = 'application/pdf'
    elif filename.endswith('.xlsx'):
        media_type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    elif filename.endswith('.csv'):
        media_type = 'text/csv'
    else:
        media_type = 'application/octet-stream'
    
    return FileResponse(
        file_path,
        media_type=media_type,
        filename=filename,
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/api/compliance/reports")
async def list_compliance_reports():
    """List all compliance reports (CSV, Excel, PDF)"""
    reports_dir = "static/reports"
    if not os.path.exists(reports_dir):
        return []
        
    files = os.listdir(reports_dir)
    reports = []
    for f in files:
        if f.endswith((".csv", ".xlsx", ".pdf")):
            reports.append({
                "filename": f,
                "url": f"/api/compliance/reports/download/{f}",
                "created": datetime.fromtimestamp(os.path.getctime(os.path.join(reports_dir, f))).isoformat()
            })
    reports.sort(key=lambda x: x["created"], reverse=True)
    return reports


@router.get("/api/compliance/evidence/download/{evidence_id}")
async def download_compliance_evidence(evidence_id: str):
    """
    Download a specific piece of evidence.
    - If file-based: Serves the file with Content-Disposition.
    - If system-generated: Generates a text file with the evidence content.
    """
    from fastapi.responses import FileResponse, Response
    db = get_database()
    
    # 1. Find the evidence record
    # Evidence is embedded in asset_compliance documents.
    # We need to search for the doc containing this evidence ID.
    pipeline = [
        {"$unwind": "$evidence"},
        {"$match": {"evidence.id": evidence_id}},
        {"$project": {"evidence": 1, "_id": 0}}
    ]
    
    cursor = db.asset_compliance.aggregate(pipeline)
    result = await cursor.to_list(length=1)
    
    if not result:
        raise HTTPException(status_code=404, detail="Evidence not found")
        
    evidence = result[0]['evidence']
    
    # 2. Handle System Generated Evidence
    if evidence.get('systemGenerated') or evidence.get('url') == '#':
        content = evidence.get('content') or evidence.get('details') or "No details available."
        content = evidence.get('content') or evidence.get('details') or "No details available."
        filename = f"{evidence['name'].replace(' ', '_').replace(':', '')}.md"
        
        return Response(
            content=content,
            media_type="text/markdown",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'}
        )
        
    # 3. Handle File Uploads
    # Try to extract filename from URL or use name
    file_url = evidence.get('url', '')
    filename = os.path.basename(file_url) if file_url.startswith('http') else evidence.get('name')
    
    # We assume standard upload location
    # If URL is http://localhost:5000/static/evidence/filename.ext
    # We look in static/evidence/filename.ext
    
    possible_filename = os.path.basename(file_url)
    file_path = os.path.join(UPLOAD_DIR, possible_filename)
    
    if not os.path.exists(file_path):
        # Fallback: try using the 'name' field if the URL path doesn't exist
        fallback_path = os.path.join(UPLOAD_DIR, evidence.get('name'))
        if os.path.exists(fallback_path):
            file_path = fallback_path
        else:
            raise HTTPException(status_code=404, detail="Evidence file not found on server")
            
    return FileResponse(
        file_path,
        filename=filename,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )

@router.get("/api/assets/{asset_id}/compliance")
async def get_asset_compliance(asset_id: str):
    """
    Get compliance evidence for a specific asset
    """
    db = get_database()
    
    # Allow querying by assetId (CamelCase) or asset_id (snake_case)
    # The DB seems to use assetId based on scan_out.txt
    cursor = db.asset_compliance.find(
        {"$or": [{"assetId": asset_id}, {"asset_id": asset_id}]},
        {"_id": 0}
    )
    
    results = await cursor.to_list(length=1000)
    return results
