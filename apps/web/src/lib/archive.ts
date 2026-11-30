import { isSubjectId } from "../data/subjects";
import type { Archive, Difficulty, Flashcard, StudySet } from "../types";
import { isRecord } from "./guards";

export const EMPTY_ARCHIVE: Archive = { sets: [], cards: [] };

const DIFFICULTIES: readonly string[] = ["unrated", "easy", "medium", "hard"];

function isDifficulty(value: unknown): value is Difficulty {
  return typeof value === "string" && DIFFICULTIES.includes(value);
}

export function parseList<T>(
  raw: unknown,
  parseItem: (item: unknown) => T | null,
): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item: unknown) => {
    const parsed = parseItem(item);
    return parsed ? [parsed] : [];
  });
}

export function parseSet(raw: unknown): StudySet | null {
  if (!isRecord(raw)) return null;
  const { id, title, subjects, createdAt } = raw;
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof createdAt !== "string" ||
    !Array.isArray(subjects)
  ) {
    return null;
  }
  return { id, title, subjects: subjects.filter(isSubjectId), createdAt };
}

export function parseCard(raw: unknown): Flashcard | null {
  if (!isRecord(raw)) return null;
  const { id, studySetId, question, answer, createdAt } = raw;
  if (
    typeof id !== "string" ||
    typeof studySetId !== "string" ||
    typeof question !== "string" ||
    typeof answer !== "string" ||
    typeof createdAt !== "string"
  ) {
    return null;
  }
  return {
    id,
    studySetId,
    question,
    answer,
    explanation: typeof raw.explanation === "string" ? raw.explanation : "",
    tags: Array.isArray(raw.tags)
      ? raw.tags.filter(
          (tag: unknown): tag is string => typeof tag === "string",
        )
      : [],
    difficulty: isDifficulty(raw.difficulty) ? raw.difficulty : "unrated",
    bookmarked: raw.bookmarked === true,
    createdAt,
  };
}

export function addSetToArchive(
  archive: Archive,
  set: StudySet,
  cards: readonly Flashcard[],
): Archive {
  return {
    sets: [set, ...archive.sets],
    cards: [...archive.cards, ...cards],
  };
}

export function removeSetFromArchive(archive: Archive, setId: string): Archive {
  return {
    sets: archive.sets.filter((set) => set.id !== setId),
    cards: archive.cards.filter((card) => card.studySetId !== setId),
  };
}

function mapCard(
  archive: Archive,
  cardId: string,
  update: (card: Flashcard) => Flashcard,
): Archive {
  let changed = false;
  const cards = archive.cards.map((card) => {
    if (card.id !== cardId) return card;
    const next = update(card);
    if (next !== card) changed = true;
    return next;
  });
  return changed ? { ...archive, cards } : archive;
}

export function rateCardInArchive(
  archive: Archive,
  cardId: string,
  difficulty: Difficulty,
): Archive {
  return mapCard(archive, cardId, (card) =>
    card.difficulty === difficulty ? card : { ...card, difficulty },
  );
}

export function toggleBookmarkInArchive(
  archive: Archive,
  cardId: string,
): Archive {
  return mapCard(archive, cardId, (card) => ({
    ...card,
    bookmarked: !card.bookmarked,
  }));
}

/** Removing a set's last card removes the (now empty) set too. */
export function removeCardFromArchive(
  archive: Archive,
  cardId: string,
): Archive {
  const target = archive.cards.find((card) => card.id === cardId);
  if (!target) return archive;
  const cards = archive.cards.filter((card) => card.id !== cardId);
  const setHasCards = cards.some(
    (card) => card.studySetId === target.studySetId,
  );
  return {
    sets: setHasCards
      ? archive.sets
      : archive.sets.filter((set) => set.id !== target.studySetId),
    cards,
  };
}

export function renameSetInArchive(
  archive: Archive,
  setId: string,
  title: string,
): Archive {
  const next = title.trim();
  if (next.length === 0) return archive;
  return {
    ...archive,
    sets: archive.sets.map((set) =>
      set.id === setId ? { ...set, title: next } : set,
    ),
  };
}
