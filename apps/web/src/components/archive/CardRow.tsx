import { memo, useId, useState } from "react";
import { Bookmark, ChevronDown, Trash2 } from "lucide-react";
import { RATINGS } from "../../data/difficulty";
import { cn } from "../../lib/cn";
import type { Difficulty, Flashcard } from "../../types";
import { Button } from "../ui/Button";
import { Highlight } from "../ui/Highlight";
import { RatingControl } from "./RatingControl";

const pad = (value: number): string => String(value).padStart(2, "0");

interface CardRowProps {
  card: Flashcard;
  number: number;
  query: string;
  onRate: (cardId: string, difficulty: Difficulty) => void;
  onToggleBookmark: (cardId: string) => void;
  onDelete: (cardId: string) => void;
}

export const CardRow = memo(function CardRow({
  card,
  number,
  query,
  onRate,
  onToggleBookmark,
  onDelete,
}: CardRowProps) {
  const [open, setOpen] = useState(false);
  const answerId = useId();
  const rating = RATINGS.find((item) => item.id === card.difficulty);

  return (
    <li>
      <article className={cn("transition-colors", open && "bg-bg/50")}>
        <div className="flex items-start gap-1 px-3 sm:px-5">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={answerId}
            onClick={() => setOpen((value) => !value)}
            className="flex min-h-14 min-w-0 flex-1 items-start gap-3 rounded-ctl py-3 text-left sm:gap-4"
          >
            <span
              aria-hidden="true"
              className="w-6 shrink-0 pt-0.5 font-card text-sm font-semibold tabular-nums text-muted"
            >
              {pad(number)}
            </span>
            <span className="min-w-0 flex-1 font-card text-base leading-6">
              <Highlight text={card.question} query={query} />
            </span>
            <span className="flex shrink-0 items-center gap-2 pt-0.5 text-xs text-muted">
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 rounded-full",
                  rating ? rating.dot : "border border-line/40",
                )}
              />
              <span className="sr-only sm:not-sr-only">
                {rating ? rating.label : "Unrated"}
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform motion-reduce:transition-none",
                  open && "rotate-180",
                )}
                aria-hidden="true"
              />
            </span>
          </button>
          <button
            type="button"
            aria-pressed={card.bookmarked}
            aria-label={card.bookmarked ? "Remove bookmark" : "Bookmark card"}
            onClick={() => onToggleBookmark(card.id)}
            className="mt-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl hover:bg-sunken"
          >
            <Bookmark
              className={cn("h-5 w-5", card.bookmarked && "fill-accent")}
              aria-hidden="true"
            />
          </button>
        </div>

        <div
          id={answerId}
          hidden={!open}
          className="flex flex-col gap-4 pb-4 pl-12 pr-4 sm:pl-15 sm:pr-5"
        >
          <div className="flex flex-col gap-1.5 border-l-2 border-edge pl-4">
            <p className="font-card leading-7">
              <Highlight text={card.answer} query={query} />
            </p>
            {card.explanation ? (
              <p className="text-sm leading-6 text-muted">
                <Highlight text={card.explanation} query={query} />
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <RatingControl
              value={card.difficulty}
              onChange={(next) => onRate(card.id, next)}
            />
            <Button
              variant="ghost"
              aria-label="Delete card"
              onClick={() => onDelete(card.id)}
              className="px-3"
            >
              <Trash2 className="h-5 w-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </article>
    </li>
  );
});
