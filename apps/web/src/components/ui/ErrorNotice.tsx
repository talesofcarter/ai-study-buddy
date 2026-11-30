import { CircleAlert } from "lucide-react";

interface ErrorNoticeProps {
  title: string;
  message: string;
}

export function ErrorNotice({ title, message }: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-ctl border border-hard/60 bg-bg p-4"
    >
      <CircleAlert
        className="mt-0.5 h-5 w-5 shrink-0 text-hard"
        aria-hidden="true"
      />
      <div className="flex flex-col gap-0.5">
        <p className="font-bold text-hard">{title}</p>
        <p>{message}</p>
      </div>
    </div>
  );
}
