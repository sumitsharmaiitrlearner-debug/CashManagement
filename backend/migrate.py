"""Create tables for all models registered on Base.

Run from the backend directory:  ./venv/bin/python migrate.py
"""
from db.base_class import Base
import db.models  # noqa: F401  (registers models on Base)
from db.session import engine


def migrate() -> None:
    Base.metadata.create_all(bind=engine)
    print(f"migrate ok ({len(Base.metadata.tables)} tables)")


if __name__ == "__main__":
    migrate()
