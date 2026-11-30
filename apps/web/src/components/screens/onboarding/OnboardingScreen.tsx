import { useRef, useState, type FormEvent } from "react";
import { STARTER_DECK } from "../../data/starterDeck";
import { toApiError } from "../../lib/api";
import { validateEmail, validateName } from "../../lib/validation";
import type { ProfileInput } from "../../types";
import { FlashcardView } from "../flashcards/FlashcardView";
import { Button } from "../ui/Button";
import { ErrorNotice } from "../ui/ErrorNotice";
import { TextField } from "../ui/TextField";

interface OnboardingScreenProps {
  /** Rejects with an ApiError when sign-in fails. */
  onComplete: (profile: ProfileInput) => Promise<void>;
}

type FieldName = "name" | "email";

const previewCard = STARTER_DECK[0];

export function OnboardingScreen({ onComplete }: OnboardingScreenProps) {
  const [values, setValues] = useState<Record<FieldName, string>>({
    name: "",
    email: "",
  });
  const [touched, setTouched] = useState<Record<FieldName, boolean>>({
    name: false,
    email: false,
  });
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  const nameResult = validateName(values.name);
  const emailResult = validateEmail(values.email);
  const nameError =
    touched.name && !nameResult.valid ? nameResult.message : null;
  const emailError =
    touched.email && !emailResult.valid ? emailResult.message : null;

  const touch = (field: FieldName): void =>
    setTouched((current) => ({ ...current, [field]: true }));

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> => {
    event.preventDefault();
    if (submitting) return;
    setTouched({ name: true, email: true });

    if (!nameResult.valid) {
      nameRef.current?.focus();
      return;
    }
    if (!emailResult.valid) {
      emailRef.current?.focus();
      return;
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      await onComplete({ name: nameResult.value, email: emailResult.value });
      // On success the app swaps this screen out, so `submitting` stays true.
    } catch (reason) {
      setSubmitError(toApiError(reason).message);
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-16 lg:py-16">
      <section aria-labelledby="intro-title" className="flex flex-col gap-6">
        <h1
          id="intro-title"
          className="font-card text-3xl font-semibold leading-tight sm:text-4xl"
        >
          Turn your notes into cards you can flip, review and keep.
        </h1>
        <p className="max-w-prose text-lg text-muted">
          Your cards are saved to your account, so they are still here on any
          device when you come back.
        </p>
        {previewCard ? (
          <div className="hidden max-w-xl lg:block">
            <FlashcardView
              card={previewCard}
              flipped={previewFlipped}
              onFlip={() => setPreviewFlipped((value) => !value)}
              stackDepth={2}
            />
            <p className="mt-1 text-sm text-muted">
              Click the card to flip it.
            </p>
          </div>
        ) : null}
      </section>

      <section
        aria-labelledby="setup-title"
        className="rounded-card border border-line/25 bg-surface p-6 shadow-card sm:p-8"
      >
        <h2 id="setup-title" className="font-card text-2xl font-semibold">
          Set up your study desk
        </h2>
        <p className="mt-1 text-muted">
          Add your name and email. Use the same email next time to get back to
          your archive.
        </p>

        <form
          noValidate
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-6 flex flex-col gap-5"
        >
          {submitError ? (
            <ErrorNotice title="Couldn't sign you in" message={submitError} />
          ) : null}
          <TextField
            ref={nameRef}
            label="Name"
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            value={values.name}
            error={nameError}
            onChange={(event) =>
              setValues((v) => ({ ...v, name: event.target.value }))
            }
            onBlur={() => touch("name")}
          />
          <TextField
            ref={emailRef}
            label="Email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            hint="No password and no verification email. Use an address only you use."
            value={values.email}
            error={emailError}
            onChange={(event) =>
              setValues((v) => ({ ...v, email: event.target.value }))
            }
            onBlur={() => touch("email")}
          />
          <Button type="submit" disabled={submitting} className="mt-1 w-full">
            {submitting ? "Signing in…" : "Start studying"}
          </Button>
          {submitting ? (
            <p role="status" className="text-sm text-muted">
              The study server may take up to a minute to wake if it has been
              idle.
            </p>
          ) : null}
        </form>
      </section>
    </div>
  );
}
