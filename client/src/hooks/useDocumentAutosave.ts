import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { SaveSnapshot, SaveStatus } from "./saveQueue";
import { SingleFlightSaveQueue } from "./saveQueue";

export function useDocumentAutosave(
  documentId: string,
  initialTitle: string,
  initialContent: string,
  canEdit: boolean,
  onSaved: (documentId: string) => void,
) {
  const [title, setTitleState] = useState(initialTitle);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const savedCallback = useRef(onSaved);
  savedCallback.current = onSaved;
  const queue = useRef<SingleFlightSaveQueue | null>(null);
  if (!queue.current) {
    queue.current = new SingleFlightSaveQueue(
      { title: initialTitle, contentHtml: initialContent },
      {
        save: async (snapshot: SaveSnapshot, keepalive: boolean) => {
          await api.documents.update(documentId, snapshot, keepalive);
        },
        onStatus: setStatus,
        onSaved: () => savedCallback.current(documentId),
      },
    );
  }

  const flush = useCallback(async () => {
    if (canEdit) await queue.current?.flush();
  }, [canEdit]);
  const setTitle = useCallback(
    (value: string) => {
      setTitleState(value);
      if (canEdit && value.trim()) queue.current?.update({ title: value });
    },
    [canEdit],
  );
  const setContent = useCallback(
    (contentHtml: string) => {
      if (canEdit) queue.current?.update({ contentHtml });
    },
    [canEdit],
  );

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void queue.current?.flush();
      }
    };
    const pageHide = () => queue.current?.dispose();
    window.addEventListener("keydown", keyboard);
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.removeEventListener("keydown", keyboard);
      window.removeEventListener("pagehide", pageHide);
      queue.current?.dispose();
    };
  }, []);

  return { title, setTitle, setContent, status, flush };
}
