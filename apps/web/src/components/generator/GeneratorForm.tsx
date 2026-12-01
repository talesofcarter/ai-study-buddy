import { useEffect, useRef, useState, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { NOTES_MAX, NOTES_MIN, validateNotes } from "../../lib/validation";
import { plural } from "../../lib/format";
import type { SubjectId } from "../../types";
import { Button } from "../ui/Button";
import { ErrorNotice } from "../ui/ErrorNotice";
import { TextArea } from "../ui/TextArea";
import { TextField } from "../ui/TextField";
import { SubjectPicker } from "./SubjectPicker";

export interface GeneratorValues {
  readonly title: string;
  readonly notes: string;
  readonly subjects: readonly SubjectId[];
}

interface GeneratorFormProps {
  values: GeneratorValues;
  /** Message from the last failed attempt, if any. */
  error: string | null;
  /** Generations left, or null while the server hasn't said yet. */
  remaining: number | null;
  onChange: (values: GeneratorValues) => void;
  /** Called only with valid input (notes are trimmed). */
  onSubmit: (values: GeneratorValues) => void;
}

/** The generator form, living on the page itself (it used to be a drawer). */
export function GeneratorForm({
  values,
  error,
  remaining,
  onChange,
  onSubmit,
}: GeneratorFormProps) {
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const [notesTouched, setNotesTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // The form body scrolls on short screens, so bring a new error into view.
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  const notesResult = validateNotes(values.notes);
  const notesError =
    (notesTouched || submitted) && !notesResult.valid
      ? notesResult.message
      : null;
  const subjectsError =
    submitted && values.subjects.length === 0
      ? "Choose at least one subject."
      : null;
  const length = values.notes.trim().length;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setSubmitted(true);

    if (!notesResult.valid) {
      notesRef.current?.focus();
      return;
    }
    if (values.subjects.length === 0) return;
    onSubmit({ ...values, notes: notesResult.value });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-card border border-line/25 bg-surface shadow-card">
      <header className="border-b border-line/15 px-5 py-3 sm:px-6">
        <h2 className="font-card text-xl font-semibold">New set</h2>
        <p className="text-sm text-muted">
          Paste your notes and pick subjects.
        </p>
      </header>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col"
      >
        {/* The notes field is the flexible part: it takes whatever height the
            other fields leave. Only a very short screen scrolls here. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4 sm:px-6">
          {error ? (
            <div ref={errorRef}>
              <ErrorNotice
                title="Couldn't generate your cards"
                message={error}
              />
            </div>
          ) : null}

          <TextField
            label="Title (optional)"
            name="title"
            maxLength={80}
            autoComplete="off"
            placeholder="Defaults to the first line of your notes"
            value={values.title}
            onChange={(event) =>
              onChange({ ...values, title: event.target.value })
            }
          />

          <TextArea
            ref={notesRef}
            containerClassName="flex-1"
            label="Notes"
            name="notes"
            placeholder="Paste your study notes here…"
            hint={`${length.toLocaleString("en-US")} / ${NOTES_MAX.toLocaleString("en-US")} characters. At least ${NOTES_MIN} needed.`}
            value={values.notes}
            error={notesError}
            onChange={(event) =>
              onChange({ ...values, notes: event.target.value })
            }
            onBlur={() => setNotesTouched(true)}
          />

          <SubjectPicker
            value={values.subjects}
            onChange={(subjects) => onChange({ ...values, subjects })}
            error={subjectsError}
          />
        </div>

        <div className="flex flex-col gap-2 border-t border-line/15 px-5 pb-4 pt-4 sm:px-6">
          <Button type="submit" className="w-full">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            Generate cards
          </Button>
          {remaining !== null ? (
            <p className="text-center text-sm text-muted">
              Uses 1 of your {plural(remaining, "remaining generation")}.
            </p>
          ) : null}
        </div>
      </form>
    </div>
  );
}
