"use client";

// 人脈分析 · 新风格 ← 现有数据（WEB-1TO1-PLAN §10 NSW4-B）。不另起数据：
//   服务端已读：GET /api/network/analysis 同一视图（features/network-analysis/analysis-page-loader.ts：人数 / 分布 / 计划需要 / 机会 / 趋势）
//     + 快照（iOrbit の見立て：diagnosis / insight / gap / plan 句子与依据，0 次新的模型调用；見直す = 现有 POST …/snapshot/recompute）；
//   客户端读：/api/contacts/summary（関係の強さ 4 档 tierGroupCounts、プランに関係する人数）· /api/contacts/page（锁住时的头像、
//     休眠 tier=dormant、一人ひとりの見立て tab=goal + insightPreview / nextActionPreview）· /api/network/analysis/people（机会卡的人、参考値右栏名簿）·
//     /api/agent/plans/v2/summary（プラン名）· /api/profile（没有プラン时的「求めていること」）。
// 设计稿上有、数据没有的（关系档 30 天变化、Step 编号、候选人的一句理由、確認待ち、声をかける順、あなたが求めている人 的人数…）不画。
import { useCallback, useEffect, useMemo, useState } from "react";

import type { ContactCardDTO, ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { NetworkAnalysisPeopleDTO, NetworkAnalysisPersonRow, NetworkAnalysisViewDTO } from "../../../../../shared/contract/network-analysis-view";
import type { NetworkSnapshotView } from "../../../../../features/network-analysis/contract";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { networkAnalysisPeopleSchema } from "../../../../../shared/api-schema/network-analysis-view";
import { useOrbitLanguage } from "../../orbit-language-context";
import { localizeNextActionText } from "../../orbit-contacts-presentation";
import { networkApi } from "../../orbit-2026/network/network-api";
import { analysisListHref, bucketLabel, industryName, monthLabel, tokyoMonthDay, useAnalysisT, type AnalysisT } from "../../orbit-2026/network-analysis/analysis-labels";
import { initials } from "../../orbit-2026/ui/Basics";
import { NS_EMPTY_FILTERS, nsNetworkQuery, type NsNetworkFilters, type NsNetworkTab } from "../network/network-live";
import { pickInsightText } from "../../../../../features/contacts/insights/text-language";
import { nsText, type NsMsg, type NsText } from "../ns-text";
import { AX } from "./analysis-copy";
import type { NsAnalysisBar, NsAnalysisOppCard, NsAnalysisPaging, NsAnalysisPerson, NsAnalysisTrend, NsAnalysisVM, NsTierKey } from "./analysis-vm";

export interface EvidencePerson { contactId: string; name: string }

const DAY = 86_400_000;
export const TIER_TEXT: Record<NsTierKey, NsText> = { core: AX.tierCore, active: AX.tierActive, new: AX.tierNew, dormant: AX.tierDormant };

/** 「今日 / n日前 / M/D」（最終接点）。 */
export function touchWhen(iso: string | undefined | null, nowMs: number): NsMsg | null {
  const at = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(at)) return null;
  const tokyo = (ms: number) => Math.floor((ms + 9 * 3_600_000) / DAY);
  const days = tokyo(nowMs) - tokyo(at);
  if (days <= 0) return AX.today;
  if (days < 30) return { t: AX.daysAgo, p: { n: days } };
  return tokyoMonthDay(new Date(at).toISOString());
}

export const daysSince = (iso: string | undefined | null, nowMs: number): number | null => {
  const at = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(at) ? Math.max(0, Math.floor((nowMs - at) / DAY)) : null;
};

/** 名簿 / 机会卡的一人（/api/network/analysis/people 的行）。 */
export function analysisPerson(row: NetworkAnalysisPersonRow, nowMs: number, language: OrbitLanguage): NsAnalysisPerson {
  const next = row.nextActionPreview ? localizeNextActionText(row.nextActionPreview, language) : "";
  const tag = row.needsFollowUp && next ? AX.promise : row.goalRelated ? AX.planTag : null;
  const when = touchWhen(row.lastInteractionAt, nowMs);
  return {
    id: row.id, initial: initials(row.name), name: row.name, org: [row.organization, row.role].filter(Boolean).join(" · "),
    tag, tagKind: tag === AX.promise ? "todo" : tag ? "goal" : "plain",
    tier: row.stage === "nurture" ? AX.stageNurture : AX.stageActive,
    touch: when ? { icon: "msg", how: AX.touch, when } : null, line: next || null, next: next || null,
  };
}

export async function readAnalysisPeople(params: { dimension: string; bucket: string; sort?: string | null; cursor?: string | null; limit: number }): Promise<NetworkAnalysisPeopleDTO | null> {
  const q = new URLSearchParams({ dimension: params.dimension, bucket: params.bucket, limit: String(params.limit) });
  if (params.sort) q.set("sort", params.sort);
  if (params.cursor) q.set("cursor", params.cursor);
  try {
    const response = await fetch(`/api/network/analysis/people?${q}`, { cache: "no-store" });
    const body = await response.json().catch(() => null) as { success?: boolean; data?: unknown } | null;
    if (!response.ok || !body?.success) return null;
    return networkAnalysisPeopleSchema.parse(body.data) as NetworkAnalysisPeopleDTO;
  } catch { return null; }
}

/** 游标翻页（电脑按页、手机一直往下加）。cursors[k] = 第 k+1 页的游标。 */
export function useCursorPages<T>(key: string | null, read: (cursor: string | null) => Promise<{ items: T[]; next: string | null } | null>) {
  const [state, setState] = useState<{ key: string | null; page: number; items: T[]; cursors: (string | null)[]; mobile: T[]; mobileNext: string | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (key === null) { setState(null); return; }
    let live = true;
    void read(null).then((r) => {
      if (!live) return;
      setState(r ? { key, page: 1, items: r.items, cursors: [null, r.next], mobile: r.items, mobileNext: r.next, failed: false } : { key, page: 1, items: [], cursors: [null], mobile: [], mobileNext: null, failed: true });
    });
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const goPage = useCallback((target: number) => {
    if (!state) return;
    void (async () => {
      const known = [...state.cursors];
      for (let k = known.length - 1; k < target - 1; k++) {
        const r = await read(known[k] ?? null);
        if (!r?.next) return;
        known[k + 1] = r.next;
      }
      if (target > 1 && !known[target - 1]) return;
      const r = await read(known[target - 1] ?? null);
      if (!r) return;
      known[target] = r.next;
      setState((s) => (s ? { ...s, page: target, items: r.items, cursors: known } : s));
    })();
  }, [state, read]);
  const more = useCallback(() => {
    if (!state?.mobileNext) return;
    const cursor = state.mobileNext;
    void read(cursor).then((r) => { if (r) setState((s) => (s ? { ...s, mobile: [...s.mobile, ...r.items], mobileNext: r.next } : s)); });
  }, [state, read]);
  return { state, goPage, more };
}

export const paging = (page: number, size: number, shown: number, total: number): NsAnalysisPaging =>
  ({ page, pages: Math.max(1, Math.ceil(total / size)), from: shown ? (page - 1) * size + 1 : 0, to: (page - 1) * size + shown, total });

const INSIGHT_PAGE = 7;
const DORMANT_PAGE = 4;

function contactsQuery(tab: NsNetworkTab, filters: NsNetworkFilters, query: string, sort: "recent" | "added", cursor: string | null, limit: number): string {
  const params = new URLSearchParams(nsNetworkQuery({ query, tab, filters, facets: null, cursor, limit }));
  if (sort === "added") params.set("sort", "added");
  return params.toString();
}

async function readContacts(qs: string): Promise<{ items: ContactCardDTO[]; next: string | null } | null> {
  const r = await networkApi.page(qs);
  return r.ok ? { items: r.data.items, next: r.data.nextCursor } : null;
}

const pickLine = (preview: { zh: string; en: string; ja?: string } | undefined, language: OrbitLanguage) => pickInsightText(preview, language);

function insightPerson(card: ContactCardDTO, language: OrbitLanguage): NsAnalysisPerson {
  const next = card.nextActionPreview?.trim() ? localizeNextActionText(card.nextActionPreview.trim(), language) : "";
  const tier = card.relationshipTierGroup ? TIER_TEXT[card.relationshipTierGroup as NsTierKey] ?? null : null;
  return { id: card.id, initial: initials(card.displayName), name: card.displayName, org: card.organization.trim(), tag: null, tagKind: "plain", tier, touch: null, line: pickLine(card.insightPreview, language) || null, next: next || "—" };
}

function dormantPerson(card: ContactCardDTO, nowMs: number): NsAnalysisPerson {
  const days = daysSince(card.lastInteractionAt, nowMs);
  return { id: card.id, initial: initials(card.displayName), name: card.displayName, org: [card.organization.trim(), card.role.trim()].filter(Boolean).join(" · "), tag: null, tagKind: "plain", tier: null, touch: null,
    line: days !== null ? { t: AX.daysQuiet, p: { n: days } } : null, next: null, strong: card.status === "needs_follow_up" };
}

export interface NsAnalysisServerData {
  view: NetworkAnalysisViewDTO | null;
  snapshot: NetworkSnapshotView | "failed" | null;
  evidenceNames: Record<string, EvidencePerson>;
}

/** 视图数据 + 页面上的读写（見直す、Task、翻页、搜索）。 */
export function useNsAnalysisLive(data: NsAnalysisServerData, nowIso: string, enabled: boolean) {
  const { language } = useOrbitLanguage();
  const at = useAnalysisT();
  const nowMs = useMemo(() => Date.parse(nowIso), [nowIso]);
  const view = data.view;
  const open = Boolean(enabled && view && view.lock.state === "open");
  const [snapshot, setSnapshot] = useState(data.snapshot);
  const [summary, setSummary] = useState<ContactCardSummaryDTO | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [seeking, setSeeking] = useState<string[]>([]);
  const [lockedCards, setLockedCards] = useState<ContactCardDTO[]>([]);
  const [oppPeople, setOppPeople] = useState<Record<string, NetworkAnalysisPersonRow[]>>({});
  const [sample, setSample] = useState<NetworkAnalysisPersonRow[] | null>(null);
  const [insightQuery, setInsightQuery] = useState("");
  const [insightSort, setInsightSort] = useState<"recent" | "added">("recent");
  const [matched, setMatched] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled || !view) return;
    let live = true;
    if (view.lock.state === "locked") {
      void readContacts(new URLSearchParams({ sort: "added", limit: "10" }).toString()).then((r) => { if (live && r) setLockedCards(r.items); });
      return () => { live = false; };
    }
    void networkApi.summary().then((r) => { if (live && r.ok) setSummary(r.data); });
    if (view.structure?.hasPlan) {
      void fetch("/api/agent/plans/v2/summary", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        const g = (j as { data?: { current?: { goal?: unknown } | null } } | null)?.data?.current?.goal;
        if (live && typeof g === "string" && g.trim()) setGoal(g.trim());
      }).catch(() => undefined);
    } else {
      void fetch("/api/profile", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        const s = (j as { data?: { profile?: { seeking?: unknown } } } | null)?.data?.profile?.seeking;
        if (live && Array.isArray(s)) setSeeking(s.filter((x): x is string => typeof x === "string" && x.trim() !== "").slice(0, 3));
      }).catch(() => undefined);
    }
    for (const card of view.opportunities ?? []) {
      void readAnalysisPeople({ dimension: "opportunity", bucket: card.kind, limit: 3 }).then((r) => { if (live && r) setOppPeople((m) => ({ ...m, [card.kind]: r.items })); });
    }
    const top = view.structure?.industries.buckets.find((b) => b.id !== "rest");
    if (view.lock.reference && top) void readAnalysisPeople({ dimension: "industry", bucket: top.id, limit: 3 }).then((r) => { if (live && r) setSample(r.items); });
    return () => { live = false; };
  }, [enabled, view]);

  // 一人ひとりの見立て（プランに関係する人）：搜索 250ms 防抖。
  const [insightKey, setInsightKey] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setInsightKey(`${insightQuery}|${insightSort}`), insightQuery ? 250 : 0);
    if (insightQuery.trim()) void networkApi.summary(contactsQuery("goal", NS_EMPTY_FILTERS, insightQuery, "recent", null, 1)).then((r) => { if (r.ok) setMatched(r.data.total); });
    else setMatched(null);
    return () => clearTimeout(timer);
  }, [open, insightQuery, insightSort]);
  const readInsight = useCallback((cursor: string | null) => readContacts(contactsQuery("goal", NS_EMPTY_FILTERS, insightQuery, insightSort, cursor, INSIGHT_PAGE)), [insightQuery, insightSort]);
  const insight = useCursorPages<ContactCardDTO>(insightKey, readInsight);
  const readDormant = useCallback((cursor: string | null) => readContacts(contactsQuery("all", { ...NS_EMPTY_FILTERS, tiers: ["dormant"] }, "", "recent", cursor, DORMANT_PAGE)), []);
  const dormant = useCursorPages<ContactCardDTO>(open ? "dormant" : null, readDormant);

  const vm = useMemo<NsAnalysisVM | null>(() => {
    if (!view) return null;
    return buildAnalysisVM({ view, snapshot, names: data.evidenceNames, summary, goal, seeking, lockedCards, oppPeople, sample, nowMs, language, at,
      insight: insight.state ? { items: insight.state.items, mobile: insight.state.mobile, page: insight.state.page, total: matched ?? summary?.tabCounts?.goalRelated ?? insight.state.items.length } : null,
      insightSort,
      dormant: dormant.state ? { items: dormant.state.items, mobile: dormant.state.mobile, page: dormant.state.page, total: summary?.tierGroupCounts?.dormant ?? dormant.state.items.length } : null });
  }, [view, snapshot, data.evidenceNames, summary, goal, seeking, lockedCards, oppPeople, sample, nowMs, language, at, insight.state, dormant.state, matched, insightSort]);

  return {
    vm, snapshot, setSnapshot,
    insight: { query: insightQuery, setQuery: setInsightQuery, sort: insightSort, setSort: setInsightSort, goPage: insight.goPage, more: insight.more, hasMore: Boolean(insight.state?.mobileNext) },
    dormant: { pending: open && !dormant.state, goPage: dormant.goPage, more: dormant.more, hasMore: Boolean(dormant.state?.mobileNext) },
  };
}

interface BuildInput {
  view: NetworkAnalysisViewDTO; snapshot: NetworkSnapshotView | "failed" | null; names: Record<string, EvidencePerson>;
  summary: ContactCardSummaryDTO | null; goal: string | null; seeking: string[]; lockedCards: ContactCardDTO[];
  oppPeople: Record<string, NetworkAnalysisPersonRow[]>; sample: NetworkAnalysisPersonRow[] | null; nowMs: number; language: OrbitLanguage; at: AnalysisT;
  insight: { items: ContactCardDTO[]; mobile: ContactCardDTO[]; page: number; total: number } | null; insightSort: "recent" | "added";
  dormant: { items: ContactCardDTO[]; mobile: ContactCardDTO[]; page: number; total: number } | null;
}

export function buildAnalysisVM(x: BuildInput): NsAnalysisVM {
  const { view, language, at, nowMs } = x;
  const ready = x.snapshot && x.snapshot !== "failed" && x.snapshot.state === "ready" ? x.snapshot : null;
  const date = ready?.generatedAt ? tokyoMonthDay(ready.generatedAt) : null;
  const empty = { state: "open" as const, sub: null, ctx: null, hasPlan: false, locked: null, reference: null, ai: null, tiers: null, industry: { bars: [], hint: AX.rowForList, max: 1, total: 0, mode: "pct" as const }, seniority: null, met: null, sample: null, needs: null, seek: null, observations: [], opp: { cards: [], todos: [], dormant: null }, insight: { list: null, trends: [] } };
  if (view.lock.state === "locked") {
    const names = x.lockedCards.slice(0, 2).map((c) => c.displayName);
    return { ...empty, state: "locked", sub: { t: AX.subLocked, p: { n: view.lock.required } },
      locked: { left: view.lock.missing, avatars: x.lockedCards.slice(0, view.lock.required).map((c) => initials(c.displayName)), names: names.length ? { t: view.lock.total > names.length ? AX.lockNamesMore : AX.lockNames, p: { names: names.join(nsText(AX.nameSep, language)) } } : null } };
  }
  const lock = view.lock;
  const s = view.structure;
  const needs = (view.needs ?? []).filter((n) => !n.skipped);
  const planIndustries = new Set(needs.map((n) => n.primaryIndustryId).filter(Boolean) as string[]);
  const industryBars: NsAnalysisBar[] = (s?.industries.buckets ?? []).filter((b) => b.count > 0).map((b) => ({ key: b.id, label: bucketLabel("industry", b.id, at, language), n: b.count, kind: b.id === "rest" ? "other" : null, plan: planIndustries.has(b.id), href: analysisListHref("industry", b.id) }));
  const dim = (d: "seniority" | "met", buckets: { id: string; count: number }[]) => ({
    bars: buckets.map((b) => ({ key: b.id, label: bucketLabel(d, b.id, at, language), n: b.count, kind: b.id === "unset" ? "unset" as const : b.id === "other" ? "other" as const : null, plan: false, href: analysisListHref(d, b.id) })),
    max: Math.max(1, ...buckets.map((b) => b.count)),
  });
  const anyPlanBar = industryBars.some((b) => b.plan);
  const ctx: NsMsg | null = s?.hasPlan ? (x.goal ? { t: AX.ctxPlan, p: { goal: x.goal } } : null) : x.seeking.length ? { t: AX.ctxSeek, p: { seek: x.seeking.join(" · ") } } : null;
  const named = industryBars.filter((b) => b.kind === null);
  const say: NsMsg | null = named.length >= 2 ? { t: AX.refSay, p: { a: named[0]!.label as string, b: named.slice(1, 3).map((b) => b.label as string).join(nsText(AX.and, language)) } } : named[0] ? { t: AX.refSayOne, p: { a: named[0].label as string } } : null;

  // iOrbit の見立て（参考値の間は出さない＝设计稿 A2 无此卡）
  const blocks = ready?.blocks ?? [];
  const diagnosis = blocks.filter((b) => b.kind === "diagnosis");
  const evidenceOf = (ids: string[]) => [...new Set(ids)].flatMap((id) => (x.names[id] ? [{ label: x.names[id]!.name, personId: x.names[id]!.contactId }] : []));
  const snap = x.snapshot && x.snapshot !== "failed" ? x.snapshot : null;
  const status: string = x.snapshot === "failed" ? at("aiUnavailable")
    : snap?.freshness.recovering || snap?.freshness.job === "queued" || snap?.freshness.job === "running" ? at("aiUpdating")
    : snap?.freshness.job === "deferred" ? at("aiDeferred") : at("aiNone");
  const remaining = snap ? Math.max(1, Math.min(3, Math.ceil(0.2 * Math.max(1, snap.contactCount))) - snap.freshness.newContactCount) : 0;
  const ai: NsAnalysisVM["ai"] = lock.reference ? null : {
    title: AX.aiTitle, asOf: date ? { t: AX.asOf, p: { date, n: ready!.contactCount } } : "",
    paras: diagnosis.length ? diagnosis.map((b) => b.text) : [status],
    evidence: evidenceOf(diagnosis.flatMap((b) => b.evidence.contactIds)).slice(0, 6),
    foot: diagnosis.length && snap ? { t: AX.autoAfter, p: { n: remaining } } : null,
    canRecompute: Boolean(snap && snap.state !== "unavailable"),
  };

  const t = x.summary?.tierGroupCounts;
  const tierSum = t ? t.core + t.active + t.new + t.dormant : 0;
  const tiers: NsAnalysisVM["tiers"] = t && tierSum && !lock.reference ? (["core", "active", "new", "dormant"] as const).map((key) => ({ key, n: t[key], pct: Math.round(t[key] / tierSum * 100), delta: null })) : null;

  const gapBlock = (needId: string) => blocks.find((b) => b.kind === "gap" && b.needId === needId) ?? null;
  const cards: NsAnalysisOppCard[] = [
    ...(s?.hasPlan ? needs : []).map((n) => {
      const block = gapBlock(n.needId);
      const people = block ? evidenceOf(block.evidence.contactIds).slice(0, 3) : [];
      return {
        key: n.needId, title: n.title, step: null, have: n.linkedCount, want: n.targetCount, count: null, href: null,
        body: block ? block.text : n.linkedCount >= n.targetCount ? AX.gapEnough : { t: AX.gapBody, p: { target: n.targetCount, linked: n.linkedCount } },
        sections: people.length ? [{ title: AX.introFrom, rows: people.map((p) => ({ person: { id: p.personId, initial: initials(p.label), name: p.label, org: "", tag: null, tagKind: "plain" as const, tier: null, touch: null, line: null, next: null }, action: "intro" as const })) }] : [],
        basis: block && date ? { t: AX.gapAiBasis, p: { date } } : AX.needsWhy,
      } satisfies NsAnalysisOppCard;
    }),
    ...(view.opportunities ?? []).map((o) => ({
      key: o.kind, title: o.kind === "reconnect" ? AX.oppReconnect : AX.oppStalled, step: null, have: null, want: null, count: o.count,
      href: analysisListHref("opportunity", o.kind),
      body: o.kind === "reconnect" ? AX.oppReconnectBody : { t: AX.oppStalledBody, p: { days: o.averageDays ?? 30 } },
      sections: (x.oppPeople[o.kind] ?? []).length ? [{ title: AX.callOrder, rows: (x.oppPeople[o.kind] ?? []).map((r) => ({ person: analysisPerson(r, nowMs, language), action: "draft" as const })) }] : [],
      basis: o.kind === "reconnect" ? AX.oppReconnectWhy : AX.oppStalledWhy,
    } satisfies NsAnalysisOppCard)),
  ];

  const trends: NsAnalysisTrend[] = (view.insights ?? []).map((ins): NsAnalysisTrend => {
    const industry = ins.industryId ? industryName(ins.industryId, language) : "";
    if (ins.kind === "met_path") {
      return { kind: "met", title: AX.metTitle, text: { t: AX.metText, p: { industry, n: ins.sample ?? 0, referral: ins.referralRate ?? 0, event: ins.eventRate ?? 0 } },
        rows: [{ label: AX.metViaReferral, pct: ins.referralRate ?? 0, on: true }, { label: AX.metViaEvent, pct: ins.eventRate ?? 0, on: false }],
        basis: { t: AX.metWhy, p: { n: ins.sample ?? 0 } }, action: { label: AX.metSee, href: analysisListHref("met", "referral") } };
    }
    const months = ins.months ?? [];
    return { kind: "growth", title: { t: AX.growthTitle, p: { industry, n: ins.added ?? 0 } }, text: ins.planNeedTitle ? { t: AX.growthPlan, p: { title: ins.planNeedTitle } } : null,
      months: months.map((m) => m.added), axis: [months[0] ? monthLabel(months[0].month, at, language) : "", months.at(-1) ? monthLabel(months.at(-1)!.month, at, language) : ""],
      basis: { t: AX.growthWhy, p: { industry } } };
  });

  const ins = x.insight;
  const dor = x.dormant;
  return {
    state: "open",
    sub: lock.reference ? (date ? { t: AX.subUpdated, p: { date } } : { t: AX.subTotal, p: { n: lock.total } }) : date ? { t: AX.subTotalUpdated, p: { n: lock.total, date } } : { t: AX.subTotal, p: { n: lock.total } },
    ctx: lock.reference ? null : ctx, hasPlan: Boolean(s?.hasPlan), locked: null,
    reference: lock.reference ? { say, total: lock.total } : null,
    ai, tiers,
    industry: { bars: industryBars, hint: lock.reference ? AX.tapForList : s?.hasPlan && anyPlanBar ? AX.hintPlan : AX.rowForList, max: Math.max(1, ...industryBars.map((b) => b.n)), total: s?.industries.total ?? 0, mode: s?.hasPlan && anyPlanBar ? "plan" : "pct" },
    seniority: s ? dim("seniority", s.seniority.buckets) : null,
    met: s ? dim("met", s.mets.buckets) : null,
    sample: lock.reference ? (x.sample ?? []).map((r) => ({ initial: initials(r.name), name: r.name, org: [r.organization, r.role].filter(Boolean).join(" · ") })) : null,
    needs: !lock.reference && s?.hasPlan && needs.length ? { rows: needs.map((n) => ({ title: n.title, step: null, have: n.linkedCount, want: n.targetCount })), planHref: "/app/tasks?tab=plan", findHref: null } : null,
    seek: null,
    observations: lock.reference ? [] : blocks.filter((b) => b.kind === "insight").map((b) => ({ text: b.text, basis: evidenceOf(b.evidence.contactIds).map((e) => e.label).join(nsText(AX.nameSep, language)) })),
    opp: {
      cards, todos: blocks.filter((b) => b.kind === "plan").map((b) => ({ text: b.text, sub: null })),
      dormant: dor && dor.total > 0 ? { total: dor.total, people: dor.items.map((c) => dormantPerson(c, nowMs)), mobilePeople: dor.mobile.map((c) => dormantPerson(c, nowMs)), paging: paging(dor.page, DORMANT_PAGE, dor.items.length, dor.total), href: null } : null,
    },
    insight: {
      list: ins && s?.hasPlan ? { total: ins.total, people: ins.items.map((c) => insightPerson(c, language)), mobilePeople: ins.mobile.map((c) => insightPerson(c, language)), paging: paging(ins.page, INSIGHT_PAGE, ins.items.length, ins.total), sortLabel: x.insightSort === "added" ? AX.sortAdded : AX.sortRecent } : null,
      trends,
    },
  };
}

