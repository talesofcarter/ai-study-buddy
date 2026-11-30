import re
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from pydantic.alias_generators import to_camel

NOTES_MIN = 200
NOTES_MAX = 8000  # keep in sync with apps/web/src/lib/validation.ts

Difficulty = Literal["unrated", "easy", "medium", "hard"]
SubjectId = Literal[
    "math", "science", "history", "language", "cs", "biology", "physics", "chemistry", "general"
]


class CamelModel(BaseModel):
    """JSON uses camelCase (what the frontend types expect); Python uses snake_case."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


# ── auth ─────────────────────────────────────────────────────────────
class LoginIn(CamelModel):
    name: str
    email: EmailStr

    @field_validator("name")
    @classmethod
    def _name(cls, value: str) -> str:
        value = re.sub(r"\s+", " ", value.strip())
        if not 2 <= len(value) <= 60:
            raise ValueError("Enter a name between 2 and 60 characters.")
        return value

    @field_validator("email")
    @classmethod
    def _email(cls, value: str) -> str:
        return value.strip().lower()


class UserOut(CamelModel):
    name: str
    email: str
    created_at: datetime


class LoginOut(CamelModel):
    token: str
    user: UserOut


# ── usage ────────────────────────────────────────────────────────────
class UsageOut(CamelModel):
    limit: int
    used: int
    remaining: int
    locked_until: datetime | None


# ── archive ──────────────────────────────────────────────────────────
class StudySetOut(CamelModel):
    id: uuid.UUID
    title: str
    subjects: list[str]
    created_at: datetime


class FlashcardOut(CamelModel):
    id: uuid.UUID
    study_set_id: uuid.UUID
    question: str
    answer: str
    explanation: str
    tags: list[str]
    difficulty: Difficulty
    bookmarked: bool
    created_at: datetime


class ArchiveOut(CamelModel):
    sets: list[StudySetOut]
    cards: list[FlashcardOut]


class SetPatch(CamelModel):
    title: str

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        value = value.strip()
        if not 1 <= len(value) <= 80:
            raise ValueError("Give the set a name of up to 80 characters.")
        return value


class CardPatch(CamelModel):
    difficulty: Difficulty | None = None
    bookmarked: bool | None = None


# ── generation ───────────────────────────────────────────────────────
class GenerateIn(CamelModel):
    text: str
    subjects: list[SubjectId] = Field(min_length=1, max_length=9)
    title: str = Field(default="", max_length=80)

    @field_validator("text")
    @classmethod
    def _text(cls, value: str) -> str:
        value = value.strip()
        if len(value) < NOTES_MIN:
            raise ValueError(f"Add a little more detail: at least {NOTES_MIN} characters are needed.")
        if len(value) > NOTES_MAX:
            raise ValueError(f"Notes are limited to {NOTES_MAX:,} characters.")
        return value

    @field_validator("subjects")
    @classmethod
    def _subjects(cls, value: list[str]) -> list[str]:
        return list(dict.fromkeys(value))

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        return value.strip()


class GenerateOut(CamelModel):
    set: StudySetOut
    cards: list[FlashcardOut]
    usage: UsageOut
