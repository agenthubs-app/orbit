import { inboxSummarySchema } from "../../../../../shared/api-schema/inbox-summary";
import type { InboxNotificationUnreadByKind } from "../../../../../shared/contract/inbox-summary";
import { communicationRequest, readContactMessageActor } from "../../inbox/inbox-request";

export type NsInboxCounts = { threads: number; alerts: number; byKind?: InboxNotificationUnreadByKind };

export async function readNsInboxCounts(expectedActor: string, readers = { request: communicationRequest, actor: readContactMessageActor }): Promise<NsInboxCounts> {
  if (await readers.actor() !== expectedActor) throw Error("Account changed");
  const raw = await readers.request("/api/inbox/summary", { cache: "no-store" });
  const summary = inboxSummarySchema.parse(raw);
  if (summary.actorId !== expectedActor || await readers.actor() !== expectedActor) throw Error("Account changed");
  return { threads: summary.messagesUnread, alerts: summary.notificationsUnread,
    ...(summary.notificationUnreadByKind ? { byKind: summary.notificationUnreadByKind } : {}) };
}
