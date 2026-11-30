import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { BackendStatusBadge } from "../generator/BackendStatusBadge";
import { GenerationProgress } from "../generator/GenerationProgress";
import { GenerationResult } from "../generator/GenerationResult";
import {
  GeneratorForm,
  type GeneratorValues,
} from "../generator/GeneratorForm";
import { LockedNotice, UsageSummary } from "../generator/UsageNotice";
import { Button } from "../ui/Button";
import { useArchive } from "../../hooks/useArchive";
import { useGenerator } from "../../hooks/useGenerator";
import type { NewStudySet } from "../../types";

type View = "form" | "progress" | "result" | "locked";

const EMPTY_VALUES: GeneratorValues = { title: "", notes: "", subjects: [] };

export function GeneratorScreen() {
  const { addGenerated } = useArchive();
  const generator = useGenerator();
  const reduceMotion = useReducedMotion();
  const [values, setValues] = useState<GeneratorValues>(EMPTY_VALUES);
  const [saved, setSaved] = useState<NewStudySet | null>(null);

  const { usage } = generator;
  // The server decides when someone is locked out; the page just reflects it.
  const locked = usage !== null && usage.remaining === 0;

  let view: View = "form";
  if (generator.phase !== "idle") view = "progress";
  else if (saved) view = "result";
  else if (locked) view = "locked";

  const handleSubmit = async (input: GeneratorValues): Promise<void> => {
    setValues(input);
    setSaved(null);

    // Generating also saves the set on the server.
    const result = await generator.generate({
      title: input.title,
      notes: input.notes,
      subjects: input.subjects,
    });

    // Failed or cancelled: the form is still on the page with the notes
    // intact (and the error message, if there is one).
    if (!result) return;

    addGenerated(result.set, result.cards);
    setSaved(result);
    setValues(EMPTY_VALUES);
  };

  return (
    // 4.0625rem = the header: min-h-16 (4rem) plus its 1px border.
    <div className="mx-auto grid h-[calc(100dvh-4.0625rem)] w-full max-w-6xl grid-rows-[auto_minmax(0,1fr)] gap-4 overflow-hidden px-4 py-4 sm:px-6 sm:py-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:grid-rows-1 lg:gap-14 lg:py-8">
      <section
        aria-labelledby="generate-title"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 lg:flex-col lg:items-start lg:justify-start lg:gap-4"
      >
        <span className="highlight hidden text-sm font-bold leading-8 lg:inline-block">
          Generator
        </span>
        <h1
          id="generate-title"
          className="font-card text-2xl font-semibold leading-tight lg:text-3xl"
        >
          Notes in, cards out
        </h1>
        <p className="hidden lg:block">
          Paste what you're studying. It becomes question-and-answer cards,
          saved to your archive.
        </p>

        {view === "result" ? (
          <Button onClick={() => setSaved(null)}>
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            New set
          </Button>
        ) : null}

        <div className="flex w-full flex-wrap items-center justify-between gap-x-4 lg:flex-col lg:items-start">
          <UsageSummary usage={usage} />
          <BackendStatusBadge
            status={generator.backend}
            onRetry={generator.retryWake}
          />
        </div>
      </section>

      <section
        aria-label="Generator workspace"
        className="mx-auto flex min-h-0 w-full max-w-2xl flex-col lg:mx-0"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            className={
              view === "form"
                ? "flex min-h-0 flex-1 flex-col"
                : "flex min-h-0 flex-1 flex-col justify-center"
            }
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {view === "form" ? (
              <GeneratorForm
                values={values}
                error={generator.error?.message ?? null}
                remaining={usage?.remaining ?? null}
                onChange={setValues}
                onSubmit={(input) => void handleSubmit(input)}
              />
            ) : null}

            {view === "progress" &&
            (generator.phase === "waking" ||
              generator.phase === "generating") ? (
              <GenerationProgress
                phase={generator.phase}
                onCancel={generator.cancel}
              />
            ) : null}

            {view === "result" && saved ? (
              <GenerationResult saved={saved} />
            ) : null}

            {view === "locked" && usage ? (
              <LockedNotice usage={usage} onExpired={generator.refreshUsage} />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  );
}
