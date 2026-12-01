import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "../../lib/cn";
import { Button } from "./Button";

type Slot = number | "gap-start" | "gap-end";

function slotsFor(page: number, count: number): Slot[] {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index);
  const slots: Slot[] = [0];
  const from = Math.max(1, page - 1);
  const to = Math.min(count - 2, page + 1);
  if (from > 1) slots.push("gap-start");
  for (let index = from; index <= to; index += 1) slots.push(index);
  if (to < count - 2) slots.push("gap-end");
  slots.push(count - 1);
  return slots;
}

interface PaginationProps {
  /** Zero-based index of the current page. */
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
  label: string;
  className?: string;
}

export function Pagination({
  page,
  pageCount,
  onChange,
  label,
  className,
}: PaginationProps) {
  if (pageCount <= 1) return null;

  return (
    <nav
      aria-label={label}
      className={cn("flex items-center justify-between gap-3", className)}
    >
      <Button
        variant="secondary"
        aria-label="Previous page"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
        className="px-3 sm:px-5"
      >
        <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        <span className="hidden sm:inline">Previous</span>
      </Button>

      <ul className="flex items-center gap-1">
        {slotsFor(page, pageCount).map((slot) =>
          typeof slot === "number" ? (
            <li key={slot}>
              <button
                type="button"
                aria-label={`Page ${slot + 1}`}
                aria-current={slot === page ? "page" : undefined}
                onClick={() => onChange(slot)}
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center rounded-ctl border px-2 text-sm font-bold tabular-nums transition-colors",
                  slot === page
                    ? "border-[1.5px] border-edge bg-accent text-on-accent"
                    : "border-transparent hover:bg-sunken",
                )}
              >
                {slot + 1}
              </button>
            </li>
          ) : (
            <li key={slot} aria-hidden="true" className="px-1 text-muted">
              …
            </li>
          ),
        )}
      </ul>

      <Button
        variant="secondary"
        aria-label="Next page"
        disabled={page === pageCount - 1}
        onClick={() => onChange(page + 1)}
        className="px-3 sm:px-5"
      >
        <span className="hidden sm:inline">Next</span>
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </Button>
    </nav>
  );
}
