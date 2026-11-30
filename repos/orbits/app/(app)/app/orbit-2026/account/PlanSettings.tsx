"use client";

/**
 * 設定 › プラン（b12 W-PLAN-1440 / -390，2026-11-27 分档；用户确认照设计稿原样实现）。
 * 数据 = GET /api/account/usage（档位、三项本月已用 / 上限 / 恢复时间、两档对照）；数字全部来自 features/ai-quota/tiers.ts。
 * 读不到时按设计稿字段表：用量行「— / 上限」不画进度条，对照表整卡不出，现在的档位不写。
 * 开发环境 `?design=free|freeOut|pro` 用设计稿示例数据（只给像素门禁；生产构建里不读）。
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { AccountUsageContract } from "../../../../../shared/contract/account-usage";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { TIER_LIMITS, type TierFeature, type TierLimit } from "../../../../../features/ai-quota/tiers";
import { fillCopy } from "../ui";
import { pickCopy } from "../copy/types";
import { Button, ProgressBar } from "../ui";
import { PLAN_COMPARE_ROWS, PLAN_USAGE_ROWS, planCopy, planLimitParts, planNumber, planUnit } from "./plan-copy";
import s from "./PlanSettings.module.css";

export type PlanDesignState = "free" | "freeOut" | "pro";

const DESIGN_USED: Record<PlanDesignState, [number, number, number]> = { free: [38, 12, 0], freeOut: [64, 30, 0], pro: [212, 48, 2] };

/** 设计稿示例（W-PLAN-*）：12月1日にリセット。 */
export function planDesignUsage(state: PlanDesignState): AccountUsageContract {
  const tier = state === "pro" ? "pro" : "free";
  return {
    items: PLAN_USAGE_ROWS.map((feature, index) => ({
      feature: feature as AccountUsageContract["items"][number]["feature"],
      limit: TIER_LIMITS[tier][feature].month ?? 0,
      period: "month",
      retryOn: "2026-11-30T15:00:00.000Z",
      unit: feature === "agent_chat" ? "round" : feature === "card_scan" ? "image" : "plan",
      upgradeLimit: tier === "free" ? TIER_LIMITS.pro[feature].month ?? null : null,
      used: DESIGN_USED[state][index]!,
    })),
    tier,
    tiers: { free: { ...TIER_LIMITS.free }, pro: { ...TIER_LIMITS.pro } },
  };
}

export type PlanUsageLoad = { state: "loading" } | { state: "ready"; usage: AccountUsageContract } | { state: "failed" };

export function usePlanUsage(design: PlanDesignState | null): PlanUsageLoad {
  const [load, setLoad] = useState<PlanUsageLoad>(() => (design ? { state: "ready", usage: planDesignUsage(design) } : { state: "loading" }));
  useEffect(() => {
    if (design) return;
    let live = true;
    void fetch("/api/account/usage", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { success?: boolean; data?: AccountUsageContract } | null;
        if (live) setLoad(response.ok && body?.success && body.data ? { state: "ready", usage: body.data } : { state: "failed" });
      })
      .catch(() => { if (live) setLoad({ state: "failed" }); });
    return () => { live = false; };
  }, [design]);
  return load;
}

const resetDate = (retryOn: string | undefined, language: OrbitLanguage) => {
  const at = retryOn ? Date.parse(retryOn) : NaN;
  return Number.isFinite(at) ? new Intl.DateTimeFormat(language === "ja" ? "ja-JP" : language === "zh" ? "zh-CN" : "en-US", { day: "numeric", month: "long", timeZone: "Asia/Tokyo" }).format(new Date(at)) : null;
};

export function planCurrentLine(load: PlanUsageLoad, language: OrbitLanguage): string | undefined {
  return load.state === "ready" ? fillCopy(pickCopy(planCopy.current, language), { tier: load.usage.tier === "pro" ? "Pro" : "Free" }) : undefined;
}

export function PlanSettings({ language, load }: { language: OrbitLanguage; load: PlanUsageLoad }) {
  const t = (key: keyof typeof planCopy) => pickCopy(planCopy[key], language);
  const router = useRouter();
  const usage = load.state === "ready" ? load.usage : null;
  const labelOf = (feature: TierFeature) => PLAN_COMPARE_ROWS.find((row) => row.feature === feature)!.label[language];
  const date = resetDate(usage?.items[0]?.retryOn, language);
  const fallbackLimits = TIER_LIMITS.free;
  const atCap = new Set(usage ? usage.items.filter((item) => item.used >= item.limit).map((item) => item.feature as TierFeature) : []);
  const free = usage?.tier !== "pro";
  const limitCell = (feature: TierFeature, limit: TierLimit | undefined) => (limit ? planLimitParts(feature, limit, language).map((part) => <span key={part} className={s.part}>{part}</span>) : null);
  return (
    <div className={s.grid} data-plan-settings={usage?.tier ?? load.state}>
      <section className={s.card} data-plan-usage="">
        <div className={s.head}><h2>{t("usageTitle")}</h2><span className={s.lbl}>{date ? fillCopy(t("resetsOn"), { date }) : t("resetsMonthly")}</span></div>
        <div className={s.usage}>
          {PLAN_USAGE_ROWS.map((feature) => {
            const item = usage?.items.find((entry) => entry.feature === feature);
            const limit = item?.limit ?? fallbackLimits[feature].month ?? 0;
            const out = Boolean(item && item.used >= item.limit);
            const unit = planUnit(feature, language);
            return (
              <div key={feature} data-plan-usage-row={feature} data-plan-out={out ? "" : undefined}>
                <div className={s.usageRow}><b>{labelOf(feature)}</b><span className={s.count}><b className={out ? s.out : undefined}>{item ? planNumber(item.used, language) : "—"}</b> / {planNumber(limit, language)}{unit ? ` ${unit}` : ""}</span></div>
                {item ? <ProgressBar value={Math.min(1, item.used / Math.max(1, item.limit))} tone={out ? "coral" : "plum"} label={labelOf(feature)} /> : null}
              </div>
            );
          })}
        </div>
      </section>
      {usage ? (
        <section className={s.card} data-plan-compare="">
          <div className={s.head}>
            <h2>{t("compareTitle")}</h2>
            {free ? <Button size="sm" variant="secondary" icon="mail" label={t("contact")} onClick={() => router.push("/app/settings/help")} data-plan-contact="" /> : null}
          </div>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead><tr><th>{t("item")}</th><th>Free</th><th>Pro{free ? <span className={s.chip}>{t("preparing")}</span> : null}</th></tr></thead>
              <tbody>
                {PLAN_COMPARE_ROWS.map(({ feature, label }) => {
                  const a = usage.tiers.free[feature] as TierLimit | undefined;
                  const b = usage.tiers.pro[feature] as TierLimit | undefined;
                  const same = JSON.stringify(a) === JSON.stringify(b);
                  return (
                    <tr key={feature} className={atCap.has(feature) ? s.hit : undefined} data-plan-compare-row={feature}>
                      <td><b>{label[language]}</b></td>
                      <td>{limitCell(feature, a)}</td>
                      <td>{same ? limitCell(feature, b) : <b>{limitCell(feature, b)}</b>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={s.note}>{t("note")}</p>
        </section>
      ) : null}
    </div>
  );
}
