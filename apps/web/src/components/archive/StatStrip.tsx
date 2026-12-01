import { cn } from "../../lib/cn";
import type { DifficultyCounts } from "../../types";
import { MasteryBar } from "./MasteryBar";

interface Stat {
  readonly label: string;
  readonly value: number;
}

interface StatStripProps {
  stats: readonly Stat[];
  counts: DifficultyCounts;
}

const LEGEND = [
  { id: "easy", label: "easy", dot: "bg-easy" },
  { id: "medium", label: "medium", dot: "bg-medium" },
  { id: "hard", label: "hard", dot: "bg-hard" },
  { id: "unrated", label: "unrated", dot: "border border-line/40" },
] as const;

export function StatStrip({ stats, counts }: StatStripProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-4 rounded-card border border-line/25 bg-surface px-5 py-4 shadow-card">
      <dl className="flex gap-8">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col">
            <dt className="text-sm text-muted">{stat.label}</dt>
            <dd className="font-card text-2xl font-semibold leading-tight tabular-nums">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex min-w-48 flex-1 flex-col gap-2">
        <MasteryBar counts={counts} />
        <ul
          aria-hidden="true"
          className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-muted"
        >
          {LEGEND.map((item) => (
            <li key={item.id} className="flex items-center gap-1.5">
              <span className={cn("h-2 w-2 rounded-full", item.dot)} />
              {counts[item.id]} {item.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
