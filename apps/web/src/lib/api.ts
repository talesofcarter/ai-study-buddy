import type {
  Archive,
  Difficulty,
  Flashcard,
  ProfileInput,
  Session,
  StudySet,
  SubjectId,
  Usage,
} from "../types";
import { parseCard, parseList, parseSet } from "./archive";
import { isRecord } from "./guards";
import { parseSession } from "./schemas";

// In dev the API runs locally. In production set VITE_API_BASE_URL (or edit the fallback).
const DEFAULT_BASE_URL = import.meta.env.DEV
  ? "http://localhost:8000/api"
  : "https://ai-study-buddy-6.onrender.com/api";
const configuredBaseUrl: unknown = import.meta.env.VITE_API_BASE_URL;

export const API_BASE_URL = (
  typeof configuredBaseUrl === "string" && configuredBaseUrl.length > 0
    ? configuredBaseUrl
    : DEFAULT_BASE_URL
).replace(/\/+$/, "");

/** A cold Render instance can take about a minute to boot. */
const WAKE_ATTEMPT_TIMEOUT_MS = 10_000;
const WAKE_RETRY_DELAY_MS = 2_000;
const WAKE_BUDGET_MS = 90_000;
const GENERATE_TIMEOUT_MS = 90_000;
const COLD_START_TIMEOUT_MS = 90_000; // login and the first archive load may hit a sleeping server
const QUICK_TIMEOUT_MS = 30_000;

export type ApiErrorKind =
  | "aborted" // the person cancelled, or the page went away
  | "timeout"
  | "offline" // network failure, CORS, DNS
  | "unreachable" // the server never woke up within the budget
  | "unauthorized" // 401: the session is gone
  | "quota" // 429: all generations used, locked out
  | "rejected" // other 4xx
  | "server" // 5xx
  | "invalid"; // 2xx, but not something we can use

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** ISO time the lockout ends, for kind === "quota". */
  readonly retryAt: string | null;

  constructor(
    kind: ApiErrorKind,
    message: string,
    retryAt: string | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.retryAt = retryAt;
  }
}

export interface GenerateInput {
  readonly title: string;
  readonly notes: string;
  readonly subjects: readonly SubjectId[];
}

export interface GeneratedSet {
  readonly set: StudySet;
  readonly cards: readonly Flashcard[];
  readonly usage: Usage;
}

const cancelled = (): ApiError => new ApiError("aborted", "Cancelled.");

export function toApiError(reason: unknown): ApiError {
  return reason instanceof ApiError
    ? reason
    : new ApiError(
        "server",
        "Something unexpected went wrong. Please try again.",
      );
}

export function isAbortError(reason: unknown): boolean {
  return reason instanceof ApiError && reason.kind === "aborted";
}

/** Rejects with an abort error as soon as `signal` fires, without cancelling `promise`. */
export function raceAbort<T>(
  promise: Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal.aborted) {
      reject(cancelled());
      return;
    }
    const onAbort = (): void => reject(cancelled());
    signal.addEventListener("abort", onAbort, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(cancelled());
      return;
    }
    function onAbort(): void {
      window.clearTimeout(timer);
      reject(cancelled());
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null; // 204s, or an HTML 502 page from the host while it boots
  }
}

function httpError(status: number, payload: unknown): ApiError {
  const body = isRecord(payload) ? payload : null;
  const serverMessage =
    body && typeof body.error === "string" ? body.error : null;

  if (status === 401) {
    return new ApiError(
      "unauthorized",
      "Your session has expired. Please sign in again.",
    );
  }
  if (status === 429) {
    if (body?.code === "quota_exhausted") {
      return new ApiError(
        "quota",
        serverMessage ??
          "You've used all your generations. Try again in 24 hours.",
        typeof body.retryAt === "string" ? body.retryAt : null,
      );
    }
    return new ApiError(
      "rejected",
      "Too many requests. Wait a moment and try again.",
    );
  }
  if (status >= 400 && status < 500) {
    return new ApiError(
      "rejected",
      serverMessage ?? "The server couldn't accept that request.",
    );
  }
  return new ApiError(
    "server",
    serverMessage ??
      "The generator hit a problem on the server. Try again in a moment.",
  );
}

interface RequestOptions {
  readonly method?: "GET" | "POST" | "PATCH" | "DELETE";
  readonly body?: unknown;
  readonly token?: string;
  readonly signal?: AbortSignal;
  readonly timeoutMs: number;
}

async function request(
  path: string,
  { method = "GET", body, token, signal, timeoutMs }: RequestOptions,
): Promise<unknown> {
  if (signal?.aborted) throw cancelled();

  const controller = new AbortController();
  const flags = { timedOut: false };
  const timer = window.setTimeout(() => {
    flags.timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = (): void => controller.abort();
  signal?.addEventListener("abort", forwardAbort, { once: true });

  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = await readJson(response);
    if (!response.ok) throw httpError(response.status, payload);
    return payload;
  } catch (reason) {
    if (reason instanceof ApiError) throw reason;
    if (flags.timedOut) {
      throw new ApiError(
        "timeout",
        "The server took too long to answer. Your notes are still here, so you can try again.",
      );
    }
    if (controller.signal.aborted) throw cancelled();
    throw new ApiError(
      "offline",
      "Can't reach the server. Check your connection and try again.",
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

const invalid = (): ApiError =>
  new ApiError("invalid", "The server sent something unexpected. Try again.");

/**
 * Polls /health until the backend answers. A sleeping Render instance holds or
 * rejects early requests while it boots, so short attempts are retried until
 * the overall budget runs out.
 */
export async function waitForBackend(signal?: AbortSignal): Promise<void> {
  const deadline = Date.now() + WAKE_BUDGET_MS;

  for (;;) {
    try {
      await request("/health", { timeoutMs: WAKE_ATTEMPT_TIMEOUT_MS, signal });
      return;
    } catch (reason) {
      if (isAbortError(reason)) throw toApiError(reason);
      if (Date.now() + WAKE_RETRY_DELAY_MS >= deadline) {
        throw new ApiError(
          "unreachable",
          "The server didn't wake up in time. Give it a minute and try again.",
        );
      }
      await delay(WAKE_RETRY_DELAY_MS, signal);
    }
  }
}

// ── auth ─────────────────────────────────────────────────────────────
export async function login(
  input: ProfileInput,
  signal?: AbortSignal,
): Promise<Session> {
  const payload = await request("/auth/login", {
    method: "POST",
    body: { name: input.name, email: input.email },
    timeoutMs: COLD_START_TIMEOUT_MS,
    signal,
  });
  const session = parseSession(payload);
  if (!session) throw invalid();
  return session;
}

// ── usage ────────────────────────────────────────────────────────────
function parseUsage(raw: unknown): Usage | null {
  if (!isRecord(raw)) return null;
  const { limit, used, remaining, lockedUntil } = raw;
  if (
    typeof limit !== "number" ||
    typeof used !== "number" ||
    typeof remaining !== "number"
  ) {
    return null;
  }
  return {
    limit,
    used,
    remaining,
    lockedUntil: typeof lockedUntil === "string" ? lockedUntil : null,
  };
}

export async function fetchUsage(
  token: string,
  signal?: AbortSignal,
): Promise<Usage> {
  const usage = parseUsage(
    await request("/usage", { token, signal, timeoutMs: QUICK_TIMEOUT_MS }),
  );
  if (!usage) throw invalid();
  return usage;
}

// ── generate ─────────────────────────────────────────────────────────
/**
 * Generates AND saves in one call, so a set can never be paid for but lost.
 * Never retried automatically: a retry could use up another generation.
 */
export async function generateStudySet(
  token: string,
  input: GenerateInput,
  signal?: AbortSignal,
): Promise<GeneratedSet> {
  const payload = await request("/generate", {
    method: "POST",
    body: { text: input.notes, subjects: input.subjects, title: input.title },
    token,
    timeoutMs: GENERATE_TIMEOUT_MS,
    signal,
  });
  if (!isRecord(payload)) throw invalid();

  const set = parseSet(payload.set);
  const cards = parseList(payload.cards, parseCard);
  const usage = parseUsage(payload.usage);
  if (!set || !usage) throw invalid();
  if (cards.length === 0) {
    throw new ApiError(
      "invalid",
      "The generator didn't return any usable cards. Try adding more detail to your notes.",
    );
  }
  return { set, cards, usage };
}

// ── archive ──────────────────────────────────────────────────────────
export async function fetchArchive(
  token: string,
  signal?: AbortSignal,
): Promise<Archive> {
  const payload = await request("/archive", {
    token,
    signal,
    timeoutMs: COLD_START_TIMEOUT_MS,
  });
  if (!isRecord(payload)) throw invalid();
  return {
    sets: parseList(payload.sets, parseSet),
    cards: parseList(payload.cards, parseCard),
  };
}

export async function renameSetRemote(
  token: string,
  setId: string,
  title: string,
): Promise<void> {
  await request(`/sets/${setId}`, {
    method: "PATCH",
    body: { title },
    token,
    timeoutMs: QUICK_TIMEOUT_MS,
  });
}

export async function deleteSetRemote(
  token: string,
  setId: string,
): Promise<void> {
  await request(`/sets/${setId}`, {
    method: "DELETE",
    token,
    timeoutMs: QUICK_TIMEOUT_MS,
  });
}

export async function updateCardRemote(
  token: string,
  cardId: string,
  patch: { difficulty?: Difficulty; bookmarked?: boolean },
): Promise<void> {
  await request(`/cards/${cardId}`, {
    method: "PATCH",
    body: patch,
    token,
    timeoutMs: QUICK_TIMEOUT_MS,
  });
}

export async function deleteCardRemote(
  token: string,
  cardId: string,
): Promise<void> {
  await request(`/cards/${cardId}`, {
    method: "DELETE",
    token,
    timeoutMs: QUICK_TIMEOUT_MS,
  });
}
