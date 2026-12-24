"""Seed default users and categories. Idempotent — safe to run repeatedly.

Run from the backend directory:  ./venv/bin/python seed.py
"""
from db.models import ROLE_ADMIN, ROLE_MANAGER, ROLE_STAFF, CashCategory, User
from db.session import SessionLocal
from core.security import hash_password

DEFAULT_USERS = [
    ("admin", "Admin@2026!", ROLE_ADMIN, "Administrator"),
    ("manager", "Manager@2026!", ROLE_MANAGER, "Manager"),
    ("staff", "Staff@2026!", ROLE_STAFF, "Staff Demo"),
]

DEFAULT_CATEGORIES = ["Room Bill", "Restaurant", "Advance", "Laundry", "Transport", "Other"]


def seed() -> None:
    db = SessionLocal()
    try:
        for login_id, password, role, name in DEFAULT_USERS:
            existing = db.query(User).filter(User.login_id == login_id).first()
            if existing is None:
                db.add(User(login_id=login_id, name=name, password_hash=hash_password(password), role=role))
                print(f"user created: {login_id} ({role})")
            else:
                print(f"user exists:  {login_id}")

        for name in DEFAULT_CATEGORIES:
            if db.query(CashCategory).filter(CashCategory.name == name).first() is None:
                db.add(CashCategory(name=name))
                print(f"category created: {name}")

        db.commit()
        print("seed ok")
        print("default logins: admin / manager / staff (passwords in this file — change them)")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
