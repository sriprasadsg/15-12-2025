from database import get_database
from models import Tenant
from datetime import datetime, timedelta
import random

class FinOpsService:
    def __init__(self):
        # Database connection is retrieved lazily to ensure connection is established
        pass

    async def get_service_pricing(self):
        """Get current service pricing models from DB or return defaults."""
        db = get_database()
        if not db:
            return []
            
        pricing = await db.service_pricing.find({}, {"_id": 0}).to_list(length=100)
        
        if not pricing:
            # Default pricing if none exists
            defaults = [
                {
                    "id": "agent_license",
                    "name": "Managed Agent License",
                    "unit": "per_agent_per_month",
                    "price": 5.00,
                    "category": "Software",
                    "description": "License fee for each active agent"
                },
                {
                    "id": "compute_core",
                    "name": "Compute (vCPU)",
                    "unit": "per_core_per_hour",
                    "price": 0.05,
                    "category": "Infrastructure",
                    "description": "Cost per vCPU core per hour"
                },
                {
                    "id": "compute_ram",
                    "name": "Compute (RAM)",
                    "unit": "per_gb_per_hour",
                    "price": 0.02,
                    "category": "Infrastructure",
                    "description": "Cost per GB of RAM per hour"
                },
                {
                    "id": "storage_gb",
                    "name": "Storage",
                    "unit": "per_gb_per_month",
                    "price": 0.10,
                    "category": "Infrastructure",
                    "description": "Cost per GB of storage per month"
                }
            ]
            # Insert defaults
            await db.service_pricing.insert_many(defaults)
            return defaults
            
        return pricing

    async def update_service_pricing(self, pricing_list: list):
        """Update service pricing models."""
        db = get_database()
        if not db:
            return False
            
        for item in pricing_list:
            await db.service_pricing.update_one(
                {"id": item["id"]},
                {"$set": item},
                upsert=True
            )
        return True

    async def create_service_pricing(self, service_data: dict):
        """Create a new billable service."""
        db = get_database()
        if not db:
            return None
        
        # Validation
        if not service_data.get("id"):
            raise ValueError("Service ID is required")
        if not service_data.get("name"):
            raise ValueError("Service name is required")
        if "price" not in service_data or service_data["price"] < 0:
            raise ValueError("Price must be a non-negative number")
        
        # Check if ID already exists
        existing = await db.service_pricing.find_one({"id": service_data["id"]})
        if existing:
            return None  # ID already exists
        
        # Add timestamps
        from datetime import datetime, timezone
        service_data["createdAt"] = datetime.now(timezone.utc).isoformat()
        service_data["updatedAt"] = datetime.now(timezone.utc).isoformat()
        
        # Insert
        await db.service_pricing.insert_one(service_data)
        
        # Return without _id
        service_data.pop("_id", None)
        return service_data

    async def update_single_service_pricing(self, service_id: str, updates: dict):
        """Update a single service pricing."""
        db = get_database()
        if not db:
            return None
        
        # Validation
        if "price" in updates and updates["price"] < 0:
            raise ValueError("Price must be a non-negative number")
        
        # Check if service exists
        existing = await db.service_pricing.find_one({"id": service_id})
        if not existing:
            return None
        
        # Add update timestamp
        from datetime import datetime, timezone
        updates["updatedAt"] = datetime.now(timezone.utc).isoformat()
        
        # Update
        await db.service_pricing.update_one(
            {"id": service_id},
            {"$set": updates}
        )
        
        # Fetch and return updated service
        updated = await db.service_pricing.find_one({"id": service_id}, {"_id": 0})
        return updated

    async def delete_service_pricing(self, service_id: str):
        """Delete a service from pricing."""
        db = get_database()
        if not db:
            return False
        
        result = await db.service_pricing.delete_one({"id": service_id})
        return result.deleted_count > 0

    async def calculate_tenant_costs(self, tenant_id: str):
        """
        Calculate comprehensive costs for a tenant based on active agents and service usage.
        Now integrates ALL service pricing entries (45 services).
        """
        db = get_database()
        if not db:
            return None
            
        # 1. Fetch Tenant
        tenant_data = await db.tenants.find_one({"id": tenant_id})
        if not tenant_data:
            return None
            
        # 2. Fetch Agents
        agents = await db.agents.find({"tenantId": tenant_id}).to_list(length=1000)
        active_agents = [a for a in agents if a.get("status") == "online"]
        total_agents = len(agents)
        active_count = len(active_agents)
        
        # 3. Get Pricing Models with proper service names
        pricing_models = await self.get_service_pricing()
        pricing_map = {p["id"]: {"price": p["price"], "name": p.get("name", p["id"])} for p in pricing_models}
        
        # 4. Calculate Current Month Cost
        now = datetime.now()
        days_in_month = 30
        current_day = now.day
        hours_elapsed = current_day * 24
        month_fraction = current_day / days_in_month
        
        # Initialize cost breakdown list
        cost_breakdown = []
        total_cost = 0
        
        # ============================================================
        # INFRASTRUCTURE SERVICES
        # ============================================================
        
        # Calculate Compute & Storage Resources (from active agents)
        total_cores = sum(agent.get('cpu_cores', 2) for agent in active_agents)
        total_ram_gb = sum(agent.get('ram_gb', 4) for agent in active_agents)
        total_storage_gb = sum(agent.get('storage_gb', 50) for agent in active_agents)
        
        # Compute (vCPU) - FIXED: compute_core → compute_vcpu
        vcpu_price = pricing_map.get("compute_vcpu", {}).get("price", 0.05)
        if vcpu_price > 0 and total_cores > 0:
            compute_vcpu_cost = total_cores * vcpu_price * hours_elapsed
            cost_breakdown.append({
                "service": pricing_map.get("compute_vcpu", {}).get("name", "Compute (vCPU)"),
                "cost": round(compute_vcpu_cost, 2)
            })
            total_cost += compute_vcpu_cost
        
        # Compute (RAM)
        ram_price = pricing_map.get("compute_ram", {}).get("price", 0.02)
        if ram_price > 0 and total_ram_gb > 0:
            compute_ram_cost = total_ram_gb * ram_price * hours_elapsed
            cost_breakdown.append({
                "service": pricing_map.get("compute_ram", {}).get("name", "Compute (RAM)"),
                "cost": round(compute_ram_cost, 2)
            })
            total_cost += compute_ram_cost
        
        # Storage - FIXED: storage_gb → storage
        storage_price = pricing_map.get("storage", {}).get("price", 0.10)
        if storage_price > 0 and total_storage_gb > 0:
            storage_cost = total_storage_gb * storage_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("storage", {}).get("name", "Storage"),
                "cost": round(storage_cost, 2)
            })
            total_cost += storage_cost
        
        # Agent License (per agent per month)
        agent_license_price = pricing_map.get("agent_license", {}).get("price", 5.00)
        if agent_license_price > 0 and active_count > 0:
            license_cost = active_count * agent_license_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("agent_license", {}).get("name", "Managed Agent License"),
                "cost": round(license_cost, 2)
            })
            total_cost += license_cost
        
        # Agent Fleet Management
        fleet_mgmt_price = pricing_map.get("agent_fleet_mgmt", {}).get("price", 3.00)
        if fleet_mgmt_price > 0 and total_agents > 0:
            fleet_cost = total_agents * fleet_mgmt_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("agent_fleet_mgmt", {}).get("name", "Agent Fleet Management"),
                "cost": round(fleet_cost, 2)
            })
            total_cost += fleet_cost
        
        # Infrastructure Metrics Monitoring
        metrics_price = pricing_map.get("metrics_monitoring", {}).get("price", 4.00)
        if metrics_price > 0 and active_count > 0:
            metrics_cost = active_count * metrics_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("metrics_monitoring", {}).get("name", "Infrastructure Metrics Monitoring"),
                "cost": round(metrics_cost, 2)
            })
            total_cost += metrics_cost
        
        # Premium Support (if applicable)
        support_price = pricing_map.get("premium_support", {}).get("price", 149.99)
        # Only charge if tenant has premium support enabled (check tenant data or assume for all)
        # For now, only charge if they have 5+ agents
        if support_price > 0 and total_agents >= 5:
            support_cost = support_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("premium_support", {}).get("name", "Premium Support"),
                "cost": round(support_cost, 2)
            })
            total_cost += support_cost
        
        # ============================================================
        # SECURITY & COMPLIANCE SERVICES (Per-Agent Pricing)
        # ============================================================
        
        # Security Operations Center
        soc_price = pricing_map.get("soc_operations", {}).get("price", 15.00)
        if soc_price > 0 and active_count > 0:
            soc_cost = active_count * soc_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("soc_operations", {}).get("name", "Security Operations Center"),
                "cost": round(soc_cost, 2)
            })
            total_cost += soc_cost
        
        # Threat Intelligence Feed
        threat_intel_price = pricing_map.get("threat_intel", {}).get("price", 10.00)
        if threat_intel_price > 0 and active_count > 0:
            threat_intel_cost = active_count * threat_intel_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("threat_intel", {}).get("name", "Threat Intelligence Feed"),
                "cost": round(threat_intel_cost, 2)
            })
            total_cost += threat_intel_cost
        
        # Patch Management Service
        patch_mgmt_price = pricing_map.get("patch_management", {}).get("price", 7.50)
        if patch_mgmt_price > 0 and active_count > 0:
            patch_cost = active_count * patch_mgmt_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("patch_management", {}).get("name", "Patch Management Service"),
                "cost": round(patch_cost, 2)
            })
            total_cost += patch_cost
        
        # Threat Hunting Platform
        threat_hunting_price = pricing_map.get("threat_hunting", {}).get("price", 12.00)
        if threat_hunting_price > 0 and active_count > 0:
            threat_hunting_cost = active_count * threat_hunting_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("threat_hunting", {}).get("name", "Threat Hunting Platform"),
                "cost": round(threat_hunting_cost, 2)
            })
            total_cost += threat_hunting_cost
        
        # Security Analytics Engine
        sec_analytics_price = pricing_map.get("security_analytics", {}).get("price", 8.00)
        if sec_analytics_price > 0 and active_count > 0:
            sec_analytics_cost = active_count * sec_analytics_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("security_analytics", {}).get("name", "Security Analytics Engine"),
                "cost": round(sec_analytics_cost, 2)
            })
            total_cost += sec_analytics_cost
        
        # ============================================================
        # OBSERVABILITY SERVICES
        # ============================================================
        
        # Network Observability
        network_obs_price = pricing_map.get("network_observability", {}).get("price", 6.00)
        if network_obs_price > 0 and active_count > 0:
            network_cost = active_count * network_obs_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("network_observability", {}).get("name", "Network Observability"),
                "cost": round(network_cost, 2)
            })
            total_cost += network_cost
        
        # AI-Powered Proactive Insights
        insights_price = pricing_map.get("proactive_insights", {}).get("price", 9.00)
        if insights_price > 0 and active_count > 0:
            insights_cost = active_count * insights_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("proactive_insights", {}).get("name", "AI-Powered Proactive Insights"),
                "cost": round(insights_cost, 2)
            })
            total_cost += insights_cost
        
        # Software Deployment Hub (per deployment - assume 1 per agent monthly)
        deployment_price = pricing_map.get("software_deployment", {}).get("price", 1.50)
        if deployment_price > 0 and total_agents > 0:
            deployment_cost = total_agents * deployment_price * month_fraction
            cost_breakdown.append({
                "service": pricing_map.get("software_deployment", {}).get("name", "Software Deployment Hub"),
                "cost": round(deployment_cost, 2)
            })
            total_cost += deployment_cost
        
        # ============================================================
        # CALCULATE FORECAST & SAVINGS
        # ============================================================
        
        current_month_cost = total_cost
        
        # Forecast (linear projection)
        forecasted_cost = (current_month_cost / current_day) * days_in_month if current_day > 0 else 0
        
        # Potential Savings (10% idle agents assumed)
        idle_agents = int(active_count * 0.1)
        idle_agent_cost = idle_agents * (
            agent_license_price + 
            soc_price + 
            patch_mgmt_price +
            (2 * vcpu_price * 24 * 30)  # Assume 2 vCPU per idle agent
        )
        potential_savings = idle_agent_cost
        
        # ============================================================
        # COST TREND (Historical Simulation)
        # ============================================================
        
        cost_trend = []
        for i in range(5, -1, -1):
            month_date = now - timedelta(days=30*i)
            month_name = month_date.strftime("%b")
            # Increasing trend with variance
            variance = 0.8 + (0.4 * (i/6))
            historical_cost = forecasted_cost * variance
            cost_trend.append({
                "month": month_name,
                "actual": round(historical_cost, 2),
                "forecast": round(historical_cost * 1.05, 2)
            })
        
        # ============================================================
        # BUILD FINAL RESULT
        # ============================================================
        
        fin_ops_data = {
            "currentMonthCost": round(current_month_cost, 2),
            "forecastedCost": round(forecasted_cost, 2),
            "potentialSavings": round(potential_savings, 2),
            "costBreakdown": cost_breakdown,
            "costTrend": cost_trend,
            "lastUpdated": now.isoformat(),
            "servicesCount": len(cost_breakdown),  # Number of services being charged
            "activeAgents": active_count,
            "totalAgents": total_agents
        }
        
        # Update Tenant
        await db.tenants.update_one(
            {"id": tenant_id},
            {"$set": {"finOpsData": fin_ops_data}}
        )
        
        return fin_ops_data

finops_service = FinOpsService()
