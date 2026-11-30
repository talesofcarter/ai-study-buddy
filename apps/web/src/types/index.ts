export type ThemeMode = "light" | "dark";

export type Difficulty = "unrated" | "easy" | "medium" | "hard";

export interface UserProfile {
  readonly name: string;
  readonly email: string;
  readonly createdAt: string; // ISO 8601
}

export interface Flashcard {
  readonly id: string;
  readonly studySetId: string;
  readonly question: string;
  readonly answer: string;
  readonly explanation: string;
  readonly tags: readonly string[];
  readonly difficulty: Difficulty;
  readonly bookmarked: boolean;
  readonly createdAt: string; // ISO 8601
}

export interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly description: string;
  /** Remove once the page ships. */
  readonly status?: "soon";
}

export type SubjectId =
  | "math"
  | "science"
  | "history"
  | "language"
  | "cs"
  | "biology"
  | "physics"
  | "chemistry"
  | "general";

export interface Subject {
  readonly id: SubjectId;
  readonly label: string;
}

/** A group of cards generated together from one set of notes. */
export interface StudySet {
  readonly id: string;
  readonly title: string;
  readonly subjects: readonly SubjectId[];
  readonly createdAt: string; // ISO 8601
}

/** A card as returned by the generator, before the client gives it an identity. */
export interface CardDraft {
  readonly question: string;
  readonly answer: string;
  readonly explanation: string;
  readonly tags: readonly string[];
}

/** Everything one profile has saved. Flat arrays keep search/filter simple. */
export interface Archive {
  readonly sets: readonly StudySet[]; // newest first
  readonly cards: readonly Flashcard[];
}

export interface NewStudySet {
  readonly set: StudySet;
  readonly cards: readonly Flashcard[];
}

export type Rating = Exclude<Difficulty, "unrated">;

export type SetSort = "newest" | "oldest" | "title" | "largest";
export type CardSort = "original" | "hardest" | "easiest";

export interface CardFilter {
  readonly query: string;
  readonly difficulty: Difficulty | "all";
  readonly bookmarkedOnly: boolean;
}

export interface SetFilter {
  readonly query: string;
  readonly subject: SubjectId | "all";
  readonly sort: SetSort;
}

export type DifficultyCounts = Readonly<Record<Difficulty, number>>;

export interface SetSummary {
  readonly set: StudySet;
  readonly total: number;
  /** Cards matching the search text (0 when there is no search). */
  readonly matches: number;
  readonly counts: DifficultyCounts;
}

export interface ProfileInput {
  readonly name: string;
  readonly email: string;
}

/** What the backend says about the caller's generation allowance. */
export interface Usage {
  readonly limit: number;
  readonly used: number;
  readonly remaining: number;
  /** ISO 8601 while locked out, otherwise null. */
  readonly lockedUntil: string | null;
}

export interface Session {
  readonly token: string;
  readonly user: UserProfile;
}
