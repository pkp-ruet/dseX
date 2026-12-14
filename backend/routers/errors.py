"""Error reports: browsers send page crashes here; admins read the list.

POST /api/client-errors — anyone (a crash can happen before sign-in); a valid
token attributes it to the reader. Rate-limited per address (`rate_limit`
rule "client-errors"). Always answers 204 so a reporter never retries.
GET /api/admin/errors — the grouped list for /admin/errors.
"""
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from pydantic import BaseModel, Field

from backend.routers.auth import get_current_admin_user, get_current_user_optional
from backend.services import error_report as er
from backend.services import error_report_service as ers

router = APIRouter(prefix="/api", tags=["errors"])


class ClientError(BaseModel):
    message: str = Field("", max_length=4_000)
    stack: Optional[str] = Field(None, max_length=20_000)
    path: Optional[str] = Field(None, max_length=1_000)
    where: Optional[str] = Field(None, max_length=200)
    kind: Optional[str] = Field(None, max_length=60)
    build: Optional[str] = Field(None, max_length=60)


@router.post("/client-errors", status_code=204)
def report_client_error(
    body: ClientError,
    request: Request,
    background: BackgroundTasks,
    current_user: Optional[dict] = Depends(get_current_user_optional),
):
    uid = (current_user or {}).get("user_id")
    new = ers.record("client", body.message, body.stack or "", body.path or "", body.where,
                     user_id=uid, ua=request.headers.get("user-agent", ""), build=body.build or "",
                     kind=body.kind or "")
    if new:
        background.add_task(ers.alert_admins, "client", er.clean_text(body.message, 200),
                            body.path or "", body.where)
    return Response(status_code=204)


@router.get("/admin/errors")
def list_errors(days: int = 14, _: dict = Depends(get_current_admin_user)):
    days = max(1, min(int(days or 14), ers.KEEP_DAYS))
    return {"errors": ers.recent(days)}
