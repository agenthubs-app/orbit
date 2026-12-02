"use client";

import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import type { AccountUsageContract } from "../../../../../../shared/contract/account-usage";
import { TIER_LIMITS, type TierLimit } from "../../../../../../features/ai-quota/tiers";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { usePlanUsage, type PlanUsageLoad } from "../../../orbit-2026/account/PlanSettings";
import { PLAN_COMPARE_ROWS, PLAN_USAGE_ROWS, planLimitParts, planNumber, planUnit } from "../../../orbit-2026/account/plan-copy";
import { aiMonthlyLimitText } from "../../../orbit-2026/copy/ai-monthly-limit";
import { NsBone } from "../../ns-loading";
import { I, useNsText } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard, SettingsButton } from "../settings-parts";
import { ST_G1C as C } from "../settings-copy";
import type { NsPlanFixture } from "./plan-vm";

export function NsPlanLive() {
  const load = usePlanUsage(null);
  return <NsPlanScreen load={load} />;
}

/** settings #7–9: exact usage rings and Free / Pro table; mobile uses the design's compact rows. */
export function NsPlanScreen({ load, me, resetOn }: { load: PlanUsageLoad; me?: NsSettingsMe; resetOn?: string }) {
  const t = useNsText();
  const { language } = useOrbitLanguage();
  const router = useRouter();
  const usage: AccountUsageContract | null = load.state === "ready" ? load.usage : null;
  const fail = load.state === "failed";
  const pending = load.state === "loading";
  const hit = new Set(usage?.items.filter(v => v.used >= v.limit).map(v => v.feature) ?? []);
  const atCap = hit.size > 0;
  const dateIso = usage?.items[0]?.retryOn ?? resetOn;
  const date = dateIso && Number.isFinite(Date.parse(dateIso)) ? new Intl.DateTimeFormat(language === "ja" ? "ja-JP" : language === "zh" ? "zh-CN" : "en-US", { day: "numeric", month: "long", timeZone: "Asia/Tokyo" }).format(new Date(dateIso)) : null;
  const reset = date ? t(C.reset, { date }) : t(C.resetMonthly);
  const rows = PLAN_USAGE_ROWS.map(feature => {
    const item = usage?.items.find(v => v.feature === feature);
    const max = item?.limit ?? TIER_LIMITS.free[feature].month ?? 0;
    const out = Boolean(item && item.used >= max);
    return { feature, label: PLAN_COMPARE_ROWS.find(v => v.feature === feature)!.label, used: item?.used ?? null, max, out, pct: item ? Math.round(item.used / Math.max(1, max) * 100) : 0 };
  });
  const contact = <SettingsButton text={C.contact} icon="mail" onClick={() => router.push("/app/settings/help")} />;
  const banner = (mobile: boolean) => <>
    {atCap ? <div className={mobile ? "bnr" : "bnr warn"}><I n="flag" />{mobile ? <span>{aiMonthlyLimitText(language)}</span> : aiMonthlyLimitText(language)}</div> : null}
    {fail ? <div className={mobile ? "bnr" : "bnr bad"}><I n="flag" />{mobile ? <span>{t(C.failed)}</span> : <>{t(C.failed)}<span className="sp" /></>}<span className="btn3 xs" {...go(() => window.location.reload())}>{t(C.reload)}</span></div> : null}
  </>;
  const pendingNumber = <span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>00</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span>;
  const rings = (mobile: boolean) => <SettingsCard title={C.usage} right={<span>{reset}</span>}>
    <div className={mobile ? "mw-tiles cen" : "st4-use"}>{rows.map(r => {
      const value = r.used === null ? "—" : planNumber(r.used, language);
      const cap = t(C.cap, { n: planNumber(r.max, language), unit: planUnit(r.feature, language) });
      return mobile ? <div key={r.feature}><div className={`mw-ring${r.out ? " k" : ""}`} style={{ "--p": r.pct } as CSSProperties}><b data-ns-loading-key={`plan-use:${r.feature}`} data-ns-loading-type="number">{pending ? pendingNumber : value}</b></div><span>{t(r.label)}</span><em className={r.out ? "out" : ""}>{pending ? <NsBone w="8ch" h="1lh" r={3} /> : cap}</em></div>
        : <div className="st4-u" key={r.feature}><span className={`st4-rg ${r.used === null ? "na" : r.out ? "out" : ""}`} style={{ "--p": r.pct } as CSSProperties}><b data-ns-loading-key={`plan-use:${r.feature}`} data-ns-loading-type="number">{pending ? pendingNumber : value}</b></span><div className="kv"><span>{t(r.label)}</span><em className={r.out ? "out" : ""}>{pending ? <NsBone w="8ch" h="1lh" r={3} /> : cap}</em></div></div>;
    })}</div>
  </SettingsCard>;
  const limits = (feature: (typeof PLAN_COMPARE_ROWS)[number]["feature"], limit: TierLimit | undefined) => limit ? planLimitParts(feature, limit, language).join(" · ") : "";
  const pendingCompare = (mobile: boolean) => <SettingsCard title={C.compare} right={mobile ? <><span className="ptag plain">{t(C.proSoon)}</span>{contact}</> : contact}>
    {mobile ? PLAN_COMPARE_ROWS.map(({ feature, label }) => <div className="mw-sw" key={feature}><div className="m"><b>{t(label)}</b><span><NsBone w="24ch" h="1lh" r={3} /></span></div><span /></div>) : <table className="st2-tbl"><thead><tr><th>{t(C.item)}</th><th>Free</th><th>Pro<span className="ptag plain">{t(C.soon)}</span></th></tr></thead><tbody>{PLAN_COMPARE_ROWS.map(({ feature, label }) => <tr key={feature}><td>{t(label)}</td><td><NsBone w="12ch" h="1lh" r={3} /></td><td><NsBone w="12ch" h="1lh" r={3} /></td></tr>)}</tbody></table>}
    <p className={mobile ? "mw-p s" : "st2-note"}>{t(mobile ? C.mobileNote : C.note)}</p>
  </SettingsCard>;
  const compare = (mobile: boolean) => pending ? pendingCompare(mobile) : usage ? <SettingsCard title={C.compare} right={mobile ? <><span className="ptag plain">{t(C.proSoon)}</span>{contact}</> : contact}>
    {mobile ? PLAN_COMPARE_ROWS.map(({ feature, label }) => {
      const a = usage.tiers.free[feature], b = usage.tiers.pro[feature];
      const same = JSON.stringify(a) === JSON.stringify(b);
      return <div className="mw-sw" key={feature}><div className="m"><b>{t(label)}</b><span>{same ? t(C.common, { limit: limits(feature, a) }) : `Free ${limits(feature, a)} · Pro ${limits(feature, b)}`}</span></div><span>{hit.has(feature as AccountUsageContract["items"][number]["feature"]) ? <span className="mw-line"><span className="mw-st acc">{t(C.capShort)}</span></span> : null}</span></div>;
    }) : <table className="st2-tbl"><thead><tr><th>{t(C.item)}</th><th>Free</th><th>Pro<span className="ptag plain">{t(C.soon)}</span></th></tr></thead><tbody>{PLAN_COMPARE_ROWS.map(({ feature, label }) => {
      const a = usage.tiers.free[feature], b = usage.tiers.pro[feature];
      return <tr className={hit.has(feature as AccountUsageContract["items"][number]["feature"]) ? "hit" : ""} key={feature}><td>{t(label)}</td><td>{limits(feature, a)}</td><td>{JSON.stringify(a) === JSON.stringify(b) ? limits(feature, b) : <b>{limits(feature, b)}</b>}</td></tr>;
    })}</tbody></table>}
    <p className={mobile ? "mw-p s" : "st2-note"}>{t(mobile ? C.mobileNote : C.note)}</p>
  </SettingsCard> : null;
  const tierParts = t(C.current, { tier: "\uffff" }).split("\uffff");
  const pendingDesc = pending ? <>{tierParts[0]}<span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>Free</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span>{tierParts[1]}</> : undefined;
  return <NsSettingsPage on="plan" title={C.plan} desc={usage ? { t: C.current, p: { tier: usage.tier === "pro" ? "Pro" : "Free" } } : undefined} pendingDesc={pendingDesc} me={me}
    body={<>{banner(false)}{rings(false)}{compare(false)}</>} mobile={<>{banner(true)}{rings(true)}{compare(true)}</>} />;
}

export function NsPlanFixtureScreen({ fixture }: { fixture: NsPlanFixture }) {
  return <NsPlanScreen load={fixture.usage ? { state: "ready", usage: fixture.usage } : { state: "failed" }} me={fixture.me} resetOn={fixture.resetOn} />;
}

export function NsPlanLoading() {
  return <NsPlanScreen load={{ state: "loading" }} />;
}
