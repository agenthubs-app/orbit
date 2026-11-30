"use client";

import { useSearchParams } from "next/navigation";

import { useOrbitLanguage } from "../../orbit-language-context";
import { AccountLayout } from "../../orbit-2026/account/AccountLayout";
import { planCurrentLine, PlanSettings, usePlanUsage, type PlanDesignState } from "../../orbit-2026/account/PlanSettings";
import { accountCopy } from "../../orbit-2026/copy/account";
import { pickCopy } from "../../orbit-2026/copy/types";

const DESIGN_STATES: readonly PlanDesignState[] = ["free", "freeOut", "pro"];

// 設定 › プラン (b12 W-PLAN-*, 2026-11-27). `?design=` only outside production (the pixel gate).
export default function LegacyPlanSettingsPage() {
  const { language } = useOrbitLanguage();
  const params = useSearchParams();
  const requested = process.env.NODE_ENV !== "production" ? params?.get("design") : null;
  const design = DESIGN_STATES.find((state) => state === requested) ?? null;
  const load = usePlanUsage(design);
  const line = planCurrentLine(load, language);
  return (
    <AccountLayout active="plan" title={pickCopy(accountCopy.plan, language)} {...(line ? { phoneSubtitle: line, subtitle: line } : {})}>
      <PlanSettings language={language} load={load} />
    </AccountLayout>
  );
}
