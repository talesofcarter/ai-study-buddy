# AI Study Buddy API

FastAPI · SQLAlchemy 2 (async) · PostgreSQL on Neon · Alembic.

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # fill in DATABASE_URL, JWT_SECRET, ANTHROPIC_API_KEY
alembic upgrade head            # creates the tables
uvicorn app.main:app --reload   # http://localhost:8000/docs
```

Deploy (Render): build `pip install -r requirements.txt && alembic upgrade head`,
start `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips="*"`.
Set `ENVIRONMENT=production` and `CORS_ORIGINS` to your frontend origin.

| Method | Path | Notes |
|---|---|---|
| GET | /api/health | wakes API and Neon |
| POST | /api/auth/login | `{name, email}` → `{token, user}` |
| GET | /api/auth/me | |
| GET | /api/usage | `{limit, used, remaining, lockedUntil}` |
| POST | /api/generate | `{text, subjects, title?}` → `{set, cards, usage}`; 429 `quota_exhausted` when locked |
| GET | /api/archive | `{sets, cards}` for the caller only |
| PATCH/DELETE | /api/sets/{id} | rename / delete |
| PATCH/DELETE | /api/cards/{id} | `{difficulty?, bookmarked?}` / delete |
