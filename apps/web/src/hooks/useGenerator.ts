import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  fetchUsage,
  generateStudySet,
  isAbortError,
  raceAbort,
  toApiError,
  waitForBackend,
  type GenerateInput,
} from "../lib/api";
import type { NewStudySet, Usage } from "../types";
import { useSession } from "./useSession";

export type BackendStatus = "checking" | "ready" | "unreachable";
export type GeneratorPhase = "idle" | "waking" | "generating";

/** Render sleeps after ~15 min idle, so re-check a little before that. */
const WARM_TTL_MS = 10 * 60 * 1000;

interface UseGenerator {
  backend: BackendStatus;
  phase: GeneratorPhase;
  error: ApiError | null;
  /** The caller's allowance, straight from the server. Null until first known. */
  usage: Usage | null;
  /** Resolves to the saved set, or null if it failed (see `error`/`usage`) or was cancelled. */
  generate: (input: GenerateInput) => Promise<NewStudySet | null>;
  cancel: () => void;
  retryWake: () => void;
  refreshUsage: () => void;
  clearError: () => void;
}

export function useGenerator(): UseGenerator {
  const { session, signOut } = useSession();
  const token = session?.token ?? "";

  const [backend, setBackend] = useState<BackendStatus>("checking");
  const [phase, setPhase] = useState<GeneratorPhase>("idle");
  const [error, setError] = useState<ApiError | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);

  const lifetimeRef = useRef<AbortController | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const wakeRef = useRef<Promise<void> | null>(null);
  const lastOkRef = useRef(0);

  /** Starts (or joins) a wake-up. Only one runs at a time. */
  const wake = useCallback((): Promise<void> => {
    if (wakeRef.current) return wakeRef.current;
    const lifetime = lifetimeRef.current;
    if (!lifetime) return Promise.reject(toApiError(null));

    setBackend("checking");
    const attempt: Promise<void> = waitForBackend(lifetime.signal).then(
      () => {
        lastOkRef.current = Date.now();
        if (wakeRef.current === attempt) wakeRef.current = null;
        setBackend("ready");
      },
      (reason: unknown) => {
        if (wakeRef.current === attempt) wakeRef.current = null;
        if (!isAbortError(reason)) setBackend("unreachable");
        throw toApiError(reason);
      },
    );
    wakeRef.current = attempt;
    return attempt;
  }, []);

  // Start warming as soon as the page opens, so the server is usually ready
  // by the time the notes are pasted.
  useEffect(() => {
    const lifetime = new AbortController();
    lifetimeRef.current = lifetime;
    wake().catch(() => undefined); // the outcome is reflected in `backend`
    return () => {
      lifetime.abort();
      lifetimeRef.current = null;
      wakeRef.current = null;
      requestRef.current?.abort();
    };
  }, [wake]);

  const refreshUsage = useCallback((): void => {
    const lifetime = lifetimeRef.current;
    if (!lifetime || !token) return;
    fetchUsage(token, lifetime.signal).then(setUsage, (reason: unknown) => {
      if (toApiError(reason).kind === "unauthorized") signOut();
    });
  }, [token, signOut]);

  // Learn the allowance once the server is awake.
  useEffect(() => {
    if (backend === "ready") refreshUsage();
  }, [backend, refreshUsage]);

  const generate = useCallback(
    async (input: GenerateInput): Promise<NewStudySet | null> => {
      const controller = new AbortController();
      requestRef.current = controller;
      setError(null);

      try {
        if (Date.now() - lastOkRef.current > WARM_TTL_MS) {
          setPhase("waking");
          await raceAbort(wake(), controller.signal);
        }
        setPhase("generating");
        const result = await generateStudySet(token, input, controller.signal);
        lastOkRef.current = Date.now();
        setUsage(result.usage);
        return { set: result.set, cards: result.cards };
      } catch (reason) {
        const apiError = toApiError(reason);
        if (apiError.kind === "unauthorized") {
          signOut();
        } else if (apiError.kind === "quota") {
          // Locked out: switch the page to the lockout notice, then confirm with the server.
          setUsage((previous) => ({
            limit: previous?.limit ?? 3,
            used: previous?.limit ?? 3,
            remaining: 0,
            lockedUntil: apiError.retryAt,
          }));
          refreshUsage();
        } else if (apiError.kind !== "aborted") {
          setError(apiError);
        }
        return null;
      } finally {
        if (requestRef.current === controller) requestRef.current = null;
        setPhase("idle");
      }
    },
    [wake, token, signOut, refreshUsage],
  );

  const cancel = useCallback(() => requestRef.current?.abort(), []);
  const retryWake = useCallback(() => {
    wake().catch(() => undefined);
  }, [wake]);
  const clearError = useCallback(() => setError(null), []);

  return {
    backend,
    phase,
    error,
    usage,
    generate,
    cancel,
    retryWake,
    refreshUsage,
    clearError,
  };
}
