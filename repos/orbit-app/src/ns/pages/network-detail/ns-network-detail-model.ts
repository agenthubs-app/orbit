import type { NsAvatarChoice } from "../../human";
import ja from "../../../i18n/ja/networkDetailNs";
import zh from "../../../i18n/zh/networkDetailNs";
import en from "../../../i18n/en/networkDetailNs";
import type { InviteConnectionView, InviteSharedFieldKey } from "../../../api/contract/invite-codes";
import { mergeEditedContactTags, userFacingContactTags } from "../../../api/compute/contact-tags";
import type { DetailContact } from "../../../screens/network/contact-detail-model";
import type { ContactLogPatch } from "../../../screens/network/contact-log-model";
import type { TimelineEntryNote } from "../contact/ns-contact-model";

export const networkDetailCopy = { ja, zh, en };
export type DetailCopyKey = { [K in keyof typeof ja]: K extends `networkDetailNs.${infer Name}` ? Name : never }[keyof typeof ja];
export function detailCopy(language: keyof typeof networkDetailCopy, key: DetailCopyKey, params: Record<string, string | number> = {}): string {
  return networkDetailCopy[language][`networkDetailNs.${key}`].replace(/\{(\w+)\}/gu, (all, name: string) => params[name] === undefined ? all : String(params[name]));
}
export interface NsDetailPerson { id: string; name: string; initial: string; sub: string; seed?: string | undefined; avatar?: NsAvatarChoice | null }
export type EditField = "displayName" | "organization" | "role" | "email" | "phone";
export interface NsContactEditDraft {
  displayName: string; organization: string; role: string; email: string; phone: string;
  primaryIndustryId: string | null; secondaryIndustryId: string | null; seniorityLevel: string | null; status: string; tags: string[];
}
export type NsFieldSource = "self" | "me" | "est" | "ev";
const SHARE_OF: Partial<Record<EditField, InviteSharedFieldKey>> = { organization: "organization", role: "organization", email: "email", phone: "phone" };
export function contactEditDraft(contact: DetailContact): NsContactEditDraft {
  return { displayName: contact.displayName, organization: contact.organization, role: contact.role, email: contact.primaryEmail, phone: contact.primaryPhone,
    primaryIndustryId: contact.primaryIndustryId ?? null, secondaryIndustryId: contact.secondaryIndustryId ?? null, seniorityLevel: contact.seniorityLevel ?? null,
    status: contact.status, tags: userFacingContactTags(contact.tags) };
}
/** Same split write protocol as the original editor. Keep hidden/system tags. */
export function contactEditPatch(initial: NsContactEditDraft, draft: NsContactEditDraft, originalTags: readonly string[]) {
  const fields: Record<string, string | null> = {};
  for (const key of ["displayName", "organization", "role", "email", "phone"] as const) if (draft[key].trim() !== initial[key].trim()) fields[key] = draft[key].trim() || (key === "displayName" ? draft[key] : null);
  const detail: Record<string, unknown> = {};
  if (draft.primaryIndustryId !== initial.primaryIndustryId || draft.secondaryIndustryId !== initial.secondaryIndustryId) { detail.primaryIndustryId = draft.primaryIndustryId; detail.secondaryIndustryId = draft.secondaryIndustryId; }
  if (draft.seniorityLevel !== initial.seniorityLevel) detail.seniorityLevel = draft.seniorityLevel;
  if (draft.status !== initial.status) detail.status = draft.status;
  if (JSON.stringify(draft.tags) !== JSON.stringify(initial.tags)) detail.tags = mergeEditedContactTags([...originalTags], draft.tags);
  return { fields, detail };
}
/** Only actual shared fields/history produce source tags, matching Web NS. */
export function contactFieldSource(contact: DetailContact, connection: InviteConnectionView | null, field: EditField): NsFieldSource | null {
  const key = SHARE_OF[field];
  if (connection && key && connection.sharedByPeer.includes(key)) return connection.pausedFields.includes(key) ? "me" : "self";
  return [...contact.fieldHistory].reverse().find(h => h.field === field)?.source === "manual" ? "me" : null;
}
export function contactPeerValue(contact: DetailContact, connection: InviteConnectionView | null, field: EditField): string | null {
  const key = SHARE_OF[field];
  if (!connection || !key || !connection.pausedFields.includes(key)) return null;
  return [...contact.fieldHistory].reverse().find(h => h.field === field && h.source === "manual")?.previous?.trim() || null;
}

// The detail route unmounts while the full-page record editor is open. Preserve
// only successful note receipts until its existing mirror catches up. This is
// transient UI state, scoped like the profile copy; it is never persisted.
const pendingLogs = new Map<string, { savedAt: number; note: TimelineEntryNote }[]>();
const PENDING_LOG_TTL_MS = 5 * 60_000;
export function nsContactLogScope(actorId: string | null, cookie: string, server: string, contactId: string): string {
  return JSON.stringify([actorId, cookie, server, contactId]);
}
export function pendingNsContactLogs(scope: string, at = Date.now()): TimelineEntryNote[] {
  const rows = (pendingLogs.get(scope) ?? []).filter(row => at >= row.savedAt && at - row.savedAt < PENDING_LOG_TTL_MS);
  if (rows.length) pendingLogs.set(scope, rows); else pendingLogs.delete(scope);
  return rows.map(row => row.note);
}
export function rememberNsContactLog(scope: string, patch: ContactLogPatch, at = Date.now()): void {
  pendingNsContactLogs(scope, at);
  const previous = pendingLogs.get(scope) ?? [];
  pendingLogs.delete(scope);
  pendingLogs.set(scope, [{ savedAt: at, note: {
    id: `pending-log:${at}:${previous.length}`, body: patch.note.body, kind: "memo", title: "", origin: "user",
    createdAt: new Date(at).toISOString(), occurredAt: patch.note.occurredAt, channel: patch.note.channel,
    ...(patch.note.topics ? { topics: [...patch.note.topics] } : {}),
  } }, ...previous]);
  while (pendingLogs.size > 32) pendingLogs.delete(pendingLogs.keys().next().value!);
}
