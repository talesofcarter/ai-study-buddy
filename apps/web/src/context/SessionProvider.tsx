import { useCallback, useMemo, type ReactNode } from "react";
import { useStoredState } from "../hooks/useStoredState";
import { login } from "../lib/api";
import { SESSION_SCHEMA } from "../lib/schemas";
import type { ProfileInput } from "../types";
import { SessionContext, type SessionApi } from "./SessionContext";

/** Holds the sign-in token. Signing out (or a 401 anywhere) clears it. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useStoredState(SESSION_SCHEMA);

  const signIn = useCallback(
    async (input: ProfileInput): Promise<void> => {
      setSession(await login(input));
    },
    [setSession],
  );
  const signOut = useCallback(() => setSession(null), [setSession]);

  const value = useMemo<SessionApi>(
    () => ({ session, signIn, signOut }),
    [session, signIn, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}
