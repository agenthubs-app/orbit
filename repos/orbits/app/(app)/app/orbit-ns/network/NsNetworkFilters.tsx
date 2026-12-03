"use client";

// 人脈 · 絞り込み。DOM 照抄设计稿：
//   电脑 Popover = network-detail-new-style.html「絞り込み · Popover」（C1：.pop.nw2-at-flt，贴按钮下方、右缘对齐）
//   手机底部面板 = network-mobile.html 画板 4（.mw-ovl + .mw-sheet）
// 组只放现有接口能筛的（§11 D6 起不放「地域」；手机稿「要点」组没有对应的筛选参数，暂不放——待用户确认）。
import "../kit/ns-ext-network.css";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";

import type { ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import { useOrbitLanguage } from "../../orbit-language-context";
import { DENSITY_OPTIONS, MET_OPTIONS, STAGE_OPTIONS, TOP_INDUSTRIES, industryOptionLabel, toggle, topFacetOptions } from "../../orbit-2026/network/network-model";
import { useNetworkT } from "../../orbit-2026/network/ContactDrawer";
import { I, type NsTextFn } from "../ns-ui";
import { NsCountSkeleton } from "../ns-count-skeleton";
import { NS_EMPTY_FILTERS, nsNetworkMatchCount, type NsNetworkFilters, type NsNetworkTab } from "./network-live";

const STAGE_KEY = { active: "stageActive", nurture: "stageNurture" } as const;
const MET_KEY = { event: "metEvent", referral: "metReferral", visit: "metVisit", other: "metOther" } as const;
const DENSITY_KEY = { 1: "density1", 2: "density2", 3: "density3" } as const;
const TIERS = [["core", { ja: "コア", zh: "核心", en: "Core" }], ["active", { ja: "やりとりあり", zh: "有往来", en: "Active" }], ["new", { ja: "新しい", zh: "新认识", en: "New" }], ["dormant", { ja: "休眠中", zh: "休眠", en: "Dormant" }]] as const;

/** 草稿条件 + 实时「該当 N 人」（演示数据时不读接口）。 */
function useDraft(applied: NsNetworkFilters, input: { open: boolean; query: string; tab: NsNetworkTab; summary: ContactCardSummaryDTO | null; live: boolean }) {
  const [draft, setDraft] = useState(applied);
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => { if (input.open) setDraft(applied); }, [input.open, applied]);
  useEffect(() => {
    if (!input.open || !input.live) return;
    let alive = true;
    const timer = setTimeout(() => { void nsNetworkMatchCount({ query: input.query, tab: input.tab, filters: draft, facets: input.summary }).then((n) => { if (alive) setCount(n); }); }, 150);
    return () => { alive = false; clearTimeout(timer); };
  }, [draft, input.open, input.live, input.query, input.tab, input.summary]);
  return { draft, setDraft, count };
}

function useOptions(summary: ContactCardSummaryDTO | null) {
  const { language } = useOrbitLanguage();
  const t = useNetworkT();
  const industries = topFacetOptions(summary?.industries, TOP_INDUSTRIES).map((o) => ({ key: o.key, n: o.count, label: industryOptionLabel(o.key, language, t("facetOther")) }));
  /** 「該当 {n} 人 / {total}」（现有文案 matchedOf），数字照设计稿包 <b class="num">。 */
  const matched = (n: number, total: number) => { const [pre, post] = t("matchedOf", { n: "\u0000", total }).split("\u0000"); return <>{pre}<b className="num">{n}</b>{post}</>; };
  return { t, industries, matched };
}

/** kit NS.place：触发控件下方 4px、右缘对齐；在页签行里时顶边对齐下面的内容卡（network-detail 稿 C1）。 */
export function usePlace(open: boolean, anchor: RefObject<HTMLElement | null>, pop: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const p = pop.current, a = anchor.current;
      if (!p || !a) return;
      const o = (p.offsetParent ?? document.body).getBoundingClientRect(), r = a.getBoundingClientRect();
      let top = r.bottom - o.top + 4;
      const next = a.closest(".ptabs")?.nextElementSibling;
      if (next) { const nt = next.getBoundingClientRect().top; if (nt - r.bottom >= 0 && nt - r.bottom <= 40) top = nt - o.top; }
      p.style.left = `${Math.round(r.right - o.left - p.offsetWidth)}px`;
      p.style.top = `${Math.round(top)}px`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, anchor, pop]);
}

export function useDismiss(open: boolean, close: () => void, inside: RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!inside.some((r) => r.current?.contains(e.target as Node))) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, close, inside]);
}

const fg = (title: string, inner: ReactNode) => <div className="nw2-fg"><span className="sect">{title}</span>{inner}</div>;
const chip = (label: ReactNode, on: boolean, onClick: () => void, key: string) => <span key={key} className={`nw2-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={onClick}>{on ? <I n="check" /> : null}{label}</span>;

export interface NsFilterPanelProps {
  open: boolean;
  onClose: () => void;
  applied: NsNetworkFilters;
  onApply: (f: NsNetworkFilters) => void;
  summary: ContactCardSummaryDTO | null;
  total: number;
  query: string;
  tab: NsNetworkTab;
  live: boolean;
  loading?: boolean;
  tr: NsTextFn;
  /** 只示例数据：「該当 N 人」（不读接口时） */
  fixtureCount?: number;
}

/** 电脑 · Popover（.pop.nw2-at-flt）。 */
export function NsFilterPopover(props: NsFilterPanelProps & { anchor: RefObject<HTMLElement | null> }) {
  const { open, onClose, applied, onApply, summary, total, anchor, tr } = props;
  const pop = useRef<HTMLDivElement>(null);
  const { draft, setDraft, count } = useDraft(applied, props);
  const { t, industries, matched } = useOptions(summary);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  const n = props.live ? count ?? total : props.fixtureCount ?? total;
  const set = (patch: Partial<NsNetworkFilters>) => setDraft({ ...draft, ...patch });
  return (
    <div className="pop nw2-at-flt ns-x-network" ref={pop} role="dialog" aria-label={t("filterTitle")}>
      <div className="nw2-fb">
        {fg(t("groupStage"), <div className="nw2-chips">{STAGE_OPTIONS.map((k) => chip(t(STAGE_KEY[k]), draft.statuses.includes(k), () => set({ statuses: toggle(draft.statuses, k) }), k))}</div>)}
        {industries.length ? fg(t("groupIndustry"), <div className="nw2-cbl">{industries.map((o) => { const on = draft.industries.includes(o.key); return <div key={o.key} className={`opt cb${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={() => set({ industries: toggle(draft.industries, o.key) })}><i>{on ? <I n="check" /> : null}</i>{o.label}<em><NsCountSkeleton loading={Boolean(props.loading)} sample="00">{o.n}</NsCountSkeleton></em></div>; })}</div>) : null}
        {fg(t("groupMet"), <div className="nw2-chips">{MET_OPTIONS.map((k) => chip(t(MET_KEY[k]), draft.mets.includes(k), () => set({ mets: toggle(draft.mets, k) }), k))}</div>)}
        {fg(t("groupDensity"), <div className="nw2-chips">{DENSITY_OPTIONS.map((k) => chip(`${"●".repeat(Number(k))}${"○".repeat(3 - Number(k))} ${t(DENSITY_KEY[k])}`, draft.densities.includes(k), () => set({ densities: toggle(draft.densities, k) }), k))}</div>)}
        <span className="nw2-s">{t("filterHint")}</span>
      </div>
      <div className="nw2-ff"><span className="nw2-s">{matched(n, total)}</span><span className="sp" /><span className="btn3" role="button" tabIndex={0} onClick={() => setDraft({ ...NS_EMPTY_FILTERS, chips: draft.chips })}>{t("filterClear")}</span><span className="btn3 p" role="button" tabIndex={0} onClick={() => { onApply(draft); onClose(); }}>{t("showPeople", { n })}</span></div>
    </div>
  );
}

/** 手机 · 底部面板（.mw-ovl + .mw-sheet）。第一组「表示」= 电脑版页签（单选，带人数）。 */
export function NsFilterSheet(props: NsFilterPanelProps & { tabs: { all: number; goal: number | undefined; follow: number }; onTab: (tab: NsNetworkTab) => void }) {
  const { open, onClose, applied, onApply, summary, total, tr, tabs } = props;
  const [tab, setTab] = useState(props.tab);
  useEffect(() => { if (open) setTab(props.tab); }, [open, props.tab]);
  const { draft, setDraft, count } = useDraft(applied, { ...props, tab });
  const { t, industries, matched } = useOptions(summary);
  if (!open) return null;
  const n = props.live ? count ?? total : props.fixtureCount ?? total;
  const set = (patch: Partial<NsNetworkFilters>) => setDraft({ ...draft, ...patch });
  const mchip = (label: string, on: boolean, onClick: () => void, key: string, num?: number) => <span key={key} className={`mw-chip${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={onClick}>{label}{num !== undefined ? <em><NsCountSkeleton loading={Boolean(props.loading)} sample="00">{num}</NsCountSkeleton></em> : null}</span>;
  const group = (label: string, chips: ReactNode) => <div className="fld"><label>{label}</label><div className="mw-choice">{chips}</div></div>;
  return (
    <>
      <div className="mw-ovl" onClick={onClose} />
      <div className="mw-sheet" role="dialog" aria-label={t("filterTitle")}>
        <span className="gr" />
        <div className="sh"><div className="t"><b>{t("filterTitle")}</b><span>{t("filterHint")}</span></div><span className="sp" /><span className="ib3 xs" role="button" tabIndex={0} aria-label="×" onClick={onClose}><I n="x" /></span></div>
        {group(tr({ ja: "表示", zh: "显示", en: "Show" }), ([["all", { ja: "すべて", zh: "全部", en: "All" }, tabs.all], ["goal", { ja: "目標に関係", zh: "与目标相关", en: "Goal-related" }, tabs.goal], ["follow", { ja: "要フォロー", zh: "需要跟进", en: "Needs follow-up" }, tabs.follow]] as const).map(([k, l, c]) => mchip(tr(l), tab === k, () => setTab(k), k, c)))}
        {group(tr({ ja: "関係", zh: "关系", en: "Relationship" }), TIERS.map(([k, l]) => mchip(tr(l), draft.tiers.includes(k), () => set({ tiers: toggle(draft.tiers, k) }), k)))}
        {industries.length ? group(t("groupIndustry"), industries.map((o) => mchip(o.label, draft.industries.includes(o.key), () => set({ industries: toggle(draft.industries, o.key) }), o.key, o.n))) : null}
        {group(t("groupMet"), MET_OPTIONS.map((k) => mchip(t(MET_KEY[k]), draft.mets.includes(k), () => set({ mets: toggle(draft.mets, k) }), k)))}
        <div className="mw-note"><span>{matched(n, total)}</span></div>
        <div className="mw-btns w" style={{ marginTop: 4 }}><span className="btnS" role="button" tabIndex={0} onClick={() => { setDraft({ ...NS_EMPTY_FILTERS, chips: draft.chips }); setTab("all"); }}>{t("filterClear")}</span><span className="btnP" role="button" tabIndex={0} onClick={() => { onApply(draft); props.onTab(tab); onClose(); }}>{t("showPeople", { n })}</span></div>
      </div>
    </>
  );
}

const CHIPS = [["meishi", "card", "chipMeishi"], ["event", "ticket", "chipEvent"], ["phone", "phone", "chipPhone"], ["linkedin", "link", null], ["manual", "pen", "chipManual"], ["self", "check", "chipSelf"]] as const;

/** 电脑 · 出どころ 下拉：.pop 菜单（global-overlays 稿的 .mi 行：图标 + 名称 + 人数，选中 = .on）。单选，すべて = 不筛。 */
export function NsSourceMenu({ open, onClose, anchor, summary, value, onChange, allLabel, loading = false }: { loading?: boolean; open: boolean; onClose: () => void; anchor: RefObject<HTMLElement | null>; summary: ContactCardSummaryDTO | null; value: string | null; onChange: (chip: string | null) => void; allLabel: string }) {
  const t = useNetworkT();
  const pop = useRef<HTMLDivElement>(null);
  usePlace(open, anchor, pop);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  const counts = summary?.sourceChips ?? {};
  const pick = (chip: string | null) => { onChange(chip); onClose(); };
  return (
    <div className="pop" ref={pop} role="menu" style={{ width: 232 }}>
      <div className={`mi${value === null ? " on" : ""}`} role="menuitemradio" aria-checked={value === null} tabIndex={0} onClick={() => pick(null)}><I n="card" />{allLabel}<em><NsCountSkeleton loading={loading} sample="00">{summary?.total ?? ""}</NsCountSkeleton></em></div>
      {CHIPS.filter(([k]) => (counts[k] ?? 0) > 0).map(([k, icon, key]) => (
        <div key={k} className={`mi${value === k ? " on" : ""}`} role="menuitemradio" aria-checked={value === k} tabIndex={0} onClick={() => pick(k)}><I n={icon} />{key ? t(key) : "LinkedIn"}<em>{counts[k]}</em></div>
      ))}
    </div>
  );
}

/** 出どころ 的显示名（下拉按钮「出どころ：…」用）。 */
export function useChipLabel(): (chip: string) => string {
  const t = useNetworkT();
  return (chip) => { const hit = CHIPS.find(([k]) => k === chip); return hit?.[2] ? t(hit[2]) : "LinkedIn"; };
}
