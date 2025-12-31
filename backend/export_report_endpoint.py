from fastapi import APIRouter, HTTPException, Response
from export_service import ExportService

router = APIRouter(tags=["Export"])

@router.get("/api/reports/export")
async def export_report_endpoint(type: str, format: str):
    """
    Export report in CSV or PDF format
    """
    service = ExportService()
    try:
        content, filename, media_type = await service.generate_report(type, format)
        
        headers = {
            'Content-Disposition': f'attachment; filename="{filename}"'
        }
        
        return Response(content=content, media_type=media_type, headers=headers)
    except Exception as e:
        print(f"Export error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
