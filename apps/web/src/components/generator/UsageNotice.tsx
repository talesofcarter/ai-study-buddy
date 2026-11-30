import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn";
import { formatCountdown, formatDateTime, plural } from "../../lib/format";
import type { Usage } from "../../types";
import { buttonStyles } from "../ui/Button";

/** Small "2 generations left" line with one dot per generation. */
export function UsageSummary({ usage }: { usage: Usage | null }) {
  if (!usage) return null;
  return (
    <p
      role="status"
      className="flex min-h-11 items-center gap-2 text-sm text-muted"
    >
      <span aria-hidden="true" className="flex gap-1">
        {Array.from({ length: usage.limit }, (_, position) => (
          <span
            key={position}
            className={cn(
              "h-2.5 w-2.5 rounded-full border border-edge",
              position < usage.remaining ? "bg-accent" : "bg-transparent",
            )}
          />
        ))}
      </span>
      {usage.remaining === 0
        ? "No generations left"
        : `${plural(usage.remaining, "generation")} left of ${usage.limit}`}
    </p>
  );
}

interface LockedNoticeProps {
  usage: Usage;
  /** Called once the lockout time has passed, so the page can re-check the server. */
  onExpired: () => void;
}

/** Shown in place of the form while the 24-hour lockout is active. */
export function LockedNotice({ usage, onExpired }: LockedNoticeProps) {
  const lockedUntil = usage.lockedUntil ? Date.parse(usage.lockedUntil) : NaN;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (!Number.isNaN(lockedUntil) && current >= lockedUntil) onExpired();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [lockedUntil, onExpired]);

  const waitMs = Number.isNaN(lockedUntil)
    ? null
    : Math.max(0, lockedUntil - now);

  return (
    <div
      role="status"
      className="flex flex-col items-center gap-6 rounded-card border border-dashed border-line/40 px-6 py-8 text-center sm:py-10"
    >
      <div aria-hidden="true" className="relative h-28 w-full max-w-xs">
        <span className="absolute inset-x-8 bottom-0 top-5 rounded-card border border-line/20 bg-sunken" />
        <span className="absolute inset-x-4 bottom-2.5 top-2.5 rounded-card border border-line/25 bg-surface" />
        <span className="ruled absolute inset-x-0 bottom-5 top-0 rounded-card border border-line/25 bg-surface shadow-card" />
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h2 className="font-card text-xl font-semibold">
          You've used all {usage.limit} of your generations
        </h2>
        <p className="text-muted">
          Try again in 24 hours.
          {waitMs !== null && usage.lockedUntil
            ? ` You can make a new set in ${formatCountdown(waitMs)}, around ${formatDateTime(usage.lockedUntil)}.`
            : ""}
        </p>
        <p className="text-muted">Your saved sets are still available.</p>
      </div>
      <Link to="/archive" className={buttonStyles("secondary")}>
        Open archive
      </Link>
    </div>
  );
}
