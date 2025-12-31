from fastapi import APIRouter, HTTPException, Depends
from datetime import datetime, timezone
import asyncio
from database import get_database
from patch_service import get_patch_service

router = APIRouter()

@router.get("/api/patches")
async def list_patches(tenant_id: str = None):
    """List all patches"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
    patches = await db.patches.find(query, {"_id": 0}).to_list(length=100)
    return patches

@router.get("/api/patches/deployment-jobs")
async def list_deployment_jobs(tenant_id: str = None):
    """List patch deployment jobs"""
    db = get_database()
    query = {}
    if tenant_id:
        query["tenantId"] = tenant_id
    jobs = await db.patch_deployment_jobs.find(query, {"_id": 0}).to_list(length=100)
    return jobs

@router.get("/api/patches/cve/{cve_id}")
async def get_cve_info(cve_id: str):
    """Get detailed CVE information from NVD"""
    try:
        patch_service = get_patch_service()
        cve_data = await patch_service.get_cve_details(cve_id)
        
        if cve_data:
            return cve_data
        else:
            return {"error": "CVE not found"}, 404
    except Exception as e:
        print(f"Error fetching CVE: {e}")
        return {"error": str(e)}, 500


@router.get("/api/patches/{patch_id}/enrich")
async def enrich_patch(patch_id: str):
    """
    Enrich a patch with CVE/CVSS/EPSS intelligence
    Returns enhanced patch data with priority scoring
    """
    try:
        db = get_database()
        patch = await db.patches.find_one({"id": patch_id}, {"_id": 0})
        
        if not patch:
            return {"error": "Patch not found"}, 404
        
        patch_service = get_patch_service()
        enriched_patch = await patch_service.enrich_patch_with_intelligence(patch)
        
        # Update patch in database with intelligence
        await db.patches.update_one(
            {"id": patch_id},
            {"$set": {
                "cvss_score": enriched_patch.get("cvss_score"),
                "epss_score": enriched_patch.get("epss_score"),
                "priority_score": enriched_patch.get("priority_score"),
                "sla_hours": enriched_patch.get("sla_hours"),
                "patch_deadline": enriched_patch.get("patch_deadline"),
                "cve_details": enriched_patch.get("cve_details"),
                "updated_at": datetime.now(timezone.utc).isoformat()
            }}
        )
        
        return enriched_patch
    except Exception as e:
        print(f"Error enriching patch: {e}")
        return {"error": str(e)}, 500


@router.post("/api/patches/enrich-all")
async def enrich_all_patches(tenant_id: str = None):
    """
    Batch enrich all pending patches with CVE intelligence
    Useful for initial setup or periodic refresh
    """
    try:
        db = get_database()
        query = {"status": "Pending"}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        patch_service = get_patch_service()
        enriched_count = 0
        
        for patch in patches:
            try:
                enriched = await patch_service.enrich_patch_with_intelligence(patch)
                
                # Update in database
                await db.patches.update_one(
                    {"id": patch["id"]},
                    {"$set": {
                        "cvss_score": enriched.get("cvss_score"),
                        "epss_score": enriched.get("epss_score"),
                        "priority_score": enriched.get("priority_score"),
                        "sla_hours": enriched.get("sla_hours"),
                        "severity": enriched.get("severity", patch.get("severity")),
                        "updated_at": datetime.now(timezone.utc).isoformat()
                    }}
                )
                enriched_count += 1
                
                # Rate limiting to avoid API throttling
                await asyncio.sleep(0.6)  # NVD allows ~1.67 requests/second with API key
                
            except Exception as e:
                print(f"Error enriching patch {patch['id']}: {e}")
                continue
        
        return {
            "success": True,
            "total_patches": len(patches),
            "enriched_count": enriched_count,
            "message": f"Enriched {enriched_count} patches with CVE intelligence"
        }
    except Exception as e:
        print(f"Error in batch enrichment: {e}")
        return {"error": str(e)}, 500


@router.get("/api/patches/prioritized")
async def get_prioritized_patches(tenant_id: str = None):
    """
    Get patches sorted by intelligent priority score
    Returns patches with CVE/CVSS/EPSS data
    """
    try:
        db = get_database()
        query = {"status": "Pending"}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        # Sort by priority score (descending)
        prioritized = sorted(
            patches,
            key=lambda p: p.get("priority_score", 0),
            reverse=True
        )
        
        return {
            "patches": prioritized,
            "total": len(prioritized)
        }
    except Exception as e:
        print(f"Error getting prioritized patches: {e}")
        return {"error": str(e)}, 500


@router.get("/api/patches/compliance-status")
async def get_compliance_status(tenant_id: str = None, framework: str = "SOC2"):
    """
    Get patch compliance status against regulatory framework
    Shows patches exceeding SLA deadlines
    """
    try:
        db = get_database()
        query = {"status": "Pending"}
        if tenant_id:
            query["tenantId"] = tenant_id
        
        patches = await db.patches.find(query, {"_id": 0}).to_list(length=None)
        
        now = datetime.now(timezone.utc).timestamp()
        
        # Calculate SLA for patches
        patch_service = get_patch_service()
        compliant = []
        at_risk = []
        overdue = []
        
        for patch in patches:
            severity = patch.get("severity", "Medium")
            sla_hours = patch.get("sla_hours") or patch_service.calculate_patch_sla_hours(severity, framework)
            
            created_at = datetime.fromisoformat(patch.get("createdAt", datetime.now(timezone.utc).isoformat())).timestamp()
            deadline = created_at + (sla_hours * 3600)
            time_remaining = deadline - now
            
            patch_with_sla = {
                **patch,
                "sla_hours": sla_hours,
                "deadline": deadline,
                "time_remaining_hours": time_remaining / 3600
            }
            
            if time_remaining < 0:
                overdue.append(patch_with_sla)
            elif time_remaining < (sla_hours * 0.25 * 3600):  # Less than 25% time remaining
                at_risk.append(patch_with_sla)
            else:
                compliant.append(patch_with_sla)
        
        total = len(patches)
        compliance_rate = (len(compliant) / total * 100) if total > 0 else 100
        
        return {
            "framework": framework,
            "compliance_rate": round(compliance_rate, 2),
            "total_patches": total,
            "compliant": len(compliant),
            "at_risk": len(at_risk),
            "overdue": len(overdue),
            "patches": {
                "compliant": compliant,
                "at_risk": at_risk,
                "overdue": overdue
            }
        }
    except Exception as e:
        print(f"Error calculating compliance: {e}")
        return {"error": str(e)}, 500
