"""India Standard Time helpers.

All timestamps are stored as naive IST datetimes (the business operates in a
single timezone), matching how the app displays them.
"""
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))


def ist_now() -> datetime:
    """Current time as an aware IST datetime."""
    return datetime.now(IST)


def ist_now_naive() -> datetime:
    """Current time as a naive IST datetime (for DB columns)."""
    return ist_now().replace(tzinfo=None)
