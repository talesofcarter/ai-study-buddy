import type { ArchiveStatus } from "../../context/ArchiveContext";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";

interface ArchiveStatusNoticeProps {
  status: Exclude<ArchiveStatus, "ready">;
  onRetry: () => void;
}

export function ArchiveStatusNotice({
  status,
  onRetry,
}: ArchiveStatusNoticeProps) {
  if (status === "loading") {
    return (
      <div role="status">
        <EmptyState
          title="Loading your archive…"
          description="The study server may need up to a minute to wake if it has been idle."
        />
      </div>
    );
  }
  return (
    <EmptyState
      title="Couldn't load your archive"
      description="Your sets are safe on the server. Check your connection and try again."
      action={
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  );
}
