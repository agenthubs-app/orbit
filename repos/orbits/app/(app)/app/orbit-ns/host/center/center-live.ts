"use client";

// 主催 一级页 · 真实数据（NSW4-H · H1）。接口与旧 HostCenter 相同：GET /api/host/center?filter=&q=&page=（每页 20，服务端分页）
// + GET /api/host/organizer-profiles（新しいイベント › 主催者ページ 的名字与场数）。只读，不改接口。
// 电脑 = 翻页（换掉当前页）；手机 = 一直滑到底（读下一页接在后面）。
import { useCallback, useEffect, useRef, useState } from "react";

import { hostCenterResponseSchema } from "../../../../../../shared/api-schema/host-events";
import type { HostCenterEventRow, HostCenterFilter, HostCenterResponse, HostTodoItem } from "../../../../../../shared/contract/host-events";
import type { OrganizerProfile } from "../../../../../../shared/contract/organizer-profile";
import { centerQueryString, hostEventApi } from "../../../orbit-2026/host/host-api";
import { checkInHref, consoleHref } from "../../../orbit-2026/host/host-model";
import { nsText, type NsMsg } from "../../ns-text";
import { CX } from "./center-copy";
import type { HcRow, HcTodo, HcVM } from "./center-vm";
import { daysUntil, hDay, hPublishAt, hWhen, hm, md } from "./hc-date";

const PAGE_SIZE = 20;

async function readCenter(filter: HostCenterFilter, q: string, page: number): Promise<HostCenterResponse | null> {
  try {
    const qs = centerQueryString(filter, q);
    const res = await fetch(`/api/host/center?${qs}${qs ? "&" : ""}page=${page}`);
    if (!res.ok) return null;
    const body = (await res.json().catch(() => null)) as { data?: unknown } | null;
    const parsed = hostCenterResponseSchema.safeParse(body?.data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** 一行。封面：中心列表接口没有封面字段 → 一律灰底 + 图标（缺，见 WEB-1TO1-PLAN NSW4-H · H1）。 */
export function hcRow(row: HostCenterEventRow, nowMs: number): HcRow {
  const cap = row.capacity;
  const total = cap ? `${row.applied} / ${cap}` : String(row.applied);
  const base = { id: row.eventId, title: row.title, when: hWhen(row.startsAt, row.venue, nowMs), cover: null, href: consoleHref(row.eventId), checkInHref: checkInHref(row.eventId), checkIn: row.action === "open_check_in" };
  const note = row.note;
  const next = ((): [NsMsg, boolean] => {
    switch (note.kind) {
      case "check_in_open": return [{ t: CX.nCheckInOpen, p: { n: note.count ?? 0 } }, false];
      case "matching_missing": return row.startsAt ? [{ t: CX.nMatching, p: { d: hPublishAt(row.startsAt) } }, false] : [CX.nMatchingPlain, false];
      case "review_pending": return [{ t: CX.nReview, p: { n: note.count ?? 0 } }, false];
      case "followup": return [{ t: CX.nFollowup, p: { r: note.rate == null ? "—" : `${note.rate}%` } }, true];
      case "draft": return [CX.nDraft, true];
      case "cancelled": return [{ t: CX.nNotified, p: { n: note.count ?? row.applied } }, true];
      case "archived": return [CX.nArchived, true];
      case "none": return ["", true];
    }
  })();
  const shared = { ...base, next: next[0], nextMut: next[1] };
  switch (row.status) {
    case "draft": return { ...shared, off: false, tag: { k: "plain", l: CX.sDraft }, applied: "—", appliedSub: cap ? { t: CX.cap, p: { n: cap } } : CX.capNone };
    case "upcoming": return { ...shared, off: false, tag: { k: "goal", l: CX.sPublished }, applied: total, appliedSub: cap ? { t: CX.seatsLeft, p: { n: Math.max(0, cap - row.applied) } } : CX.capNone };
    case "live": return { ...shared, off: false, tag: { k: "offer", l: CX.sLive }, applied: total, appliedSub: { t: CX.arrived, p: { n: row.checkedIn ?? 0 } } };
    case "ended": return { ...shared, off: true, tag: { k: "plain", l: CX.sEnded }, applied: total, appliedSub: { t: CX.checkedIn, p: { n: row.checkedIn ?? "—" } } };
    case "archived": return { ...shared, off: true, tag: { k: "plain", l: CX.sArchived }, applied: total, appliedSub: { t: CX.checkedIn, p: { n: row.checkedIn ?? "—" } } };
    case "cancelled": return { ...shared, off: true, tag: { k: "todo", l: CX.sCancelled }, applied: total, appliedSub: { t: CX.cancelledOn, p: { d: md(note.at ?? null) } } };
  }
}

/** 対応が必要なこと（规则 host-todo，与旧页同样的去处）。 */
export function hcTodo(item: HostTodoItem, startsAt: string | null): HcTodo {
  const key = `${item.kind}-${item.eventId}`;
  switch (item.kind) {
    case "matching_missing": return { key, icon: "layers", tone: "acc", title: CX.tMatching, sub: startsAt ? { t: CX.tMatchingSub, p: { title: item.eventTitle, d: hPublishAt(startsAt) } } : item.eventTitle, btn: CX.tGenerate, href: consoleHref(item.eventId, "matching") };
    case "generate_matching": return { key, icon: "layers", tone: "acc", title: CX.tMatching, sub: item.eventTitle, btn: CX.tGenerate, href: consoleHref(item.eventId, "matching") };
    case "publish_matching": return { key, icon: "layers", tone: "acc", title: CX.tPublishMatching, sub: item.eventTitle, btn: CX.tOpen, href: consoleHref(item.eventId, "matching") };
    case "profile_incomplete": return { key, icon: "user", tone: "", title: { t: CX.tProfile, p: { n: item.count ?? 0 } }, sub: CX.tProfileSub, btn: CX.tReview, href: `${consoleHref(item.eventId)}?notice=profile_incomplete` };
    case "review_pending": return { key, icon: "users", tone: "acc", title: { t: CX.tReviewPending, p: { n: item.count ?? 0 } }, sub: item.eventTitle, btn: CX.tReview, href: consoleHref(item.eventId, "people") };
    case "publish_form": return { key, icon: "pen", tone: "", title: CX.tPublishForm, sub: item.eventTitle, btn: CX.tOpen, href: consoleHref(item.eventId, "setup") };
    case "open_check_in": return { key, icon: "check", tone: "acc", title: CX.tOpenCheckIn, sub: item.eventTitle, btn: CX.tOpen, href: checkInHref(item.eventId) };
  }
}

/** 接口回答 → 视图数据。rows = 当前显示的行（电脑 = 这一页；手机 = 已读的几页）。 */
export function hcVM(data: HostCenterResponse, rows: readonly HostCenterEventRow[], profiles: readonly OrganizerProfile[] | null, nowMs: number, opts: { filter: HostCenterFilter; q: string; newestFirst: boolean }): HcVM {
  const counts = data.filterCounts;
  const total = counts.all + counts.inactive;
  const empty = data.summary.eventCount === 0 && total === 0 && !opts.q;
  const sorted = opts.newestFirst ? [...rows].sort((a, b) => Date.parse(b.startsAt ?? "") - Date.parse(a.startsAt ?? "")) : [...rows];
  // 页头「次」：开催中的那场（本日）优先，其次最近的开催前（只看已读到的行）。
  const live = rows.find((row) => row.status === "live") ?? null;
  const upcoming = rows.filter((row) => row.status === "upcoming" && row.startsAt).sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!))[0] ?? null;
  const days = upcoming ? daysUntil(upcoming.startsAt, nowMs) ?? 0 : 0;
  const ctx: HcVM["ctx"] = live ? { lb: CX.today, strong: hm(live.startsAt), rest: { t: CX.todayLive, p: { title: live.title } } }
    : upcoming ? { lb: CX.next, strong: hDay(upcoming.startsAt), rest: { t: CX.daysLeft, p: { title: upcoming.title, n: days } } } : null;
  const nextM: HcVM["nextM"] = live ? { title: live.title, cover: null, href: checkInHref(live.eventId), line: { t: CX.mToday, p: { time: hm(live.startsAt) } } }
    : upcoming ? { title: upcoming.title, cover: null, href: consoleHref(upcoming.eventId), line: { t: CX.mNext, p: { d: { ja: nsText(hDay(upcoming.startsAt), "ja"), zh: nsText(hDay(upcoming.startsAt), "zh"), en: nsText(hDay(upcoming.startsAt), "en") }, n: days } } } : null;
  const startsOf = new Map(rows.map((row) => [row.eventId, row.startsAt]));
  const profile = profiles?.[0] ?? null;
  const kpi = data.kpi;
  const endedCount = counts.ended;
  const pageCount = data.pageCount;
  return {
    state: empty ? "empty" : "list",
    upcoming: kpi?.upcoming ?? data.summary.activeCount,
    appliedMonth: data.summary.appliedThisMonth,
    ctx,
    nextM,
    counts,
    rows: sorted.map((row) => hcRow(row, nowMs)),
    pager: pageCount > 1 ? { from: (data.page - 1) * PAGE_SIZE + 1, to: (data.page - 1) * PAGE_SIZE + data.events.length, total: counts[opts.filter], page: data.page, pageCount, size: PAGE_SIZE } : null,
    more: data.page < pageCount,
    todo: data.todo.map((item) => hcTodo(item, startsOf.get(item.eventId) ?? null)),
    // 集客：活动少（≤3 场）且有开催前的那场 → 去申込設定 取込招待名单（对标 Peatix / Luma 新主办的「邀请联系人」提示）。
    outreach: !empty && total <= 3 && upcoming ? { eventTitle: upcoming.title, href: consoleHref(upcoming.eventId, "setup") } : null,
    org: profile ? { name: profile.displayName, events: profile.eventCount } : null,
    ended: endedCount > 0 && kpi && (kpi.averageCheckInRate != null || kpi.followupRate != null)
      ? { note: endedCount === 1 ? { t: CX.endedOne, p: { n: 1 } } : { t: CX.endedAvg, p: { n: endedCount } }, checkIn: kpi.averageCheckInRate, follow: kpi.followupRate } : null,
    sampleCovers: [null, null, null],
  };
}

export type HcLive = { vm: HcVM | null; failed: boolean; retry: () => void; loadMore: () => void; loadingMore: boolean };

/** 读取：filter / q / page 变 → 重读（q 防抖 250ms）；append = 手机滑到底读下一页。 */
export function useHcLive(filter: HostCenterFilter, q: string, page: number, newestFirst: boolean, enabled: boolean): HcLive {
  const [data, setData] = useState<HostCenterResponse | null>(null);
  const [rows, setRows] = useState<HostCenterEventRow[]>([]);
  const [profiles, setProfiles] = useState<readonly OrganizerProfile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const seq = useRef(0);
  const load = useCallback(async () => {
    const id = ++seq.current;
    const res = await readCenter(filter, q, page);
    if (id !== seq.current) return;
    if (!res) { setFailed(true); return; }
    setFailed(false); setData(res); setRows([...res.events]); setNowMs(Date.now());
  }, [filter, q, page]);
  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => { void load(); }, q ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [enabled, load, q]);
  useEffect(() => {
    if (!enabled) return;
    void hostEventApi.profiles().then((res) => setProfiles(res.ok ? res.data.profiles : []));
  }, [enabled]);
  const loadMore = useCallback(() => {
    if (!data || loadingMore || data.page >= data.pageCount) return;
    setLoadingMore(true);
    const id = seq.current;
    void readCenter(filter, q, data.page + 1).then((res) => {
      setLoadingMore(false);
      if (!res || id !== seq.current) return;
      setData(res); setRows((prev) => [...prev, ...res.events.filter((row) => !prev.some((p) => p.eventId === row.eventId))]);
    });
  }, [data, filter, q, loadingMore]);
  const vm = data && nowMs !== null ? hcVM(data, rows, profiles, nowMs, { filter, q, newestFirst }) : null;
  return { vm, failed: failed && !data, retry: () => { setFailed(false); void load(); }, loadMore, loadingMore };
}
