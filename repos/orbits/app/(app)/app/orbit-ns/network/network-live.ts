"use client";

// 人脈新风格页 ← 现有接口（WEB-1TO1-PLAN §10 P1「接现有数据」、§11 D1–D5 用户 11-30 定「按推荐做」）。
// 只读现有接口，不另起数据：/api/contacts/summary · /api/contacts/page · /api/contacts/goal-related-ids ·
// /api/network/analysis · /api/invite-codes/current；查询参数、页签、时间换算沿用 orbit-2026/network/network-model.ts。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ContactCardDTO, ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { ContactGoalRelatedLinkDTO } from "../../../../../shared/contract/contact-goal-related";
import type { NetworkAnalysisViewDTO } from "../../../../../shared/contract/network-analysis-view";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { readAccountRecommendationBasis } from "../../../../../features/account-recommendation-basis/client";
import type { AccountRecommendationBasisCode } from "../../../../../shared/contract/account-recommendation-basis";
import { onAnswersStale } from "../../orbit-last-answer";
import { useAreaChanges } from "../../orbit-change-watch";
import { readCurrentInviteCode } from "../../orbit-2026/add/invite/invite-api";
import { useNetworkT, type NetworkT } from "../../orbit-2026/network/ContactDrawer";
import { networkApi } from "../../orbit-2026/network/network-api";
import { EMPTY_FILTERS, filterCount, industryOptionLabel, networkQuery, type NetworkFilters, type NetworkTab } from "../../orbit-2026/network/network-model";
import { bucketLabel, useAnalysisT, type AnalysisT } from "../../orbit-2026/network-analysis/analysis-labels";
import { initials } from "../../orbit-2026/ui/Basics";
import { lastTouch, monthlyAddedFromCounts, networkPoint, type LastTouchDate, type NetworkPointKind } from "../../../../../shared/compute/network-list-derivations";
import { pickInsightText } from "../../../../../features/contacts/insights/text-language";
import { NS_LIST_SEP, nsText, type NsText } from "../ns-text";
import type { NsAvatarTone, NsNetworkPerson, NsNetworkVM, NsTagKind } from "./network-vm";
import { networkPlanGapRows, readNetworkPlanNeeds, type NsActivePlanNeeds } from "./network-plan-gaps";

/** 设计稿电脑版名单不翻页时最多显示的人数；超过即「多」的状态（翻页 / 手机滑到底）。 */
export const NS_NETWORK_PAGE = 20;
const TONES: NsAvatarTone[] = ["mc1", "mc2", "mc3", "mc4", "mc5"];
const toneOf = (id: string): NsAvatarTone => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length]!;

// 2026-11-30 两端共用定义：shared/compute/network-list-derivations.ts（③ 要点 / ④ 最終接点 / ① 每月新增）。这里只把结果换成文字（要点标签 = { ja, zh, en }）。
const POINT: Record<NetworkPointKind, [label: NsText, tone: NsTagKind]> = {
  promise: [{ ja: "約束", zh: "约定", en: "Promise" }, "todo"], plan: [{ ja: "プラン", zh: "计划", en: "Plan" }, "goal"], seeking: [{ ja: "求めている", zh: "在找", en: "Looking for" }, "goal"], offering: [{ ja: "提供できる", zh: "我能提供", en: "You can offer" }, "goal"],
  referral: [{ ja: "紹介", zh: "引荐", en: "Intro" }, "ask"], partnership: [{ ja: "提携", zh: "合作", en: "Partnership" }, "offer"], thin: [{ ja: "情報不足", zh: "信息不足", en: "Incomplete" }, "plain"],
};
const GAP_TITLE: NsText = { ja: "プランとのギャップ", zh: "与计划的差距", en: "Gap vs. plan" };
const FIELD_KEY = { role: "detailFieldRole", organization: "detailFieldCompany" } as const;

function point(card: ContactCardDTO, link: ContactGoalRelatedLinkDTO | undefined, hasPlan: boolean, language: OrbitLanguage, t: NetworkT, basis: AccountRecommendationBasisCode): { tag: NsText | null; kind: NsTagKind; memo: string } {
  const insight = pickInsightText(card.insightPreview, language);
  const next = card.nextActionPreview.trim();
  const missing = (["role", "organization"] as const).filter((f) => !card[f].trim());
  const p = networkPoint({
    // Only the server can verify a recorded commitment; relationship status and next action are not provenance.
    openFollowUp: card.hasOpenPromise === true ? { title: next } : null,
    // The existing shared selector calls supply/demand "needs". The API uses supply_demand.
    basis: basis === "plan" ? "plan" : "needs", hasPlan, planLink: hasPlan && (card.goalRelated || link?.label) ? { label: link?.label ?? insight } : null, demand: !hasPlan && link?.label ? { kind: "seeking", text: link.label } : null,
    valueTypes: card.valueTypes ?? [], insightPreview: insight, nextActionPreview: next, density: card.density ?? 1, missingFields: missing,
  });
  if (!p) return { tag: null, kind: "plain", memo: insight || next };
  const [tag, kind] = POINT[p.kind];
  const memo = p.kind === "thin" ? (missing.length ? t("pointThin", { fields: missing.map((f) => t(FIELD_KEY[f])).join(nsText(NS_LIST_SEP, language)) }) : insight || next) : p.basis;
  return { tag, kind, memo };
}

const CHANNEL: Record<string, [icon: string, key: Parameters<NetworkT>[0]]> = {
  meeting: ["msg", "logChannelMeeting"], call: ["phone", "logChannelCall"], event: ["ticket", "logChannelEvent"], other: ["note", "logChannelOther"],
  email: ["mail", "logChannelEmail"], message: ["msg", "logChannelMessage"], calendar: ["calendar", "touchCalendar"], referral: ["users", "touchReferral"], note: ["pen", "touchNote"],
};
const SOURCE: Record<string, [icon: string, key: Parameters<NetworkT>[0] | null]> = {
  meishi: ["card", "touchSourceMeishi"], self: ["user", "touchSourceSelf"], event: ["ticket", "chipEvent"], phone: ["phone", "chipPhone"], manual: ["pen", "chipManual"], linkedin: ["link", null],
};

function dateText(d: LastTouchDate | null, t: NetworkT): string {
  if (!d) return "";
  if (d.kind === "today") return t("touchToday");
  if (d.kind === "daysAgo") return t("touchDaysAgo", { n: d.n });
  return d.kind === "monthDay" ? `${d.month}/${d.day}` : `${d.year}/${d.month}/${d.day}`;
}

/** ④「最終接点」：方式（或来源）+ 日期。 */
function touch(card: ContactCardDTO, nowMs: number, t: NetworkT): { icon: string; how: string; when: string } {
  const lt = lastTouch(card, nowMs);
  if (lt.method.kind === "channel") { const [icon, key] = CHANNEL[lt.method.channel] ?? CHANNEL.note!; return { icon, how: t(key), when: dateText(lt.date, t) }; }
  const [icon, key] = SOURCE[lt.method.chip] ?? SOURCE.manual!;
  return { icon, how: key ? t(key) : "LinkedIn", when: dateText(lt.date, t) };
}

function person(card: ContactCardDTO, links: ReadonlyMap<string, ContactGoalRelatedLinkDTO>, hasPlan: boolean, nowMs: number, t: NetworkT, language: OrbitLanguage, basis: AccountRecommendationBasisCode): NsNetworkPerson {
  const p = point(card, links.get(card.id), hasPlan, language, t, basis);
  const tc = touch(card, nowMs, t);
  const base = card.density === 2 || card.density === 3 ? card.density : 1;
  return {
    id: card.id, initial: initials(card.displayName), name: card.displayName,
    org: [card.organization.trim(), card.role.trim()].filter(Boolean).join(" · "), tone: toneOf(card.id), ...(card.avatar ? { avatar: card.avatar } : {}),
    density: card.goalRelated ? 3 : base, tag: p.tag, tagKind: p.kind, memo: p.memo,
    touchIcon: tc.icon, touchHow: tc.how, touchWhen: tc.when, touchWarn: p.kind === "todo",
  };
}

const top = (counts: Record<string, number> | undefined, n: number) => Object.entries(counts ?? {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n);

function analysis(summary: ContactCardSummaryDTO, view: NetworkAnalysisViewDTO | null, language: OrbitLanguage, t: NetworkT, at: AnalysisT, planNeeds: NsActivePlanNeeds | null): NsNetworkVM["analysis"] {
  const s = view?.structure;
  const industry = top(summary.industries, 4).map(([k, v]) => [k === "none" ? at("seniorityUnset") : industryOptionLabel(k, language, t("facetOther")), v] as [string, number]);
  const met = top(summary.metKinds, 4).map(([k, v]) => [t(({ event: "metEvent", referral: "metReferral", visit: "metVisit", other: "metOther" } as const)[k as "event"] ?? "metOther"), v] as [string, number]);
  const seniority = s ? s.seniority.buckets.filter((b) => b.count > 0).map((b) => [bucketLabel("seniority", b.id, at, language), b.count] as [string, number]) : null;
  const gaps = s?.hasPlan && s.gaps?.length ? s.gaps : null;
  const rows = summary.total === 0 ? networkPlanGapRows(planNeeds) : gaps?.slice(0, 3).map((g) => [g.title, g.linkedCount, g.targetCount] as [string, number, number]);
  const lock = view?.lock;
  const first = view?.insights?.[0];
  let insight: NsNetworkVM["analysis"]["insight"] = null;
  if (lock?.state === "locked") insight = { locked: true, left: lock.missing };
  else if (first) {
    const ind = first.industryId ? industryOptionLabel(first.industryId, language, "") : "";
    insight = first.kind === "met_path"
      ? { locked: false, text: at("insightMetHeadline", { industry: ind, share: first.eventShare ?? 0, referral: first.referralRate ?? 0, event: first.eventRate ?? 0 }), evidence: [{ icon: "chart", text: at("insightMetCaption", { industry: ind, n: first.sample ?? 0 }) }] }
      : { locked: false, text: at("insightGrowthHeadline", { industry: ind, n: first.added ?? 0 }), evidence: [{ icon: "chart", text: at("insightGrowthWhy", { industry: ind }) }] };
  }
  return {
    structure: { industry, seniority, met },
    strength: null,
    talked: null,
    gap: rows?.length ? { title: GAP_TITLE, rows, reading: null } : null,
    insight,
  };
}

/** 手机主卡 ①：近 12 个东京月每月新增 → 柱高百分比（共用推导 monthlyAddedFromCounts）。 */
function monthBars(byMonth: Record<string, number> | undefined, nowMs: number): number[] {
  const values = monthlyAddedFromCounts(byMonth, nowMs).map((b) => b.count);
  const max = Math.max(1, ...values);
  return values.map((v) => Math.round(v / max * 100));
}

export type NsNetworkTab = "all" | "goal" | "follow";
const TAB: Record<NsNetworkTab, NetworkTab> = { all: "all", goal: "goal", follow: "followUp" };

/** 絞り込み：现有筛选（段階 / 業界 / 地域 / 出会った場所 / 情報の濃さ）+ 手机稿的「関係」（关系档位，列表接口的 tier 参数）。 */
export interface NsNetworkFilters extends NetworkFilters { tiers: string[]; /** 出どころ（电脑页签行的下拉，单选；空 = すべて） */ chips: string[] }
export const NS_EMPTY_FILTERS: NsNetworkFilters = { ...EMPTY_FILTERS, tiers: [], chips: [] };
/** 絞り込み按钮上的条件数（出どころ 有自己的下拉，不算在内）。 */
export const nsFilterCount = (f: NsNetworkFilters) => filterCount(f) + (f.tiers.length ? 1 : 0);

/**
 * 列表 / 计数请求的查询串：沿用 networkQuery，再加关系档位 tier 与 `tiers=1`
 * （W0051：Web 列表附每人一句洞察 insightPreview，用作「つながりのポイント」的备忘；App 不带，响应不变）。
 */
export function nsNetworkQuery(input: { query: string; tab: NsNetworkTab; filters: NsNetworkFilters; facets: ContactCardSummaryDTO | null; cursor?: string | null; limit?: number }): string {
  const params = new URLSearchParams(networkQuery({ query: input.query, tab: TAB[input.tab], filters: input.filters, facets: input.facets, cursor: input.cursor ?? null, limit: input.limit }));
  input.filters.tiers.forEach((tier) => params.append("tier", tier));
  input.filters.chips.forEach((chip) => params.append("chip", chip));
  params.set("tiers", "1");
  return params.toString();
}

/** 「該当 N 人」：按条件读一次 summary 的匹配数。 */
export async function nsNetworkMatchCount(input: { query: string; tab: NsNetworkTab; filters: NsNetworkFilters; facets: ContactCardSummaryDTO | null }): Promise<number | null> {
  const r = await networkApi.summary(nsNetworkQuery(input));
  return r.ok ? r.data.total : null;
}

/** 读现有接口拼出视图数据。tab / query 变 → 重读名单（搜索 250ms 防抖）；别处改了人脈（变更游标）→ 全部重读。 */
export interface NsNetworkLive { vm: NsNetworkVM | null; failed: boolean; goPage: (page: number) => void; loadMore: () => void; summary: ContactCardSummaryDTO | null; reload: () => void }

export function useNsNetworkLive(tab: NsNetworkTab, query: string, filters: NsNetworkFilters, nowIso: string, enabled = true): NsNetworkLive {
  const { language } = useOrbitLanguage();
  const t = useNetworkT();
  const at = useAnalysisT();
  const nowMs = useMemo(() => Date.parse(nowIso), [nowIso]);
  const [moved, setMoved] = useState(0);
  useAreaChanges(["contacts"], () => setMoved((v) => v + 1));
  const [base, setBase] = useState<{ basis: AccountRecommendationBasisCode; summary: ContactCardSummaryDTO; goalBasis?: "plan" | "profile" | "none"; links: ReadonlyMap<string, ContactGoalRelatedLinkDTO>; added: ContactCardDTO[]; follow: ContactCardDTO[]; planNeeds: NsActivePlanNeeds | null } | null>(null);
  // 电脑：按页（游标翻页，cursors[k] = 第 k+1 页的游标）；手机：一直往下加（mobile）。
  const [list, setList] = useState<ContactCardDTO[] | null>(null);
  const [page, setPage] = useState(1);
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [mobile, setMobile] = useState<{ items: ContactCardDTO[]; cursor: string | null } | null>(null);
  const [matched, setMatched] = useState<number | null>(null);
  const loadingMore = useRef(false);
  const queryOf = useCallback((cursor: string | null) => nsNetworkQuery({ query, tab, filters, facets: base?.summary ?? null, limit: NS_NETWORK_PAGE, cursor }), [query, tab, filters, base]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void (async () => {
      const [summary, links, added, follow, preference] = await Promise.all([
        networkApi.summary(),
        networkApi.goalRelated(),
        networkApi.page(new URLSearchParams({ sort: "added", limit: "3" }).toString()),
        networkApi.page(nsNetworkQuery({ query: "", tab: "follow", filters: NS_EMPTY_FILTERS, facets: null, limit: 3 })),
        readAccountRecommendationBasis().catch(() => null),
      ]);
      if (!live) return;
      if (!summary.ok) { setFailed(true); return; }
      const planNeeds = summary.data.total === 0 ? await readNetworkPlanNeeds(moved > 0).catch(() => null) : null;
      if (!live) return;
      setBase({
        planNeeds,
        goalBasis: links.ok ? links.data.basis : undefined,
        // 推荐依据读不到时按标准（プラン）显示，不让人脈页因此整页失败。
        basis: preference?.basis ?? "plan",
        summary: summary.data,
        links: new Map(links.ok ? (links.data.links ?? []).map((l) => [l.contactId, l]) : []),
        added: added.ok ? added.data.items : [],
        follow: follow.ok ? follow.data.items : [],
      });
    })();
    return () => { live = false; };
  }, [moved, enabled]);

  useEffect(() => {
    if (!enabled) return;
    // 设定里改了推荐依据等写操作 → 整体重读；窗口回到前台只重读推荐依据（一个请求），名单与计数不动。
    const off = onAnswersStale(() => setMoved(v => v + 1));
    const onFocus = () => {
      void readAccountRecommendationBasis().then((p) => setBase((b) => (b && p.basis !== b.basis ? { ...b, basis: p.basis } : b))).catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => { off(); window.removeEventListener("focus", onFocus); };
  }, [enabled]);

  // 人脈分析与邀请码各自读，不挡名单（分析接口冷启动可能很慢）；回来前分析卡按「没有数据」显示。
  const [view, setView] = useState<NetworkAnalysisViewDTO | null>(null);
  const [invite, setInvite] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || base?.summary.total !== 0) return;
    let live = true;
    const refresh = () => { void readNetworkPlanNeeds(true).then((planNeeds) => { if (live) setBase((b) => b?.summary.total === 0 ? { ...b, planNeeds } : b); }).catch(() => undefined); };
    window.addEventListener("focus", refresh);
    return () => { live = false; window.removeEventListener("focus", refresh); };
  }, [enabled, base?.summary.total]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void fetch("/api/network/analysis", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (live) setView((j?.data ?? null) as NetworkAnalysisViewDTO | null); }).catch(() => undefined);
    void readCurrentInviteCode().then((r) => { if (live) setInvite(r.ok && r.data ? r.data.code : null); });
    return () => { live = false; };
  }, [moved, enabled]);

  useEffect(() => {
    if (!base) return;
    let live = true;
    const timer = setTimeout(() => {
      void networkApi.page(queryOf(null)).then((r) => {
        if (!live) return;
        if (!r.ok) { setFailed(true); return; }
        setList(r.data.items); setPage(1); setCursors([null, r.data.nextCursor]);
        setMobile({ items: r.data.items, cursor: r.data.nextCursor });
      });
      // 搜索时的匹配人数（页签计数是全体的，搜索后另读一次 summary）。
      if (query.trim() || nsFilterCount(filters) || filters.chips.length) void networkApi.summary(queryOf(null)).then((r) => { if (live && r.ok) setMatched(r.data.total); });
      else setMatched(null);
    }, query ? 250 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [base, tab, query, filters, queryOf]);

  /** 电脑翻页：游标只能往后一页一页走，跳到后面的页按顺序补读中间的游标。 */
  const goPage = useCallback((target: number) => {
    void (async () => {
      const known = [...cursors];
      for (let k = known.length - 1; k < target - 1; k++) {
        const r = await networkApi.page(queryOf(known[k] ?? null));
        if (!r.ok || !r.data.nextCursor) return;
        known[k + 1] = r.data.nextCursor;
      }
      if (target > 1 && !known[target - 1]) return;
      const r = await networkApi.page(queryOf(known[target - 1] ?? null));
      if (!r.ok) return;
      known[target] = r.data.nextCursor;
      setCursors(known); setList(r.data.items); setPage(target);
    })();
  }, [cursors, queryOf]);

  /** 手机滑到底：接着读下一批（读的时候底部骨架行）。 */
  const loadMore = useCallback(() => {
    if (!mobile?.cursor || loadingMore.current) return;
    loadingMore.current = true;
    void networkApi.page(queryOf(mobile.cursor)).then((r) => {
      loadingMore.current = false;
      if (r.ok) setMobile((m) => (m ? { items: [...m.items, ...r.data.items], cursor: r.data.nextCursor } : m));
    });
  }, [mobile, queryOf]);

  const vm = useMemo<NsNetworkVM | null>(() => {
    if (!base || !list) return null;
    const { summary, links, basis } = base;
    const counts = summary.densityCounts;
    const total = counts ? counts[1] + counts[2] + counts[3] : summary.total;
    const monthStart = (() => { const d = new Date(nowMs + 9 * 3_600_000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 9 * 3_600_000; })();
    const addedPeople = base.added.filter((c) => c.addedAt && Date.parse(c.addedAt) >= monthStart);
    const addedThisMonth = summary.addedThisMonth ?? 0;
    const hasPlan = base.goalBasis ? base.goalBasis === "plan" : links.size > 0 || (summary.tabCounts?.goalRelated ?? 0) > 0 || Boolean(view?.structure?.hasPlan);
    const people = list.map((c) => person(c, links, hasPlan, nowMs, t, language, basis));
    const tabTotal = tab === "goal" ? summary.tabCounts?.goalRelated ?? 0 : tab === "follow" ? summary.tabCounts?.needsFollowUp ?? 0 : total;
    const matchedTotal = matched ?? tabTotal;
    return {
      total,
      addedThisMonth,
      addedPeople: addedPeople.map((c) => ({ id: c.id, initial: initials(c.displayName), tone: toneOf(c.id), name: c.displayName, ...(c.avatar ? { avatar: c.avatar } : {}) })),
      addedOthers: Math.max(0, addedThisMonth - Math.min(2, addedPeople.length)),
      goalBasis: base.goalBasis,
      tabs: { all: total, goal: summary.tabCounts?.goalRelated ?? 0, follow: summary.tabCounts?.needsFollowUp ?? 0 },
      people,
      mobilePeople: (mobile?.items ?? list).map((c) => person(c, links, hasPlan, nowMs, t, language, basis)),
      many: total > NS_NETWORK_PAGE,
      paging: { page, pages: Math.max(1, Math.ceil(matchedTotal / NS_NETWORK_PAGE)), from: list.length ? (page - 1) * NS_NETWORK_PAGE + 1 : 0, to: (page - 1) * NS_NETWORK_PAGE + list.length, matched: matchedTotal, mobileHasMore: Boolean(mobile?.cursor) },
      opportunities: base.follow.map((c) => { const p = point(c, links.get(c.id), hasPlan, language, t, basis); return { id: c.id, initial: initials(c.displayName), tone: toneOf(c.id), ...(c.avatar ? { avatar: c.avatar } : {}), name: c.displayName, tag: p.tag, tagKind: p.kind, reason: c.nextActionPreview.trim() || p.memo }; }),
      inviteCode: invite,
      analysis: analysis(summary, view, language, t, at, base.planNeeds),
      tiers: summary.tierGroupCounts ?? null,
      monthlyAddedBars: monthBars(summary.addedByMonth, nowMs),
    };
  }, [base, list, mobile, page, matched, tab, view, invite, nowMs, t, at, language]);

  return { vm, failed, goPage, loadMore, summary: base?.summary ?? null, reload: () => setMoved((v) => v + 1) };
}
