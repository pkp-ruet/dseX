"""GET /api/companies/directory — the free company list (/stocks).

Public facts and public-fact warnings only; never our score, group or rank
(those are Premium since 2026-12-06)."""
from fastapi import APIRouter, Response

from backend.services.company_directory_service import directory

router = APIRouter()


@router.get("/api/companies/directory")
def get_directory(response: Response):
    response.headers["Cache-Control"] = "public, max-age=300"
    return directory()
