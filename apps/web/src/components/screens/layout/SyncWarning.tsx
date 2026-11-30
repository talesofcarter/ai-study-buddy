import { TriangleAlert } from "lucide-react";

export function SyncWarning() {
  return (
    <div role="alert" className="border-b border-hard/50 bg-sunken">
      <div className="mx-auto flex w-full max-w-6xl items-start gap-3 px-4 py-3 sm:px-6">
        <TriangleAlert
          className="mt-0.5 h-5 w-5 shrink-0 text-hard"
          aria-hidden="true"
        />
        <p className="text-sm">
          <strong className="font-bold text-hard">
            A change couldn't be saved.
          </strong>{" "}
          Your archive was reloaded from the server, so it shows what is
          actually saved. Check your connection and try the change again.
        </p>
      </div>
    </div>
  );
}
