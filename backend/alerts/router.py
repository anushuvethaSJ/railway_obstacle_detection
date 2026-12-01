from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from authentication.dependencies import AuthUser, get_current_user
from database.client import get_supabase
from websocket.hub import telemetry_hub

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


@router.get("")
def list_alerts(limit: int = 200):
    sb = get_supabase()
    res = sb.table("alerts").select("*").order("timestamp", desc=True).limit(limit).execute()
    return res.data or []


@router.post("/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str, user: AuthUser = Depends(get_current_user)):
    sb = get_supabase()
    now_iso = datetime.now(timezone.utc).isoformat()
    res = (
        sb.table("alerts")
        .update(
            {
                "acknowledged": True,
                "acknowledged_by": user.email,
                "acknowledged_at": now_iso,
            }
        )
        .eq("alert_id", alert_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    await telemetry_hub.broadcast("ALERT_ACKNOWLEDGED", res.data[0])
    return res.data[0]
