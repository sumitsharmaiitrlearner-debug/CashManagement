from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from core.config import settings
from db.session import get_db

router = APIRouter()


@router.get("/health")
def health():
    """Liveness probe — no database dependency."""
    return {"status": "ok", "service": "cashmanagement-api"}


@router.get("/health/db")
def health_db(db: Session = Depends(get_db)):
    """Readiness probe — verifies the dedicated database is reachable."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": settings.MYSQL_DB}
