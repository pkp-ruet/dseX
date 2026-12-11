"""Rank alerts (Premium, checked server-side). The ranking page's other reads
were removed 2026-12-11: the page reads `/api/scores`."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator

from backend.routers.auth import get_current_user
from backend.services import rank_alerts
from backend.services.entitlements import is_premium

router = APIRouter(tags=["rankings"])


class RankAlertBody(BaseModel):
    code: str = Field(..., max_length=20)
    kind: str = Field(..., max_length=20)

    @field_validator("code")
    @classmethod
    def upper_code(cls, v: str) -> str:
        return v.strip().upper()


@router.get("/api/user/rank-alerts")
def get_rank_alerts(current_user: dict = Depends(get_current_user)):
    return {"alerts": rank_alerts.list_alerts(current_user)}


@router.post("/api/user/rank-alerts", status_code=201)
def add_rank_alert(body: RankAlertBody, current_user: dict = Depends(get_current_user)):
    if not is_premium(current_user):
        raise HTTPException(status_code=403, detail=rank_alerts.PREMIUM_REQUIRED)
    try:
        alerts = rank_alerts.add_alert(current_user, body.code, body.kind)
    except ValueError as e:
        if str(e) == "limit":
            raise HTTPException(status_code=403, detail=rank_alerts.LIMIT_RANK_ALERTS)
        raise HTTPException(status_code=400, detail=str(e))
    return {"alerts": alerts}


@router.delete("/api/user/rank-alerts/{alert_id}")
def delete_rank_alert(alert_id: str, current_user: dict = Depends(get_current_user)):
    if len(alert_id) > 40:
        raise HTTPException(status_code=404, detail="Unknown alert")
    return {"alerts": rank_alerts.remove_alert(current_user, alert_id)}
