import asyncio
from backend.database import get_database, connect_to_mongo
import datetime

async def seed_finops():
    await connect_to_mongo()
    db = get_database()
    
    mock_finops_data = {
        "currentMonthCost": 12500.50,
        "forecastedCost": 15200.00,
        "potentialSavings": 3400.00,
        "costBreakdown": [
            {"service": "Compute (EC2)", "cost": 5000},
            {"service": "Database (RDS)", "cost": 3000},
            {"service": "Storage (S3)", "cost": 1500},
            {"service": "Networking", "cost": 1000},
            {"service": "AI Models", "cost": 2000}
        ],
        "costTrend": [
            {"month": "Jun", "actual": 10000, "forecast": 10500},
            {"month": "Jul", "actual": 11500, "forecast": 11000},
            {"month": "Aug", "actual": 12000, "forecast": 12200},
            {"month": "Sep", "actual": 11800, "forecast": 12500},
            {"month": "Oct", "actual": 12500, "forecast": 13000},
            {"month": "Nov", "actual": 13200, "forecast": 13500}
        ]
    }

    # Update ALL tenants with this mock data
    result = await db.tenants.update_many(
        {},
        {"$set": {"finOpsData": mock_finops_data}}
    )
    
    print(f"Updated {result.modified_count} tenants with FinOps data.")

if __name__ == "__main__":
    asyncio.run(seed_finops())
