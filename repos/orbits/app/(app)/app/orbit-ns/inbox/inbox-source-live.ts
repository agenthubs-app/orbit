"use client";

import { useEffect, useState } from "react";
import type { NotificationRow } from "../../inbox/notification-inbox-view-model";
import { invalidateInboxActorConfirmation } from "../../inbox/inbox-request";
import { readInboxOriginalNote } from "./inbox-source-reader";

export function useInboxSourceUnavailable(record: NotificationRow | null, attempt: number): boolean {
  const source = record?.sources[0];
  const [failed, setFailed] = useState<string | null>(null);
  const [visibleAttempt, setVisibleAttempt] = useState(0);
  const key = record && source?.sourceKind === "note" ? `${record.actorId}:${record.id}:${source.sourceId}:${source.sourceRevision}` : null;
  useEffect(() => {
    if (!record || !key || document.visibilityState === "hidden") return;
    const controller = new AbortController();
    void readInboxOriginalNote(record, controller.signal).then(() => { if (!controller.signal.aborted) setFailed(null); }).catch(() => {
      if (!controller.signal.aborted) { invalidateInboxActorConfirmation(); setFailed(key); }
    });
    const visibility = () => { controller.abort(); setFailed(null); if (document.visibilityState !== "hidden") setVisibleAttempt(v => v + 1); };
    document.addEventListener("visibilitychange", visibility);
    return () => { controller.abort(); document.removeEventListener("visibilitychange", visibility); };
  }, [key, attempt, visibleAttempt]); // key represents the record's actor, id and source revision.
  return Boolean(key && failed === key);
}
