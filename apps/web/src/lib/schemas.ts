import type { Session, ThemeMode, UserProfile } from "../types";
import { isRecord } from "./guards";
import type { StorageSchema } from "./storage";
import { validateEmail, validateName } from "./validation";

export const THEME_SCHEMA: StorageSchema<ThemeMode> = {
  key: "theme",
  version: 1,
  fallback: "light", // light is the product default
  parse: (raw) => (raw === "light" || raw === "dark" ? raw : null),
};

export function parseUserProfile(raw: unknown): UserProfile | null {
  if (!isRecord(raw)) return null;
  const { name, email, createdAt } = raw;
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof createdAt !== "string"
  ) {
    return null;
  }
  const checkedName = validateName(name);
  const checkedEmail = validateEmail(email);
  if (!checkedName.valid || !checkedEmail.valid) return null;
  return { name: checkedName.value, email: checkedEmail.value, createdAt };
}

/** Shared by the login response and the copy kept in localStorage. */
export function parseSession(raw: unknown): Session | null {
  if (!isRecord(raw)) return null;
  const { token } = raw;
  if (typeof token !== "string" || token.length === 0) return null;
  const user = parseUserProfile(raw.user);
  return user ? { token, user } : null;
}

/** Only the sign-in token and profile live in the browser now. Cards live on the server. */
export const SESSION_SCHEMA: StorageSchema<Session | null> = {
  key: "session",
  version: 1,
  fallback: null,
  parse: parseSession,
};
