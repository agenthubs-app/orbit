/** Time/channel constraints describe membership, never a soft preference or ranking score. */
import type { CanonicalEventRecord } from "../../events/core/contract";
export interface ContactMembership { addedAt?: string | null; metKind?: string | null; metEventId?: string | null }
export function contactMembershipScope(words: string) {
  const before = /(?:活动|活動|イベント)(?:前|之前)|(?:before\s+(?:the\s+)?event)|以前.{0,8}(?:人脉|认识)|(?:以前|之前)就认识|以前から/iu.test(words);
  const recent = /最近|近期|近\s*\d+\s*天|recent|last\s+\d+\s+days/iu.test(words) && /认识|認識|知り合|人脉|\b(?:met|added|joined)\b/iu.test(words);
  const eventChannel = /(?:在|于|從|从).{0,60}(?:活动|活動)(?!前|之前).{0,8}(?:认识|認識)|(?:活动|活動)(?:上|中|里)认识|イベントで.*知り合|met\s+(?:at|during)\s+.*event/iu.test(words);
  return { before, recent, eventChannel };
}
export function contactFilter(words: string, input: { from?: string; to?: string; events: readonly CanonicalEventRecord[]; eventIds: readonly string[]; now: string; midnight: (day: string) => string }) {
  const { before, recent, eventChannel } = contactMembershipScope(words);
  const named = input.events.filter((event) => input.eventIds.includes(event.eventId) || (event.title && words.includes(event.title)));
  const selected = named.length === 1 ? named[0] : null;
  const days = words.match(/(?:最近|近)\s*(\d+)\s*天|last\s+(\d+)\s+days/iu);
  const from = input.from ? input.midnight(input.from) : days ? new Date(Date.parse(input.now) - Number(days[1] ?? days[2]) * 86_400_000).toISOString() : null;
  const to = input.to ? input.midnight(new Date(Date.parse(`${input.to}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)) : null;
  const cutoff = before ? selected?.startsAt ?? (input.to ? input.midnight(input.to) : null) : null;
  const unresolved = before && !cutoff ? "event" : recent && !from && !to ? "time" : null;
  return {
    unresolved,
    test(contact: ContactMembership): boolean {
      if (unresolved) return false;
      if (eventChannel && contact.metKind !== "event") return false;
      if (eventChannel && selected && contact.metEventId !== selected.eventId) return false;
      if (before || recent) {
        const at = contact.addedAt ? Date.parse(contact.addedAt) : NaN;
        if (!Number.isFinite(at)) return false;
        if (cutoff && at >= Date.parse(cutoff)) return false;
        if (!before && from && at < Date.parse(from)) return false;
        if (!before && to && at >= Date.parse(to)) return false;
      }
      return true;
    },
  };
}
