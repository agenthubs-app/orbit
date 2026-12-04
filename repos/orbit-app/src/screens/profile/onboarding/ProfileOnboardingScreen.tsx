/**
 * New-user onboarding, earlier style. The state, saving and AI calls are in use-onboarding-flow.ts (shared with the new-style
 * page src/ns/pages/onboarding); this file only draws them. /profile/onboarding now opens the new-style page, which still hands
 * the legacy-repair mode (migrated accounts filling in what is missing — not drawn in the new-style boards) to this view.
 */
import { Keyboard, View } from "react-native";

import { BottomSheet, Skeleton, UiText } from "../../../components/ui";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { GOAL_LIMIT, INTRO_REGENERATE_LIMIT, isValidProfileBirthDate, ONBOARDING_STEPS, type OnboardingStep } from "../../../view-models/profile-onboarding";
import type { MessageKey } from "../../../i18n/messages";
import { PersonalScheduleDateTimePicker } from "../../schedule/PersonalScheduleDateTimePicker";
import { useOrbitTimeZone } from "../../../time/OrbitTimeZoneProvider";
import { KitButton, MissLine, OnboardingFrame, PickList, OnboardingProgress, OnboardingTopBar, OnceNotice, useOnboardingStyles } from "./OnboardingParts";
import { GoalsStep, IntroStep, ProfileStep, SheetRow } from "./OnboardingSteps";
import { useOnboardingFlow, type OnboardingFlow } from "./use-onboarding-flow";

const STEP_NAME: Record<OnboardingStep, MessageKey> = { profile: "onboarding.v3.step.profile", goals: "onboarding.v3.step.goals", intro: "onboarding.v3.step.intro" };

export function ProfileOnboardingScreen({ next }: { next?: string | string[] | undefined }) {
  return <LegacyOnboardingView flow={useOnboardingFlow(next)} />;
}

export function LegacyOnboardingView({ flow }: { flow: OnboardingFlow }) {
  const { styles } = useOnboardingStyles();
  const { t } = useOrbitLocale();
  const { timeZone } = useOrbitTimeZone();
  const {
    view, repair, basic, setBasic, match, setMatch, goals, focus, setFocus, offer, seek, topics, bio, setBio, fillRevision, marks, scan, introStatus, introLimitParams,
    tone, editing, setEditing, regenerations, message, attempted, saving, signOutError, picker, setPicker, dateOpen, setDateOpen, today, shown, errors, bioCount, fieldError,
    summaryOf, load, onNext, go, logOut, scanWith, onTone, onGoal, onGroup, onText, onRegenerate, seekSuggestions, scrollRef, inputs, bioInput, onFieldLayout, index, noticeText,
    label, birthLabel, pickerOptions, pick, pickerTitle,
  } = flow;
  if (view === "loading") {
    return <OnboardingFrame footer={null}><View accessibilityLabel={t("onboarding.v3.loading")} accessible style={{ marginTop: 60 }}><Skeleton lines={3} /></View></OnboardingFrame>;
  }
  if (view === "loadError") {
    return (
      <OnboardingFrame footer={<KitButton block label={t("onboarding.v3.retry")} onPress={() => void load()} size="xl" variant="primary" />}>
        <OnboardingTopBar onLogout={() => void logOut()} />
        <View style={{ marginTop: 160 }}><MissLine text={signOutError ?? t("onboarding.v3.loadFailed")} /></View>
      </OnboardingFrame>
    );
  }
  const footer = (
    <>
      {shown.length && attempted ? <MissLine text={summaryOf(shown)} /> : noticeText ? <MissLine text={noticeText} /> : null}
      <KitButton block disabled={Boolean(repair) && saving} label={label} onPress={() => void onNext(view)} size="xl" testID="onboarding-next" variant="primary"
        trailing={view === "goals" && goals.length && !saving ? t("onboarding.v3.nextGoals", { count: goals.length, limit: GOAL_LIMIT }) : undefined} />
    </>
  );

  return (
    <>
      <OnboardingFrame footer={footer} scrollRef={scrollRef}>
        <OnboardingTopBar onBack={index ? () => go(ONBOARDING_STEPS[index - 1]!) : undefined} onLogout={() => void logOut()} {...(repair ? { title: t("onboarding.v3.repairBar") } : {})} />
        {repair ? null : <>
        <OnboardingProgress eta={t("onboarding.v3.eta")} index={index} label={t("onboarding.v3.step", { step: index + 1, total: ONBOARDING_STEPS.length, name: t(STEP_NAME[view]) })} total={ONBOARDING_STEPS.length} />
        <OnceNotice scan={view === "profile"} />
        </>}
        {view === "profile" ? (
          // UR-R12：补资料保存中，栏位变淡、不可改。
          <View style={repair && saving ? styles.dim : undefined}><ProfileStep basic={basic} birthLabel={birthLabel} disabled={saving} errors={errors} inputs={inputs} marks={marks} onBirth={() => { Keyboard.dismiss(); setDateOpen(true); }} onClearBirth={() => setBasic(current => ({ ...current, birthDate: "" }))} onFieldLayout={onFieldLayout} match={match} onMatch={setMatch}
            onPick={key => { Keyboard.dismiss(); setPicker(key); }} onScan={source => void scanWith(source)} repair={repair} onText={onText} scan={scan} /></View>
        ) : view === "goals" ? (
          <GoalsStep disabled={saving} error={errors.has("goals")} focus={focus} goals={goals} marks={marks} offer={offer} onFocus={setFocus} onGoal={onGoal}
            onGoalsLayout={event => onFieldLayout("goals", event)} onGroup={onGroup} revision={fillRevision} seek={seek} seekSuggestions={goals.length ? seekSuggestions : []} topics={topics} />
        ) : (
          <IntroStep bio={bio} bioCount={bioCount} disabled={saving} editing={editing} error={errors.has("intro") ? fieldError("intro") : null} goals={goals.length} input={bioInput} message={message} offer={offer.length} onBio={setBio} onCardLayout={event => onFieldLayout("intro", event)}
            onEdit={() => setEditing(open => !open)} onRegenerate={onRegenerate} onTone={onTone} regenerationsLeft={INTRO_REGENERATE_LIMIT - regenerations} limitParams={introLimitParams} status={introStatus} tone={tone} topics={topics.length} />
        )}
      </OnboardingFrame>
      {repair && picker !== "seniority" ? (
        // UR-R11：迁移账号补资料的行业面板：标题旁写件数，露半行 + 渐隐，一看就知道能滚。
        <BottomSheet accessibilityLabel={t(picker === "secondary" ? "onboarding.v3.pickDetail" : "onboarding.v3.pickIndustry")} onClose={() => setPicker(null)} scrollEnabled={false} visible={picker !== null}>
          <PickList count={pickerOptions.length} onClose={() => setPicker(null)} onPick={pick} options={pickerOptions} selected={(picker === "primary" ? basic.primaryIndustryId : basic.secondaryIndustryId) ?? ""} title={t(picker === "secondary" ? "onboarding.v3.pickDetail" : "onboarding.v3.pickIndustry")} />
        </BottomSheet>
      ) : (
        <BottomSheet accessibilityLabel={pickerTitle} header={<UiText accessibilityRole="header" style={styles.sheetTitle}>{pickerTitle}</UiText>} onClose={() => setPicker(null)} visible={picker !== null}>
          {pickerOptions.map(option => <SheetRow key={option.id} label={option.label} on={option.id === (picker === "primary" ? basic.primaryIndustryId : picker === "seniority" ? basic.seniorityLevel : basic.secondaryIndustryId)} onPress={() => pick(option.id)} />)}
        </BottomSheet>
      )}
      {dateOpen ? (
        <PersonalScheduleDateTimePicker kind="date" value={isValidProfileBirthDate(basic.birthDate, today) ? basic.birthDate : ""} zone={timeZone} disabled={saving} yearJump max={today} title={t("onboarding.v3.birthDate")}
          initialMonth={`${Number(today.slice(0, 4)) - 30}-01`} onCancel={() => setDateOpen(false)} onConfirm={value => { setDateOpen(false); setBasic(current => ({ ...current, birthDate: value })); }} />
      ) : null}
    </>
  );
}
