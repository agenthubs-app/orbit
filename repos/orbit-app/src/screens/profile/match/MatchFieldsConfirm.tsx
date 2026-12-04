/**
 * B · 老用户登录后确认一次匹配资料（match-fields-proposal B1–B6）。引导已完成、而服务端说 onboarding.matchFields 还
 * pending 时，从底部弹出；不能跳过（没有「以后再说」，点外面、下拉都不关）。逐项看推断和依据，点一行就地展开修改；空项填完才能确认。
 * 界面 = 新风格面板 NsMatchConfirmView（overlays-settings-mobile.html 画板 82–85）；保存逻辑不变。
 * 确认 = 看得到的项全部保存为「已确认」，以后不再出现。不调用 AI。
 */
import * as Crypto from "expo-crypto";
import { usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import type { ProfileIdentityCode, ProfileInvestStageCode, ProfileMatchFieldCode, ProfileSellsToCode } from "../../../api/contract/profile";
import { readOnboardingProfile, saveOnboardingFields } from "../../../api/profile-onboarding";
import type { ProfileDetail } from "../../../api/profile-detail-contract";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MessageKey } from "../../../i18n/messages";
import { useOnboardingGate } from "../../../onboarding/OnboardingGateProvider";
import { onboardingExemptRoute } from "../../../onboarding/onboarding-gate";
import { nsSelfAvatarFromAccount } from "../../../ns/avatar-model";
import { mcCopy, mcVm } from "../../../ns/pages/match-confirm/match-confirm-model";
import { NsMatchConfirmView, type McActs, type McPerson } from "../../../ns/pages/match-confirm/NsMatchConfirmView";
import {
  INVEST_STAGE_CODES,
  MAX_BUSINESS,
  MAX_CUSTOMERS,
  matchDraftFromProfile,
  matchFieldsUpdate,
  matchMissing,
  setMatchField,
  type MatchDraft,
} from "../../../view-models/profile-match-fields";
import { BusinessCategorySheet } from "./MatchFieldsGroup";

/** 服务端说还要确认时为 true。读不到就当不用（不拦人）。 */
export const matchFieldsPending = (detail: ProfileDetail) => detail.profile !== null && detail.onboarding?.status === "complete" && detail.onboarding.matchFields?.status === "pending";

/** 挂在根布局：引导已完成的账号，在普通页面上检查一次（回到前台再查）。 */
export function MatchFieldsConfirmHost() {
  const gate = useOnboardingGate();
  const client = useOrbitApiClient();
  const pathname = usePathname();
  const [detail, setDetail] = useState<ProfileDetail | null>(null);
  const checking = useRef(false);
  const done = useRef(false);
  const eligible = gate.status === "clear" && !onboardingExemptRoute(pathname);
  const check = useCallback(async () => {
    if (checking.current || done.current) return;
    checking.current = true;
    try {
      const result = await readOnboardingProfile(client);
      if (!result.ok) return;
      if (matchFieldsPending(result.detail)) setDetail(result.detail);
      else done.current = true;
    } finally {
      checking.current = false;
    }
  }, [client]);
  useEffect(() => { done.current = false; setDetail(null); }, [client]);
  useEffect(() => { if (eligible && !detail) void check(); }, [check, detail, eligible]);
  useEffect(() => {
    if (!eligible) return;
    const subscription = AppState.addEventListener("change", state => { if (state === "active" && !detail) void check(); });
    return () => subscription.remove();
  }, [check, detail, eligible]);
  if (!detail || !eligible) return null;
  return <MatchFieldsConfirmSheet detail={detail} onDone={() => { done.current = true; setDetail(null); }} />;
}

type Editor = ProfileMatchFieldCode | null;

export function MatchFieldsConfirmSheet({ detail, onDone }: { detail: ProfileDetail; onDone: () => void }) {
  const { t, language } = useOrbitLocale();
  const client = useOrbitApiClient();
  const [draft, setDraft] = useState<MatchDraft>(() => matchDraftFromProfile(detail.profile?.matchFields));
  const [base, setBase] = useState(detail);
  const [open, setOpen] = useState<ProfileMatchFieldCode | null>(null);
  const [query, setQuery] = useState("");
  const [focus, setFocus] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const missing = matchMissing(draft);
  const set = <K extends Exclude<keyof MatchDraft, "inferred">>(field: K, value: MatchDraft[K]) => setDraft(current => setMatchField(current, field, value));

  async function confirm() {
    if (saving) return;
    if (missing.length) { setAttempted(true); setOpen(null); return; }
    setSaving(true); setFailed(false);
    try {
      const fields = { matchFields: matchFieldsUpdate(draft) };
      let result = await saveOnboardingFields(client, fields, base, () => `ios:match-fields:${Crypto.randomUUID()}`);
      if (!result.ok && result.kind === "conflict") {
        const newer = await readOnboardingProfile(client);
        if (newer.ok) { setBase(newer.detail); result = await saveOnboardingFields(client, fields, newer.detail, () => `ios:match-fields:${Crypto.randomUUID()}`); }
      }
      if (result.ok) onDone();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  // 新风格面板（overlays-settings-mobile.html 画板 82–85）：一项点开 = 行内编辑；不能跳过（没有抓手和 ×，点背景 / 下拉不关）。
  const tr = (key: string) => t(key as MessageKey);
  const vm = mcVm(draft, { language, t: tr, open, query, attempted, failed });
  const profile = base.profile;
  const name = profile?.displayName ?? "";
  const person: McPerson = { initial: [...name.trim()][0] ?? "·", seed: null, name, sub: [profile?.organization, profile?.role].filter(Boolean).join(" · "), choice: nsSelfAvatarFromAccount(base) };
  const pickIn = (field: ProfileMatchFieldCode, id: string) => {
    if (field === "businessCategoryIds") {
      if (draft.businessCategoryIds.length < MAX_BUSINESS && !draft.businessCategoryIds.includes(id)) set("businessCategoryIds", [...draft.businessCategoryIds, id]);
    } else if (draft.customerIndustryIds.includes(id)) set("customerIndustryIds", draft.customerIndustryIds.filter(v => v !== id));
    else if (draft.customerIndustryIds.length < MAX_CUSTOMERS) set("customerIndustryIds", [...draft.customerIndustryIds, id]);
    setQuery("");
  };
  const acts: McActs = {
    toggle: field => { setOpen(current => (current === field ? null : field)); setQuery(""); setFocus(false); },
    choice: (field, id) => {
      if (field === "identity") { set("identity", id as ProfileIdentityCode); setOpen(null); }
      else if (field === "sellsTo") { set("sellsTo", id as ProfileSellsToCode); setOpen(null); }
      else set("investStages", INVEST_STAGE_CODES.filter(code => (code === id ? !draft.investStages.includes(code) : draft.investStages.includes(code))) as ProfileInvestStageCode[]);
    },
    remove: (field, id) => (field === "businessCategoryIds" ? set("businessCategoryIds", draft.businessCategoryIds.filter(v => v !== id)) : set("customerIndustryIds", draft.customerIndustryIds.filter(v => v !== id))),
    pick: pickIn,
    query: setQuery,
    focus: setFocus,
    browse: () => setBrowsing(true),
    confirm: () => void confirm(),
  };
  return (
    <>
      <NsMatchConfirmView vm={vm} person={person} acts={acts} focus={focus} saving={saving} removeLabel={label => `${mcCopy(language, "remove")}: ${label}`} />
      {/* 「業界から探す」：沿用资料编辑的按行业浏览面板（画板没画这一层）。 */}
      <BusinessCategorySheet onChange={ids => set("businessCategoryIds", ids)} onClose={() => setBrowsing(false)} selected={draft.businessCategoryIds} sourceText={[profile?.organization, profile?.role].filter(Boolean).join(" ")} visible={browsing} />
    </>
  );
}
