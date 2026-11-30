/**
 * 新用户引导的状态与读写（从 onboarding-flow.tsx 抽出，2026-11-30 NSW4-auth）：旧界面 OnboardingFlow 与新风格 NsOnboarding
 * 共用这一份——草稿自动保存、名刺识别、/api/profile PUT（含 matchFields）、缺项、目标与强み、AI 自己紹介生成 / 次数 / 失败、
 * logout 保存、next 回跳、修复模式。界面只是渲染层，行为与抽出前完全一致。
 */
"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { SessionContext } from "next-auth/react";

import type { ProfilePayload } from "../../../../../features/profile/contract";
import type { ContactHandlesContract, ProfileOnboardingProgressCommandContract, ProfileOnboardingProgressContract } from "../../../../../shared/contract/profile";
import { composeProfileOnboardingGoal, parseProfileOnboardingGoal } from "../../../../../shared/compute/profile-onboarding-goal";
import type { IndustryIdCode, SecondaryIndustryIdCode } from "../../../../../shared/contract/industries";
import { isIndustryIdCode, validateIndustrySelection } from "../../../../../shared/domain/industries";
import { regionDisplayName } from "../../../../../shared/domain/regions";
import { isSeniorityLevelValue } from "../../../../../shared/domain/seniority";
import { isValidProfileBirthDate } from "../../../../../features/profile/onboarding";
import { useOrbitLanguage } from "../../orbit-language-context";
import { signOutAndForget } from "../../orbit-sign-out";
import { visibleCharacterCount } from "../../profile/profile-save-model";
import {
  fetchAutofillInference,
  fetchOnboardingProgress,
  fetchOnboardingSetup,
  fetchProfile,
  fetchSeekSuggestions,
  generateIntroDraft,
  saveProfileFields,
  scanOwnBusinessCard,
  updateOnboardingProgress,
  type ProfileFields,
} from "./onboarding-client";
import {
  bioCounter,
  HEADLINE_LIMIT,
  INTRO_REGENERATE_LIMIT,
  ONBOARDING_STEPS,
  ONBOARDING_STEP_SCREENS,
  SEEK_OPTIONS,
  clearOnboardingDraft,
  hasDraftInput,
  missingBasics,
  missingIntro,
  onboardingStepForProgress,
  optionMatches,
  readOnboardingDraft,
  writeOnboardingDraft,
  type BasicField,
  type Copy,
  type FieldOrigin,
  type OnboardingMissing,
  type OnboardingView,
  type ProfileScreenNumber,
} from "./onboarding-model";
import { rememberOnboardingFlow } from "./OnboardingGuide";
import { MISSING_TARGETS, type BasicDraft, type IntroStatus, type IntroTone, type T } from "./onboarding-steps";
import { ONBOARDING_COPY } from "../copy/onboarding";
import { EMPTY_MATCH_DRAFT, editMatch, inferredOf, matchDraftOf, matchUpdateOf, missingMatchFields, type MatchDraft, type MatchInferred } from "../profile-match/match-fields-model";
import { fetchMatchFieldsInference } from "../profile-match/match-fields-client";
import { PROFILE_CONTACT_METHODS, profileContactMethods, profileContactMethodsValid } from "../../../../../shared/compute/profile-contact-methods";
import { aiMonthlyLimitText, CARD_SCAN_LIMIT_CODE, quotaNoticeText } from "../copy/ai-monthly-limit";

export interface OnboardingFlowProps {
  actorKey: string;
  cardScanAvailable: boolean;
  next: string;
  todayIso: string;
}

const EMPTY_BASIC: BasicDraft = { birthDate: "", company: "", email: "", homeMarket: "", name: "", phone: "", primaryIndustryId: "", secondaryIndustryId: "", seniorityLevel: "", title: "" };
const SEEK_DEBOUNCE_MS = 700;

function basicFromPayload(payload: ProfilePayload): BasicDraft {
  const profile = payload.profile;
  if (!profile) return EMPTY_BASIC;
  return {
    birthDate: profile.birthDate ?? "",
    company: profile.organization ?? "",
    email: profile.handles?.email ?? "",
    lineId: profile.handles?.lineId ?? "",
    wechatId: profile.handles?.wechatId ?? "",
    homeMarket: profile.homeMarket ?? "",
    name: profile.displayName ?? "",
    phone: profile.handles?.phone ?? "",
    primaryIndustryId: isIndustryIdCode(profile.primaryIndustryId) ? profile.primaryIndustryId : "",
    secondaryIndustryId: (profile.secondaryIndustryId as SecondaryIndustryIdCode | undefined) ?? "",
    seniorityLevel: isSeniorityLevelValue(profile.seniorityLevel) ? profile.seniorityLevel : "",
    title: profile.role ?? "",
  };
}

function basicFromDraft(draft: NonNullable<NonNullable<ReturnType<typeof readOnboardingDraft>>["fields"]>["basic"]): BasicDraft | null {
  if (!draft) return null;
  return {
    ...draft,
    primaryIndustryId: isIndustryIdCode(draft.primaryIndustryId) ? draft.primaryIndustryId : "",
    secondaryIndustryId: draft.secondaryIndustryId as SecondaryIndustryIdCode | "",
    seniorityLevel: isSeniorityLevelValue(draft.seniorityLevel) ? draft.seniorityLevel : "",
  };
}

type Origins = Partial<Record<BasicField, FieldOrigin>>;

/** 引导的全部状态与动作（不画任何东西）。 */
export function useOnboardingFlow({ actorKey, next, todayIso }: Pick<OnboardingFlowProps, "actorKey" | "next" | "todayIso">) {
  const { language, t: siteText } = useOrbitLanguage();
  // 引导页可能不在会话 Provider 下：拿不到就不刷新（显示名在下次登录时读到）。
  const sessionContext = useContext(SessionContext);
  const t: T = (copy: Copy) => siteText(copy as { ja: string; zh: string; en: string });
  // Which step it is comes with the first read: until then the page draws its skeleton, never a step it may have to leave.
  const [view, setView] = useState<OnboardingView>("basics");
  const [repair, setRepair] = useState<{ birthDate: boolean; carriedName?: boolean } | null>(null);
  const persistedBasicRef = useRef<BasicDraft>(EMPTY_BASIC);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<number>(0);
  const [basic, setBasic] = useState<BasicDraft>(EMPTY_BASIC);
  const [origins, setOrigins] = useState<Origins>({});
  const [scan, setScan] = useState<{ ai: number; card: number } | null>(null);
  // 匹配资料五项（11-28）：取代「行业」「行业详细」。「推断」= 扫名片后按本人的字推出来、本人还没动过的项。
  const [match, setMatch] = useState<MatchDraft>(EMPTY_MATCH_DRAFT);
  const [matchInferred, setMatchInferred] = useState<MatchInferred>({});
  const matchRef = useRef(match);
  matchRef.current = match;
  const matchTouchedRef = useRef<Set<keyof MatchDraft>>(new Set());
  const [goalText, setGoalText] = useState("");
  const [goalChoices, setGoalChoices] = useState<string[]>([]);
  const [offer, setOffer] = useState<string[]>([]);
  const [seek, setSeek] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [offerFromAi, setOfferFromAi] = useState(false);
  const [topicsFromAi, setTopicsFromAi] = useState(false);
  const [seekAi, setSeekAi] = useState<readonly string[]>([]);
  const [bio, setBio] = useState("");
  const [headline, setHeadline] = useState("");
  const [introStatus, setIntroStatus] = useState<IntroStatus>("idle");
  const [introErrorCode, setIntroErrorCode] = useState<"INTRO_LIMIT_REACHED" | "SAMPLE_READ_ONLY" | "AI_MONTHLY_LIMIT" | null>(null);
  const [introLimitText, setIntroLimitText] = useState<string | null>(null);
  const [introRegenerations, setIntroRegenerations] = useState(0);
  const [introTone, setIntroTone] = useState<IntroTone>("native");
  const [editingIntro, setEditingIntro] = useState(false);
  // 每个语气只生成一次：切回已生成过的语气直接复用，不再调用模型（R28 §2.11）。
  const introDrafts = useRef<Partial<Record<IntroTone, { bio: string; headline: string }>>>({});
  const [saving, setSaving] = useState(false);
  // 点过「次へ」但有缺项的那一步：标红与汇总只在这之后出现，补齐即消失。
  const [attempted, setAttempted] = useState<OnboardingView | null>(null);
  // 「自動保存済み」只在真的存过之后出现：某屏已经服务端确认，或这次改动已写进本地草稿（读取后的第一次写入不算改动）。
  const [draftSaved, setDraftSaved] = useState(false);
  const draftBaselineRef = useRef<string | null>(null);
  const handlesRef = useRef<ContactHandlesContract>({});
  const cardHandlesRef = useRef<ContactHandlesContract>({});
  const progressRef = useRef<ProfileOnboardingProgressContract | null>(null);
  const initMutationRef = useRef<string | null>(null);
  const pendingConfirmRef = useRef<ProfileOnboardingProgressCommandContract | null>(null);
  const savedFieldsRef = useRef<string | null>(null);
  const finishMutationRef = useRef<string | null>(null);
  const introActionKeyRef = useRef<string | null>(null);
  const inferredForRef = useRef<string | null>(null);
  // 用户动过的字段：后到的 AI 结果不覆盖。
  const touchedRef = useRef({ industry: false, offer: false, seniority: false, topics: false });
  const basicRef = useRef(basic);
  basicRef.current = basic;
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const stepIndex = ONBOARDING_STEPS.indexOf(view);
  const name = basic.name.trim();
  const initial = name ? Array.from(name)[0]!.toUpperCase() : "";

  // 读取已保存资料 + 进度 + 本地草稿。草稿只补该屏还没被服务端确认的输入。
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [payload, { progress: flow, legacyRepair }] = await Promise.all([fetchProfile(), fetchOnboardingSetup()]);
        if (!active) return;
        progressRef.current = flow;
        rememberOnboardingFlow(flow);
        const done = flow?.lastConfirmedScreen ?? 0;
        setConfirmed(done);
        const profile = payload.profile;
        handlesRef.current = { ...(profile?.handles ?? {}) };
        const complete = payload.onboarding?.status === "complete";
        const savedBasic = basicFromPayload(payload);
        persistedBasicRef.current = savedBasic;
        setRepair(legacyRepair ? { birthDate: Boolean(savedBasic.birthDate && !isValidProfileBirthDate(savedBasic.birthDate, todayIso)), carriedName: Boolean(savedBasic.name.trim()) } : null);
        const draft = legacyRepair ? null : readOnboardingDraft(actorKey);
        const fields = draft?.fields;
        const draftBasic = done < 1 || !complete ? basicFromDraft(fields?.basic) : null;
        setBasic(draftBasic ?? savedBasic);
        const draftMatch = draftBasic ? fields?.match : undefined;
        setMatch(draftMatch?.draft ?? matchDraftOf(profile?.matchFields));
        setMatchInferred(draftMatch?.inferred ?? inferredOf(profile?.matchFields));
        setExpectedUpdatedAt(profile?.updatedAt ?? null);
        setOffer(done < 3 && fields?.offer ? fields.offer : [...(profile?.offering ?? [])]);
        setSeek(done < 3 && fields?.seek ? fields.seek : [...(profile?.seeking ?? [])]);
        setTopics(done < 3 && fields?.topics ? fields.topics : [...(profile?.topics ?? [])]);
        setBio(done < 4 && fields?.bio !== undefined ? fields.bio : profile?.bio ?? "");
        setHeadline(profile?.headline ?? "");
        if (draft) {
          setDraftSaved(hasDraftInput(draft));
          setGoalText(draft.goalText);
          setGoalChoices(draft.goalChoices ?? []);
          setIntroRegenerations(draft.introRegenerations);
          if (draft.scan) {
            if (draftBasic) { setOrigins(draft.scan.origins); setScan({ ai: draft.scan.ai, card: draft.scan.card }); }
            if (done < 3) { setOfferFromAi(draft.scan.offerFromAi); setTopicsFromAi(draft.scan.topicsFromAi); }
          }
        }
        if (done >= 2 || !draft?.goalText.trim()) {
          const restored = parseProfileOnboardingGoal(profile?.relationshipGoal ?? "");
          if (done >= 2 || restored.raw || !draft?.goalChoices?.length) {
            setGoalText(restored.focus);
            setGoalChoices(restored.choices);
          }
        }
        // 必填项缺了（包括走完后又被清空的老账号）：回到第一步补，不跳去会把人送回来的页面。
        if (!complete) setView("basics");
        else if (flow?.finishedAt) { window.location.assign(next); return; }
        else if (legacyRepair) setView("basics");
        else setView(flow ? onboardingStepForProgress(done) : draft?.view ?? "basics");
        setLoaded(true);
      } catch {
        if (!active) return;
        setLoadError(t(ONBOARDING_COPY.flow019));
      }
    })();
    return () => {
      active = false;
    };
    // 只在挂载时读取一次。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded || repair) return;
    const fields = { basic, offer, seek, topics, bio, match: { draft: match, inferred: matchInferred } };
    const written = writeOnboardingDraft(actorKey, {
      view, goalText, goalChoices, horizon: "", introRegenerations, fields,
      ...(scan || offerFromAi || topicsFromAi ? { scan: { ai: scan?.ai ?? 0, card: scan?.card ?? 0, offerFromAi, origins, topicsFromAi } } : {}),
    });
    const input = JSON.stringify([goalText, goalChoices, fields]);
    if (draftBaselineRef.current === null) draftBaselineRef.current = input;
    else if (written && input !== draftBaselineRef.current) setDraftSaved(true);
  }, [actorKey, goalText, goalChoices, introRegenerations, loaded, view, basic, offer, seek, topics, bio, scan, origins, offerFromAi, topicsFromAi, repair, match, matchInferred]);

  function go(nextView: OnboardingView) {
    setError("");
    setAttempted(null);
    setView(nextView);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  // ── 校验 ──
  const industryValid = Boolean(basic.primaryIndustryId && basic.secondaryIndustryId)
    && validateIndustrySelection({ primaryIndustryId: basic.primaryIndustryId, secondaryIndustryId: basic.secondaryIndustryId }).valid;
  const birthValid = !basic.birthDate || isValidProfileBirthDate(basic.birthDate, todayIso);
  const bioCount = bioCounter(bio);
  const missing: OnboardingMissing[] = view === "basics"
    ? missingBasics({ birthValid, industryValid, name: basic.name, primaryIndustryId: basic.primaryIndustryId, contacts: basic, legacyRepair: Boolean(repair), match: missingMatchFields(match) })
    : view === "goals" ? (goalChoices.length ? [] : ["goal"])
      : missingIntro({ bio, bioOver: bioCount.over, generating: introStatus === "generating", headlineOver: visibleCharacterCount(headline.trim()) > HEADLINE_LIMIT });
  // 缺项点「次へ / 保存」之后才标；补资料页的旧生日无效（如未来日期）一进来就标（UR-R5）。
  const shown = attempted === view ? missing : repair ? missing.filter(item => item === "birthDate") : [];

  function focusMissing(first: OnboardingMissing) {
    if (first === "introEmpty") setEditingIntro(true);
    if (typeof document === "undefined") return;
    requestAnimationFrame(() => {
      const target = document.getElementById(MISSING_TARGETS[first]);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus({ preventScroll: true });
    });
  }

  // ── 保存与进度 ──
  async function ensureProgress(): Promise<ProfileOnboardingProgressContract> {
    if (progressRef.current) return progressRef.current;
    initMutationRef.current ??= crypto.randomUUID();
    const flow = await updateOnboardingProgress({ action: "initialize", expectedRevision: null, mutationId: initMutationRef.current });
    progressRef.current = flow;
    return flow;
  }

  async function confirmScreen(screen: ProfileScreenNumber): Promise<void> {
    const flow = await ensureProgress();
    if (flow.lastConfirmedScreen >= screen) { pendingConfirmRef.current = null; return; }
    if (!pendingConfirmRef.current || pendingConfirmRef.current.action !== "confirm" || pendingConfirmRef.current.screen !== screen) {
      pendingConfirmRef.current = {
        action: "confirm", screen, expectedRevision: flow.revision, mutationId: crypto.randomUUID(),
        ...(screen === 1 ? { contactMethodsConfirmed: true } : {}),
      };
    }
    try {
      progressRef.current = await updateOnboardingProgress(pendingConfirmRef.current);
      pendingConfirmRef.current = null;
    } catch (caught) {
      const latest = await fetchOnboardingProgress().catch(() => null);
      if (!latest || latest.lastConfirmedScreen < screen) throw caught;
      progressRef.current = latest;
      pendingConfirmRef.current = null;
    } finally {
      setConfirmed(progressRef.current?.lastConfirmedScreen ?? 0);
      rememberOnboardingFlow(progressRef.current);
    }
  }

  function saveError(caught: unknown): string {
    const conflict = caught instanceof Error && "code" in caught && caught.code === "PROFILE_VERSION_CONFLICT";
    return conflict
      ? t({ zh: "资料已在另一处更新。请刷新并核对后再保存。", en: "Your profile changed elsewhere. Refresh and review it before saving.", ja: "別の画面でプロフィールが更新されました。再読み込みして内容を確認してください。" })
      : t(ONBOARDING_COPY.flow020);
  }

  /** 存字段（同一份内容重试时不再 PUT），再依次确认这一步对应的服务端屏。 */
  async function save(step: OnboardingView, fields: ProfileFields): Promise<boolean> {
    setSaving(true);
    setError("");
    try {
      if (!repair) await ensureProgress(); // The regular flow must exist before its first profile PUT.
      const fingerprint = JSON.stringify([step, fields]);
      if (Object.keys(fields).length && savedFieldsRef.current !== fingerprint) {
        const payload = await saveProfileFields(fields, expectedUpdatedAt);
        setExpectedUpdatedAt(payload.profile?.updatedAt ?? null);
        // 头像菜单等处的显示名来自会话：存了姓名就刷新会话里的资料姓名（auth.ts jwt 的 update）。
        const savedName = payload.profile?.displayName?.trim();
        if (savedName && "displayName" in fields) void sessionContext?.update?.({ profileName: savedName });
        handlesRef.current = { ...(payload.profile?.handles ?? {}) };
        savedFieldsRef.current = fingerprint;
      }
      if (repair) {
        finishMutationRef.current ??= crypto.randomUUID();
        const previous = progressRef.current;
        try {
          progressRef.current = await updateOnboardingProgress({ action: "finish_repair", expectedRevision: previous?.revision ?? null, mutationId: finishMutationRef.current });
        } catch (error) {
          const latest = await fetchOnboardingProgress().catch(() => null);
          if (latest) progressRef.current = latest;
          if (!latest?.finishedAt || latest.revision === previous?.revision) throw error;
        }
        rememberOnboardingFlow(progressRef.current);
      } else {
        for (const screen of ONBOARDING_STEP_SCREENS[step]) await confirmScreen(screen);
      }
      savedFieldsRef.current = null;
      return true;
    } catch (caught) {
      setError(saveError(caught));
      return false;
    } finally {
      setSaving(false);
    }
  }

  function basicsFields(): ProfileFields {
    if (repair) {
      const saved = persistedBasicRef.current;
      const industryChanged = basic.primaryIndustryId !== saved.primaryIndustryId || basic.secondaryIndustryId !== saved.secondaryIndustryId;
      return {
        ...(name !== saved.name ? { displayName: name } : {}),
        ...(industryChanged ? {
          primaryIndustryId: basic.primaryIndustryId as IndustryIdCode,
          secondaryIndustryId: basic.secondaryIndustryId as SecondaryIndustryIdCode,
        } : {}),
        ...(repair.birthDate && basic.birthDate !== saved.birthDate ? { birthDate: basic.birthDate || null } : {}),
      };
    }
    const handles: ContactHandlesContract = { ...cardHandlesRef.current, ...Object.fromEntries(Object.entries(handlesRef.current).filter(([, value]) => value)) };
    for (const method of PROFILE_CONTACT_METHODS) delete handles[method];
    Object.assign(handles, profileContactMethods(basic));
    return {
      birthDate: basic.birthDate || null,
      displayName: name,
      handles,
      // 行业不再单独问：服务端按主营细类带出（投资人、学生、其他不问行业）。保存即本人确认。
      matchFields: matchUpdateOf(match),
      organization: basic.company.trim(),
      role: basic.title.trim(),
      homeMarket: basic.homeMarket.trim(),
      seniorityLevel: basic.seniorityLevel || null,
      // 2026-11-30 字段来源：名片识别 / AI 推断、本人没改过的字段带上 card / ai；其余（本人改过或手填）由服务端记 self。
      ...fieldSourcesOf(origins),
    };
  }

  const goalsFields = (): ProfileFields => ({ offering: offer, relationshipGoal: composeProfileOnboardingGoal(goalChoices, goalText, language), seeking: seek, topics });
  const introFields = (): ProfileFields => ({ bio: bio.trim(), headline: headline.trim() });

  async function finish(): Promise<void> {
    setSaving(true);
    try {
      const flow = progressRef.current!;
      if (!flow.finishedAt) {
        finishMutationRef.current ??= crypto.randomUUID();
        progressRef.current = await updateOnboardingProgress({ action: "finish", expectedRevision: flow.revision, mutationId: finishMutationRef.current });
      }
      rememberOnboardingFlow(progressRef.current);
      clearOnboardingDraft(actorKey);
      window.location.assign(next);
    } catch {
      setError(t({ zh: "无法完成设置，请重试。", en: "Could not finish onboarding. Please retry.", ja: "設定を完了できませんでした。再試行してください。" }));
    } finally {
      setSaving(false);
    }
  }

  async function onNext() {
    if (saving || !loaded || scanning) return;
    if (missing.length) {
      setAttempted(view);
      focusMissing(missing[0]!);
      return;
    }
    setAttempted(null);
    if (view === "basics") {
      // 没扫名片（或扫完又改了公司、职位）：用这一步填的内容在后台补推断，不等它。
      if (!repair) void infer(basic);
      if (!await save("basics", basicsFields())) return;
      // 走完过的老账号只是回来补必填项。
      if (progressRef.current?.finishedAt) { clearOnboardingDraft(actorKey); window.location.assign(next); return; }
      go("goals");
      return;
    }
    if (view === "goals") {
      if (await save("goals", goalsFields())) go("intro");
      return;
    }
    if (await save("intro", introFields())) await finish();
  }

  function onBack() {
    if (stepIndex > 0) go(ONBOARDING_STEPS[stepIndex - 1]!);
  }

  /** 退出登录会清掉本机草稿：先把这一步能存的存到服务端（不推进进度），下次登录回到同一步。 */
  async function logout() {
    if (saving) return;
    setSaving(true);
    try {
      if (loaded && !repair) {
        if (view === "basics" && name) {
          const { birthDate, handles, matchFields, ...rest } = basicsFields();
          // 匹配资料要填齐才存（存了就算本人确认）。
          await saveProfileFields({ ...rest, ...(profileContactMethodsValid(basic) ? { handles } : {}), ...(birthValid ? { birthDate } : {}), ...(missingMatchFields(match).length ? {} : { matchFields }) }, expectedUpdatedAt);
        } else if (view === "goals") await saveProfileFields(goalsFields(), expectedUpdatedAt);
        else if (view === "intro" && bio.trim() && !bioCount.over) await saveProfileFields(introFields(), expectedUpdatedAt);
      }
    } catch {
      // 存不上也照样退出：人要离开这台设备。
    }
    await signOutAndForget(`/app/account/login?next=${encodeURIComponent(next)}`);
  }

  // ── 扫名片与推断 ──
  function editBasic(patch: Partial<BasicDraft>) {
    setBasic(current => ({ ...current, ...patch }));
    if ("primaryIndustryId" in patch || "secondaryIndustryId" in patch) touchedRef.current.industry = true;
    if ("seniorityLevel" in patch) touchedRef.current.seniority = true;
    setOrigins(current => {
      const kept = { ...current };
      for (const key of Object.keys(patch)) delete kept[key as BasicField];
      return kept;
    });
  }

  function editMatchFields(patch: Partial<MatchDraft>) {
    for (const key of Object.keys(patch)) matchTouchedRef.current.add(key as keyof MatchDraft);
    const next = editMatch(matchRef.current, matchInferred, patch);
    setMatch(next.draft);
    setMatchInferred(next.inferred);
  }

  /** 扫完名片：按名片上的字推断匹配资料，只填还空着、本人没动过的项（「推断」+ 依据）。 */
  async function inferMatch(from: BasicDraft): Promise<void> {
    const organization = from.company.trim();
    const role = from.title.trim();
    if (!organization && !role) return;
    const result = await fetchMatchFieldsInference({ organization, role });
    if (result.status !== "inferred") return;
    const current = matchRef.current;
    const patch: Partial<MatchDraft> = {};
    const why: MatchInferred = {};
    const take = <K extends keyof MatchDraft>(key: K, value: MatchDraft[K] | null | undefined) => {
      const empty = Array.isArray(current[key]) ? !(current[key] as unknown[]).length : !current[key];
      const has = Array.isArray(value) ? value.length > 0 : Boolean(value);
      if (!has || !empty || matchTouchedRef.current.has(key)) return;
      patch[key] = value as MatchDraft[K];
      why[key] = result.fields.evidence?.[key] ?? "";
    };
    take("identity", result.fields.identity);
    take("businessCategoryIds", result.fields.businessCategoryIds ? [...result.fields.businessCategoryIds] : null);
    take("sellsTo", result.fields.sellsTo);
    take("customerIndustryIds", result.fields.customerIndustryIds ? [...result.fields.customerIndustryIds] : null);
    take("investStages", result.fields.investStages ? [...result.fields.investStages] : null);
    if (!Object.keys(patch).length) return;
    setMatch(value => ({ ...value, ...patch }));
    setMatchInferred(value => ({ ...value, ...why }));
    setScan(value => (value ? { ...value, ai: value.ai + Object.keys(patch).length } : value));
  }

  async function infer(from: BasicDraft): Promise<void> {
    const company = from.company.trim();
    const title = from.title.trim();
    const key = `${company}\u0000${title}`;
    if ((!company && !title) || inferredForRef.current === key) return;
    inferredForRef.current = key;
    const result = await fetchAutofillInference({
      displayName: from.name.trim(), language, organization: company, role: title,
      ...(from.primaryIndustryId && from.secondaryIndustryId ? { primaryIndustryId: from.primaryIndustryId, secondaryIndustryId: from.secondaryIndustryId } : {}),
    });
    if (result.status !== "ready") return;
    const level = result.seniorityLevel;
    if (level && !touchedRef.current.seniority && !basicRef.current.seniorityLevel) {
      setBasic(current => (current.seniorityLevel ? current : { ...current, seniorityLevel: level }));
      setOrigins(current => ({ ...current, seniorityLevel: "ai" }));
      setScan(current => (current ? { ...current, ai: current.ai + 1 } : current));
    }
    if (!touchedRef.current.offer && result.offering.length) setOffer(current => { if (current.length) return current; setOfferFromAi(true); return [...result.offering]; });
    if (!touchedRef.current.topics && result.topics.length) setTopics(current => { if (current.length) return current; setTopicsFromAi(true); return [...result.topics]; });
  }

  async function scanCard(file: File | undefined) {
    if (!file || scanning) return;
    setScanning(true);
    setError("");
    try {
      const card = await scanOwnBusinessCard(file);
      const scanned = { ...card.handles, email: card.email, phone: card.phone };
      const printed = ([["name", card.name], ["company", card.company], ["title", card.title], ["homeMarket", card.region ? regionDisplayName({ city: card.region.city ?? null, countryCode: card.region.countryCode }, language) : ""], ...PROFILE_CONTACT_METHODS.map(method => [method, basicRef.current[method]?.trim() ? "" : scanned[method]] as const)] as const).filter(([, value]) => value);
      if (!printed.length) throw new Error("empty card");
      cardHandlesRef.current = card.handles.website ? { website: card.handles.website } : {};
      // 行业不再单独问（由「公司做什么」带出）：名片读到的行业不填进来。
      const filled: BasicDraft = { ...basicRef.current, ...Object.fromEntries(printed), ...(card.seniorityLevel ? { seniorityLevel: card.seniorityLevel } : {}) };
      const nextOrigins: Origins = { ...origins };
      for (const [key] of printed) nextOrigins[key] = "card";
      if (card.seniorityLevel) { nextOrigins.seniorityLevel = "ai"; touchedRef.current.seniority = false; }
      setBasic(filled);
      setOrigins(nextOrigins);
      setScan({ ai: card.seniorityLevel ? 1 : 0, card: printed.length });
      void infer(filled);
      void inferMatch(filled);
    } catch (caught) {
      // 2026-11-27 分档：这个月的扫名片张数用完了——写出张数、恢复日期和 Pro 的张数，不说「重试」。
      const limit = (caught as { code?: string; context?: unknown }).code === CARD_SCAN_LIMIT_CODE ? quotaNoticeText(language, (caught as { context?: unknown }).context) : null;
      setError(limit ?? t(ONBOARDING_COPY.flow023));
    } finally {
      setScanning(false);
    }
  }

  const chooseOffer = (update: (current: string[]) => string[]) => { touchedRef.current.offer = true; setOfferFromAi(false); setOffer(update); };
  const chooseTopics = (update: (current: string[]) => string[]) => { touchedRef.current.topics = true; setTopicsFromAi(false); setTopics(update); };

  // 选了目标之后给「求めていること」虚线候选；同一组目标只问一次，点了才加入。
  const goalKey = goalChoices.join("\u0000");
  useEffect(() => {
    if (view !== "goals" || !loaded || !goalKey) { setSeekAi([]); return; }
    let active = true;
    const timer = setTimeout(() => {
      fetchSeekSuggestions(SEEK_OPTIONS.map(option => t(option)), composeProfileOnboardingGoal(goalChoices, goalText, language), language)
        .then(labels => { if (active) setSeekAi(labels.map(label => { const option = SEEK_OPTIONS.find(item => optionMatches(item, label)); return option ? t(option) : label; })); }, () => undefined);
    }, SEEK_DEBOUNCE_MS);
    return () => { active = false; clearTimeout(timer); };
    // 只随目标选择变化；一句话的改动不重问。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, loaded, goalKey]);

  // ── AI 介绍：进入这一步且还没有介绍时自动起草；用户可「別の案」、切换语气、直接改 ──
  // kind: auto = 进入本步自动生成；retry = 失败后重试；这两种不计次。regenerate = 新草稿（別の案 / 第一次切到 English），成功才计次，上限 2 次。
  async function generateIntro(kind: "auto" | "retry" | "regenerate", tone: IntroTone = introTone) {
    if (introStatus === "generating") return;
    if (kind === "regenerate" && introRegenerations >= INTRO_REGENERATE_LIMIT) return;
    const previous = { bio, headline, status: introStatus, tone: introTone };
    setIntroStatus("generating");
    setIntroErrorCode(null);
    setIntroTone(tone);
    try {
      if (kind === "regenerate" || (kind === "retry" && !introActionKeyRef.current)) introActionKeyRef.current = crypto.randomUUID();
      introActionKeyRef.current ??= `web:onboarding:intro:first:${actorKey}:${expectedUpdatedAt ?? "new"}`;
      const draft = await generateIntroDraft(tone === "en" ? "en" : language, introActionKeyRef.current);
      introActionKeyRef.current = null;
      introDrafts.current[tone] = draft;
      setHeadline(draft.headline);
      setBio(draft.bio);
      setIntroStatus("ready");
      setEditingIntro(false);
      if (kind === "regenerate") setIntroRegenerations(count => count + 1);
    } catch (caught) {
      if (caught instanceof Error && "code" in caught && caught.code) introActionKeyRef.current = null;
      const code = caught instanceof Error && "code" in caught ? caught.code : null;
      if (kind === "regenerate" && (previous.bio.trim() || previous.headline.trim())) {
        // 新草稿失败：保留上一版，不扣次数。
        setIntroStatus(previous.status === "error" ? "ready" : previous.status);
        setIntroTone(previous.tone);
        setError(code === "AI_MONTHLY_LIMIT" ? aiMonthlyLimitText(language, (caught as { context?: unknown }).context) : t(ONBOARDING_COPY.flow021));
        return;
      }
      setIntroStatus("error");
      setIntroErrorCode(code === "INTRO_LIMIT_REACHED" || code === "SAMPLE_READ_ONLY" || code === "AI_MONTHLY_LIMIT" ? code : null);
      setIntroLimitText(code === "AI_MONTHLY_LIMIT" ? aiMonthlyLimitText(language, (caught as { context?: unknown }).context) : null);
    }
  }

  function switchTone(tone: IntroTone) {
    if (tone === introTone || introStatus === "generating") return;
    introDrafts.current[introTone] = { bio, headline };
    const cached = introDrafts.current[tone];
    if (cached) {
      setIntroTone(tone);
      setBio(cached.bio);
      setHeadline(cached.headline);
      return;
    }
    void generateIntro("regenerate", tone);
  }

  useEffect(() => {
    if (view === "intro" && loaded && introStatus === "idle" && !bio.trim() && !headline.trim()) {
      void generateIntro("auto");
    }
    // generateIntro 只依赖当前状态；按进入步骤触发。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, loaded]);

  return {
    language, t, sessionContext,
    view, repair, loaded, loadError, confirmed, expectedUpdatedAt,
    basic, origins, scan, match, matchInferred,
    goalText, setGoalText, goalChoices, setGoalChoices,
    offer, seek, setSeek, topics, offerFromAi, topicsFromAi, seekAi,
    bio, setBio, headline, introStatus, introErrorCode, introLimitText, introRegenerations, introTone, editingIntro, setEditingIntro,
    saving, attempted, draftSaved, error, scanning, qrOpen, setQrOpen, fileRef, cameraRef,
    stepIndex, name, initial, birthValid, bioCount, missing, shown,
    onNext, onBack, logout, editBasic, editMatchFields, scanCard, chooseOffer, chooseTopics, generateIntro, switchTone,
  };
}

export type OnboardingFlowState = ReturnType<typeof useOnboardingFlow>;

const ORIGIN_SOURCE_KEYS = { name: "displayName", company: "organization", title: "role", email: "email", phone: "phone", lineId: "lineId", wechatId: "wechatId" } as const;

/** 引导的 origins（name / company / title / 联系方式 → card | ai）换成 PUT 的 fieldSources；没有就不带。 */
export function fieldSourcesOf(origins: Origins): Pick<ProfileFields, "fieldSources"> {
  const out: NonNullable<ProfileFields["fieldSources"]> = {};
  for (const [field, key] of Object.entries(ORIGIN_SOURCE_KEYS) as [keyof typeof ORIGIN_SOURCE_KEYS, (typeof ORIGIN_SOURCE_KEYS)[keyof typeof ORIGIN_SOURCE_KEYS]][]) {
    const origin = origins[field];
    if (origin) out[key] = origin;
  }
  return Object.keys(out).length ? { fieldSources: out } : {};
}
