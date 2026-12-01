import logging
import re
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.limiter import limiter
from app.db.session import get_session
from app.deps import current_user
from app.models import Flashcard, StudySet, User
from app.schemas import GenerateIn, GenerateOut, UsageOut
from app.services.llm import LLMError, generate_cards
from app.services.quota import build_usage, release_generation, reserve_generation

log = logging.getLogger(__name__)
router = APIRouter(tags=["generate"])

TITLE_MAX = 48


def derive_title(notes: str) -> str:
    for line in notes.splitlines():
        cleaned = re.sub(r"^[#>*\-\s]+", "", line).strip()
        if cleaned:
            return cleaned if len(cleaned) <= TITLE_MAX else cleaned[: TITLE_MAX - 1].rstrip() + "…"
    return "Untitled set"


@router.get("/usage", response_model=UsageOut)
async def usage(user: User = Depends(current_user)) -> UsageOut:
    return build_usage(user.generations_used, user.locked_until)


@router.post("/generate", response_model=GenerateOut)
@limiter.limit(get_settings().generate_rate)
async def generate(
    request: Request,
    body: GenerateIn,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> dict:
    user_id = user.id
    # Raises QuotaExhausted (-> 429) when the user is locked out.
    reservation = await reserve_generation(session, user_id)

    try:
        drafts = await generate_cards(body.text, list(body.subjects))

        now = datetime.now(timezone.utc)
        study_set = StudySet(
            id=uuid.uuid4(),
            user_id=user_id,
            title=body.title or derive_title(body.text),
            subjects=list(body.subjects),
            created_at=now,
        )
        cards = [
            Flashcard(
                id=uuid.uuid4(),
                study_set_id=study_set.id,
                user_id=user_id,
                position=position,
                question=draft.question,
                answer=draft.answer,
                explanation=draft.explanation,
                tags=draft.tags or list(body.subjects),
                created_at=now,
            )
            for position, draft in enumerate(drafts)
        ]
        session.add(study_set)
        await session.flush()  
        session.add_all(cards)
        await session.commit()
    except LLMError as exc:
        await release_generation(session, user_id, reservation)
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        log.exception("Generation failed after reserving a slot")
        await release_generation(session, user_id, reservation)
        raise HTTPException(
            status_code=500,
            detail="Something went wrong while saving your cards. This didn't use up a generation.",
        ) from exc

    return {
        "set": study_set,
        "cards": cards,
        "usage": build_usage(reservation.used, reservation.locked_until),
    }
