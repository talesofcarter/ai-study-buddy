import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { subjectLabel } from "../../data/subjects";
import { formatDate, plural } from "../../lib/format";
import type { SetSummary } from "../../types";
import { Highlight } from "../ui/Highlight";
import { MasteryBar } from "./MasteryBar";

interface SetCardProps {
  summary: SetSummary;
  query: string;
}

/** One row of the archive list. Render inside a divided <ul>. */
export function SetCard({ summary, query }: SetCardProps) {
  const { set, total, matches, counts } = summary;
  const easyShare = total > 0 ? Math.round((counts.easy / total) * 100) : 0;

  return (
    <li>
      <Link
        to={`/archive/${set.id}`}
        className="group flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-sunken/60 sm:flex-row sm:items-center sm:gap-6"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 className="truncate font-card text-lg font-semibold leading-snug">
            <Highlight text={set.title} query={query} />
          </h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
            <span>
              {plural(total, "card")} · {formatDate(set.createdAt)}
            </span>
            {set.subjects.length > 0 ? (
              <ul aria-label="Subjects" className="flex flex-wrap gap-1.5">
                {set.subjects.map((id) => (
                  <li
                    key={id}
                    className="rounded-full border border-line/30 px-2 text-xs"
                  >
                    {subjectLabel(id)}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-4 sm:w-60 sm:shrink-0">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <MasteryBar counts={counts} />
            <span className="text-xs tabular-nums text-muted">
              {easyShare}% easy
            </span>
          </div>
          {matches > 0 ? (
            <span className="shrink-0 text-sm font-bold text-ink">
              {plural(matches, "match", "matches")}
            </span>
          ) : (
            <ArrowRight
              className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ink motion-reduce:transition-none"
              aria-hidden="true"
            />
          )}
        </div>
      </Link>
    </li>
  );
}
