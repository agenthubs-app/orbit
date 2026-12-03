import { EVENT_AREA_ONLINE, EVENT_PRICE_FREE } from "../../../../../../shared/compute/event-score-input";
import type { EventDraft } from "../../../orbit-2026/host/HostEventForm";
import type { NsMsg } from "../../ns-text";

export type FormProfile = { id: string; name: string; slug: string; followers: number | null };
export type FormRead = { kind?: "url" | "poster"; source: string; seconds: number; fields: readonly (keyof EventDraft | "cover")[] };
export type FormVM = {
  draft: EventDraft;
  profiles: readonly FormProfile[];
  coverUrl: string | null;
  coverUrlM?: string | null;
  coverFocus?: number;
  read: FormRead | null;
  showAgenda: boolean;
  canEdit: boolean;
  status: "draft" | "published" | "cancelled" | "archived";
  savedTime: string | null;
  /** Design's supplied character count; live input always counts the actual text. */
  descriptionCount?: number;
  previewWhen?: NsMsg;
  dateLabel?: NsMsg;
  publishWhen?: NsMsg;
  publishOpen?: boolean;
};

import type { EventAssessmentFacts } from "../../../../../../shared/contract/event-assessment";
const importTime = (iso?: string) => { const ms = Date.parse(iso ?? ""); if (!Number.isFinite(ms)) return { date: "", time: "" }; const local = new Date(ms + 9 * 3600000).toISOString(); return { date: local.slice(0, 10), time: local.slice(11, 16) }; };

/** Import only facts actually returned. Missing dates/times never inherit misleading defaults. */
export function importedDraft(current: EventDraft, facts: EventAssessmentFacts): { draft: EventDraft; fields: (keyof EventDraft)[] } {
  const next = { ...current };
  const fields: (keyof EventDraft)[] = [];
  const set = <K extends keyof EventDraft>(k: K, v: EventDraft[K]) => { next[k] = v; fields.push(k); };
  if (facts.title) set("title", facts.title);
  const start = importTime(facts.startsAt), end = importTime(facts.endsAt);
  set("date", start.date); set("start", start.time); set("end", end.time);
  if (facts.venue) set("venueName", facts.venue);
  if (facts.area === EVENT_AREA_ONLINE) set("online", true);
  if (facts.price) {
    const amount = facts.price.replace(/[^0-9]/gu, "");
    if (amount && Number(amount) > 0) { set("feeKind", "amount"); set("feeAmount", amount); }
    else if (facts.price === EVENT_PRICE_FREE || facts.price === "0") { set("feeKind", "free"); set("feeAmount", ""); }
  }
  if (facts.agenda?.length) set("agenda", facts.agenda.slice(0, 40).map(a => ({ at: /^\d{2}:\d{2}$/u.test(a.at) ? a.at : importTime(a.at).time, title: a.title, detail: a.detail ?? "" })));
  return { draft: next, fields: fields.filter(k => Boolean(next[k])) };
}

