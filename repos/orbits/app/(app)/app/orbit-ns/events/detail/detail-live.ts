// イベント詳細（NSW4-D）：把现有接口的回答整理成视图数据（纯函数，不引 React）。
// 规则与旧页 orbit-2026/events/EventDetail.tsx 相同：GET /api/events/[id]/overview（规则评估、不调 AI）、detailTiming / liveAt（阶段）、
// relevanceRows（あなたに関係すること）、主催统计；已报名且没结束时另读 GET /api/events/[id]/prep 的准备清单（会う準備 n/m）。
import type { EventOverviewAttendee, EventOverviewResponse } from "../../../../../../shared/contract/event-overview";
import type { EventPrepResponse } from "../../../../../../shared/contract/event-prep";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { WEEK, currentAgendaIndex, eventRange, monthDaySlash, parts } from "../../../orbit-2026/events/EventDetail";
import { detailTiming, liveAt } from "../../../orbit-2026/events/detail-timing";
import { relevanceRows, type RelevanceTone } from "../../../orbit-2026/events/Relevance";
import type { NsText } from "../../ns-text";
import { nsGroupPublishAt } from "../register/register-live";
import { DX } from "./detail-copy";
import type { HostOverviewResponse } from "../../../../../../shared/contract/host-console";
import type { NsEvBadge, NsEvDetailState, NsEvDetailVM, NsEvHosting, NsEvKpi, NsEvPerson, NsEvTimelineItem } from "./detail-vm";

const TONE_ICON: Record<RelevanceTone, string> = { lav: "users", teal: "hand", blue: "target", warn: "wallet" };
const CHECK: Record<EventPrepResponse["checklist"][number]["key"], NsText> = { cards: DX.clCards, intro: DX.clIntro, materials: DX.clMaterials, qr: DX.clQr, return: DX.clReturn };
const compact = (list: readonly (NsEvKpi | null)[]): NsEvKpi[] => list.filter((k): k is NsEvKpi => k !== null);
const first = (s: string) => [...s.trim()][0]?.toUpperCase() ?? "·";
const minutes = (hm: string) => { const m = /^(\d{1,2}):(\d{2})/u.exec(hm.trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const dayNo = (iso: string | null | undefined) => { const p = parts(iso); return p ? Date.UTC(p.year, p.month - 1, p.day) / 86_400_000 : null; };

function person(a: EventOverviewAttendee): NsEvPerson {
  return {
    id: a.attendeeId, a: a.initial || first(a.name), name: a.name, sub: [a.org, a.role].filter(Boolean).join(" · "),
    tag: a.known ? { k: "offer", l: DX.tKnown } : a.planFit ? { k: "goal", l: DX.tGoal } : null, note: a.note ?? null,
  };
}

/** 「12/4」+「（木）23:59」（en：「 (Thu) 23:59」）。 */
function dateTail(iso: string, language: OrbitLanguage, withTime: boolean): { date: string; tail: string } | null {
  const p = parts(iso);
  if (!p) return null;
  const wd = WEEK[language][p.wd];
  const tail = language === "en" ? ` (${wd})${withTime ? ` ${p.hm}` : ""}` : `（${wd}）${withTime ? p.hm : ""}`;
  return { date: `${p.month}/${p.day}`, tail };
}

/** 当日の流れ：议程按「到下一项的分钟数」定宽；最后一项的时刻 = 结束时刻时当作终点（「終了」）。 */
function timeline(data: EventOverviewResponse): { items: NsEvTimelineItem[]; end: string | null } | null {
  const endHm = parts(data.endsAt)?.hm ?? null;
  const rows = [...data.agenda];
  let end = endHm;
  const last = rows[rows.length - 1];
  if (last && endHm && last.at.trim().startsWith(endHm)) rows.pop();
  else if (last && !endHm) { rows.pop(); end = last.at.trim().slice(0, 5); }
  if (!rows.length) return null;
  const items = rows.map((row, i) => {
    const at = minutes(row.at);
    const next = i + 1 < rows.length ? minutes(rows[i + 1]!.at) : end ? minutes(end) : null;
    const flex = at !== null && next !== null && next > at ? next - at : 30;
    return { at: row.at.trim().slice(0, 5), label: row.title, flex };
  });
  return { items, end };
}

export function buildEventDetailVM(data: EventOverviewResponse, prep: EventPrepResponse | null, language: OrbitLanguage, now: number): NsEvDetailVM {
  const timing = detailTiming(data, now);
  const live = liveAt(data, now);
  const status = data.registration.status;
  const holding = status === "registered" || status === "pending_review" || status === "waitlisted" || (status === "attended" && !timing.ended);
  const startDay = dayNo(data.startsAt);
  const today = dayNo(new Date(now).toISOString());
  const sameDay = startDay !== null && today !== null && startDay === today;
  const state: NsEvDetailState = timing.ended ? "ended" : holding ? ((status === "registered" || status === "attended") && (live || sameDay) ? "today" : "going") : "open";
  const badge: NsEvBadge = state === "ended" ? "ended"
    : state === "open" ? (status === "rejected" ? "rejected" : live ? "live" : !timing.canRegister ? (status === "cancelled" ? "cancelled" : "closed") : data.deadlineSoon ? "soon" : "open")
      : status === "pending_review" ? "pending" : status === "waitlisted" ? "waitlisted" : live ? "live" : "going";
  const start = parts(data.startsAt);
  const publishAt = nsGroupPublishAt(data.startsAt);
  const publishMs = Date.parse(data.startsAt) - 3_600_000;
  const published = Number.isFinite(publishMs) && now >= publishMs;
  const days = startDay !== null && today !== null ? Math.max(0, startDay - today) : null;
  const firstKpi: NsEvKpi | null = days === null ? null : days === 0 && start ? { k: "starts", hm: start.hm } : { k: "until", days };
  const known = data.knownAttendees.map((p): NsEvPerson => {
    const match = data.attendees.find((a) => a.name === p.name);
    return { id: `known-${p.name}`, a: p.initial || first(p.name), name: p.name, sub: match ? [match.org, match.role].filter(Boolean).join(" · ") : "" };
  });
  const knownKpi: NsEvKpi | null = data.attendeeCounts.known > 0 ? { k: "known", n: data.attendeeCounts.known, avs: known.slice(0, 3) } : null;
  const total = data.attendeeCounts.all;
  const cap = data.capacity ?? null;

  let kpis: NsEvKpi[] = [];
  let kpisM: NsEvKpi[] = [];
  if (state === "open") {
    const dl = data.registrationClosesAt && timing.canRegister ? dateTail(data.registrationClosesAt, language, true) : null;
    const dlM = data.registrationClosesAt && timing.canRegister ? dateTail(data.registrationClosesAt, language, false) : null;
    const groups: NsEvKpi | null = total > 0 && publishAt ? { k: "groups", date: publishAt.split(" ")[0]!, hm: publishAt.split(" ")[1] ?? "" } : null;
    const applied: NsEvKpi | null = total === 0 && cap ? { k: "applied", n: 0, cap } : null;
    const dlK: NsEvKpi | null = dl ? { k: "deadline", ...dl } : null;
    kpis = compact([firstKpi, dlK, groups, applied, knownKpi]);
    const m = compact([firstKpi, dlK, applied]);
    kpisM = m.length === 3 && dlM ? m.map((k) => (k.k === "deadline" ? { k: "deadline", ...dlM } : k)) : m;
  } else if (state !== "ended") {
    const goingK: NsEvKpi | null = cap ? { k: "going", n: total, cap } : null;
    const fit = data.attendees.filter((a) => a.planFit);
    const wanted: NsEvKpi | null = data.attendeeCounts.planFit > 0 ? { k: "wanted", n: data.attendeeCounts.planFit, avs: fit.slice(0, 3).map(person) } : null;
    kpis = compact([firstKpi, goingK, wanted, knownKpi]);
    kpisM = compact([firstKpi, goingK]);
  }

  const current = live ? currentAgendaIndex(data.agenda, now) : -1;
  const agenda = data.agenda.map((a, i) => ({ at: a.at, title: a.title, detail: a.detail ?? null, cls: (timing.ended || (current > -1 && i < current) ? "done" : i === current ? "now" : "") as "" | "done" | "now" }));
  const s = parts(data.startsAt);
  const e = parts(data.endsAt);
  const rows = data.attendees.map(person);
  const canSign = (status === "none" || status === "cancelled") && timing.canRegister;
  const rel = state === "open" && !data.signedOut && data.hasPlan !== false
    ? relevanceRows(data.assessment?.relevance, language).filter((r) => r.key !== "known").slice(0, 3).map((r) => ({ icon: TONE_ICON[r.tone], main: r.main, basis: r.basis, warn: r.tone === "warn" }))
    : [];
  let people: NsEvDetailVM["people"] = null;
  if (state === "open") people = total === 0 ? { kind: "sample" } : data.rosterLocked ? { kind: "gate", total } : { kind: "list", total, rows };
  else if (state === "ended") people = data.rosterLocked && total > 0 && !(status === "attended" || data.venueRecord) ? { kind: "gate", total } : null;
  else people = data.rosterLocked ? (total > 0 ? { kind: "gate", total } : null) : total > 0 ? { kind: "list", total, rows } : null;

  const prepTotal = prep?.checklist.length ?? 0;
  const prepDone = prep?.checklist.filter((c) => c.done).length ?? 0;
  const nextItem = prep?.checklist.find((c) => !c.done) ?? null;
  const tl = state === "going" || state === "today" ? timeline(data) : null;
  const mine: NsEvDetailVM["mine"] = state === "going" || state === "today" ? {
    say: status === "pending_review" ? "pending" : status === "waitlisted" ? "waitlisted" : published ? "published" : prep && prepTotal > prepDone ? "prep" : "confirmed",
    prepLeft: prepTotal - prepDone,
    timeline: tl ? { pub: publishAt ? { at: publishAt.split(" ")[1] ?? "", done: published } : null, items: tl.items, end: tl.end } : null,
    note: status === "pending_review" || status === "waitlisted" ? null : published ? "host" : "publish",
    publishAt,
    prep: status === "registered" && state === "going" && prep && prepTotal ? { done: prepDone, total: prepTotal, next: nextItem ? (nextItem.key === "cards" ? { t: DX.clCards, p: { n: prep.cardsRecommended } } : nextItem.key === "materials" && nextItem.label ? nextItem.label : CHECK[nextItem.key]) : null } : null,
    venueMode: state === "today",
    goPrep: status === "registered" && state === "going",
    report: false,
  } : null;

  const org = data.organizer;
  const named = !org.unnamed && Boolean(org.name?.trim());
  return {
    eventId: data.eventId, state, badge,
    menu: (status === "registered" || status === "pending_review" || status === "waitlisted") && !timing.ended && !live,
    cover: data.coverUrl ?? null, month: s?.month ?? 0, day: s?.day ?? 0, title: data.title,
    host: {
      name: named ? org.name : null, a: named ? first(org.name) : "·", seed: org.organizerId ? `user:${org.organizerId}` : null,
      editions: org.editions ?? null, mine: !data.signedOut && org.myAttendance ? org.myAttendance : null, organizerId: org.organizerId ?? null,
      page: org.slug ? `/app/o/${encodeURIComponent(org.slug)}` : null, following: data.signedOut || !org.organizerId ? null : Boolean(org.following),
      next: timing.ended && org.next ? { date: (() => { const d = dateTail(org.next.startsAt, language, false); return d ? `${d.date}${d.tail}` : ""; })(), title: org.next.title, open: false } : null,
      past: (org.past ?? []).map((p) => ({ date: monthDaySlash(p.startsAt), title: p.title, n: p.attendance ?? null })),
    },
    when: eventRange(data.startsAt, data.endsAt, language), whenShort: eventRange(data.startsAt, null, language),
    venue: data.venue?.trim() || null, fee: { yen: data.priceYen ?? null },
    capacity: state === "ended" ? (total > 0 ? { kind: "attended", n: total } : null) : cap ? { kind: "cap", n: cap } : null,
    kpis, kpisM,
    intro: data.description?.trim() || null, agenda, agendaRange: s && e ? `${s.hm}–${e.hm}` : null,
    join: state === "open" && canSign ? { seats: total > 0 && cap ? { n: total, cap } : null, review: data.review, action: timing.full ? "full" : timing.waitlist ? "waitlist" : "register" } : null,
    rel, people,
    mine,
    ppl: state === "going" || state === "today" ? { total, say: null, mix: null, picks: data.rosterLocked ? [] : (data.attendees.some((a) => a.planFit) ? data.attendees.filter((a) => a.planFit) : data.attendees).slice(0, 3).map(person) } : null,
    known: state === "ended" ? [] : known,
    ended: state === "ended" && (status === "attended" || data.venueRecord) ? { attended: status === "attended" || Boolean(data.venueRecord?.checkedIn), date: (() => { const d = dateTail(data.startsAt, language, false); return d ? `${d.date}${d.tail}` : ""; })(), checkInNo: null, record: Boolean(data.venueRecord), recap: status === "attended", met: [] } : null,
    lockNote: false,
    cancel: { fee: data.priceYen || null, wanted: data.attendees.filter((a) => a.wanted).length, sub: [eventRange(data.startsAt, null, language), data.venue?.trim()].filter(Boolean).join(" · ") },
  };
}

/** 「あなたの参加」の席：全ラウンド同じテーブル = 「Round 1 · 2 テーブル C」，否则逐轮列出。没有席 = null。 */
export function hostRecordLine(rounds: readonly { round: number; table: string }[] | null | undefined, language: OrbitLanguage): string | null {
  const list = [...(rounds ?? [])].filter((r) => r.table).sort((a, b) => a.round - b.round);
  if (!list.length) return null;
  const tables = [...new Set(list.map((r) => r.table))];
  const nums = list.map((r) => r.round).join(" · ");
  if (tables.length === 1) {
    const t = tables[0];
    return language === "zh" ? `第 ${nums} 轮 · ${t} 桌` : language === "en" ? `Round ${nums} · Table ${t}` : `Round ${nums} テーブル ${t}`;
  }
  return list.map((r) => (language === "zh" ? `第 ${r.round} 轮 ${r.table} 桌` : language === "en" ? `R${r.round} Table ${r.table}` : `R${r.round} テーブル ${r.table}`)).join(" · ");
}

/**
 * 12-06 主催者が自分のイベントを開いたとき（电脑 #51 / 手机 #59 #60）：在参加者版视图数据上换掉
 * 数字条 / 参加卡 / 主催介绍卡，加「あなたが主催」与（終了后）「あなたの参加」。
 * 数字只用 運営 overview（applied / checkedIn / reportSummary，与 運営 › レポート 同源）；overview 还没到 = 只用活动自己的人数，其余写「—」/ 不写。
 */
export function withHosting(vm: NsEvDetailVM, overview: HostOverviewResponse | null, mine: NsEvHosting["mine"]): NsEvDetailVM {
  const ended = vm.state === "ended";
  const applied = overview?.applied ?? (vm.capacity?.kind === "attended" ? vm.capacity.n : vm.kpis.find((k): k is Extract<NsEvKpi, { k: "going" }> => k.k === "going")?.n ?? 0);
  const checkedIn = overview ? overview.checkedIn : null;
  const cap = overview?.capacity ?? (vm.capacity?.kind === "cap" ? vm.capacity.n : null);
  const summary = overview?.reportSummary ?? null;
  const first = overview?.todos.find((t) => t.count > 0) ?? null;
  const hosting: NsEvHosting = {
    report: ended ? { rate: summary?.checkInRate ?? null, exchanges: summary?.exchanges ?? null } : null,
    applied, checkedIn, cap,
    todo: ended ? null : vm.state === "today" ? { kind: "checkin" } : first ? { kind: first.kind, n: first.count } : null,
    mine: ended ? mine : null,
  };
  const startKpi = vm.kpis.find((k) => k.k === "until" || k.k === "starts") ?? null;
  const going: NsEvKpi | null = cap ? { k: "going", n: applied, cap } : null;
  const kpis: NsEvKpi[] = ended
    ? [{ k: "hostCount", l: "attend", n: applied }, { k: "hostCount", l: "checkin", n: checkedIn && checkedIn > 0 ? checkedIn : null }, { k: "hostCount", l: "exchanges", n: summary?.exchanges ?? null }]
    : compact([startKpi, going]);
  return {
    ...vm,
    badge: ended ? vm.badge : "host",
    menu: false,
    kpis, kpisM: kpis,
    join: null, rel: [],
    ended: null,
    known: ended ? [] : vm.known,
    hosting,
  };
}
