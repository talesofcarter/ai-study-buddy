from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.limiter import limiter
from app.core.security import create_access_token
from app.db.session import get_session
from app.deps import current_user
from app.models import User
from app.schemas import LoginIn, LoginOut, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginOut)
@limiter.limit(get_settings().login_rate)
async def login(
    request: Request, body: LoginIn, session: AsyncSession = Depends(get_session)
) -> LoginOut:
    """Name + email, no password. Creates the account on first sign-in.

    An existing account keeps its stored name, so signing in with someone
    else's email can't rename them.
    """
    await session.execute(
        pg_insert(User)
        .values(email=body.email, name=body.name)
        .on_conflict_do_nothing(index_elements=[User.email])
    )
    await session.commit()
    user = await session.scalar(select(User).where(User.email == body.email))
    assert user is not None
    return LoginOut(token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
async def me(user: User = Depends(current_user)) -> User:
    return user
