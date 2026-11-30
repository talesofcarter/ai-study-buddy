"""Three generations, then a 24-hour lockout.

Design notes
- The slot is *reserved* (and committed) before the slow LLM call, under a row
  lock, so parallel requests can't squeeze past the limit.
- If generation or saving fails, the slot is handed back: a failure never
  costs the user a trial.
- Lockout expiry is applied lazily on the next read/reserve, so no cron job.
"""
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models import User
from app.schemas import UsageOut


class QuotaExhausted(Exception):
    def __init__(self, retry_at: datetime) -> None:
        super().__init__("Generation quota exhausted")
        self.retry_at = retry_at


@dataclass(frozen=True)
class Reservation:
    used: int
    # Set only when *this* reservation triggered the lockout (so a refund can undo it).
    locked_until: datetime | None


def _now() -> datetime:
    return datetime.now(timezone.utc)


def build_usage(used: int, locked_until: datetime | None, now: datetime | None = None) -> UsageOut:
    limit = get_settings().generation_limit
    now = now or _now()
    if locked_until is not None and locked_until <= now:
        used, locked_until = 0, None  # lockout over
    remaining = 0 if locked_until is not None else max(0, limit - used)
    return UsageOut(limit=limit, used=used, remaining=remaining, locked_until=locked_until)


async def _locked_user(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    stmt = (
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    return await session.scalar(stmt)


async def reserve_generation(session: AsyncSession, user_id: uuid.UUID) -> Reservation:
    settings = get_settings()
    now = _now()
    user = await _locked_user(session, user_id)
    if user is None:
        raise LookupError("user not found")

    if user.locked_until is not None:
        if user.locked_until > now:
            retry_at = user.locked_until
            await session.rollback()
            raise QuotaExhausted(retry_at)
        user.generations_used = 0
        user.locked_until = None

    user.generations_used += 1
    lock: datetime | None = None
    if user.generations_used >= settings.generation_limit:
        lock = now + timedelta(hours=settings.lockout_hours)
        user.locked_until = lock

    used = user.generations_used
    await session.commit()
    return Reservation(used=used, locked_until=lock)


async def release_generation(
    session: AsyncSession, user_id: uuid.UUID, reservation: Reservation
) -> None:
    await session.rollback()  # clear any failed transaction first
    user = await _locked_user(session, user_id)
    if user is None:
        return
    user.generations_used = max(0, user.generations_used - 1)
    if reservation.locked_until is not None and user.locked_until == reservation.locked_until:
        user.locked_until = None
    await session.commit()
