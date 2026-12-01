import { forwardRef } from "react";
import { plural } from "../../lib/format";

interface CardCountProps {
  from: number;
  to: number;
  matching: number;
  total: number;
}

export const CardCount = forwardRef<HTMLParagraphElement, CardCountProps>(
  function CardCount({ from, to, matching, total }, ref) {
    let text: string;
    if (matching === 0) text = "No matching cards";
    else if (from === 1 && to === matching) text = plural(matching, "card");
    else text = `Showing ${from} to ${to} of ${plural(matching, "card")}`;

    return (
      <p
        ref={ref}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="text-sm tabular-nums text-muted"
      >
        {text}
        {matching !== total ? ` (${total} in set)` : ""}
      </p>
    );
  },
);
