import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.deps import current_user
from app.models import Flashcard, StudySet, User
from app.schemas import ArchiveOut, CardPatch, FlashcardOut, SetPatch, StudySetOut

router = APIRouter(tags=["archive"])

# Someone else's id and a nonexistent id look identical: both are 404.
_NOT_FOUND = HTTPException(status_code=404, detail="That item isn't in your archive.")


@router.get("/archive", response_model=ArchiveOut)
async def get_archive(
    user: User = Depends(current_user), session: AsyncSession = Depends(get_session)
) -> dict:
    sets = await session.scalars(
        select(StudySet).where(StudySet.user_id == user.id).order_by(StudySet.created_at.desc())
    )
    cards = await session.scalars(
        select(Flashcard)
        .where(Flashcard.user_id == user.id)
        .order_by(Flashcard.study_set_id, Flashcard.position)
    )
    return {"sets": sets.all(), "cards": cards.all()}


@router.patch("/sets/{set_id}", response_model=StudySetOut)
async def rename_set(
    set_id: uuid.UUID,
    body: SetPatch,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> StudySet:
    study_set = await session.scalar(
        select(StudySet).where(StudySet.id == set_id, StudySet.user_id == user.id)
    )
    if study_set is None:
        raise _NOT_FOUND
    study_set.title = body.title
    await session.commit()
    return study_set


@router.delete("/sets/{set_id}", status_code=204)
async def delete_set(
    set_id: uuid.UUID,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> None:
    result = await session.execute(
        delete(StudySet).where(StudySet.id == set_id, StudySet.user_id == user.id)
    )
    if result.rowcount == 0:
        raise _NOT_FOUND
    await session.commit()  # cards go with it (ON DELETE CASCADE)


@router.patch("/cards/{card_id}", response_model=FlashcardOut)
async def update_card(
    card_id: uuid.UUID,
    body: CardPatch,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> Flashcard:
    changes = {k: v for k, v in body.model_dump(exclude_unset=True).items() if v is not None}
    card = await session.scalar(
        select(Flashcard).where(Flashcard.id == card_id, Flashcard.user_id == user.id)
    )
    if card is None:
        raise _NOT_FOUND
    for field, value in changes.items():
        setattr(card, field, value)
    await session.commit()
    return card


@router.delete("/cards/{card_id}", status_code=204)
async def delete_card(
    card_id: uuid.UUID,
    user: User = Depends(current_user),
    session: AsyncSession = Depends(get_session),
) -> None:
    card = await session.scalar(
        select(Flashcard).where(Flashcard.id == card_id, Flashcard.user_id == user.id)
    )
    if card is None:
        raise _NOT_FOUND
    set_id = card.study_set_id
    await session.delete(card)
    await session.flush()
    remaining = await session.scalar(
        select(func.count()).select_from(Flashcard).where(Flashcard.study_set_id == set_id)
    )
    if remaining == 0:  # mirrors the frontend: an empty set disappears
        await session.execute(delete(StudySet).where(StudySet.id == set_id, StudySet.user_id == user.id))
    await session.commit()
