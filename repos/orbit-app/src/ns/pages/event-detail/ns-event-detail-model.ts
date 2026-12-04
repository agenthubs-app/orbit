import ja from "../../../i18n/ja/eventDetailNs";
import zh from "../../../i18n/zh/eventDetailNs";
import en from "../../../i18n/en/eventDetailNs";
import type {
  EventOverviewAttendee,
  EventOverviewResponse,
} from "../../../api/contract/event-overview";
import type { EventAttendeeProfile } from "../../../api/contract/event-attendee-profile";
import type { EvIconName } from "../../event-detail-components";

export type EventCopyKey = keyof typeof ja extends `eventDetailNs.${infer K}`
  ? K
  : never;
export function eventDetailCopy(
  language: "ja" | "zh" | "en",
  key: EventCopyKey,
  params: Record<string, string | number> = {},
): string {
  const text =
    ({ ja, zh, en }[language] as Record<string, string>)[
      `eventDetailNs.${key}`
    ] ?? "";
  return text.replace(/\{(\w+)\}/gu, (all, k: string) =>
    params[k] === undefined ? all : String(params[k]),
  );
}
export type EventCopy = (
  key: EventCopyKey,
  params?: Record<string, string | number>,
) => string;
export type EventPersonRow = {
  id: string;
  initial: string;
  name: string;
  sub: string;
  note: string;
  known: boolean;
  goal: boolean;
  tag?: string;
  seed?: string;
};
export type EventPersonDetail = {
  name: string;
  sub: string;
  fit: { main: string; basis: string } | null;
  rows: { icon: EvIconName; label: string; value: string }[];
  contact: { text: string; contactId?: string } | null;
  fixtureTopic?: boolean;
};
/** Same reveal point as the batch brief: seats are released one hour before the start. Known contacts keep their names. */
export function eventFamilyName(name: string): string {
  const words = name.trim().split(/[\s　]+/u);
  return `${words.length > 1 ? words[0] : ([...name.trim()][0] ?? "")} ●●`;
}
export function eventNamesMasked(startsAt: string, now = Date.now()): boolean {
  const start = Date.parse(startsAt);
  return Number.isFinite(start) && now < start - 3_600_000;
}
export function eventPersonRow(
  p: EventOverviewAttendee,
  startsAt: string,
  now = Date.now(),
): EventPersonRow {
  return {
    id: p.attendeeId,
    initial: p.initial,
    name:
      eventNamesMasked(startsAt, now) && !p.known
        ? eventFamilyName(p.name)
        : p.name,
    sub: [p.org, p.role].filter(Boolean).join(" · "),
    note: p.note?.trim() ?? "",
    known: p.known,
    goal: p.planFit,
    seed: `attendee:${p.attendeeId}`,
  };
}
export function eventPersonDetail(
  seed: EventPersonRow,
  profile: EventAttendeeProfile | null,
  overview: EventOverviewResponse,
  cp: EventCopy,
  now = Date.now(),
): EventPersonDetail {
  const icons: EvIconName[] = ["flag", "users", "hand", "msg", "note"];
  const why = profile?.together.why?.trim();
  const ended = now >= Date.parse(overview.endsAt ?? overview.startsAt);
  return {
    name: seed.name,
    sub: seed.sub,
    fit: why ? { main: why, basis: cp("aFromSignup") } : null,
    rows: [
      ...(profile?.intro?.trim()
        ? [
            {
              icon: "user" as const,
              label: cp("r.intro"),
              value: profile.intro.trim(),
            },
          ]
        : []),
      ...(profile?.answers ?? []).map((a, i) => ({
        icon: icons[i % icons.length]!,
        label: a.q,
        value: a.a,
      })),
    ],
    contact:
      profile?.contactId && ended
        ? { text: cp("u.openContact"), contactId: profile.contactId }
        : !ended
          ? { text: cp("aContactAfter") }
          : null,
  };
}
export function eventPeopleFilter(
  rows: EventPersonRow[],
  filter: "all" | "known" | "planFit",
  query: string,
): EventPersonRow[] {
  const q = query.trim().toLocaleLowerCase();
  return rows.filter(
    (p) =>
      (filter === "all" || (filter === "known" ? p.known : p.goal)) &&
      (!q || `${p.name} ${p.sub} ${p.note}`.toLocaleLowerCase().includes(q)),
  );
}
export function eventRouteParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
