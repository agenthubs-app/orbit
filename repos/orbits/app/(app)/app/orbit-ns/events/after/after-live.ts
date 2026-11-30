"use client";

// 会後 · ふりかえり · 真实数据：与旧 AfterPage 同一接口与缓存（GET /api/events/[id]/after，useJourneyAnswer 键 events:after:<id>）。
// 写：只有用户点「n名分を確定する」才 POST /after/confirm（勾选的行）。お礼は下書きだけ（送信しない，邮件应用里由本人发）。
import type { EventAfterResponse } from "../../../../../../shared/contract/event-after";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { FRESH } from "../../../orbit-last-answer";
import { WEEK, parts } from "../../../orbit-2026/events/EventDetail";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";
import { AX } from "./after-copy";
import type { NsAfterDraft, NsAfterStep, NsAfterVM } from "./after-vm";

export function useNsAfterAnswer(eventId: string) {
  return useJourneyAnswer(`events:after:${eventId}`, () => journeyApi.after(eventId), FRESH.list);
}

/** 「12/9（火）」：YYYY-MM-DD 按东京日期。 */
export function dayLabel(date: string, language: OrbitLanguage): string {
  const p = parts(`${date}T12:00:00+09:00`);
  if (!p) return date;
  const wd = WEEK[language][p.wd];
  return language === "en" ? `${wd} ${p.month}/${p.day}` : `${p.month}/${p.day}（${wd}）`;
}

export function nsAfterVM(data: EventAfterResponse, language: OrbitLanguage, excluded: ReadonlySet<string>): NsAfterVM {
  const steps = data.nextSteps;
  const known = new Set(steps.filter((s) => s.contactId).map((s) => s.attendeeId));
  const drafts = steps.filter((s) => s.thanksDraft);
  const rows: NsAfterStep[] = steps.map((s) => ({
    id: s.attendeeId, a: s.initial, seed: s.contactId ?? `attendee:${s.attendeeId}`, name: s.name, sub: s.org ?? "", subM: s.org ?? "",
    checked: !excluded.has(s.attendeeId), draft: s.thanksDraft ? AX.thanks : null,
    date: dayLabel(s.followupDate, language), followupDate: s.followupDate, plan: s.planType?.label ?? null, planKey: s.planType?.key ?? null,
  }));
  const people = data.met.people ?? [];
  const empty = data.met.count === 0 && steps.length === 0;
  const summaryText = data.summary?.trim() || (data.highlights ?? []).map((h) => `${h.title}${h.detail ? ` — ${h.detail}` : ""}`).join(" ");
  const date = dayLabel(data.date, language);
  const draftOf = (s: (typeof steps)[number]): NsAfterDraft => ({ stepId: s.attendeeId, a: s.initial, seed: s.contactId ?? `attendee:${s.attendeeId}`, name: s.name, sub: s.org ?? "", to: null, subject: s.thanksDraft?.subject ?? "", body: s.thanksDraft?.body ?? "", basis: null });
  return {
    eventId: data.eventId,
    backLabel: data.title,
    sub: { t: AX.ended, p: { when: date } },
    layout: empty ? "empty" : steps.length > 8 ? "many" : "few",
    kpis: empty ? [] : [
      { l: AX.met, n: data.met.count, u: AX.people, avs: data.met.initials.slice(0, 3).map((a) => ({ a, seed: null })) },
      { l: AX.colThanks, n: drafts.length, u: AX.items, pips: { n: Math.min(8, Math.max(steps.length, drafts.length)), on: Math.min(8, drafts.length) } },
    ],
    met: people.length && steps.length <= 8 ? [{ people: people.map((p) => ({ a: p.initial, seed: `attendee:${p.attendeeId}`, name: p.name, sub: p.org ?? "", st: known.has(p.attendeeId) ? "in" as const : null })) }] : [],
    summary: summaryText ? { text: summaryText, label: data.aiDraft ? AX.ai : "", basis: null, editable: false } : null,
    steps: rows,
    tabs: steps.length > 8 ? { all: steps.length, checked: rows.filter((r) => r.checked).length, notDrafted: steps.length - drafts.length } : null,
    bulk: null,
    voice: false,
    makeDraft: false,
    event: { cover: null, title: data.title, sub: date },
    confirmed: Boolean(data.confirmedAt),
    draftOpen: null,
    drafts: drafts.map(draftOf),
  };
}
