import {
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence } from "framer-motion";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Bookmark, Focus, Trash2 } from "lucide-react";
import { ArchiveStatusNotice } from "../archive/ArchiveStatusNotice";
import { CardCount } from "../archive/CardCount";
import { CardRow } from "../archive/CardRow";
import { SetTitle } from "../archive/SetTitle";
import { StatStrip } from "../archive/StatStrip";
import { FocusMode } from "../focus/FocusMode";
import { Button, buttonStyles } from "../ui/Button";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { EmptyState } from "../ui/EmptyState";
import { chipStyles, FilterChips, type ChipOption } from "../ui/FilterChips";
import { Pagination } from "../ui/Pagination";
import { SearchField } from "../ui/SearchField";
import { SelectField } from "../ui/SelectField";
import { subjectLabel } from "../../data/subjects";
import { useArchive } from "../../hooks/useArchive";
import { useRetained } from "../../hooks/useRetained";
import {
  countByDifficulty,
  filterCards,
  normalizeQuery,
  sortCards,
} from "../../lib/archiveQuery";
import { formatDate, plural } from "../../lib/format";
import type { CardSort, Difficulty, Flashcard } from "../../types";

/** Cards per page. */
const PAGE_SIZE = 5;

type Pending =
  | { readonly kind: "set" }
  | { readonly kind: "card"; readonly cardId: string }
  | null;

const NO_CARDS: readonly Flashcard[] = [];

const SORT_OPTIONS: readonly { value: CardSort; label: string }[] = [
  { value: "original", label: "Original order" },
  { value: "hardest", label: "Hardest first" },
  { value: "easiest", label: "Easiest first" },
];

export function SetScreen() {
  const { setId } = useParams<{ setId: string }>();
  const navigate = useNavigate();
  const {
    sets,
    cards,
    status,
    reload,
    rateCard,
    toggleBookmark,
    removeCard,
    renameSet,
    removeSet,
  } = useArchive();

  const set = sets.find((candidate) => candidate.id === setId);
  const setCards = useMemo(
    () => cards.filter((card) => card.studySetId === setId),
    [cards, setId],
  );
  const live = useMemo(
    () => (set ? { set, cards: setCards } : null),
    [set, setCards],
  );
  // Keeps the page intact through its exit fade after the set is deleted.
  const data = useRetained(live);

  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | "all">("all");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [sort, setSort] = useState<CardSort>("original");
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState<Pending>(null);
  const [focusing, setFocusing] = useState(false);
  const statusRef = useRef<HTMLParagraphElement>(null);

  const deferredQuery = useDeferredValue(query);
  const highlight = normalizeQuery(deferredQuery);
  const allCards = data?.cards ?? NO_CARDS;

  const visible = useMemo(
    () =>
      sortCards(
        filterCards(allCards, {
          query: deferredQuery,
          difficulty,
          bookmarkedOnly,
        }),
        sort,
      ),
    [allCards, deferredQuery, difficulty, bookmarkedOnly, sort],
  );
  const counts = useMemo(() => countByDifficulty(allCards), [allCards]);

  // Deleting cards can leave the current page past the end; clamp it.
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount - 1);
  const start = currentPage * PAGE_SIZE;
  const pageCards = useMemo(
    () => visible.slice(start, start + PAGE_SIZE),
    [visible, start],
  );

  const requestDeleteCard = useCallback(
    (cardId: string) => setPending({ kind: "card", cardId }),
    [],
  );

  if (!data && status !== "ready") {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:py-20">
        <ArchiveStatusNotice status={status} onRetry={reload} />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:py-20">
        <EmptyState
          title="That set isn't in this archive"
          description="It may have been deleted, or it belongs to a different profile."
          action={
            <Link to="/archive" className={buttonStyles("secondary")}>
              Back to the archive
            </Link>
          }
        />
      </div>
    );
  }

  const { set: current } = data;
  const total = allCards.length;
  const bookmarkedCount = allCards.filter((card) => card.bookmarked).length;
  const filtered =
    query.trim().length > 0 || difficulty !== "all" || bookmarkedOnly;

  const difficultyOptions: readonly ChipOption<Difficulty | "all">[] = [
    { value: "all", label: "All", count: total },
    { value: "unrated", label: "Unrated", count: counts.unrated },
    { value: "easy", label: "Easy", count: counts.easy },
    { value: "medium", label: "Medium", count: counts.medium },
    { value: "hard", label: "Hard", count: counts.hard },
  ];

  const clearFilters = (): void => {
    setQuery("");
    setDifficulty("all");
    setBookmarkedOnly(false);
    setPage(0);
  };

  // Moving to another page lands on the status line, which sits just above the list.
  const goToPage = (next: number): void => {
    setPage(next);
    window.requestAnimationFrame(() => statusRef.current?.focus());
  };

  const confirmDelete = (): void => {
    if (!pending) return;
    if (pending.kind === "set") {
      removeSet(current.id);
      navigate("/archive");
    } else {
      const wasLast = total === 1;
      removeCard(pending.cardId);
      if (wasLast) navigate("/archive");
      // The deleted row had focus; land on the result count instead of <body>.
      else window.requestAnimationFrame(() => statusRef.current?.focus());
    }
    setPending(null);
  };

  const dialog =
    pending?.kind === "set"
      ? {
          title: `Delete “${current.title}”?`,
          description: `This removes the set and its ${plural(total, "card")} from your archive. This can't be undone.`,
          confirmLabel: "Delete set",
        }
      : {
          title: "Delete this card?",
          description:
            total === 1
              ? "This is the last card in the set, so the set will be removed too. This can't be undone."
              : "It will be removed from the set. This can't be undone.",
          confirmLabel: "Delete card",
        };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12">
      <header className="flex flex-col gap-3">
        <Link
          to="/archive"
          className="-ml-1 inline-flex min-h-11 items-center gap-1.5 self-start rounded-ctl px-1 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Archive
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <section
            aria-labelledby="set-title"
            className="flex min-w-0 flex-1 basis-72 flex-col gap-1"
          >
            <SetTitle
              title={current.title}
              onRename={(title) => renameSet(current.id, title)}
            />
            <p className="text-muted">
              {plural(total, "card")} · {formatDate(current.createdAt)}
              {current.subjects.length > 0
                ? ` · ${current.subjects.map(subjectLabel).join(" · ")}`
                : ""}
            </p>
          </section>

          <div className="flex shrink-0 gap-2">
            <Button
              onClick={() => setFocusing(true)}
              disabled={visible.length === 0}
            >
              <Focus className="h-5 w-5" aria-hidden="true" />
              Focus mode{filtered ? ` (${visible.length})` : ""}
            </Button>
            <Button
              variant="danger"
              aria-label="Delete set"
              onClick={() => setPending({ kind: "set" })}
              className="px-3 sm:px-5"
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </div>
      </header>

      <StatStrip
        stats={[
          { label: "Cards", value: total },
          { label: "Bookmarked", value: bookmarkedCount },
        ]}
        counts={counts}
      />

      <section aria-label="Cards" className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchField
              className="flex-1"
              label="Search cards in this set"
              placeholder="Search questions, answers, tags…"
              value={query}
              onChange={(value) => {
                setQuery(value);
                setPage(0);
              }}
            />
            <SelectField
              label="Sort"
              value={sort}
              options={SORT_OPTIONS}
              onChange={(value) => {
                setSort(value);
                setPage(0);
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <FilterChips
              label="Filter by difficulty"
              options={difficultyOptions}
              value={difficulty}
              onChange={(value) => {
                setDifficulty(value);
                setPage(0);
              }}
            />
            <span
              aria-hidden="true"
              className="mx-1 hidden h-5 w-px bg-line/25 sm:block"
            />
            <button
              type="button"
              aria-pressed={bookmarkedOnly}
              onClick={() => {
                setBookmarkedOnly((value) => !value);
                setPage(0);
              }}
              className={chipStyles(bookmarkedOnly)}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              Bookmarked
            </button>
          </div>
        </div>

        <CardCount
          ref={statusRef}
          from={visible.length === 0 ? 0 : start + 1}
          to={start + pageCards.length}
          matching={visible.length}
          total={total}
        />

        {visible.length > 0 ? (
          <>
            <ul className="divide-y divide-line/15 overflow-hidden rounded-card border border-line/25 bg-surface shadow-card">
              {pageCards.map((card, position) => (
                <CardRow
                  key={card.id}
                  card={card}
                  number={start + position + 1}
                  query={highlight}
                  onRate={rateCard}
                  onToggleBookmark={toggleBookmark}
                  onDelete={requestDeleteCard}
                />
              ))}
            </ul>
            <Pagination
              page={currentPage}
              pageCount={pageCount}
              onChange={goToPage}
              label="Card pages"
            />
          </>
        ) : (
          <EmptyState
            title="No cards match"
            description="Try different words, or remove a filter."
            action={
              filtered ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        )}
      </section>

      <ConfirmDialog
        open={pending !== null}
        title={dialog.title}
        description={dialog.description}
        confirmLabel={dialog.confirmLabel}
        onConfirm={confirmDelete}
        onCancel={() => setPending(null)}
      />

      <AnimatePresence>
        {focusing ? (
          <FocusMode
            cards={visible}
            title={current.title}
            onRate={rateCard}
            onExit={() => setFocusing(false)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
