import type {
  EventPrepResponse,
  EventPrepChecklistItem,
} from "../../../api/contract/event-prep";
import {
  tokyo,
  hm,
  eventRange,
} from "../../../screens/events/v2/journey-model";
import {
  eventNamesMasked,
  eventFamilyName,
  type EventPersonRow,
  type EventCopy,
} from "./ns-event-detail-model";
export type NsEventPrepVM = {
  back: string;
  sub: string;
  map: string | null;
  until: { big: number; unit: "dh" | "hm" | "m"; rest: number };
  cards: number | null;
  recommended: number;
  publish: string | null;
  rounds: { label: string; value: string }[];
  hint: string | null;
  people: (EventPersonRow & {
    fullName: string;
    why: string;
    opener: string;
  })[];
  follow: string | null;
  checklist: {
    key: EventPrepChecklistItem["key"];
    label: string;
    done: boolean;
  }[];
  fixture?: boolean;
};
export function eventPrepVM(
  d: EventPrepResponse,
  now: number,
  cards: number | null,
  language: "ja" | "zh" | "en",
  cp: EventCopy,
): NsEventPrepVM {
  const left = Math.max(0, Date.parse(d.startsAt) - now),
    days = Math.floor(left / 86_400_000),
    hours = Math.floor((left % 86_400_000) / 3_600_000),
    minutes = Math.floor((left % 3_600_000) / 60_000);
  const day = (iso: string) =>
      Math.floor((Date.parse(iso) + 9 * 3_600_000) / 86_400_000),
    delta = day(d.startsAt) - day(new Date(now).toISOString()),
    s = tokyo(d.startsAt),
    time = hm(d.startsAt);
  const when =
    delta === 0
      ? cp((s?.hh ?? 0) >= 17 ? "p.tonightAt" : "p.todayAt", { time })
      : delta === 1
        ? cp("p.tomorrowAt", { time })
        : s
          ? `${s.month}/${s.day} ${time}`
          : time;
  const start = Date.parse(d.startsAt),
    pub = Number.isFinite(start)
      ? tokyo(new Date(start - 3_600_000).toISOString())
      : null;
  const agenda = d.agenda ?? [];
  return {
    back: d.title,
    sub: [when, d.venue].filter(Boolean).join(" · "),
    map: d.mapUrl ?? null,
    until: days
      ? { big: days, unit: "dh", rest: hours }
      : hours
        ? { big: hours, unit: "hm", rest: minutes }
        : { big: minutes, unit: "m", rest: 0 },
    cards,
    recommended: d.cardsRecommended,
    publish: pub
      ? `${pub.month}/${pub.day} ${pub.hh}:${String(pub.mm).padStart(2, "0")}`
      : null,
    rounds: agenda.flatMap((a, i) => {
      const label = /round\s*\d+|ラウンド\s*\d+/iu.exec(a.title)?.[0];
      if (!label) return [];
      const end = agenda[i + 1]?.at ?? hm(d.endsAt);
      return [{ label, value: end ? `${a.at}–${end}` : a.at }];
    }),
    hint: d.seatHint ?? null,
    people: d.people.map((p) => ({
      id: p.attendeeId,
      initial: p.initial,
      name:
        eventNamesMasked(d.startsAt, now) && p.relation === "none"
          ? eventFamilyName(p.name)
          : p.name,
      fullName: p.name,
      sub: [p.org, p.role].filter(Boolean).join(" · "),
      note: p.why,
      why: p.why,
      opener: p.opener,
      known: p.relation !== "none",
      goal: p.relation === "none",
      tag: cp(p.relation === "none" ? "p.goal" : "p.known"),
      seed: p.contactId ?? `attendee:${p.attendeeId}`,
    })),
    follow: d.followupSuggestion
      ? eventRange(d.followupSuggestion.startsAt, null, language)
      : null,
    checklist: d.checklist.map((item) => ({
      key: item.key,
      done: item.done,
      label:
        item.key === "cards"
          ? cp("p.clCards", { n: d.cardsRecommended })
          : item.key === "intro"
            ? [
                cp("p.clIntro"),
                d.selfIntro?.source === "registration_draft"
                  ? cp("p.clIntroAi")
                  : !d.selfIntro
                    ? cp("p.clIntroWrite")
                    : null,
              ]
                .filter(Boolean)
                .join(" · ")
            : item.key === "materials"
              ? [cp("p.clMaterials"), item.label].filter(Boolean).join(" · ")
              : item.key === "qr"
                ? cp("p.clQr")
                : [
                    cp("p.clReturn"),
                    d.endsAt ? cp("p.ends", { time: hm(d.endsAt) }) : null,
                  ]
                    .filter(Boolean)
                    .join(" · "),
    })),
  };
}
