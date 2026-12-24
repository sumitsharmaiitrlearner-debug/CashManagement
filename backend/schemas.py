"""Pydantic request/response models."""
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field


class UserOut(BaseModel):
    id: int
    login_id: str
    name: str
    role: str
    active: bool = True

    model_config = {"from_attributes": True}


class LoginRequest(BaseModel):
    login_id: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=200)


class UserCreate(BaseModel):
    login_id: str = Field(min_length=3, max_length=50)
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=6, max_length=200)
    role: Literal["STAFF", "MANAGER"]


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    role: Optional[Literal["STAFF", "MANAGER"]] = None
    active: Optional[bool] = None


class PasswordReset(BaseModel):
    password: str = Field(min_length=6, max_length=200)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CategoryOut(BaseModel):
    id: int
    name: str
    active: bool

    model_config = {"from_attributes": True}


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=50)


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=50)
    active: Optional[bool] = None


class RejectRequest(BaseModel):
    remark: str = Field(min_length=3, max_length=500)


class CollectionOut(BaseModel):
    id: int
    amount: float
    status: str
    remark: Optional[str] = None
    note: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    photo_url: str
    created_at: datetime
    decided_at: Optional[datetime] = None
    staff: UserOut
    category: CategoryOut
    decided_by: Optional[UserOut] = None

    model_config = {"from_attributes": True}


class CollectionPage(BaseModel):
    items: list[CollectionOut]
    total: int
    page: int
    page_size: int


class StatusCount(BaseModel):
    amount: float
    count: int


class StatsOut(BaseModel):
    all_time: StatusCount
    approved: StatusCount
    pending: StatusCount
    rejected: StatusCount
    today_approved: StatusCount
    month_approved: StatusCount


StatusFilter = Literal["PENDING", "APPROVED", "REJECTED"]
