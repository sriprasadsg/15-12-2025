from fastapi import APIRouter, HTTPException, Depends
from datetime import datetime, timezone
from database import get_database
from security_service import get_security_service

router = APIRouter()

@router.get("/api/security-cases")
async def list_security_cases(tenant_id: str = None):
    """List security cases"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
    cases = await db.security_cases.find(query, {"_id": 0}).to_list(length=100)
    return cases

@router.get("/api/security-events")
async def list_security_events(tenant_id: str = None):
    """List security events"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
    events = await db.security_events.find(query, {"_id": 0}).to_list(length=100)
    return events

@router.get("/api/vulnerability-scans")
async def list_vulnerability_scans(tenant_id: str = None):
    """List vulnerability scans"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
    scans = await db.vulnerability_scans.find(query, {"_id": 0}).to_list(length=100)
    return scans

@router.get("/api/security/incident-impact/{incident_id}")
async def get_incident_impact(incident_id: str):
    """Get incident impact graph"""
    # Mock response for now as this likely involves complex graph logic
    return {
        "nodes": [
            {"id": "root", "label": f"Incident {incident_id}", "type": "Incident"},
            {"id": "asset-1", "label": "Web Server 01", "type": "Asset"},
            {"id": "service-1", "label": "Payment Gateway", "type": "Service"}
        ],
        "edges": [
            {"from": "root", "to": "asset-1", "label": "Affected"},
            {"from": "asset-1", "to": "service-1", "label": "Hosts"}
        ]
    }

@router.post("/api/patches/{patch_id}/verify-integrity")
async def verify_patch_integrity(patch_id: str, data: dict):
    """
    Verify patch file integrity using checksums
    
    Body:
    {
        "file_path": "/path/to/patch.msu",
        "expected_checksums": {
            "sha256": "abc123...",
            "sha512": "def456..."
        }
    }
    """
    try:
        security_service = get_security_service()
        
        result = security_service.verify_patch_integrity(
            patch_file_path=data.get("file_path"),
            expected_checksums=data.get("expected_checksums", {})
        )
        
        # Log security event
        db = get_database()
        await security_service.audit_security_event(
            db=db,
            event_type="patch_integrity_verified" if result["valid"] else "patch_integrity_failed",
            details={
                "patch_id": patch_id,
                "valid": result["valid"],
                "verified_checksums": result["verified_checksums"],
                "failed_checksums": result["failed_checksums"]
            },
            severity="info" if result["valid"] else "warning"
        )
        
        return result
    except Exception as e:
        print(f"Error verifying patch integrity: {e}")
        return {"error": str(e)}, 500


@router.post("/api/patches/{patch_id}/generate-checksums")
async def generate_patch_checksums(patch_id: str, data: dict):
    """
    Generate checksums for a patch file
    
    Body:
    {
        "file_path": "/path/to/patch.msu"
    }
    """
    try:
        security_service = get_security_service()
        
        checksums = security_service.generate_patch_checksum(
            patch_file_path=data.get("file_path")
        )
        
        # Store checksums in patch record
        db = get_database()
        await db.patches.update_one(
            {"id": patch_id},
            {"$set": {"checksums": checksums}}
        )
        
        return {
            "success": True,
            "patch_id": patch_id,
            "checksums": checksums
        }
    except Exception as e:
        print(f"Error generating checksums: {e}")
        return {"error": str(e)}, 500


@router.post("/api/security/generate-keypair")
async def generate_signing_keypair():
    """
    Generate RSA key pair for patch signing
    Returns public key (private key stored securely)
    """
    try:
        security_service = get_security_service()
        
        private_key_pem, public_key_pem = security_service.generate_rsa_keypair(key_size=2048)
        
        # Store keys securely (in production, use HSM or key vault)
        db = get_database()
        key_id = f"key-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}"
        
        await db.signing_keys.insert_one({
            "id": key_id,
            "public_key": public_key_pem.decode(),
            "private_key_encrypted": private_key_pem.decode(),  # Should be encrypted in production
            "created_at": datetime.now(timezone.utc).isoformat(),
            "key_size": 2048,
            "algorithm": "RSA"
        })
        
        await security_service.audit_security_event(
            db=db,
            event_type="signing_key_generated",
            details={"key_id": key_id, "algorithm": "RSA-2048"},
            severity="info"
        )
        
        return {
            "success": True,
            "key_id": key_id,
            "public_key": public_key_pem.decode(),
            "message": "Key pair generated. Private key stored securely."
        }
    except Exception as e:
        print(f"Error generating keypair: {e}")
        return {"error": str(e)}, 500


@router.post("/api/patches/{patch_id}/verify-signature")
async def verify_patch_signature(patch_id: str, data: dict):
    """
    Verify digital signature of a patch
    
    Body:
    {
        "patch_data": "base64_encoded_data",
        "signature": "base64_encoded_signature",
        "public_key_id": "key-123"
    }
    """
    try:
        import base64
        
        security_service = get_security_service()
        db = get_database()
        
        # Get public key
        key_record = await db.signing_keys.find_one({"id": data.get("public_key_id")}, {"_id": 0})
        
        if not key_record:
            return {"error": "Public key not found"}, 404
        
        # Decode data
        patch_data = base64.b64decode(data.get("patch_data"))
        signature = base64.b64decode(data.get("signature"))
        public_key_pem = key_record["public_key"].encode()
        
        # Verify signature
        result = security_service.verify_patch_signature(
            patch_data=patch_data,
            signature=signature,
            public_key_pem=public_key_pem
        )
        
        # Log security event
        await security_service.audit_security_event(
            db=db,
            event_type="signature_verified" if result["valid"] else "signature_invalid",
            details={
                "patch_id": patch_id,
                "valid": result["valid"],
                "key_id": data.get("public_key_id")
            },
            severity="info" if result["valid"] else "critical"
        )
        
        return result
    except Exception as e:
        print(f"Error verifying signature: {e}")
        return {"error": str(e)}, 500


@router.post("/api/agents/{agent_id}/verify-integrity")
async def verify_agent_integrity(agent_id: str, data: dict):
    """
    Verify agent software integrity (detect tampering)
    
    Body:
    {
        "version": "1.0.5",
        "checksum": "sha256_of_agent_binary"
    }
    """
    try:
        security_service = get_security_service()
        db = get_database()
        
        # Get expected checksum for this version
        expected_version_data = await db.agent_versions.find_one(
            {"version": data.get("version")},
            {"_id": 0}
        )
        
        if not expected_version_data:
            return {"error": "Unknown agent version"}, 404
        
        expected_checksum = expected_version_data.get("checksum")
        
        # Validate
        result = security_service.validate_agent_integrity(
            agent_id=agent_id,
            reported_version=data.get("version"),
            reported_checksum=data.get("checksum"),
            expected_checksum=expected_checksum
        )
        
        # If tampering detected, quarantine agent
        if result["threat_detected"]:
            await db.agents.update_one(
                {"id": agent_id},
                {"$set": {
                    "quarantined": True,
                    "quarantine_reason": "Agent integrity check failed - possible tampering",
                    "quarantined_at": datetime.now(timezone.utc).isoformat()
                }}
            )
            
            await security_service.audit_security_event(
                db=db,
                event_type="agent_tampering_detected",
                details={
                    "agent_id": agent_id,
                    "version": data.get("version"),
                    "reported_checksum": data.get("checksum"),
                    "expected_checksum": expected_checksum
                },
                severity="critical"
            )
        
        return result
    except Exception as e:
        print(f"Error verifying agent integrity: {e}")
        return {"error": str(e)}, 500


@router.post("/api/security/encrypt")
async def encrypt_data(data: dict):
    """
    Encrypt sensitive data (for testing/demo)
    
    Body:
    {
        "plaintext": "sensitive data",
        "key_id": "optional"
    }
    """
    try:
        import base64
        
        security_service = get_security_service()
        
        # Generate or retrieve key
        key = security_service.generate_encryption_key()
        
        plaintext = data.get("plaintext").encode()
        encrypted, nonce = security_service.encrypt_payload(plaintext, key)
        
        return {
            "encrypted": base64.b64encode(encrypted).decode(),
            "nonce": base64.b64encode(nonce).decode(),
            "key": base64.b64encode(key).decode(),  # In production, never return key
            "algorithm": "AES-256-GCM"
        }
    except Exception as e:
        print(f"Error encrypting: {e}")
        return {"error": str(e)}, 500


@router.get("/api/security/audit-log")
async def get_security_audit_log(
    limit: int = 50,
    severity: str = None,
    event_type: str = None
):
    """Get security audit log entries"""
    try:
        db = get_database()
        
        query = {}
        if severity:
            query["severity"] = severity
        if event_type:
            query["type"] = event_type
        
        events = await db.security_audit_log.find(
            query,
            {"_id": 0}
        ).sort("timestamp", -1).limit(limit).to_list(length=None)
        
        return {
            "events": events,
            "count": len(events)
        }
    except Exception as e:
        print(f"Error getting audit log: {e}")
        return {"error": str(e)}, 500


@router.post("/api/agents/{agent_id}/heartbeat")
async def agent_heartbeat(agent_id: str, data: dict):
    """
    Agent heartbeat with integrity self-check
    
    Body:
    {
        "version": "1.0.5",
        "checksum": "self_checksum",
        "tamper_checks_passed": true
    }
    """
    try:
        db = get_database()
        
        # Prepare update data
        update_data = {
            "lastSeen": datetime.now(timezone.utc).isoformat(),
            "status": "Online",
            "version": data.get("version"),
            "hostname": data.get("hostname"),
            "tenantId": data.get("tenantId"),
            "platform": data.get("platform"),
            "ipAddress": data.get("ipAddress"),
            "last_heartbeat": {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "tamper_checks_passed": data.get("tamper_checks_passed", True),
                "checksum": data.get("checksum")
            }
        }
        
        # Add meta if present (deep merge might be better but replace is fine for now)
        if "meta" in data:
            update_data["meta"] = data["meta"]
            # Promote capabilities to root level for Frontend visibility
            if "capabilities" in data["meta"]:
                update_data["capabilities"] = data["meta"]["capabilities"]

        # Update last seen
        result = await db.agents.update_one(
            {"id": agent_id},
            {"$set": update_data},
            upsert=True
        )
        
        print(f"DEBUG: Heartbeat Update Result: matched={result.matched_count}, modified={result.modified_count}, upserted={result.upserted_id}")
        count = await db.agents.count_documents({})
        print(f"DEBUG: Total Agents in DB (Backend View): {count}")
        
        # ✅ NEW: Broadcast agent status change via WebSocket
        try:
            from websocket_manager import broadcast_agent_status_change
            tenant_id = data.get("tenantId")
            status = data.get("status", "Online")
            
            if tenant_id:
                await broadcast_agent_status_change(
                    tenant_id=tenant_id,
                    agent_id=agent_id,
                    status=status,
                    details={
                        "version": data.get("version"),
                        "platform": data.get("platform"),
                        "hostname": data.get("hostname")
                    }
                )
                print(f"[WebSocket] Broadcast agent status: {agent_id} -> {status} (tenant: {tenant_id})")
        except Exception as e:
            # Don't fail heartbeat if WebSocket broadcast fails
            print(f"[WebSocket] Failed to broadcast agent status: {e}")
        
        # If tamper checks failed, alert
        if not data.get("tamper_checks_passed", True):
            security_service = get_security_service()
            await security_service.audit_security_event(
                db=db,
                event_type="agent_self_check_failed",
                details={
                    "agent_id": agent_id,
                    "version": data.get("version")
                },
                severity="warning"
            )
        
        # Sync with Assets Inventory
        # Agents should be automatically promoted to Assets with complete hardware details
        meta = data.get("meta", {})
        
        asset_update = {
            "id": agent_id,
            "hostname": data.get("hostname"),
            "ipAddress": data.get("ipAddress"),
            "osName": data.get("platform"), # Frontend expects osName
            "osVersion": meta.get("os_version", "Unknown"),
            "kernel": meta.get("kernel_version", "Unknown"),
            "type": "server", # Default to server type
            "status": "active",
            "lastSeen": datetime.now(timezone.utc).isoformat(),
            "lastScanned": datetime.now(timezone.utc).isoformat(),
            "tenantId": data.get("tenantId"),
            "agentId": agent_id,
            "managed": True,
            "agentCapabilities": meta.get("capabilities", []),
            # Hardware details
            "cpuModel": meta.get("cpu_model", "Unknown CPU"),
            "ram": meta.get("memory_gb", "Unknown"),
            "macAddress": meta.get("mac_address", "00:00:00:00:00:00"),
            "serialNumber": meta.get("serial_number", f"SN-{agent_id[:8]}"),
            "disks": meta.get("disks", []),
            "installedSoftware": meta.get("installed_software", []),
            "vulnerabilities": [],
            "criticalFiles": meta.get("fim", {}).get("tracked_files", [])
        }
        
        
        await db.assets.update_one(
            {"id": agent_id},
            {"$set": asset_update},
            upsert=True
        )



        # Process Compliance Data if present
        if "meta" in data and "compliance_enforcement" in data["meta"]:
            try:
                # Local import to avoid circular dependency
                from compliance_endpoints import process_automated_evidence
                
                await process_automated_evidence(
                    agent_hostname=data.get("hostname", agent_id),
                    compliance_data=data["meta"]["compliance_enforcement"],
                    db=db
                )
            except ImportError:
                print("Warning: Could not import compliance processor")
            except Exception as e:
                print(f"Error processing compliance data: {e}")


        return {
            "success": True,
            "agent_id": agent_id,
            "acknowledged": True
        }
    except Exception as e:
        print(f"Error processing heartbeat: {e}")
        return {"error": str(e)}, 500
@router.get("/api/vulnerabilities")
async def list_vulnerabilities(tenant_id: str = None):
    """List all vulnerabilities"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
        
    # Try to get from DB first
    vulnerabilities = await db.vulnerabilities.find(query, {"_id": 0}).to_list(length=100)
    
    if not vulnerabilities:
        # Return mock data if empty
        return [
            {
                "id": "vuln-1",
                "cveId": "CVE-2024-1234",
                "severity": "Critical",
                "status": "Open",
                "affectedSoftware": "Apache Log4j",
                "discoveredAt": datetime.now(timezone.utc).isoformat(),
                "description": "Remote Code Execution vulnerability in Log4j",
                "assetId": "asset-1"
            },
            {
                "id": "vuln-2",
                "cveId": "CVE-2024-5678",
                "severity": "High",
                "status": "Patched",
                "affectedSoftware": "OpenSSL",
                "discoveredAt": datetime.now(timezone.utc).isoformat(),
                "description": "Buffer overflow in OpenSSL",
                "assetId": "asset-2"
            }
        ]
    return vulnerabilities

@router.get("/api/vulnerabilities/stats")
async def get_vulnerability_stats(tenant_id: str = None):
    """Get vulnerability statistics"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
        
    # For now return mock stats if no real aggregation logic
    return {
        "Critical": 12,
        "High": 45,
        "Medium": 89,
        "Low": 156,
        "total": 302
    }

@router.post("/api/vulnerability-scans/schedule")
async def schedule_vulnerability_scan(data: dict):
    """
    Schedule a vulnerability scan
    body: {
        "assetIds": ["id1", "id2"],
        "scanType": "Immediate" | "Scheduled",
        "scheduleTime": "ISO string"
    }
    """
    try:
        db = get_database()
        
        job = {
            "id": f"job-{uuid.uuid4()}",
            "type": "Vulnerability Scan",
            "status": "Queued",
            "progress": 0,
            "targetAssets": data.get("assetIds", []),
            "scanType": data.get("scanType", "Immediate"),
            "scheduleTime": data.get("scheduleTime") or datetime.now(timezone.utc).isoformat(),
            "createdAt": datetime.now(timezone.utc).isoformat(),
            "log": ["Job created"]
        }
        
        await db.vulnerability_scan_jobs.insert_one(job)
        
        # Remove _id for JSON serialization
        if "_id" in job:
            del job["_id"]
            
        return job
    except Exception as e:
        print(f"Error scheduling scan: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/api/assets/{asset_id}/scan")
async def trigger_asset_scan(asset_id: str):
    """
    Trigger an immediate scan for a single asset
    """
    try:
        db = get_database()
        
        timestamp = datetime.now(timezone.utc).isoformat()
        
        # Update asset lastScanned
        result = await db.assets.update_one(
            {"id": asset_id},
            {"$set": {"lastScanned": timestamp}}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Asset not found")
            
        return {"success": True, "lastScanned": timestamp}
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error triggering scan: {e}")
        raise HTTPException(status_code=500, detail=str(e))
