import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { SyncWarning } from "../components/layout/SyncWarning";
import { useSession } from "../hooks/useSession";
import {
  deleteCardRemote,
  deleteSetRemote,
  fetchArchive,
  renameSetRemote,
  toApiError,
  updateCardRemote,
} from "../lib/api";
import {
  EMPTY_ARCHIVE,
  addSetToArchive,
  rateCardInArchive,
  removeCardFromArchive,
  removeSetFromArchive,
  renameSetInArchive,
  toggleBookmarkInArchive,
} from "../lib/archive";
import type { Archive } from "../types";
import {
  ArchiveContext,
  type ArchiveApi,
  type ArchiveStatus,
} from "./ArchiveContext";

/**
 * Mount with key={email}. The server owns the data: edits apply instantly
 * here (so the UI stays snappy), are sent in the background, and if a send
 * fails the archive is re-read from the server and a warning is shown.
 */
export function ArchiveProvider({ children }: { children: ReactNode }) {
  const { session, signOut } = useSession();
  const token = session?.token ?? "";

  const [archive, setArchive] = useState<Archive>(EMPTY_ARCHIVE);
  const [status, setStatus] = useState<ArchiveStatus>("loading");
  const [syncFailed, setSyncFailed] = useState(false);
  const archiveRef = useRef(archive);

  useEffect(() => {
    archiveRef.current = archive;
  }, [archive]);

  const load = useCallback(
    async (signal?: AbortSignal): Promise<void> => {
      try {
        setArchive(await fetchArchive(token, signal));
        setStatus("ready");
      } catch (reason) {
        const error = toApiError(reason);
        if (error.kind === "aborted") return;
        if (error.kind === "unauthorized") {
          signOut();
          return;
        }
        // A failed refresh must not hide data we already have.
        setStatus((current) => (current === "ready" ? current : "error"));
      }
    },
    [token, signOut],
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  const commit = useCallback(
    (apply: (current: Archive) => Archive, send: () => Promise<void>): void => {
      setArchive(apply);
      send().then(
        () => setSyncFailed(false),
        (reason: unknown) => {
          if (toApiError(reason).kind === "unauthorized") {
            signOut();
            return;
          }
          setSyncFailed(true);
          void load(); // put the screen back in line with the server
        },
      );
    },
    [load, signOut],
  );

  const addGenerated = useCallback<ArchiveApi["addGenerated"]>(
    (set, cards) =>
      setArchive((current) => addSetToArchive(current, set, cards)),
    [],
  );
  const removeSet = useCallback<ArchiveApi["removeSet"]>(
    (setId) =>
      commit(
        (current) => removeSetFromArchive(current, setId),
        () => deleteSetRemote(token, setId),
      ),
    [commit, token],
  );
  const renameSet = useCallback<ArchiveApi["renameSet"]>(
    (setId, title) => {
      const next = title.trim();
      if (next.length === 0) return;
      commit(
        (current) => renameSetInArchive(current, setId, next),
        () => renameSetRemote(token, setId, next),
      );
    },
    [commit, token],
  );
  const removeCard = useCallback<ArchiveApi["removeCard"]>(
    (cardId) =>
      commit(
        (current) => removeCardFromArchive(current, cardId),
        () => deleteCardRemote(token, cardId),
      ),
    [commit, token],
  );
  const rateCard = useCallback<ArchiveApi["rateCard"]>(
    (cardId, difficulty) =>
      commit(
        (current) => rateCardInArchive(current, cardId, difficulty),
        () => updateCardRemote(token, cardId, { difficulty }),
      ),
    [commit, token],
  );
  const toggleBookmark = useCallback<ArchiveApi["toggleBookmark"]>(
    (cardId) => {
      const card = archiveRef.current.cards.find((item) => item.id === cardId);
      if (!card) return;
      const bookmarked = !card.bookmarked;
      commit(
        (current) => toggleBookmarkInArchive(current, cardId),
        () => updateCardRemote(token, cardId, { bookmarked }),
      );
    },
    [commit, token],
  );

  const value = useMemo<ArchiveApi>(
    () => ({
      sets: archive.sets,
      cards: archive.cards,
      status,
      reload,
      addGenerated,
      removeSet,
      renameSet,
      removeCard,
      rateCard,
      toggleBookmark,
    }),
    [
      archive,
      status,
      reload,
      addGenerated,
      removeSet,
      renameSet,
      removeCard,
      rateCard,
      toggleBookmark,
    ],
  );

  return (
    <ArchiveContext.Provider value={value}>
      {syncFailed ? <SyncWarning /> : null}
      {children}
    </ArchiveContext.Provider>
  );
}
