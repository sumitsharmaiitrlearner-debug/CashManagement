"""API routes: auth, categories, cash collections, approval, stats."""
import os
import re
import uuid
from datetime import date, datetime, time, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from api.deps import get_current_user, require_roles
from core.config import settings
from core.ist import ist_now_naive
from core.security import create_access_token, hash_password, verify_password
from db.models import (
    ROLE_ADMIN,
    ROLE_MANAGER,
    ROLE_STAFF,
    STATUS_APPROVED,
    STATUS_PENDING,
    STATUS_REJECTED,
    CashCategory,
    CashCollection,
    User,
)
from db.session import get_db
from schemas import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    CollectionOut,
    CollectionPage,
    LoginRequest,
    PasswordReset,
    RejectRequest,
    StatsOut,
    StatusCount,
    TokenResponse,
    UserCreate,
    UserOut,
    UserUpdate,
)

router = APIRouter()

# ---------------------------------------------------------------- photo store

UPLOADS_ROOT = Path(os.environ.get("UPLOADS_DIR") or Path.cwd() / "uploads").resolve()
MAX_PHOTO_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_PHOTO_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


def _resolve_photo_path(stored: str) -> Path:
    """Map a stored relative path to an absolute path, rejecting traversal."""
    absolute = (UPLOADS_ROOT / stored.lstrip("/")).resolve()
    if not str(absolute).startswith(str(UPLOADS_ROOT) + os.sep):
        raise HTTPException(status_code=400, detail="Invalid photo path")
    return absolute


async def _save_photo(photo: UploadFile) -> str:
    content_type = (photo.content_type or "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_PHOTO_TYPES:
        raise HTTPException(status_code=422, detail="Photo must be JPEG, PNG or WebP")
    data = await photo.read()
    if not data:
        raise HTTPException(status_code=422, detail="Photo is empty")
    if len(data) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=422, detail="Photo must be 5 MB or smaller")

    now = ist_now_naive()
    relative = Path("collections") / f"{now:%Y}" / f"{now:%m}" / f"{uuid.uuid4().hex}{ALLOWED_PHOTO_TYPES[content_type]}"
    absolute = UPLOADS_ROOT / relative
    absolute.parent.mkdir(parents=True, exist_ok=True)
    absolute.write_bytes(data)
    return relative.as_posix()


# ------------------------------------------------------------------ serialize


def _to_out(item: CashCollection) -> CollectionOut:
    return CollectionOut(
        id=item.id,
        amount=float(item.amount),
        status=item.status,
        remark=item.remark,
        note=item.note,
        latitude=item.latitude,
        longitude=item.longitude,
        photo_url=f"/api/collections/{item.id}/photo",
        created_at=item.created_at,
        decided_at=item.decided_at,
        staff=UserOut.model_validate(item.staff),
        category=CategoryOut.model_validate(item.category),
        decided_by=UserOut.model_validate(item.decider) if item.decider else None,
    )


# ---------------------------------------------------------------------- auth


@router.post("/api/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = (
        db.query(User)
        .filter(User.login_id == payload.login_id.strip().lower(), User.active.is_(True))
        .first()
    )
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid login ID or password")
    token = create_access_token(user.id, user.role)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/api/auth/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)):
    return current_user


# ---------------------------------------------------------------- categories


@router.get("/api/categories", response_model=list[CategoryOut])
def list_categories(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    q = db.query(CashCategory)
    if not include_inactive:
        q = q.filter(CashCategory.active.is_(True))
    return q.order_by(CashCategory.name).all()


@router.post("/api/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(ROLE_ADMIN)),
):
    name = payload.name.strip()
    if db.query(CashCategory).filter(CashCategory.name == name).first():
        raise HTTPException(status_code=409, detail="Category already exists")
    category = CashCategory(name=name)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


@router.put("/api/categories/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(ROLE_ADMIN)),
):
    category = db.get(CashCategory, category_id)
    if category is None:
        raise HTTPException(status_code=404, detail="Category not found")
    if payload.name is not None:
        name = payload.name.strip()
        clash = (
            db.query(CashCategory)
            .filter(CashCategory.name == name, CashCategory.id != category_id)
            .first()
        )
        if clash:
            raise HTTPException(status_code=409, detail="Category already exists")
        category.name = name
    if payload.active is not None:
        category.active = payload.active
    db.commit()
    db.refresh(category)
    return category


# ---------------------------------------------------------------- collections


@router.post("/api/collections", response_model=CollectionOut, status_code=status.HTTP_201_CREATED)
async def create_collection(
    amount: float = Form(...),
    category_id: int = Form(...),
    photo: UploadFile = File(...),
    note: str | None = Form(default=None),
    latitude: float | None = Form(default=None),
    longitude: float | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if amount <= 0:
        raise HTTPException(status_code=422, detail="Amount must be positive")
    if amount > 10_000_000:
        raise HTTPException(status_code=422, detail="Amount looks too large")
    if (latitude is None) != (longitude is None):
        raise HTTPException(status_code=422, detail="Provide both latitude and longitude, or neither")
    if latitude is not None and not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(status_code=422, detail="Location out of range")

    category = db.get(CashCategory, category_id)
    if category is None or not category.active:
        raise HTTPException(status_code=422, detail="Unknown or inactive category")

    photo_path = await _save_photo(photo)

    # Approval hierarchy: admin submissions are auto-approved; manager and
    # cash-collector submissions wait for review (manager -> admin only).
    now = ist_now_naive()
    auto_approved = current_user.role == ROLE_ADMIN
    item = CashCollection(
        staff_id=current_user.id,
        category_id=category.id,
        amount=round(amount, 2),
        photo_path=photo_path,
        latitude=latitude,
        longitude=longitude,
        note=(note or "").strip()[:500] or None,
        status=STATUS_APPROVED if auto_approved else STATUS_PENDING,
        approved_by=current_user.id if auto_approved else None,
        decided_at=now if auto_approved else None,
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _to_out(item)


@router.get("/api/collections/mine", response_model=CollectionPage)
def my_collections(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(CashCollection).filter(CashCollection.staff_id == current_user.id)
    total = q.count()
    items = (
        q.order_by(CashCollection.created_at.desc(), CashCollection.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return CollectionPage(items=[_to_out(i) for i in items], total=total, page=page, page_size=page_size)


@router.get("/api/collections", response_model=CollectionPage)
def list_collections(
    collection_status: str | None = Query(default=None, alias="status"),
    staff_id: int | None = None,
    category_id: int | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    if collection_status not in (None, STATUS_PENDING, STATUS_APPROVED, STATUS_REJECTED):
        raise HTTPException(status_code=422, detail="Invalid status filter")
    if from_date and to_date and from_date > to_date:
        raise HTTPException(status_code=400, detail="from_date must be on or before to_date")

    q = db.query(CashCollection)
    if collection_status:
        q = q.filter(CashCollection.status == collection_status)
    if staff_id:
        q = q.filter(CashCollection.staff_id == staff_id)
    if category_id:
        q = q.filter(CashCollection.category_id == category_id)
    if from_date:
        q = q.filter(CashCollection.created_at >= datetime.combine(from_date, time.min))
    if to_date:
        q = q.filter(CashCollection.created_at < datetime.combine(to_date + timedelta(days=1), time.min))

    total = q.count()
    items = (
        q.order_by(CashCollection.created_at.desc(), CashCollection.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return CollectionPage(items=[_to_out(i) for i in items], total=total, page=page, page_size=page_size)


def _get_collection_or_404(db: Session, collection_id: int) -> CashCollection:
    item = db.get(CashCollection, collection_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Collection not found")
    return item


@router.get("/api/collections/{collection_id}", response_model=CollectionOut)
def get_collection(
    collection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = _get_collection_or_404(db, collection_id)
    if item.staff_id != current_user.id and current_user.role not in (ROLE_MANAGER, ROLE_ADMIN):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    return _to_out(item)


@router.get("/api/collections/{collection_id}/photo")
def get_collection_photo(
    collection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = _get_collection_or_404(db, collection_id)
    if item.staff_id != current_user.id and current_user.role not in (ROLE_MANAGER, ROLE_ADMIN):
        raise HTTPException(status_code=403, detail="Not enough permissions")
    path = _resolve_photo_path(item.photo_path)
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Photo file missing")
    media_type = "image/jpeg" if path.suffix == ".jpg" else f"image/{path.suffix.lstrip('.')}"
    if path.suffix == ".webp":
        media_type = "image/webp"
    return Response(
        content=path.read_bytes(),
        media_type=media_type,
        headers={"Cache-Control": "private, max-age=3600"},
    )


def _ensure_decidable(item: CashCollection, current_user: User, action: str) -> None:
    """Guard for approve/reject.

    - Nobody can decide on their own submission.
    - Collections created by a Manager can only be decided by an Admin.
    - Collections created by a Cash Collector can be decided by Manager or Admin.
    """
    if item.staff_id == current_user.id:
        raise HTTPException(status_code=403, detail=f"You cannot {action} your own collection")
    if item.status != STATUS_PENDING:
        raise HTTPException(status_code=409, detail=f"Collection is already {item.status.lower()}")
    if item.staff.role == ROLE_MANAGER and current_user.role != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail=f"Only an admin can {action} a manager's collection")


@router.post("/api/collections/{collection_id}/approve", response_model=CollectionOut)
def approve_collection(
    collection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    item = _get_collection_or_404(db, collection_id)
    _ensure_decidable(item, current_user, "approve")
    item.status = STATUS_APPROVED
    item.approved_by = current_user.id
    item.decided_at = ist_now_naive()
    item.remark = None
    db.commit()
    db.refresh(item)
    return _to_out(item)


@router.post("/api/collections/{collection_id}/reject", response_model=CollectionOut)
def reject_collection(
    collection_id: int,
    payload: RejectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    item = _get_collection_or_404(db, collection_id)
    _ensure_decidable(item, current_user, "reject")
    item.status = STATUS_REJECTED
    item.approved_by = current_user.id
    item.decided_at = ist_now_naive()
    item.remark = payload.remark.strip()
    db.commit()
    db.refresh(item)
    return _to_out(item)


# ---------------------------------------------------------------------- staff


@router.get("/api/staff", response_model=list[UserOut])
def list_staff(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    """All active people who can record a collection (used by the
    'Collected by' filter on the Transactions view)."""
    return db.query(User).filter(User.active.is_(True)).order_by(User.name).all()


LOGIN_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_.-]{2,49}$")


@router.get("/api/users", response_model=list[UserOut])
def list_users(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    """Staff directory. Managers see only Cash Collector accounts; admins see
    Cash Collectors and Managers."""
    q = db.query(User)
    if not include_inactive:
        q = q.filter(User.active.is_(True))
    if current_user.role == ROLE_MANAGER:
        q = q.filter(User.role == ROLE_STAFF)
    else:
        q = q.filter(User.role.in_([ROLE_MANAGER, ROLE_STAFF]))
    return q.order_by(User.role, User.name).all()


@router.post("/api/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    """Create a staff member. Managers can create Cash Collector (STAFF)
    accounts only; admins can create Managers and Cash Collectors."""
    if payload.role == ROLE_MANAGER and current_user.role != ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Only an admin can create a Manager account")
    login_id = payload.login_id.strip().lower()
    if not LOGIN_ID_RE.match(login_id):
        raise HTTPException(
            status_code=422,
            detail="Login ID must be 3-50 characters: letters, digits, dot, dash or underscore",
        )
    if db.query(User).filter(User.login_id == login_id).first():
        raise HTTPException(status_code=409, detail="Login ID already exists")
    user = User(
        login_id=login_id,
        name=payload.name.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _get_manageable_user(db: Session, user_id: int, current_user: User) -> User:
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    if target.role == ROLE_ADMIN:
        raise HTTPException(status_code=403, detail="Admin accounts cannot be modified here")
    if current_user.role == ROLE_MANAGER and target.role != ROLE_STAFF:
        raise HTTPException(status_code=403, detail="Managers can only manage Cash Collector accounts")
    return target


@router.put("/api/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    target = _get_manageable_user(db, user_id, current_user)
    if target.id == current_user.id:
        if payload.active is False:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
        if payload.role is not None and payload.role != target.role:
            raise HTTPException(status_code=400, detail="You cannot change your own role")
    if payload.role is not None and payload.role != target.role:
        if current_user.role != ROLE_ADMIN:
            raise HTTPException(status_code=403, detail="Only an admin can change roles")
        target.role = payload.role
    if payload.name is not None:
        name = payload.name.strip()
        if not name:
            raise HTTPException(status_code=422, detail="Name cannot be empty")
        target.name = name
    if payload.active is not None:
        target.active = payload.active
    db.commit()
    db.refresh(target)
    return target


@router.put("/api/users/{user_id}/password", response_model=UserOut)
def reset_user_password(
    user_id: int,
    payload: PasswordReset,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(ROLE_MANAGER, ROLE_ADMIN)),
):
    """Set a new password for a staff member. Managers can reset Cash
    Collector passwords only; admins can reset Managers and Cash Collectors."""
    target = _get_manageable_user(db, user_id, current_user)
    target.password_hash = hash_password(payload.password)
    db.commit()
    db.refresh(target)
    return target


# ---------------------------------------------------------------------- stats


def _count(db: Session, *filters) -> StatusCount:
    amount, count = (
        db.query(func.coalesce(func.sum(CashCollection.amount), 0), func.count(CashCollection.id))
        .filter(*filters)
        .one()
    )
    return StatusCount(amount=float(amount), count=int(count))


@router.get("/api/stats", response_model=StatsOut)
def stats(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(ROLE_ADMIN)),
):
    today = ist_now_naive().date()
    month_start = today.replace(day=1)
    return StatsOut(
        all_time=_count(db, CashCollection.status != STATUS_REJECTED),
        approved=_count(db, CashCollection.status == STATUS_APPROVED),
        pending=_count(db, CashCollection.status == STATUS_PENDING),
        rejected=_count(db, CashCollection.status == STATUS_REJECTED),
        today_approved=_count(
            db,
            CashCollection.status == STATUS_APPROVED,
            CashCollection.created_at >= datetime.combine(today, time.min),
            CashCollection.created_at < datetime.combine(today + timedelta(days=1), time.min),
        ),
        month_approved=_count(
            db,
            CashCollection.status == STATUS_APPROVED,
            CashCollection.created_at >= datetime.combine(month_start, time.min),
        ),
    )


# -------------------------------------------------------------------- health


@router.get("/health")
def health():
    """Liveness probe — no database dependency."""
    return {"status": "ok", "service": "cashmanagement-api"}


@router.get("/health/db")
def health_db(db: Session = Depends(get_db)):
    """Readiness probe — verifies the dedicated database is reachable."""
    from sqlalchemy import text

    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": settings.MYSQL_DB}
