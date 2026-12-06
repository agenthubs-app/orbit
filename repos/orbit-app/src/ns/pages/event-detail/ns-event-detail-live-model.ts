// Existing overview/prep contracts → B1 view. No new API fields or inferred encounters.
import type { EventOverviewResponse } from "../../../api/contract/event-overview";
import type { EventPrepResponse } from "../../../api/contract/event-prep";
import {
  eventRange,
  hm,
  monthDaySlash,
  publicOrganizerName,
  tokyo,
  weekday,
} from "../../../screens/events/v2/journey-model";
import type { RelevanceRow } from "../../../screens/events/v2/Relevance";
import { eventDetailCopy, eventPersonRow } from "./ns-event-detail-model";
import type { HostOverviewResponse } from "../../../api/contract/host-console";
import type { NsAfterAdd } from "../events-after/after-add-model";
import type { NsEvDetailVM, NsEvHosting, NsEvKpi, NsEvPerson } from "./ns-event-detail-data";
export function eventDetailVM(
  d: EventOverviewResponse,
  prep: EventPrepResponse | null,
  language: "ja" | "zh" | "en",
  now = Date.now(),
  relevance: RelevanceRow[] = [],
): NsEvDetailVM {
  const cp = (
    key: Parameters<typeof eventDetailCopy>[1],
    p?: Record<string, string | number>,
  ) => eventDetailCopy(language, key, p);
  const end = Date.parse(d.endsAt ?? d.startsAt),
    ended = now >= end,
    s = tokyo(d.startsAt),
    today = tokyo(new Date(now).toISOString()),
    status = d.registration.status;
  const sameDay =
    s &&
    today &&
    s.year === today.year &&
    s.month === today.month &&
    s.day === today.day;
  const holding = [
    "registered",
    "attended",
    "pending_review",
    "waitlisted",
  ].includes(status);
  const state = ended
    ? "ended"
    : holding
      ? ["registered", "attended"].includes(status) && sameDay
        ? "today"
        : "going"
      : "open";
  const closes = Date.parse(d.registrationClosesAt ?? ""),
    canRegister = !ended && (!Number.isFinite(closes) || now < closes);
  const full =
    d.capacity !== null &&
    d.capacity !== undefined &&
    d.capacity > 0 &&
    d.remaining === 0;
  const live = now >= Date.parse(d.startsAt) && !ended;
  const badge = ended
    ? "ended"
    : status === "pending_review"
      ? "pending"
      : status === "waitlisted"
        ? "waitlisted"
        : holding
          ? live
            ? "live"
            : "going"
          : status === "rejected"
            ? "rejected"
            : live
              ? "live"
              : !canRegister
                ? status === "cancelled"
                  ? "cancelled"
                  : "closed"
                : d.deadlineSoon
                  ? "soon"
                  : "open";
  const person = (
    a: EventOverviewResponse["attendees"][number],
  ): NsEvPerson => {
    const p = eventPersonRow(a, d.startsAt, now);
    return {
      id: p.id,
      a: p.initial,
      name: p.name,
      sub: p.sub,
      seed: p.seed ?? null,
      note: p.note,
      tag: a.known
        ? { k: "offer", l: cp("d.tKnown") }
        : a.planFit
          ? { k: "goal", l: cp("d.tGoal") }
          : null,
    };
  };
  const total = d.attendeeCounts.all,
    cap = d.capacity ?? null;
  const rows = d.attendees.map(person);
  const known = d.knownAttendees.map((p): NsEvPerson => ({
    id: `known-${p.name}`,
    a: p.initial,
    name: p.name,
    sub: (() => {
      const a = d.attendees.find((a) => a.name === p.name);
      return a ? [a.org, a.role].filter(Boolean).join(" · ") : "";
    })(),
  }));
  const day = (iso: string) =>
    Math.floor((Date.parse(iso) + 9 * 3_600_000) / 86_400_000);
  const first: NsEvKpi | null = s
    ? sameDay
      ? { k: "starts", hm: hm(d.startsAt) }
      : {
          k: "until",
          days: Math.max(0, day(d.startsAt) - day(new Date(now).toISOString())),
        }
    : null;
  const dateTail = (iso: string, time: boolean) => {
    const p = tokyo(iso);
    return p
      ? {
          date: `${p.month}/${p.day}`,
          tail:
            language === "en"
              ? ` (${weekday(language, p.weekday)})${time ? ` ${hm(iso)}` : ""}`
              : `（${weekday(language, p.weekday)}）${time ? hm(iso) : ""}`,
        }
      : null;
  };
  const dl =
    d.registrationClosesAt && canRegister
      ? dateTail(d.registrationClosesAt, total !== 0 || !cap)
      : null;
  const kpisM: NsEvKpi[] = [
    ...(state !== "ended" && first ? [first] : []),
    ...(state === "open"
      ? dl
        ? [{ k: "deadline" as const, ...dl }]
        : []
      : []),
    ...(cap &&
    (state === "going" ||
      state === "today" ||
      (state === "open" && total === 0))
      ? [
          {
            k: state === "open" ? ("applied" as const) : ("going" as const),
            n: total,
            cap,
          },
        ]
      : []),
  ];
  const start = Date.parse(d.startsAt),
    pubIso = Number.isFinite(start)
      ? new Date(start - 3_600_000).toISOString()
      : null;
  const pub = pubIso ? `${monthDaySlash(pubIso)} ${hm(pubIso)}` : null,
    published = now >= start - 3_600_000;
  const agenda = d.agenda.map((a) => ({
    ...a,
    cls: ended ? ("done" as const) : ("" as const),
  }));
  const tail = agenda.at(-1);
  const tlRows =
    tail && tail.at === hm(d.endsAt) ? agenda.slice(0, -1) : agenda;
  const minute = (at: string) => {
    const m = /^(\d+):(\d+)/u.exec(at);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };
  const items = tlRows.map((a, i) => {
    const at = minute(a.at),
      next = minute(tlRows[i + 1]?.at ?? hm(d.endsAt));
    return {
      at: a.at,
      label: a.title,
      flex: at !== null && next !== null && next > at ? next - at : 30,
    };
  });
  const prepTotal = prep?.checklist.length ?? 0,
    prepDone = prep?.checklist.filter((c) => c.done).length ?? 0;
  const gate = d.rosterLocked;
  const people =
    state === "open"
      ? total === 0
        ? { kind: "sample" as const }
        : gate
          ? { kind: "gate" as const, total }
          : { kind: "list" as const, total, rows }
      : state === "ended"
        ? gate && total > 0 && status !== "attended" && !d.venueRecord
          ? { kind: "gate" as const, total }
          : null
        : total === 0
          ? null
          : gate
            ? { kind: "gate" as const, total }
            : { kind: "list" as const, total, rows };
  const org = d.organizer,
    named = !org.unnamed && publicOrganizerName(org.name);
  return {
    eventId: d.eventId,
    state,
    badge,
    menu: holding && status !== "attended" && !live && !ended,
    cover: d.coverUrl ?? null,
    month: s?.month ?? 0,
    day: s?.day ?? 0,
    title: d.title,
    host: {
      name: named || null,
      a: named ? ([...named][0] ?? "·") : "·",
      seed: org.organizerId ? `user:${org.organizerId}` : null,
      editions: org.editions ?? null,
      mine: !d.signedOut && org.myAttendance ? org.myAttendance : null,
      organizerId: org.organizerId ?? null,
      page: org.slug ? `/o/${encodeURIComponent(org.slug)}` : null,
      following: !d.signedOut && org.organizerId ? !!org.following : null,
      next: null,
      past: (org.past ?? []).map((p) => ({
        date: monthDaySlash(p.startsAt),
        title: p.title,
        n: p.attendance ?? null,
      })),
    },
    when: eventRange(d.startsAt, d.endsAt, language),
    whenShort: eventRange(d.startsAt, null, language),
    venue: d.venue?.trim() || null,
    fee: { yen: d.priceYen ?? null },
    capacity: ended
      ? total > 0
        ? { kind: "attended", n: total }
        : null
      : cap
        ? { kind: "cap", n: cap }
        : null,
    kpis: kpisM,
    kpisM,
    intro: d.description?.trim() || null,
    agenda,
    agendaRange: s && d.endsAt ? `${hm(d.startsAt)}–${hm(d.endsAt)}` : null,
    join:
      state === "open" && canRegister && ["none", "cancelled"].includes(status)
        ? {
            seats: total > 0 && cap ? { n: total, cap } : null,
            review: d.review,
            action: full
              ? d.waitlistEnabled
                ? "waitlist"
                : "full"
              : "register",
          }
        : null,
    rel:
      state === "open" && !d.signedOut && d.hasPlan !== false
        ? relevance
            .filter((r) => r.key !== "known")
            .slice(0, 3)
            .map((r) => ({
              icon:
                r.kind === "people"
                  ? "users"
                  : r.kind === "topic"
                    ? "target"
                    : "wallet",
              main: r.main,
              basis: r.basis,
            }))
        : [],
    people,
    mine:
      state === "going" || state === "today"
        ? {
            say:
              status === "pending_review"
                ? "pending"
                : status === "waitlisted"
                  ? "waitlisted"
                  : published
                    ? "published"
                    : "confirmed",
            prepLeft: prepTotal - prepDone,
            timeline: items.length
              ? {
                  pub: pubIso ? { at: hm(pubIso), done: published } : null,
                  items,
                  end: hm(d.endsAt),
                }
              : null,
            note:
              status === "pending_review" || status === "waitlisted"
                ? null
                : published
                  ? "host"
                  : "publish",
            publishAt: pub,
            prep: prepTotal
              ? { done: prepDone, total: prepTotal, next: null }
              : null,
            venueMode: state === "today",
            goPrep: status === "registered" && state === "going",
            report: false,
          }
        : null,
    ppl:
      state === "going" || state === "today"
        ? {
            total,
            say: null,
            mix: null,
            picks: gate
              ? []
              : (d.attendees.some((a) => a.planFit)
                  ? d.attendees.filter((a) => a.planFit)
                  : d.attendees
                )
                  .slice(0, 3)
                  .map(person),
          }
        : null,
    known: ended ? [] : known,
    ended:
      ended && (status === "attended" || d.venueRecord)
        ? {
            attended: status === "attended" || !!d.venueRecord?.checkedIn,
            date: (() => {
              const x = dateTail(d.startsAt, false);
              return x ? x.date + x.tail : "";
            })(),
            checkInNo: null,
            record: !!d.venueRecord,
            recap: status === "attended",
            met: [],
          }
        : null,
    lockNote: false,
    cancel: {
      fee: d.priceYen || null,
      wanted: d.attendees.filter((a) => a.wanted).length,
      sub: [eventRange(d.startsAt, null, language), d.venue]
        .filter(Boolean)
        .join(" · "),
    },
  };
}

/** 主催者本人の 会場の記録 一行（同 Web hostRecordLine）：同じテーブル = 「Round 1 · 2 テーブル C」。 */
export function hostRecordLine(
  rounds: readonly { round: number; table: string }[] | null | undefined,
  language: "ja" | "zh" | "en",
): string | null {
  const list = [...(rounds ?? [])].filter((r) => r.table).sort((a, b) => a.round - b.round);
  if (!list.length) return null;
  const tables = [...new Set(list.map((r) => r.table))];
  const nums = list.map((r) => r.round).join(" · ");
  const cp = (key: "d.recordSame" | "d.recordEach", p: Record<string, string | number>) => eventDetailCopy(language, key, p);
  if (tables.length === 1) return cp("d.recordSame", { r: nums, t: tables[0] ?? "" });
  return list.map((r) => cp("d.recordEach", { r: r.round, t: r.table })).join(" · ");
}

/** 「あなたの参加」：ふりかえり 一句（同 Web HostMineReader）。读不到 会場の記録 = pick。 */
export function hostMine(add: NsAfterAdd | null, record: string | null): NonNullable<NsEvHosting["mine"]> {
  if (!add || !add.list.length) return { recap: { k: "pick" }, record };
  if (add.source === "recs") return { recap: add.pending.length ? { k: "recs", n: add.pending.length } : { k: "plain" }, record };
  const n = add.list.filter((p) => !p.known).length;
  return { recap: n ? { k: "same", n } : { k: "plain" }, record };
}

/** 主催者が開いた：数字格换成 運営 overview 的数字，去掉 申込 / 関連 / 終了の参加 卡（同 Web withHosting）。 */
export function withHosting(vm: NsEvDetailVM, overview: HostOverviewResponse | null, mine: NsEvHosting["mine"]): NsEvDetailVM {
  const ended = vm.state === "ended";
  const applied =
    overview?.applied ??
    (vm.capacity?.kind === "attended"
      ? vm.capacity.n
      : (vm.kpis.find((k): k is Extract<NsEvKpi, { k: "going" }> => k.k === "going")?.n ?? 0));
  const checkedIn = overview ? overview.checkedIn : null;
  const cap = overview?.capacity ?? (vm.capacity?.kind === "cap" ? vm.capacity.n : null);
  const summary = overview?.reportSummary ?? null;
  const first = overview?.todos.find((t) => t.count > 0) ?? null;
  const hosting: NsEvHosting = {
    report: ended ? { rate: summary?.checkInRate ?? null, exchanges: summary?.exchanges ?? null } : null,
    applied,
    checkedIn,
    cap,
    todo: ended ? null : vm.state === "today" ? { kind: "checkin" } : first ? { kind: first.kind, n: first.count } : null,
    mine: ended ? mine : null,
  };
  const startKpi = vm.kpis.find((k) => k.k === "until" || k.k === "starts") ?? null;
  const going: NsEvKpi | null = cap ? { k: "going", n: applied, cap } : null;
  const kpis: NsEvKpi[] = ended
    ? [
        { k: "hostCount", l: "attend", n: applied },
        { k: "hostCount", l: "checkin", n: checkedIn && checkedIn > 0 ? checkedIn : null },
        { k: "hostCount", l: "exchanges", n: summary?.exchanges ?? null },
      ]
    : ([startKpi, going] as (NsEvKpi | null)[]).filter((k): k is NsEvKpi => k !== null);
  return {
    ...vm,
    badge: ended ? vm.badge : "host",
    menu: false,
    kpis,
    kpisM: kpis,
    join: null,
    rel: [],
    ended: null,
    known: ended ? [] : vm.known,
    hosting,
  };
}
