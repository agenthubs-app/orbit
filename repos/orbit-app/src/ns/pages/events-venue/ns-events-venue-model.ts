import qrcode from "qrcode-generator";
import type {
  EventVenuePerson,
  EventVenueResponse,
} from "../../../api/contract/event-venue";
import { hm, tokyo, weekday } from "../../../screens/events/v2/journey-model";
import { venueCopy } from "./venue-copy";
import { venueAgenda, venueRelationshipMap } from "./venue-extras-model";
import type {
  NsVenueVM,
  NsVenuePerson,
  NsVenueTable,
} from "./events-venue-types";
export type VenueTab = "recs" | "people" | number;
export function venueTab(
  tab: string | undefined,
  view: string | undefined,
  current: number,
): VenueTab {
  return view === "map" || tab === "people"
    ? "people"
    : tab === "recs"
      ? "recs"
      : current;
}
const minutes = (s: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export function venueVM(
  data: EventVenueResponse,
  language: "ja" | "zh" | "en",
): NsVenueVM {
  const cp = (
    k: Parameters<typeof venueCopy>[1],
    p?: Record<string, string | number>,
  ) => venueCopy(language, k, p);
  const line = (p: { org?: string | null; role?: string | null }) =>
    [p.org, p.role].filter(Boolean).join(" · ");
  const person = (p: EventVenuePerson): NsVenuePerson => ({
    id: p.attendeeId,
    a: p.initial,
    seed: p.contactId ?? `event-attendee:${p.attendeeId}`,
    name: p.name,
    sub: line(p),
    tag:
      p.relation === "known" || p.relation === "exchanged"
        ? { k: "offer", l: cp("known") }
        : null,
    act: p.relation === "known" || p.relation === "exchanged" ? "in" : null,
    why: p.why ?? null,
    table: p.table ? cp("tableN", { n: p.table }) : null,
    where: p.table ? cp("tableN", { n: p.table }) : null,
  });
  const people = new Map<string, EventVenuePerson>();
  for (const p of [
    ...data.recommendations,
    ...data.nextOrder,
    ...data.attendees,
  ])
    if (!people.has(p.attendeeId)) people.set(p.attendeeId, p);
  const end = hm(data.endsAt ?? data.startsAt);
  const items = data.agenda
    .map((a, i) => ({
      at: a.at,
      label: a.title,
      flex:
        (minutes(data.agenda[i + 1]?.at ?? end) ?? 0) - (minutes(a.at) ?? 0),
      round: !!a.myTable || /round|ラウンド|テーブル/iu.test(a.title),
    }))
    .filter((a) => a.flex > 0);
  const flow = items.length
    ? { range: `${items[0]!.at}–${end}`, start: items[0]!.at, end, items }
    : null;
  const ranges = items.filter((i) => i.round);
  const tableOf = (
    r: number,
    table: string,
    theme: string | null | undefined,
    mates: NonNullable<EventVenueResponse["mySeat"]>["tablemates"],
  ): NsVenueTable => {
    const item = ranges[r - 1];
    const endM = item ? (minutes(item.at) ?? 0) + item.flex : null;
    return {
      round: r,
      roundLabel: cp("round", { n: r }),
      range:
        item && endM !== null
          ? `${item.at}–${String(Math.floor(endM / 60)).padStart(2, "0")}:${String(endM % 60).padStart(2, "0")}`
          : "",
      table,
      theme: theme ? cp("theme", { v: theme }) : null,
      mates: mates.map((m) => {
        const p = people.get(m.attendeeId);
        return p
          ? { ...person(p), why: null, where: null }
          : {
              id: m.attendeeId,
              a: m.initial,
              seed: `event-attendee:${m.attendeeId}`,
              name: m.name,
              sub: line(m),
              tag: null,
              act: null,
            };
      }),
      self: { a: data.me?.initial ?? "", seed: null },
    };
  };
  const current = data.round?.index ?? 1;
  const rounds = (data.rounds ?? []).map((r) =>
    tableOf(r.round, r.table, r.theme, r.tablemates),
  );
  const late =
    data.state === "checked_in" && !!data.round && data.checkedIn === false;
  let table = data.mySeat
    ? tableOf(
        current,
        data.mySeat.table,
        data.round?.theme ??
          data.rounds?.find((r) => r.round === current)?.theme,
        data.mySeat.tablemates,
      )
    : (rounds.find((r) => r.round === current) ?? null);
  if (table) {
    const first = data.rounds?.find((r) => r.round === 1);
    if (late)
      table.banner = { icon: "check", title: cp("joined", { n: table.table }) };
    else if (current >= 2 && first && first.table !== table.table) {
      const before = new Set(first.tablemates.map((m) => m.attendeeId));
      const fresh = table.mates
        .filter((m) => !before.has(m.id))
        .map((m) => m.name);
      table.banner = {
        icon: "refresh",
        title: cp("changed", { a: first.table, b: table.table }),
        sub: fresh.length
          ? cp("newMates", {
              names: fresh.join(language === "en" ? ", " : "、"),
            })
          : null,
      };
    }
    const i = rounds.findIndex((r) => r.round === current);
    if (i < 0) rounds.push(table);
    else rounds[i] = table;
  }
  const qr = (() => {
    const ci = data.checkIn;
    if (!ci?.qrPayload && !ci?.receptionNumber) return null;
    let cells: boolean[] = [],
      size = 0;
    if (ci.qrPayload) {
      const q = qrcode(0, "M");
      q.addData(ci.qrPayload);
      q.make();
      size = q.getModuleCount();
      cells = Array.from({ length: size * size }, (_, i) =>
        q.isDark(Math.floor(i / size), i % size),
      );
    }
    return {
      cells,
      size,
      number: ci.receptionNumber ?? null,
      name: ci.displayName || null,
    };
  })();
  let now = -1;
  const nowM = minutes(hm(data.now));
  items.forEach((a, i) => {
    if (nowM !== null && (minutes(a.at) ?? Infinity) <= nowM) now = i;
  });
  const item = items[now];
  const wanted = [...people.values()]
    .filter((p) => p.wanted)
    .map((p) => {
      const ok = p.relation === "known" || p.relation === "exchanged";
      return {
        id: p.attendeeId,
        a: p.initial,
        seed: p.contactId ?? `event-attendee:${p.attendeeId}`,
        name: p.name,
        status: ok
          ? cp("inNetwork")
          : p.table
            ? cp("tableN", { n: p.table })
            : "",
        ok,
        off: false,
      };
    });
  const before =
    data.state === "before_check_in" ||
    (data.state === "checked_in" && !data.round && data.checkedIn === false);
  const start = tokyo(data.startsAt),
    today = tokyo(data.now);
  const sameDay =
    start &&
    today &&
    start.year === today.year &&
    start.month === today.month &&
    start.day === today.day;
  const startText = start
    ? language === "en"
      ? `${weekday(language, start.weekday)} ${start.month}/${start.day} ${hm(data.startsAt)}`
      : `${start.month}/${start.day}（${weekday(language, start.weekday)}）${hm(data.startsAt)}`
    : hm(data.startsAt);
  const base: NsVenueVM = {
    map: venueRelationshipMap(data),
    agenda: venueAgenda(data, language),
    eventId: data.eventId,
    title: data.title,
    short: data.title,
    mode: before ? "before" : late ? "late" : "live",
    sub: before
      ? sameDay
        ? cp("startsToday", { time: hm(data.startsAt) })
        : cp("startsOn", { when: startText })
      : [
          hm(data.now),
          data.round
            ? cp("roundOf", { i: data.round.index, n: data.round.total })
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
    qr,
    flow,
    seats: (data.seats ?? []).map((s) => ({
      round: cp("round", { n: s.round }),
      table: cp("tableN", { n: s.table }),
      small: ranges[s.round - 1]?.at ?? "",
    })),
    recBrief:
      before && data.recommendations.length
        ? {
            count: cp("nFromSignups", { n: data.recommendations.length }),
            people: data.recommendations
              .slice(0, 3)
              .map((p) => ({ ...person(p), act: null })),
          }
        : null,
    live: before
      ? null
      : {
          cover: null,
          place: null,
          added: null,
          now,
          pct:
            item && nowM !== null
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    ((nowM - (minutes(item.at) ?? 0)) / item.flex) * 100,
                  ),
                )
              : 0,
          remain: data.round?.remainingMinutes ?? null,
        },
    counts: { recs: data.recommendations.length, all: data.attendeeTotal },
    table,
    rounds: rounds.sort((a, b) => a.round - b.round),
    next: null,
    wanted:
      !late && wanted.length
        ? {
            met: wanted.filter((p) => p.ok).length,
            total: Math.max(data.stats.wantedTotal, wanted.length),
            rows: wanted,
          }
        : null,
    later:
      late && data.nextRound
        ? {
            at: hm(data.nextRound.at),
            label: cp("round", { n: data.nextRound.round }),
            small: cp("tableN", { n: data.nextRound.table }),
            note: null,
          }
        : null,
    recs: data.recommendations.map(person),
    all: data.attendees.map(person),
    allSkeleton: 0,
    mobileCards: late
      ? ["table", "next", "qr", "later"]
      : ["table", "want", "next"],
    mobileTab: current - 1,
    toast: null,
    msg: null,
  };
  const next = data.nextOrder.length ? data.nextOrder : data.recommendations;
  if (next.length)
    base.next = {
      title: cp(late ? "recs" : "next"),
      sub: cp("fromSignupsN", { n: data.recommendations.length }),
      see: cp("seeAllRecs"),
      people: next.map(person),
      rich: late,
    };
  if (data.state === "not_registered")
    base.msg = { text: cp("notRegistered"), after: false };
  return base;
}
export function filterVenuePeople(
  people: readonly NsVenuePerson[],
  query: string,
): NsVenuePerson[] {
  const q = query.trim().normalize("NFKC").toLocaleLowerCase();
  return people.filter((p) =>
    [p.name, p.sub, p.table ?? ""]
      .join(" ")
      .normalize("NFKC")
      .toLocaleLowerCase()
      .includes(q),
  );
}

/** Old participant routes used participantId; B1's person page takes attendeeId. */
export function venuePersonId(data: EventVenueResponse, value: string): string {
  const people = [
    ...data.attendees,
    ...data.recommendations,
    ...data.nextOrder,
  ];
  return (
    people.find((p) => p.attendeeId === value)?.attendeeId ??
    people.find((p) => p.participantId === value)?.attendeeId ??
    value
  );
}
