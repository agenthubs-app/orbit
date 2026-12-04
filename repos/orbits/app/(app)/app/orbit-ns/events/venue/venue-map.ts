// 会場モード（NSW4-D）· 真实数据整理：GET /api/events/[id]/venue 的回答 → NsVenueVM（纯函数，读取在 venue-live.ts）。只放接口真有的东西（缺的见 WEB-1TO1-PLAN §10 NSW4-D「没显示」）：
//   - 「人脈に追加」按钮 / 计数、話題按钮（E4 / AI，未授权）、受付済み人数、会場名、活动封面、个人的話のきっかけ 都不画；
//   - 「人脈にいます」= 对方已在我的联系人里（relation known / exchanged）。
import type { EventVenuePerson, EventVenueResponse } from "../../../../../../shared/contract/event-venue";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { NsMsg } from "../../ns-text";
import qrcode from "qrcode-generator";
import { VX } from "./venue-copy";
import type { NsVenueAgendaRow, NsVenueFlowItem, NsVenueMap, NsVenueMapKind, NsVenueMapNode, NsVenuePerson, NsVenuePersonFacts, NsVenueTable, NsVenueVM, NsVenueWantRow } from "./venue-vm";

/** 东京时间的年月日 / 星期 / 时刻（同旧 EventDetail parts()；这里不引旧页面组件）。 */
const WEEK: Record<OrbitLanguage, readonly string[]> = { en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], ja: ["日", "月", "火", "水", "木", "金", "土"], zh: ["日", "一", "二", "三", "四", "五", "六"] };
function parts(iso: string | null | undefined) {
  const time = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(time)) return null;
  const d = new Date(time + 9 * 3_600_000);
  return { day: d.getUTCDate(), hm: `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`, month: d.getUTCMonth() + 1, wd: d.getUTCDay(), year: d.getUTCFullYear() };
}


/** 「19:53」：服务端时钟换成东京时间（页面不自己取 new Date()）。 */
const hm = (iso: string | null | undefined) => parts(iso)?.hm ?? "";
const minutes = (text: string) => { const m = /^(\d{1,2}):(\d{2})/u.exec(text.trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const isRound = (item: { title: string; myTable?: string | null }) => Boolean(item.myTable) || /round|ラウンド|テーブル/iu.test(item.title);
const line = (p: { org?: string | null; role?: string | null }) => [p.org, p.role].filter(Boolean).join(" · ");
const known = (p: Pick<EventVenuePerson, "relation">) => p.relation === "known" || p.relation === "exchanged";
const tableN = (n: string): NsMsg => ({ t: VX.tableN, p: { n } });

/** 议程 → 今夜の流れ（段宽 = 到下一项的分钟数；最后一项到结束时刻；0 分钟的「終了」项不画）。 */
function flowOf(data: EventVenueResponse): NsVenueVM["flow"] {
  const end = hm(data.endsAt);
  const endMin = minutes(end);
  const rows = data.agenda.map((item, i) => {
    const at = minutes(item.at);
    const next = i + 1 < data.agenda.length ? minutes(data.agenda[i + 1]!.at) : endMin;
    return { at: item.at.trim().slice(0, 5), label: item.title, flex: at !== null && next !== null ? next - at : 0, round: isRound(item) };
  }).filter((item) => item.flex > 0);
  if (!rows.length) return null;
  return { range: `${rows[0]!.at}–${end}`, start: rows[0]!.at, end, items: rows };
}

/** 受付 QR 的模块（qrcode-generator，纠错 M；与 招待コード 同一做法）。 */
function qrModules(text: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

function person(p: EventVenuePerson): NsVenuePerson {
  return {
    id: p.attendeeId, a: p.initial, seed: p.contactId ?? `event-attendee:${p.attendeeId}`, name: p.name, sub: line(p),
    tag: known(p) ? { k: "offer", l: VX.known } : null, why: p.why ?? null, where: p.table ? tableN(p.table) : null,
    act: known(p) ? "in" : null, table: p.table ? tableN(p.table) : null,
  };
}

/** 12-04 #46 関係マップ：以我为中心，人脈にいる > 同席 > 会いたい人；只画有关系的前 12 人（其余只计入「その他」）。 */
const MAP_MAX = 12;
function mapOf(data: EventVenueResponse): NsVenueMap | null {
  if (!data.attendees.length) return null;
  const mates = new Set<string>([...(data.rounds ?? []).flatMap((r) => r.tablemates.map((m) => m.attendeeId)), ...(data.mySeat?.tablemates ?? []).map((m) => m.attendeeId)]);
  const kindOf = (p: EventVenuePerson): Exclude<NsVenueMapKind, "me"> => (known(p) || p.contactId ? "in" : mates.has(p.attendeeId) ? "mate" : p.wanted || p.relation === "wanted" ? "want" : "other");
  const people = data.attendees.map((p) => ({ p, k: kindOf(p) }));
  const legend = { in: 0, mate: 0, want: 0, other: 0 };
  for (const x of people) if (x.k !== "other") legend[x.k] += 1;
  const total = Math.max(data.attendeeTotal, people.length);
  legend.other = Math.max(0, total - legend.in - legend.mate - legend.want);
  const order = { in: 0, mate: 1, want: 2, other: 3 } as const;
  const drawn = people.filter((x) => x.k !== "other").sort((a, b) => order[a.k] - order[b.k]).slice(0, MAP_MAX);
  const nodes: NsVenueMapNode[] = [{ id: "me", x: 179, y: 150, a: data.me?.initial ?? "", k: "me", name: data.me?.name ?? "" }];
  drawn.forEach((x, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(drawn.length, 6);
    nodes.push({ id: x.p.attendeeId, x: Math.round(179 + 140 * Math.cos(angle)), y: Math.round(150 + 108 * Math.sin(angle)), a: x.p.initial, k: x.k, name: x.p.name });
  });
  const links: NsVenueMap["links"] = nodes.slice(1).map((n, i) => ({ a: 0, b: i + 1, k: n.k as "in" | "mate" | "want" }));
  const hint = data.mutualHint;
  if (hint) {
    const a = nodes.findIndex((n) => n.k !== "me" && n.name === hint.name), b = nodes.findIndex((n) => n.k !== "me" && n.name === hint.via);
    if (a > 0 && b > 0) links.push({ a: b, b: a, k: "mutual" });
  }
  return { total, nodes, links, legend, mutual: hint ? { a: hint.name, b: hint.via } : null };
}

/** 12-04 #49 今夜の予定：议程原样（已过 / 现在 / 之后的 Round）+ 我那一轮的桌。 */
function agendaOf(data: EventVenueResponse): NsVenueVM["agenda"] {
  if (!data.agenda.length) return null;
  const nowMin = minutes(hm(data.now));
  let now = data.agenda.findIndex((a) => a.now);
  if (now < 0) data.agenda.forEach((a, i) => { const at = minutes(a.at); if (at !== null && nowMin !== null && at <= nowMin) now = i; });
  const rows: NsVenueAgendaRow[] = data.agenda.map((a, i) => ({
    at: a.at.trim().slice(0, 5), title: a.title, detail: a.detail?.trim() || null,
    state: now >= 0 && i < now ? "done" : i === now ? "now" : isRound(a) ? "round" : "",
    myTable: a.myTable ? tableN(a.myTable) : null,
  }));
  const end = hm(data.endsAt);
  return { sub: end ? `${rows[0]!.at}–${end}` : rows[0]!.at, rows };
}

function factsOf(data: EventVenueResponse): Record<string, NsVenuePersonFacts> {
  const shared = new Map<string, NsMsg[]>();
  for (const r of data.rounds ?? []) for (const m of r.tablemates) shared.set(m.attendeeId, [...(shared.get(m.attendeeId) ?? []), { t: VX.sharedAt, p: { round: `Round ${r.round}`, n: r.table } }]);
  const out: Record<string, NsVenuePersonFacts> = {};
  for (const p of [...data.attendees, ...data.recommendations, ...data.nextOrder]) {
    if (out[p.attendeeId]) continue;
    const s = shared.get(p.attendeeId);
    out[p.attendeeId] = { shared: s ? (s.length === 1 ? s[0]! : { j: s }) : null, memo: p.memo ?? null };
  }
  return out;
}

export function nsVenueVM(data: EventVenueResponse, language: OrbitLanguage): NsVenueVM {
  const flow = flowOf(data);
  const byId = new Map<string, EventVenuePerson>();
  for (const p of [...data.recommendations, ...data.nextOrder, ...data.attendees]) if (!byId.has(p.attendeeId)) byId.set(p.attendeeId, p);
  const roundItems = flow?.items.filter((item) => item.round) ?? [];
  const roundRange = (index: number) => {
    const item = roundItems[index - 1];
    if (!item || !flow) return "";
    const at = minutes(item.at)! + item.flex;
    return `${item.at}–${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`;
  };
  const mate = (m: { attendeeId: string; name: string; initial: string; org?: string | null; role?: string | null }): NsVenuePerson => {
    const full = byId.get(m.attendeeId);
    return full ? { ...person(full), why: null, where: null } : { id: m.attendeeId, a: m.initial, seed: `event-attendee:${m.attendeeId}`, name: m.name, sub: line(m), tag: null, act: null };
  };
  const self = { a: data.me?.initial ?? "", seed: null };
  const tableOf = (round: number, table: string, theme: string | null | undefined, mates: readonly Parameters<typeof mate>[0][]): NsVenueTable =>
    ({ round, roundLabel: `Round ${round}`, range: roundRange(round), table, theme: theme ? { t: VX.theme, p: { v: theme } } : null, mates: mates.map(mate), self });

  const rounds = (data.rounds ?? []).map((r) => tableOf(r.round, r.table, r.theme, r.tablemates));
  const current = data.round?.index ?? 1;
  const late = data.state === "checked_in" && Boolean(data.round) && data.checkedIn === false;
  let table: NsVenueTable | null = null;
  if (data.mySeat) {
    table = tableOf(current, data.mySeat.table, data.round?.theme ?? (data.rounds ?? []).find((r) => r.round === current)?.theme ?? null, data.mySeat.tablemates);
    const first = (data.rounds ?? []).find((r) => r.round === 1);
    if (late) table.banner = { icon: "check", title: { t: VX.joined, p: { n: data.mySeat.table } } };
    else if (current >= 2 && first && first.table !== data.mySeat.table) {
      const before = new Set(first.tablemates.map((m) => m.attendeeId));
      const fresh = data.mySeat.tablemates.filter((m) => !before.has(m.attendeeId)).map((m) => m.name);
      table.banner = { icon: "refresh", title: { t: VX.changed, p: { a: first.table, b: data.mySeat.table } }, sub: fresh.length ? { t: VX.newMates, p: { names: fresh.join(language === "en" ? ", " : "、") } } : null };
    }
  }
  const tables = rounds.map((r) => (table && r.round === table.round ? table : r));
  if (table && !tables.some((r) => r.round === table!.round)) tables.push(table);

  // 现在在流程里的哪一段（东京时间）。
  const nowMin = minutes(hm(data.now));
  let now = -1;
  flow?.items.forEach((item, i) => { const at = minutes(item.at); if (at !== null && nowMin !== null && at <= nowMin) now = i; });
  const nowItem = flow?.items[now];
  const pct = nowItem && nowMin !== null ? Math.max(0, Math.min(100, Math.round(((nowMin - minutes(nowItem.at)!) / nowItem.flex) * 100))) : 0;

  const wantedRows: NsVenueWantRow[] = [...byId.values()].filter((p) => p.wanted).map((p) => {
    const ok = known(p);
    const same = Boolean(p.table && data.mySeat && p.table === data.mySeat.table);
    const status: NsMsg = ok ? (same ? { j: [VX.inNetwork, VX.sameTable] } : VX.inNetwork) : p.table ? tableN(p.table) : "";
    return { id: p.attendeeId, a: p.initial, seed: p.contactId ?? `event-attendee:${p.attendeeId}`, name: p.name, status, ok, off: false };
  });
  const recs = data.recommendations.map(person);
  const startDay = parts(data.startsAt);
  const nowDay = parts(data.now);
  const sameDay = startDay && nowDay && startDay.year === nowDay.year && startDay.month === nowDay.month && startDay.day === nowDay.day;
  const startText = startDay ? (language === "en" ? `${WEEK.en[startDay.wd]} ${startDay.month}/${startDay.day} ${startDay.hm}` : `${startDay.month}/${startDay.day}（${WEEK[language][startDay.wd]}）${startDay.hm}`) : "";

  const base = {
    eventId: data.eventId, title: data.title, short: data.title, flow, counts: { recs: data.recommendations.length, all: data.attendeeTotal },
    table, rounds: tables.sort((a, b) => a.round - b.round), recs, all: data.attendees.map(person), allSkeleton: 0, mobileTab: Math.max(0, tables.findIndex((r) => table && r.round === table.round)), toast: null, msg: null, map: mapOf(data), agenda: agendaOf(data), facts: factsOf(data),
    qr: data.checkIn && (data.checkIn.qrPayload || data.checkIn.receptionNumber) ? (() => {
      const grid = data.checkIn.qrPayload ? qrModules(data.checkIn.qrPayload) : [];
      return { cells: grid.flat(), size: grid.length, number: data.checkIn.receptionNumber ?? null, name: data.checkIn.displayName || null };
    })() : null,
    seats: [] as NsVenueVM["seats"], recBrief: null, live: null, next: null, wanted: null, later: null,
  } satisfies Partial<NsVenueVM>;

  // 受付前：没进入分组结果（no workspace），或已入席但还没受付、也还没开始。
  if (data.state === "before_check_in" || (data.state === "checked_in" && !data.round && data.checkedIn === false)) {
    const roundAt = (n: number) => roundItems[n - 1]?.at ?? "";
    return {
      ...base, mode: "before",
      sub: sameDay ? { t: VX.startsToday, p: { time: startDay!.hm } } : { t: VX.startsOn, p: { when: startText } },
      seats: (data.seats ?? []).map((s) => {
        const theme = (data.rounds ?? []).find((r) => r.round === s.round)?.theme;
        const time = roundAt(s.round);
        return { round: `Round ${s.round}`, table: tableN(s.table), small: theme ? (time ? { t: VX.seatSmall, p: { time, v: theme } } : { t: VX.quoteTheme, p: { v: theme } }) : time };
      }),
      recBrief: data.recommendations.length ? { count: { t: VX.nFromSignups, p: { n: data.recommendations.length } }, people: recs.slice(0, 3).map((p) => ({ ...p, act: null })) } : null,
      mobileCards: [],
    };
  }
  const nextPeople = (data.nextOrder.length ? data.nextOrder : data.recommendations).map(person);
  const ok = wantedRows.filter((r) => r.ok).length;
  return {
    ...base, mode: late ? "late" : "live",
    sub: data.round ? { j: [hm(data.now), { t: VX.roundOf, p: { i: data.round.index, n: data.round.total } }] } : hm(data.now),
    live: { cover: null, place: null, added: null, now, pct, remain: nowItem?.round && data.round ? data.round.remainingMinutes : null },
    next: nextPeople.length ? (late ? { title: VX.recs, sub: VX.fromSignups, see: VX.seeAll, people: nextPeople, rich: true } : { title: VX.next, sub: { t: VX.fromSignupsN, p: { n: data.recommendations.length } }, see: VX.seeAllRecs, people: nextPeople, rich: false }) : null,
    wanted: !late && wantedRows.length ? { met: ok, total: Math.max(data.stats.wantedTotal, wantedRows.length), rows: wantedRows } : null,
    later: late && data.nextRound ? { at: hm(data.nextRound.at), label: `Round ${data.nextRound.round}`, small: tableN(data.nextRound.table), note: null } : null,
    mobileCards: late ? ["table", "next", "qr", "later"] : ["table", "next", "want"],
  };
}
