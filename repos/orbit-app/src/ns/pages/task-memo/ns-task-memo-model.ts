import type { NoteContract, NoteMentionContract } from "../../../api/contract/notes";
import { bodyAfterTitle } from "../../../screens/memo/memo-mention-model";
import { noteAssociationsForReceipt, type RichNoteDraft } from "../../../view-models/notes";
import type { IconName } from "../../../components/ui/Icon";

export type MemoKind = NonNullable<NoteContract["noteKind"]>;
export type MemoFilter = "all" | "meeting" | "free";
export type MemoGroup = "week" | "last" | "older";
export type MemoLinkKind = "contact" | "event";
export type MemoLink = { id: string; kind: MemoLinkKind; label: string; detail?: string; seed?: string };
export type MemoPart = { text: string; link?: MemoLink };
export type MemoRow = {
  id: string;
  icon: IconName;
  title: string;
  excerpt: string;
  tag?: { label: string; tone: "goal" | "plain" | "sample" };
  date?: string;
  association?: string;
  status?: string;
};

export function memoGroup(value: string, now = new Date()): MemoGroup {
  const week = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
  const last = new Date(week);
  last.setDate(last.getDate() - 7);
  const time = Date.parse(value);
  return time >= week.getTime() ? "week" : time >= last.getTime() ? "last" : "older";
}

export function memoDate(value: string): string {
  const day = new Date(value);
  return Number.isFinite(day.getTime()) ? `${day.getMonth() + 1}/${String(day.getDate()).padStart(2, "0")}` : "";
}

type Associations = Pick<RichNoteDraft, "manualContactIds" | "eventIds" | "mentions">;

export function memoPlanEligible(kind: MemoKind, draft: Associations): boolean {
  return kind === "meeting" && noteAssociationsForReceipt(draft).contactIds.length === 1;
}

export function memoMentionLink(mention: NoteMentionContract): MemoLink | null {
  const label = mention.displayText.replace(/^@/u, "").trim();
  if (mention.entityType === "event") return mention.eventId ? { kind: "event", id: mention.eventId, label } : null;
  if (!mention.entityType || mention.entityType === "contact") return mention.contactId ? { kind: "contact", id: mention.contactId, label } : null;
  return null;
}

export function unlinkMemoAssociation<T extends Associations>(draft: T, kind: MemoLinkKind, id: string): T {
  return {
    ...draft,
    manualContactIds: kind === "contact" ? draft.manualContactIds.filter(value => value !== id) : draft.manualContactIds,
    eventIds: kind === "event" ? draft.eventIds.filter(value => value !== id) : draft.eventIds,
    mentions: draft.mentions.filter(mention => {
      const link = memoMentionLink(mention);
      return link?.id !== id || link.kind !== kind;
    }),
  };
}

export function memoBodyParts(title: string, text: string, ranges: readonly NoteMentionContract[]): MemoPart[] {
  const { body, mentions } = bodyAfterTitle(title, text, ranges);
  const parts: MemoPart[] = [];
  let cursor = 0;
  for (const mention of [...mentions].sort((a, b) => a.start - b.start)) {
    if (mention.start < cursor || mention.end > body.length) continue;
    const link = memoMentionLink(mention);
    if (!link) continue;
    if (mention.start > cursor) parts.push({ text: body.slice(cursor, mention.start) });
    parts.push({ text: body.slice(mention.start, mention.end), link });
    cursor = mention.end;
  }
  if (cursor < body.length) parts.push({ text: body.slice(cursor) });
  return parts;
}
