import type {
  EventAfterResponse,
  EventAfterConfirmInput,
} from "../../../api/contract/event-after";
import { tokyo, weekday } from "../../../screens/events/v2/journey-model";
import { afterCopy } from "./after-copy";
import type { NsAfterVM, NsAfterStep } from "./events-after-types";
export function afterDay(date: string, language: "ja" | "zh" | "en"): string {
  const p = tokyo(`${date}T12:00:00+09:00`);
  return p
    ? language === "en"
      ? `${weekday(language, p.weekday)} ${p.month}/${p.day}`
      : `${p.month}/${p.day}（${weekday(language, p.weekday)}）`
    : date;
}
export function afterVM(
  data: EventAfterResponse,
  language: "ja" | "zh" | "en",
  excluded: ReadonlySet<string> = new Set(),
): NsAfterVM {
  const cp = (
    k: Parameters<typeof afterCopy>[1],
    p?: Record<string, string | number>,
  ) => afterCopy(language, k, p);
  const steps = data.nextSteps;
  const drafts = steps.filter((s) => s.thanksDraft);
  const known = new Set(
    steps.filter((s) => s.contactId).map((s) => s.attendeeId),
  );
  const empty = data.met.count === 0 && !steps.length;
  const rows: NsAfterStep[] = steps.map((s) => ({
    id: s.attendeeId,
    a: s.initial,
    seed: s.contactId ?? `attendee:${s.attendeeId}`,
    name: s.name,
    sub: s.org ?? "",
    subM: s.org ?? "",
    checked: !excluded.has(s.attendeeId),
    draft: s.thanksDraft ? cp("thanks") : null,
    date: afterDay(s.followupDate, language),
    followupDate: s.followupDate,
    plan: s.planType?.label ?? null,
    planKey: s.planType?.key ?? null,
  }));
  const text =
    data.summary?.trim() ||
    (data.highlights ?? [])
      .map((h) => `${h.title}${h.detail ? " — " + h.detail : ""}`)
      .join(" ");
  return {
    eventId: data.eventId,
    backLabel: data.title,
    sub: cp("ended", { when: afterDay(data.date, language) }),
    layout: empty ? "empty" : steps.length > 8 ? "many" : "few",
    kpis: empty
      ? []
      : [
          {
            l: cp("met"),
            n: data.met.count,
            u: cp("people"),
            avs: data.met.initials.slice(0, 3).map((a) => ({ a, seed: null })),
          },
          {
            l: cp("colThanks"),
            n: drafts.length,
            u: cp("items"),
            pips: {
              n: Math.min(8, Math.max(steps.length, drafts.length)),
              on: Math.min(8, drafts.length),
            },
          },
        ],
    met:
      data.met.people?.length && steps.length <= 8
        ? [
            {
              people: data.met.people.map((p) => ({
                id: p.attendeeId,
                a: p.initial,
                seed: `attendee:${p.attendeeId}`,
                name: p.name,
                sub: p.org ?? "",
                st: known.has(p.attendeeId) ? "in" : null,
              })),
            },
          ]
        : [],
    summary: text
      ? {
          text,
          label: data.aiDraft ? cp("ai") : "",
          basis: null,
          editable: false,
        }
      : null,
    steps: rows,
    tabs:
      steps.length > 8
        ? {
            all: steps.length,
            checked: rows.filter((r) => r.checked).length,
            notDrafted: steps.length - drafts.length,
          }
        : null,
    bulk: null,
    voice: false,
    makeDraft: false,
    event: {
      cover: null,
      title: data.title,
      sub: afterDay(data.date, language),
    },
    confirmed: !!data.confirmedAt,
    draftOpen: null,
    drafts: drafts.map((s) => ({
      ai: data.aiDraft,
      stepId: s.attendeeId,
      a: s.initial,
      seed: s.contactId ?? `attendee:${s.attendeeId}`,
      name: s.name,
      sub: s.org ?? "",
      to: null,
      subject: s.thanksDraft!.subject,
      body: s.thanksDraft!.body,
      basis: null,
    })),
  };
}
export function afterConfirmItems(
  steps: readonly NsAfterStep[],
  excluded: ReadonlySet<string>,
  unlinked: ReadonlySet<string> = new Set(),
): EventAfterConfirmInput["items"] {
  return steps
    .filter((s) => !excluded.has(s.id))
    .map((s) => ({
      attendeeId: s.id,
      followupDate: s.followupDate,
      planTypeKey: unlinked.has(s.id) ? null : s.planKey,
    }));
}
export function filterAfterSteps(
  steps: readonly NsAfterStep[],
  query: string,
  tab: "all" | "checked" | "notDrafted",
  excluded: ReadonlySet<string>,
): NsAfterStep[] {
  const q = query.trim().normalize("NFKC").toLocaleLowerCase();
  return steps.filter(
    (s) =>
      (tab !== "checked" || !excluded.has(s.id)) &&
      (tab !== "notDrafted" || !s.draft) &&
      `${s.name} ${s.sub}`.normalize("NFKC").toLocaleLowerCase().includes(q),
  );
}
