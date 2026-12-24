"""Domain models.

Roles:     STAFF (collects cash) / MANAGER (approves) / ADMIN (full view)
Statuses:  PENDING -> APPROVED | REJECTED
"""
from datetime import datetime
from decimal import Decimal

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship

from core.ist import ist_now_naive
from db.base_class import Base

ROLE_STAFF = "STAFF"
ROLE_MANAGER = "MANAGER"
ROLE_ADMIN = "ADMIN"

STATUS_PENDING = "PENDING"
STATUS_APPROVED = "APPROVED"
STATUS_REJECTED = "REJECTED"


class User(Base):
    __tablename__ = "user"

    id = Column(Integer, primary_key=True, index=True)
    login_id = Column(String(50), unique=True, nullable=False, index=True)
    name = Column(String(100), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(16), nullable=False, default=ROLE_STAFF)
    active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=ist_now_naive)

    collections = relationship("CashCollection", back_populates="staff", foreign_keys="CashCollection.staff_id")


class CashCategory(Base):
    __tablename__ = "cash_category"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False)
    active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=ist_now_naive)


class CashCollection(Base):
    __tablename__ = "cash_collection"

    id = Column(Integer, primary_key=True, index=True)
    staff_id = Column(Integer, ForeignKey("user.id"), nullable=False, index=True)
    category_id = Column(Integer, ForeignKey("cash_category.id"), nullable=False, index=True)
    amount = Column(Numeric(14, 2), nullable=False)
    photo_path = Column(String(300), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    note = Column(String(500), nullable=True)
    status = Column(String(16), nullable=False, default=STATUS_PENDING, index=True)
    remark = Column(String(500), nullable=True)          # manager's reject reason
    approved_by = Column(Integer, ForeignKey("user.id"), nullable=True)
    created_at = Column(DateTime, nullable=False, default=ist_now_naive, index=True)
    decided_at = Column(DateTime, nullable=True)

    staff = relationship("User", foreign_keys=[staff_id], back_populates="collections")
    category = relationship("CashCategory")
    decider = relationship("User", foreign_keys=[approved_by])
