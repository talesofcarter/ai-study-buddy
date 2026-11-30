import { createContext } from "react";
import type { ProfileInput, Session } from "../types";

export interface SessionApi {
  readonly session: Session | null;
  /** Rejects with an ApiError when sign-in fails. */
  signIn: (input: ProfileInput) => Promise<void>;
  signOut: () => void;
}

export const SessionContext = createContext<SessionApi | null>(null);
