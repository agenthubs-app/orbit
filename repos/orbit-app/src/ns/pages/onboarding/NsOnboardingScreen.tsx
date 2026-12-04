// 新用户引导 · 新风格真实页（/profile/onboarding）。状态、保存、AI 起草都在 use-onboarding-flow（与旧界面同一份，行为不变）；
// 这里只把它换算成 ObVm（obLiveVm）交给 NsOnboardingView，并画选择面板（役職層 / 生年月日 / 立場 / 会社の事業 / 業界 / 追加）。
// 迁移账号补资料（repair）不在新风格画板里，仍交给旧界面 LegacyOnboardingView。
import { useRef, useState } from "react";
import { Keyboard, View } from "react-native";

import { PROFILE_ONBOARDING_GOALS } from "../../../api/compute/profile-onboarding-goal";
import type { ProfileIdentityCode } from "../../../api/contract/profile";
import { useEmailVerification } from "../../../email-verification/EmailVerificationContext";
import type { MessageKey } from "../../../i18n/messages";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { PersonalScheduleDateTimePicker } from "../../../screens/schedule/PersonalScheduleDateTimePicker";
import { BusinessCategorySheet, IndustryMultiSheet } from "../../../screens/profile/match/MatchFieldsGroup";
import { LegacyOnboardingView } from "../../../screens/profile/onboarding/ProfileOnboardingScreen";
import { useOnboardingFlow } from "../../../screens/profile/onboarding/use-onboarding-flow";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { IDENTITY_CODES, MAX_CUSTOMERS, setMatchField } from "../../../view-models/profile-match-fields";
import { isValidProfileBirthDate, ONBOARDING_STEPS } from "../../../view-models/profile-onboarding";
import { NsSheet } from "../../controls";
import { ObInput, ObMenuRow, ObXsButton } from "../../onboarding-components";
import { NsOnboardingView, type ObActs } from "./NsOnboardingView";
import { obBannerOf, obLiveVm } from "./ns-onboarding-model";
import { obCopy } from "./onboarding-copy";

type Sheet = "identity" | "business" | "industries" | { add: "offer" | "seek" | "topics" } | null;

export function NsOnboardingScreen({ next }: { next?: string | string[] | undefined }) {
  const flow = useOnboardingFlow(next);
  const { language, t } = useOrbitLocale();
  const { timeZone } = useOrbitTimeZone();
  const email = useEmailVerification();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [draftTag, setDraftTag] = useState("");
  const [contactMore, setContactMore] = useState(false);
  // 「おかえりなさい」：第一次读到资料时停在第 n 步（n > 0 = 之前已做完 n 步），离开那一步就不再显示。
  const resume = useRef<{ view: string; n: number } | null>(null);
  if (!resume.current && flow.view !== "loading" && flow.view !== "loadError") resume.current = { view: flow.view, n: flow.index };
  if (flow.repair) return <LegacyOnboardingView flow={flow} />;

  const c = (key: Parameters<typeof obCopy>[1], params?: Record<string, string | number>) => obCopy(language, key, params);
  const vm = obLiveVm(flow, {
    language, t, seed: null, banner: obBannerOf(language, email), contactMore,
    resume: resume.current && resume.current.view === flow.view && resume.current.n > 0 ? resume.current.n : null,
  });
  const match = flow.match;
  const setMatch = <K extends Parameters<typeof setMatchField>[1]>(field: K, value: Parameters<typeof setMatchField<K>>[2]) => { if (match) flow.setMatch(setMatchField(match, field, value)); };
  const groupValues = (group: "offer" | "seek" | "topics") => (group === "offer" ? flow.offer : group === "seek" ? flow.seek : flow.topics);
  const toggleTag = (group: "offer" | "seek" | "topics", value: string) => {
    const values = groupValues(group);
    flow.onGroup(group, values.includes(value) ? values.filter((v) => v !== value) : [...values, value]);
  };
  const acts: ObActs = {
    next: () => { Keyboard.dismiss(); if (flow.view !== "loading" && flow.view !== "loadError") void flow.onNext(flow.view); },
    back: () => { if (flow.index) flow.go(ONBOARDING_STEPS[flow.index - 1]!); },
    logout: () => void flow.logOut(),
    retryLoad: () => void flow.load(),
    text: (key, value) => flow.onText(key, value),
    seniority: () => { Keyboard.dismiss(); flow.setPicker("seniority"); },
    birth: () => { Keyboard.dismiss(); flow.setDateOpen(true); },
    scan: (source) => void flow.scanWith(source),
    identity: () => { Keyboard.dismiss(); setSheet("identity"); },
    sellsTo: (key) => setMatch("sellsTo", key as never),
    business: () => { Keyboard.dismiss(); setSheet("business"); },
    removeBusiness: (id) => { if (match) setMatch("businessCategoryIds", match.businessCategoryIds.filter((v) => v !== id)); },
    industries: () => { Keyboard.dismiss(); setSheet("industries"); },
    addIndustry: (id) => { if (match && !match.customerIndustryIds.includes(id) && match.customerIndustryIds.length < MAX_CUSTOMERS) setMatch("customerIndustryIds", [...match.customerIndustryIds, id]); },
    removeIndustry: (id) => { if (match) setMatch("customerIndustryIds", match.customerIndustryIds.filter((v) => v !== id)); },
    stage: (key) => { if (match) setMatch("investStages", (match.investStages.includes(key as never) ? match.investStages.filter((v) => v !== key) : [...match.investStages, key]) as never); },
    contactMore: () => setContactMore((open) => !open),
    goal: (g) => {
      const option = PROFILE_ONBOARDING_GOALS.find((o) => o.id === g.id);
      const selected = option ? flow.goals.find((v) => v === option.zh || v === option.en || v === option.ja) : undefined;
      flow.onGoal(g.value, selected);
    },
    goalLine: (value) => flow.setFocus(value),
    tag: toggleTag,
    addTag: (group) => { setDraftTag(""); setSheet({ add: group }); },
    bio: (value) => flow.setBio(value),
    edit: () => flow.setEditing((open) => !open),
    regenerate: () => flow.onRegenerate(),
    tone: (tone) => flow.onTone(tone),
  };
  const closeSheet = () => setSheet(null);
  const addGroup = sheet && typeof sheet === "object" ? sheet.add : null;
  const submitTag = () => {
    const value = draftTag.trim();
    if (addGroup && value && !groupValues(addGroup).includes(value)) flow.onGroup(addGroup, [...groupValues(addGroup), value]);
    closeSheet();
  };
  const sourceText = [flow.basic.company, flow.basic.title].filter(Boolean).join(" ");

  return (
    <>
      <NsOnboardingView language={language} vm={vm} acts={acts} refs={{ name: flow.nameInput, bio: flow.bioInput, scroll: flow.scrollRef }}
        onFieldLayout={(field, y) => { (flow.fieldY.current as Record<string, number>)[field] = y; }} />
      {/* 役職層：选项来自 flow.pickerOptions（含「未設定」）。 */}
      <NsSheet visible={flow.picker === "seniority"} onClose={() => flow.setPicker(null)} title={flow.pickerTitle} closeLabel={c("close")} testID="onboarding-seniority-sheet">
        <View style={{ marginTop: -16 }}>
          {flow.pickerOptions.map((option) => <ObMenuRow key={option.id || "unset"} label={option.label} on={option.id === flow.basic.seniorityLevel} onPress={() => flow.pick(option.id)} testID={`onboarding-seniority-${option.id || "unset"}`} />)}
        </View>
      </NsSheet>
      <NsSheet visible={sheet === "identity"} onClose={closeSheet} title={c("identity")} closeLabel={c("close")} testID="onboarding-identity-sheet">
        <View style={{ marginTop: -16 }}>
          {IDENTITY_CODES.map((code) => <ObMenuRow key={code} label={t(`matchFields.id.${code}` as MessageKey)} on={match?.identity === code}
            onPress={() => { if (match?.identity !== code) setMatch("identity", code as ProfileIdentityCode); closeSheet(); }} testID={`onboarding-identity-${code}`} />)}
        </View>
      </NsSheet>
      <NsSheet visible={addGroup !== null} onClose={closeSheet} title={c("add")} closeLabel={c("close")} testID="onboarding-add-sheet"
        footer={<ObXsButton primary label={c("add")} onPress={submitTag} disabled={!draftTag.trim()} testID="onboarding-add-submit" />}>
        <ObInput value={draftTag} placeholder="" label={c("add")} onChangeText={setDraftTag} maxLength={40} testID="onboarding-add-input" />
      </NsSheet>
      {/* 会社の事業 / 業界：画板 15–23 没画选择面板，沿用现有的搜索面板（与资料编辑同一套）。 */}
      {sheet === "business" && match ? <BusinessCategorySheet visible onClose={closeSheet} selected={match.businessCategoryIds} sourceText={sourceText} onChange={(ids) => setMatch("businessCategoryIds", [...ids])} /> : null}
      {sheet === "industries" && match ? <IndustryMultiSheet visible limit={MAX_CUSTOMERS} onClose={closeSheet} selected={match.customerIndustryIds}
        title={t(match.identity === "investor" ? "matchFields.investIndustries" : "matchFields.customers")} onChange={(ids) => setMatch("customerIndustryIds", ids)} /> : null}
      {flow.dateOpen ? (
        <PersonalScheduleDateTimePicker kind="date" value={isValidProfileBirthDate(flow.basic.birthDate, flow.today) ? flow.basic.birthDate : ""} zone={timeZone} disabled={flow.saving} yearJump max={flow.today}
          title={c("birth")} initialMonth={`${Number(flow.today.slice(0, 4)) - 30}-01`} onCancel={() => flow.setDateOpen(false)}
          onConfirm={(value) => { flow.setDateOpen(false); flow.setBasic((current) => ({ ...current, birthDate: value })); }} />
      ) : null}
    </>
  );
}
