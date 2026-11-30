import uuid
from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.db.url import to_async_url

_url, _ssl_args = to_async_url(get_settings().database_url)

engine = create_async_engine(
    _url,
    pool_size=5,
    max_overflow=5,
    pool_pre_ping=True,  # Neon suspends idle computes; drop dead connections quietly
    pool_recycle=300,
    connect_args={
        **_ssl_args,
        # Required when going through Neon's PgBouncer (pooled) endpoint.
        "statement_cache_size": 0,
        "prepared_statement_name_func": lambda: f"__asyncpg_{uuid.uuid4()}__",
    },
)

SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as session:
        yield session
