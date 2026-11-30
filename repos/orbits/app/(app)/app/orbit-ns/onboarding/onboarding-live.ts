// 新用户引导 · 新风格（NSW4-auth）的真实数据：useOnboardingFlow（与旧界面同一份状态与读写）→ 视图数据 ObVM + 动作 ObActs。
// 只做「状态 → 画面」的换算，不改任何规则：缺项（missingBasics / missingIntro）、匹配资料（visibleMatchFields 等）、保存与进度全在 hook 里。
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { PROFILE_ONBOARDING_GOALS } from "../../../../../shared/compute/profile-onboarding-goal";
import { SENIORITY_LEVELS, SENIORITY_LEVEL_LABELS } from "../../../../../shared/compute/seniority-group";
import { invalidProfileContactMethods } from "../../../../../shared/compute/profile-contact-methods";
import { sendVerificationMail, type EmailSendState } from "../../email-verification-state";
import { aiMonthlyLimitText } from "../../orbit-2026/copy/ai-monthly-limit";
import {
  INTRO_REGENERATE_LIMIT,
  OFFER_LIMIT,
  OFFER_OPTIONS,
  SEEK_LIMIT,
  SEEK_OPTIONS,
  TOPIC_LIMIT,
  TOPIC_OPTIONS,
  addCustomValue,
  optionMatches,
  toggleValue,
  type Copy,
  type FieldOrigin,
  type OnboardingMissing,
} from "../../orbit-2026/onboarding/onboarding-model";
import type { OnboardingFlowState } from "../../orbit-2026/onboarding/use-onboarding-flow";
import {
  PROFILE_IDENTITY_CODES,
  PROFILE_INVEST_STAGE_CODES,
  PROFILE_SELLS_TO_CODES,
  anyIndustryLabel,
  categoriesByIndustry,
  categoryLabel,
  customerCandidates,
  derivedIndustryLabel,
  identityLabel,
  otherLanguageLabel,
  searchCategories,
  searchIndustries,
  sellsToLabel,
  stageLabel,
  visibleMatchFields,
  type MatchDraft,
} from "../../orbit-2026/profile-match/match-fields-model";
import { nsText, type NsMsg, type NsText } from "../ns-text";
import { OB, OB_MISSING } from "./onboarding-copy";
import type { ObActs, ObFoot, ObPerson, ObStep1, ObStep2, ObStep3, ObTag, ObTagGroup, ObText, ObVM, ObVN } from "./onboarding-vm";

type Lang = "ja" | "zh" | "en";

/** 设计稿目标卡的图标（goals 六项与 PROFILE_ONBOARDING_GOALS 同序）。 */
export const OB_GOAL_ICONS: Record<string, string> = { funding: "wallet", customers: "building", hiring: "user", partners: "hand", awareness: "share", research: "book" };

const ORIGIN_TAG: Record<FieldOrigin, ObTag> = { card: { l: OB.fromCard, k: "plain" }, ai: { l: OB.aiGuess, k: "goal" } };
const AI_TAG: ObTag = { l: OB.aiGuess, k: "goal" };
const text3 = (c: Copy): NsText => ({ ja: c.ja ?? c.zh, zh: c.zh, en: c.en });
const join = (a: NsText, b: NsText): NsText => ({ ja: a.ja + b.ja, zh: a.zh + b.zh, en: a.en + b.en });

/** 提醒条：会话里的验证状态 → 设计稿的四种（未送 / 再送 / 已送 / 今天到上限）。已验证或不知道 → 不画。 */
export function obVnOf(state: { verified: boolean; mailed: boolean; send: EmailSendState; email: string } | null): ObVN | null {
  if (!state || state.verified) return null;
  const s = state.send;
  if (s.kind === "idle") return { kind: state.mailed ? "again" : "unsent" };
  if (s.kind === "sent") return { kind: "sent", email: state.email };
  if (s.kind === "wait") return { kind: "wait", seconds: s.seconds };
  return { kind: s.kind };
}

/** 「相手から見えるあなた」：姓名 / 会社 · 役職 / 主营带出的行业 + 所在地 / 能提供的 / 自我介绍与邮件开头的第一句。 */
function personOf(f: OnboardingFlowState, lang: Lang, seed: string | null): ObPerson {
  const bio = f.bio.trim();
  return {
    initial: f.initial,
    seed,
    name: f.name,
    sub: [f.basic.company.trim(), f.basic.title.trim()].filter(Boolean).join(" · "),
    tags: [derivedIndustryLabel(f.match.businessCategoryIds, lang), f.basic.homeMarket.trim()].filter(Boolean),
    offer: [...f.offer],
    bio,
    opening: bio.split(/(?<=[。．.!?！？])/u)[0]?.trim() ?? "",
  };
}

function step1Of(f: OnboardingFlowState, lang: Lang, x: { cardScanAvailable: boolean; todayIso: string; contactMore: boolean }): ObStep1 {
  const { basic, origins, match, matchInferred: inf } = f;
  const shown = f.shown;
  const has = (key: OnboardingMissing) => shown.includes(key);
  const tag = (key: keyof typeof origins) => (origins[key] ? ORIGIN_TAG[origins[key]!] : null);
  const field = (id: string, v: string, label: NsMsg, ph: NsMsg, key: keyof typeof origins, extra: Partial<ObText> = {}): ObText => ({ id, v, label, ph, tag: tag(key), err: null, ...extra });
  const visible = visibleMatchFields(match);
  const investor = match.identity === "investor";
  const handles = { email: basic.email, lineId: basic.lineId ?? "", phone: basic.phone, wechatId: basic.wechatId ?? "" };
  const bad = has("contact") ? invalidProfileContactMethods(handles) : [];
  const none = has("contact") && bad.length === 0;
  const seniority = basic.seniorityLevel ? SENIORITY_LEVEL_LABELS[basic.seniorityLevel][lang] : "";
  const identity = match.identity ? identityLabel(match.identity, lang) : "";
  const basisOf = (why: string | undefined): NsMsg | null => (why ? { t: OB.basis, p: { t: why } } : null);
  const missingKeys = f.view === "basics" ? f.missing : [];
  const ok = (key: OnboardingMissing) => !missingKeys.includes(key);
  const need: ObStep1["need"] = [
    { l: OB.name, ok: ok("name") },
    { l: OB.identity, ok: ok("match:identity") },
    ...(visible.includes("business") ? [{ l: OB.business, ok: ok("match:business") }] : []),
    ...(visible.includes("sellsTo") ? [{ l: OB.sellsTo, ok: ok("match:sellsTo") }] : []),
    ...(investor ? [{ l: OB.investIndustries, ok: ok("match:investIndustries") }, { l: OB.investStages, ok: ok("match:investStages") }] : []),
    { l: OB.needContact, ok: ok("contact") },
  ];
  return {
    scan: { show: x.cardScanAvailable, state: f.scanning ? "reading" : f.scan ? "done" : "idle", card: f.scan?.card ?? 0, ai: f.scan?.ai ?? 0 },
    name: field("onb-name", basic.name, OB.name, has("name") ? "" : OB.namePh, "name", { err: has("name") ? OB.nameErr : null, max: 60 }),
    company: field("onb-company", basic.company, origins.company ? OB.company : OB.companyOpt, OB.companyPh, "company", { max: 80 }),
    title: field("onb-title", basic.title, origins.title ? OB.title : OB.titleOpt, OB.titlePh, "title", { max: 80 }),
    birth: { id: "onb-birth", v: basic.birthDate, text: basic.birthDate ? basic.birthDate.split("-").join(" / ") : "", err: has("birthDate") ? OB.birthErr : null, max: x.todayIso },
    seniority: {
      id: "onb-seniority", v: basic.seniorityLevel, text: seniority || OB.select, ph: !seniority, tag: tag("seniorityLevel"),
      options: SENIORITY_LEVELS.map((level) => ({ v: level, l: SENIORITY_LEVEL_LABELS[level][lang] })),
    },
    place: field("onb-place", basic.homeMarket, origins.homeMarket ? OB.place : OB.placeOpt, OB.placePh, "homeMarket", { max: 80 }),
    identity: {
      id: "onb-mf-identity", v: match.identity, text: identity || OB.select, ph: !identity, err: has("match:identity") ? OB.errIdentity : null,
      tag: inf.identity !== undefined ? AI_TAG : null, hint: basisOf(inf.identity),
      options: PROFILE_IDENTITY_CODES.map((code) => ({ v: code, l: identityLabel(code, lang) })),
    },
    sellsTo: {
      show: visible.includes("sellsTo"), id: "onb-mf-sellsTo", err: has("match:sellsTo") ? OB.errSellsTo : null, tag: inf.sellsTo !== undefined ? AI_TAG : null,
      options: PROFILE_SELLS_TO_CODES.map((code) => ({ v: code, l: sellsToLabel(code, lang), on: match.sellsTo === code })),
    },
    business: {
      show: visible.includes("business"), id: "onb-mf-business", err: has("match:business") ? OB.errBusiness : null, tag: inf.businessCategoryIds !== undefined ? AI_TAG : null,
      items: match.businessCategoryIds.map((id) => ({ id, l: categoryLabel(id, lang) })), derived: derivedIndustryLabel(match.businessCategoryIds, lang), full: match.businessCategoryIds.length >= 2,
    },
    // 顧客の業界：设计稿在「誰に売るか」还没选时也画出来（选填）；选了「個人」才收起（保存体由 matchUpdateOf 按身份决定，不变）。
    industries: investor
      ? { show: true, kind: "invest", id: "onb-mf-investIndustries", err: has("match:investIndustries") ? OB.errInvestIndustries : null, tag: inf.customerIndustryIds !== undefined ? AI_TAG : null,
        items: match.customerIndustryIds.map((id) => ({ id, l: anyIndustryLabel(id, lang) })), cands: [], full: match.customerIndustryIds.length >= 3 }
      : { show: visible.includes("business") && match.sellsTo !== "consumer", kind: "customers", id: "onb-mf-customers", err: null, tag: inf.customerIndustryIds !== undefined ? AI_TAG : null,
        items: match.customerIndustryIds.map((id) => ({ id, l: anyIndustryLabel(id, lang) })),
        cands: customerCandidates(match.businessCategoryIds, match.customerIndustryIds).map((id) => ({ id, l: anyIndustryLabel(id, lang) })), full: match.customerIndustryIds.length >= 3 },
    stages: {
      show: visible.includes("investStages"), id: "onb-mf-investStages", err: has("match:investStages") ? OB.errInvestStages : null, tag: inf.investStages !== undefined ? AI_TAG : null,
      options: PROFILE_INVEST_STAGE_CODES.map((code) => ({ v: code, l: stageLabel(code, lang), on: match.investStages.includes(code) })),
    },
    contact: {
      line: field("onb-lineId", basic.lineId ?? "", OB.line, OB.linePh, "lineId", { err: none ? "" : null, tag: origins.lineId ? ORIGIN_TAG[origins.lineId] : { l: OB.recommended, k: "plain" }, max: 80 }),
      wechat: field("onb-wechatId", basic.wechatId ?? "", OB.wechat, OB.wechatPh, "wechatId", { err: none ? "" : null, tag: origins.wechatId ? ORIGIN_TAG[origins.wechatId] : { l: OB.recommended, k: "plain" }, max: 80 }),
      email: field("onb-email", basic.email, OB.email, OB.emailPh, "email", { err: bad.includes("email") ? OB.emailFormat : null, max: 120, type: "email" }),
      phone: field("onb-phone", basic.phone, OB.phone, OB.phonePh, "phone", { err: bad.includes("phone") ? OB.phoneFormat : null, max: 40, type: "tel" }),
      more: x.contactMore || Boolean(basic.email.trim() || basic.phone.trim()) || bad.includes("email") || bad.includes("phone"),
      none,
    },
    need,
  };
}

/** 一组标签：已选 + 剩下的选项补到设计稿的个数 + AI 候选（虚线 → 这里画成带 ✦ 的未选项）。 */
function groupOf(f: OnboardingFlowState, key: ObTagGroup["key"]): ObTagGroup {
  const cfg = key === "offer" ? { title: OB.offer, limit: OB.upTo5, max: OFFER_LIMIT, options: OFFER_OPTIONS, shown: 5, values: f.offer, ai: f.offerFromAi, cands: [] as readonly string[] }
    : key === "seek" ? { title: OB.seek, limit: OB.upTo5, max: SEEK_LIMIT, options: SEEK_OPTIONS, shown: 3, values: f.seek, ai: false, cands: f.seekAi }
      : { title: OB.topics, limit: OB.upTo8, max: TOPIC_LIMIT, options: TOPIC_OPTIONS, shown: 6, values: f.topics, ai: f.topicsFromAi, cands: [] as readonly string[] };
  const cands = cfg.cands.filter((label) => !cfg.values.includes(label));
  const off = cfg.options
    .filter((option) => !cfg.values.some((value) => optionMatches(option, value)) && !cands.some((label) => optionMatches(option, label)))
    .slice(0, Math.max(0, cfg.shown - cfg.values.length))
    .map((option) => f.t(option));
  return { key, title: cfg.title, limit: cfg.limit, ai: cfg.ai, on: [...cfg.values], off, cands, full: cfg.values.length >= cfg.max };
}

function step2Of(f: OnboardingFlowState): ObStep2 {
  const goals = PROFILE_ONBOARDING_GOALS.map((option) => {
    const selected = f.goalChoices.find((value) => value === option.zh || value === option.en || value === option.ja);
    return { id: option.id, icon: OB_GOAL_ICONS[option.id] ?? "flag", l: { ja: option.ja, zh: option.zh, en: option.en }, sub: OB.goalSubs[option.id]!, n: selected ? f.goalChoices.indexOf(selected) + 1 : 0, disabled: !selected && f.goalChoices.length >= 2 };
  });
  const lead = !(f.offerFromAi || f.topicsFromAi) ? OB.leadPick : f.goalChoices.length ? OB.leadCardGoal : OB.leadCard;
  return {
    goals,
    count: f.goalChoices.length,
    goalErr: f.shown.includes("goal") ? OB.goalErr : null,
    line: f.goalText,
    lead: join(lead, OB.leadFree),
    groups: [groupOf(f, "offer"), groupOf(f, "seek"), groupOf(f, "topics")],
  };
}

function step3Of(f: OnboardingFlowState, lang: Lang): ObStep3 {
  const status = f.introStatus;
  const mode: ObStep3["mode"] = status === "generating" || (status === "idle" && !f.bio.trim()) ? "gen" : status === "error" ? "err" : "ready";
  const code = f.introErrorCode;
  const errText: NsMsg | null = mode !== "err" ? null
    : code === "INTRO_LIMIT_REACHED" ? OB.genLimit
      : code === "SAMPLE_READ_ONLY" ? OB.genSample
        : code === "AI_MONTHLY_LIMIT" ? `${f.introLimitText ?? aiMonthlyLimitText(lang)}${nsText(OB.genMonthlyTail, lang)}`
          : OB.genFail;
  const shown = f.shown;
  const problem: NsMsg | null = shown.includes("introEmpty") ? OB.bioEmpty
    : shown.includes("introOver") ? { t: OB.bioOver, p: { limit: f.bioCount.limit } }
      : shown.includes("headlineOver") ? OB.headlineOver : null;
  return {
    mode, tone: f.introTone, bio: f.bio, count: f.bioCount.count, limit: f.bioCount.limit, over: f.bioCount.over, editing: f.editingIntro,
    errText, retry: mode === "err" && !code,
    used: { g: f.goalChoices.length || (f.goalText.trim() ? 1 : 0), o: f.offer.length, t: f.topics.length },
    regenLeft: INTRO_REGENERATE_LIMIT - f.introRegenerations,
    problem,
  };
}

function footOf(f: OnboardingFlowState, lang: Lang): ObFoot {
  const shown = f.shown;
  const attempted = shown.length > 0 && f.attempted === f.view;
  const generating = f.introStatus === "generating";
  let miss: NsMsg | null = null;
  let missN: number | null = null;
  if (attempted) {
    const handles = { email: f.basic.email, lineId: f.basic.lineId ?? "", phone: f.basic.phone, wechatId: f.basic.wechatId ?? "" };
    const format = shown.includes("contact") ? invalidProfileContactMethods(handles) : [];
    if (format.length && shown.length === 1) {
      miss = { t: OB.formatOnly, p: { what: format.map((m) => nsText(m === "phone" ? OB.fmtPhone : OB.fmtEmail, lang)).join(nsText(OB.fmtSep, lang)) } };
    } else if (shown.includes("introGenerating")) miss = OB.wait;
    else if (shown.includes("introOver")) miss = OB.overMiss;
    else if (f.view === "basics") { missN = shown.length; miss = { t: OB.missN, p: { n: shown.length } }; }
    else miss = { t: OB.missList, p: { n: shown.length, list: shown.map((key) => nsText(OB_MISSING[key] ?? OB.intro, lang)).join(lang === "en" ? ", " : "、") } };
  }
  return {
    back: f.stepIndex > 0,
    saved: shown.length === 0 && (f.confirmed > 0 || f.draftSaved),
    miss, missN,
    wait: f.view === "intro" && generating && !attempted ? OB.wait : null,
    label: f.saving ? OB.saving : f.view === "intro" ? OB.start : OB.next,
    arrow: f.view !== "intro" && !f.saving,
    busy: f.saving,
    off: f.view === "intro" && generating,
  };
}

export interface ObLiveExtras { lang: Lang; seed: string | null; vn: ObVN | null; resume: number | null; cardScanAvailable: boolean; todayIso: string; contactMore: boolean; qrText: string }

/** useOnboardingFlow 的状态 → 视图数据。 */
export function obLiveVM(f: OnboardingFlowState, x: ObLiveExtras): ObVM {
  const step = !f.loaded ? 0 : f.view === "basics" ? 1 : f.view === "goals" ? 2 : 3;
  return {
    step,
    loadError: f.loadError || null,
    vn: x.vn,
    resume: step ? x.resume : null,
    s1: step === 1 ? step1Of(f, x.lang, x) : null,
    s2: step === 2 ? step2Of(f) : null,
    s3: step === 3 ? step3Of(f, x.lang) : null,
    person: personOf(f, x.lang, x.seed),
    foot: footOf(f, x.lang),
    error: f.error || null,
    qrText: x.qrText,
  };
}

/** 画面动作 → hook（与旧界面同样的回调与规则）。 */
export function obLiveActs(f: OnboardingFlowState, lang: OrbitLanguage, setMore: () => void): ObActs {
  const L = lang as Lang;
  const groups = {
    offer: { options: OFFER_OPTIONS, limit: OFFER_LIMIT, values: f.offer, change: f.chooseOffer },
    seek: { options: SEEK_OPTIONS, limit: SEEK_LIMIT, values: f.seek, change: f.setSeek },
    topics: { options: TOPIC_OPTIONS, limit: TOPIC_LIMIT, values: f.topics, change: f.chooseTopics },
  } as const;
  return {
    next: () => void f.onNext(),
    back: f.onBack,
    logout: () => void f.logout(),
    sendMail: () => void sendVerificationMail(lang),
    text: (key, value) => f.editBasic({ [key]: value }),
    seniority: (v) => f.editBasic({ seniorityLevel: v as typeof f.basic.seniorityLevel }),
    scanFile: (file) => void f.scanCard(file),
    identity: (v) => f.editMatchFields({ identity: v as MatchDraft["identity"] }),
    sellsTo: (v) => f.editMatchFields({ sellsTo: v as MatchDraft["sellsTo"] }),
    business: (ids) => f.editMatchFields({ businessCategoryIds: ids.slice(0, 2) }),
    industries: (ids) => f.editMatchFields({ customerIndustryIds: ids.slice(0, 3) }),
    stage: (v) => {
      const code = v as MatchDraft["investStages"][number];
      const cur = f.match.investStages;
      f.editMatchFields({ investStages: cur.includes(code) ? cur.filter((item) => item !== code) : PROFILE_INVEST_STAGE_CODES.filter((item) => item === code || cur.includes(item)) });
    },
    contactMore: setMore,
    searchBusiness: (q) => searchCategories(q, L).map((hit) => {
      const other = otherLanguageLabel(hit, q, L);
      return { id: hit.category.id, l: hit.label, sub: hit.keyword ? `${hit.industry} · ${hit.keyword}` : other ? `${hit.industry} · ${other}` : hit.industry };
    }),
    browseBusiness: () => categoriesByIndustry(L).map((group) => ({ id: group.id, l: group.label, cats: group.categories.map((c) => ({ id: c.id, l: c.labels[L] })) })),
    searchIndustry: (q) => searchIndustries(q, L).map((row) => ({ id: row.id, l: row.parent ? row.label : nsText(OB.wholeIndustry, L, { t: row.label }), sub: row.parent })),
    goal: (id) => {
      const option = PROFILE_ONBOARDING_GOALS.find((item) => item.id === id);
      if (!option) return;
      const selected = f.goalChoices.find((value) => value === option.zh || value === option.en || value === option.ja);
      if (!selected && f.goalChoices.length >= 2) return;
      f.setGoalChoices(selected ? f.goalChoices.filter((value) => value !== selected) : [...f.goalChoices, f.t(option)]);
    },
    goalLine: f.setGoalText,
    tag: (key, value) => { const g = groups[key]; g.change((current) => toggleValue(current, value, g.limit)); },
    addTag: (key, raw) => {
      const g = groups[key];
      const option = g.options.find((item) => optionMatches(item, raw.trim()));
      g.change((current) => addCustomValue(current, option ? f.t(option) : raw, g.limit));
    },
    tagOptions: (key) => { const g = groups[key]; return g.options.filter((option) => !g.values.some((value) => optionMatches(option, value))).map((option) => f.t(option)); },
    bio: f.setBio,
    edit: () => f.setEditingIntro((value) => !value),
    regenerate: () => void f.generateIntro(f.introStatus === "error" ? "retry" : "regenerate"),
    tone: f.switchTone,
  };
}

export const obText3 = text3;
