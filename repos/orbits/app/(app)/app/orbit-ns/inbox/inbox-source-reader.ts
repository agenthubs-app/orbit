import type { NotificationRow } from "../../inbox/notification-inbox-view-model";
import { communicationRequest, readContactMessageActor } from "../../inbox/inbox-request";
import { notificationWebSourceHref, verifiedSourceNote } from "../../inbox/notification-source-view-model";

type SourceReaders = {
  actor: (signal: AbortSignal) => Promise<string>;
  request: (path: string, options: RequestInit) => Promise<unknown>;
};

/** Read only; keep the existing source page's actor, owner and source-revision checks. */
export async function readInboxOriginalNote(record: NotificationRow, signal: AbortSignal, readers: SourceReaders = { actor: readContactMessageActor, request: communicationRequest }): Promise<void> {
  const source = record.sources[0];
  if (source?.sourceKind !== "note") return;
  const actor = await readers.actor(signal);
  if (actor !== record.actorId) throw Error("Identity changed");
  verifiedSourceNote(await readers.request(`/api/notes/${encodeURIComponent(source.sourceId)}`, { signal }), record);
  if (signal.aborted || await readers.actor(signal) !== actor) throw Error("Identity changed or request cancelled");
}

/** The source may be stale while the independent event target remains available. */
export function inboxOriginalTargetHref(record: NotificationRow): string | null {
  return notificationWebSourceHref({ ...record, sources: [] });
}
