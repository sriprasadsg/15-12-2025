"""
Systematically test each import to find the problematic one
"""
import sys

modules_to_test = [
    "database",
    "authentication_service",
    "tenant_context",
    "rbac_service",
    "threat_endpoints",
    "audit_endpoints",
    "new_playbook_api",
    "vuln_endpoints",
    "notification_endpoints",
    "maintenance_endpoints",
    "deployment_endpoints",
    "kpi_endpoints",
    "email_endpoints",
    "ai_endpoints",
    "capability_endpoints",
]

print("Testing imports...")
print("=" * 50)

for module in modules_to_test:
    try:
        __import__(module)
        print(f"✅ {module}")
    except Exception as e:
        print(f"❌ {module}: {e}")
        import traceback
        traceback.print_exc()
        print()

print("=" * 50)
print("Import test complete!")
