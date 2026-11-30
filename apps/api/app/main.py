from fastapi import APIRouter, Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.config import get_settings
from app.core.limiter import limiter
from app.db.session import get_session
from app.routers import archive, auth, generate
from app.services.quota import QuotaExhausted

settings = get_settings()

app = FastAPI(
    title="AI Study Buddy API",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/openapi.json",
)
app.state.limiter = limiter

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,
)


# Every error leaves as {"error": "...", "code": "..."}: the shape the frontend reads.
@app.exception_handler(StarletteHTTPException)
async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    message = exc.detail if isinstance(exc.detail, str) else "The request failed."
    return JSONResponse({"error": message}, status_code=exc.status_code, headers=exc.headers)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    message = str(first.get("msg", "Invalid request.")).removeprefix("Value error, ")
    return JSONResponse({"error": message, "code": "validation_error"}, status_code=422)


@app.exception_handler(QuotaExhausted)
async def quota_error(_: Request, exc: QuotaExhausted) -> JSONResponse:
    hours = settings.lockout_hours
    return JSONResponse(
        {
            "error": f"You've used all {settings.generation_limit} of your generations. "
            f"Try again in {hours} hours.",
            "code": "quota_exhausted",
            "retryAt": exc.retry_at.isoformat(),
        },
        status_code=429,
    )


@app.exception_handler(RateLimitExceeded)
async def rate_limited(_: Request, __: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        {"error": "Too many requests. Wait a moment and try again.", "code": "rate_limited"},
        status_code=429,
    )


api = APIRouter(prefix="/api")


@api.get("/health", tags=["health"])
async def health(session: AsyncSession = Depends(get_session)) -> dict:
    # Touching the database also wakes Neon's compute, so the first real request is fast.
    await session.execute(text("SELECT 1"))
    return {"status": "ok"}


api.include_router(auth.router)
api.include_router(generate.router)
api.include_router(archive.router)
app.include_router(api)
