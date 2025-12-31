from fastapi import APIRouter, HTTPException, Query
from database import get_database
from datetime import datetime, timedelta, timezone
import random

router = APIRouter(prefix="/api/assets", tags=["Assets"])

@router.get("/{asset_id}/metrics")
async def get_asset_metrics(
    asset_id: str,
    time_range: str = Query("24h", alias="range", description="Time range: 1h, 24h, 7d, 30d")
):
    """
    Get historical metrics for a specific asset
    Returns time-series data for CPU, memory, disk, network
    """
    try:
        db = get_database()
        
        # Verify asset exists
        asset = await db.assets.find_one({"id": asset_id}, {"_id": 0})
        if not asset:
            raise HTTPException(status_code=404, detail=f"Asset {asset_id} not found")
        
        # Parse time range
        range_hours = {
            "1h": 1,
            "24h": 24,
            "7d": 168,
            "30d": 720
        }.get(time_range, 24)
        
        # Calculate time points
        now = datetime.now(timezone.utc)
        points = min(range_hours, 100)  # Cap at 100 data points
        interval_minutes = int((range_hours * 60) / points)
        
        # Generate mock metrics (in production, fetch from metrics DB/time-series DB)
        metrics = []
        for i in range(points):
            timestamp = now - timedelta(minutes=interval_minutes * (points - i))
            
            # Generate realistic-looking data curves
            hour_of_day = timestamp.hour
            is_work_hours = 9 <= hour_of_day <= 17
            
            base_cpu = 20 + (15 if is_work_hours else 0)
            base_memory = 45 + (10 if is_work_hours else 0)
            base_disk = 65
            base_network = 10 + (20 if is_work_hours else 0)
            
            metrics.append({
                "timestamp": timestamp.isoformat(),
                "cpu": round(base_cpu + (random.random() * 15), 2),
                "memory": round(base_memory + (random.random() * 10), 2),
                "disk": round(base_disk + (random.random() * 5), 2),
                "network": round(base_network + (random.random() * 25), 2)
            })
        
        return {
            "asset_id": asset_id,
            "range": time_range,
            "interval_minutes": interval_minutes,
            "data_points": len(metrics),
            "metrics": metrics
        }
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error fetching asset metrics: {e}")
        raise HTTPException(status_code=500, detail=str(e))

