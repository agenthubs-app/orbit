// 新用户引导 · 新风格（画板 15–23）的视图数据：画面只认这一份。真实数据由 obLiveVm 从 useOnboardingFlow 的状态算出（只换算，
// 规则、保存、AI 调用都在 hook 里，与旧界面同一份）；设计稿示例数据（fixtures/ns-onboarding-mobile.ts）直接给出同一形状。
// 口径照 Web（orbit-ns/onboarding/onboarding-live.ts）：缺项清单、标签来源、预览、操作条一句。
import type { OrbitLanguage } from "../../../api/contract/language";
import { PROFILE_ONBOARDING_GOALS } from "../../../api/compute/profile-onboarding-goal";
import { invalidProfileContactMethods } from "../../../api/compute/profile-contact-methods";
import { SENIORITY_LEVEL_LABELS } from "../../../api/compute/seniority-group";
import type { OrbitTranslator } from "../../../i18n/messages";
import type { MessageKey } from "../../../i18n/messages";
import type { EmailSendState } from "../../../api/email-verification";
import {
  GOAL_LIMIT, INTRO_REGENERATE_LIMIT, OFFER_LIMIT, OFFER_OPTIONS, SEEK_LIMIT, SEEK_OPTIONS, TOPIC_LIMIT, TOPIC_OPTIONS,
  isValidProfileBirthDate, optionLabel, optionMatches, type Copy, type OnboardingMissingField,
} from "../../../view-models/profile-onboarding";
import { anyIndustryLabel, categoryLabel, customerCandidates, derivedIndustryLabel, visibleMatchFields } from "../../../view-models/profile-match-fields";
import type { OnboardingFlow } from "../../../screens/profile/onboarding/use-onboarding-flow";
import type { ObFieldTag } from "../../onboarding-components";
import { obCopy, type ObCopyKey } from "./onboarding-copy";

export interface ObTextVm { value: string; placeholder: string; label: string; tag: ObFieldTag | null; error: string | null; ring: boolean }
export interface ObChipVm { id: string; label: string }
export interface ObOptionVm { key: string; label: string; on: boolean }

export interface ObStep1Vm {
  needCount: string;
  need: { label: string; ok: boolean }[];
  scan: { show: boolean; state: "idle" | "reading" | "done"; title: string; sub: string; failed: string | null };
  name: ObTextVm; company: ObTextVm; title: ObTextVm; place: ObTextVm;
  seniority: { text: string; placeholder: boolean; label: string; tag: ObFieldTag | null };
  birth: { text: string; placeholder: boolean; error: string | null };
  identity: { text: string; placeholder: boolean; tag: ObFieldTag | null; hint: string | null; error: string | null };
  sellsTo: { show: boolean; options: ObOptionVm[]; error: string | null; tag: ObFieldTag | null };
  business: { show: boolean; items: ObChipVm[]; error: string | null; tag: ObFieldTag | null; hint: string | null; full: boolean };
  industries: { show: boolean; invest: boolean; items: ObChipVm[]; cands: ObChipVm[]; error: string | null; tag: ObFieldTag | null; full: boolean };
  stages: { show: boolean; options: ObOptionVm[]; error: string | null; tag: ObFieldTag | null };
  contact: { line: ObTextVm; wechat: ObTextVm; email: ObTextVm; phone: ObTextVm; more: boolean; none: string | null };
}

export interface ObGoalVm { id: string; icon: string; title: string; sub: string; n: number; disabled: boolean; value: string }
export interface ObGroupVm { key: "offer" | "seek" | "topics"; title: string; limit: string; ai: boolean; on: string[]; off: string[]; cands: string[]; full: boolean }
export interface ObStep2Vm { goals: ObGoalVm[]; count: string; goalError: string | null; line: string; lead: string; groups: ObGroupVm[] }

export interface ObStep3Vm {
  mode: "ready" | "gen" | "err";
  tone: "native" | "en";
  bio: string;
  count: string;
  over: boolean;
  editing: boolean;
  errText: string | null;
  retry: boolean;
  used: string;
  another: string;
  regenLeft: number;
  problem: string | null;
  message: string | null;
}

export interface ObPersonVm { initial: string; seed: string | null; name: string; sub: string; tags: string[]; offer: string[]; bio: string; mail: string }

export interface ObFootVm {
  back: boolean;
  note: { icon?: "check" | "flag"; text: string; strong?: { before: string; value: string; after: string } } | null;
  label: string;
  arrow: boolean;
  off: boolean;
  busy: boolean;
}

export interface ObBannerVm { icon: "mail" | "check"; text: string; button?: string; onSend?: () => void }

export interface ObVm {
  /** 0 = 读取中（骨架）。 */
  step: 0 | 1 | 2 | 3;
  loadError: string | null;
  banner: ObBannerVm | null;
  resume: string | null;
  stepTitle: string;
  stepMeta: string;
  s1: ObStep1Vm | null;
  s2: ObStep2Vm | null;
  s3: ObStep3Vm | null;
  person: ObPersonVm;
  foot: ObFootVm;
  error: string | null;
}

export const OB_GOAL_ICONS: Record<string, string> = { funding: "wallet", customers: "building", hiring: "user", partners: "hand", awareness: "share", research: "book" };
const STEP_KEYS = ["steps0", "steps1", "steps2"] as const;

/** 全站「メール未確認」提醒条：会话里的验证状态 → 画板的样子（未送 / 再送 / 已送 / 等待 / 今天到上限 / 失败）。已验证或不知道 → 不画。 */
export function obBannerOf(language: OrbitLanguage, view: { verified: boolean; mailed: boolean; send: EmailSendState; email: string; noticeVisible?: boolean; requestMail?: () => void } | null): ObBannerVm | null {
  if (!view || view.verified || view.noticeVisible === false) return null;
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(language, key, params);
  const send = view.send;
  if (send.kind === "sent") return { icon: "check", text: c("vnSent", { email: view.email }) };
  if (send.kind === "limit") return { icon: "mail", text: c("vnLimit") };
  if (send.kind === "wait") return { icon: "mail", text: c("vnWait", { n: send.seconds }) };
  return {
    icon: "mail", text: c(send.kind === "fail" ? "vnFail" : "vnNotice"), button: c(view.mailed ? "vnResend" : "vnFirst"),
    ...(send.kind !== "sending" && view.requestMail ? { onSend: view.requestMail } : {}),
  };
}

export function obStepHeader(language: OrbitLanguage, step: 1 | 2 | 3): { title: string; meta: string } {
  return { title: obCopy(language, STEP_KEYS[step - 1]!), meta: obCopy(language, "stepOf", { n: step }) };
}

interface LiveExtras { language: OrbitLanguage; t: OrbitTranslator; seed: string | null; banner: ObBannerVm | null; resume: number | null; contactMore: boolean }

const MISSING_KEY: Partial<Record<OnboardingMissingField, ObCopyKey>> = { name: "name", contact: "contact", goals: "goal", intro: "intro", identity: "identity", businessCategoryIds: "business", sellsTo: "sellsTo", investStages: "investStages" };

/** useOnboardingFlow 的状态 → 视图数据（修复模式不走这里，仍画旧界面）。 */
export function obLiveVm(f: OnboardingFlow, x: LiveExtras): ObVm {
  const L = x.language;
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(L, key, params);
  const step: ObVm["step"] = f.view === "loading" || f.view === "loadError" ? 0 : f.view === "profile" ? 1 : f.view === "goals" ? 2 : 3;
  const header = step ? obStepHeader(L, step) : { title: "", meta: "" };
  const bio = f.bio.trim();
  const opening = bio.split(/(?<=[。．.!?！？])/u)[0]?.trim() ?? "";
  const person: ObPersonVm = {
    initial: f.basic.name.trim().slice(0, 1), seed: x.seed, name: f.basic.name.trim(),
    sub: [f.basic.company.trim(), f.basic.title.trim()].filter(Boolean).join(" · "),
    tags: [derivedIndustryLabel(f.match, L), f.basic.homeMarket.trim()].filter((v): v is string => Boolean(v)),
    offer: [...f.offer], bio, mail: opening ? c("mailOpen", { t: opening }) : "",
  };
  return {
    step,
    loadError: f.view === "loadError" ? (f.signOutError ?? c("loadError")) : null,
    banner: x.banner,
    resume: step && x.resume ? c("resume", { n: x.resume }) : null,
    stepTitle: header.title,
    stepMeta: header.meta,
    s1: step === 1 ? step1Of(f, x) : null,
    s2: step === 2 ? step2Of(f, L) : null,
    s3: step === 3 ? step3Of(f, x) : null,
    person,
    foot: footOf(f, x),
    error: f.noticeText,
  };
}

function step1Of(f: OnboardingFlow, x: LiveExtras): ObStep1Vm {
  const L = x.language;
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(L, key, params);
  const { basic, marks, match } = f;
  const shown = new Set(f.shown);
  const card: ObFieldTag = { label: c("fromCard"), tone: "plain" };
  const ai: ObFieldTag = { label: c("aiGuess"), tone: "goal" };
  const rec: ObFieldTag = { label: c("recommended"), tone: "plain" };
  const tagOf = (key: keyof typeof marks) => (marks[key] === "card" ? card : marks[key] === "ai" ? ai : null);
  const visible = visibleMatchFields(match);
  const investor = match.identity === "investor";
  const handles = { email: basic.email, lineId: basic.lineId ?? "", phone: basic.phone, wechatId: basic.wechatId ?? "" };
  const bad = shown.has("contact") ? invalidProfileContactMethods(handles) : [];
  const none = shown.has("contact") && bad.length === 0;
  const text = (key: "name" | "company" | "title" | "homeMarket" | "lineId" | "wechatId" | "email" | "phone", label: string, placeholder: string, tag: ObFieldTag | null, error: string | null = null, ring = Boolean(error)): ObTextVm =>
    ({ value: basic[key] ?? "", placeholder, label, tag, error, ring });
  const ok = (field: OnboardingMissingField) => !f.missing.includes(field);
  const need = [
    { label: c("name"), ok: ok("name") },
    { label: c("identity"), ok: ok("identity") },
    ...(visible.includes("businessCategoryIds") ? [{ label: c("business"), ok: ok("businessCategoryIds") }] : []),
    ...(visible.includes("sellsTo") ? [{ label: c("sellsTo"), ok: ok("sellsTo") }] : []),
    ...(investor ? [{ label: c("investIndustries"), ok: ok("customerIndustryIds") }, { label: c("investStages"), ok: ok("investStages") }] : []),
    { label: c("needContact"), ok: ok("contact") },
  ];
  const scanDone = f.scan.kind === "done" ? f.scan : null;
  const seniority = basic.seniorityLevel ? SENIORITY_LEVEL_LABELS[basic.seniorityLevel][L] : "";
  const identity = match.identity ? x.t(`matchFields.id.${match.identity}` as MessageKey) : "";
  const derived = derivedIndustryLabel(match, L);
  const err = (field: OnboardingMissingField) => (shown.has(field) ? f.fieldError(field) : null);
  const scanCopy = scanDone
    ? { title: c(scanDone.ai ? "scanDoneAi" : "scanDone", { card: scanDone.card, ai: scanDone.ai }), sub: c("scanCheck") }
    : { title: c(f.scan.kind === "scanning" ? "scanReading" : "scanIdleM"), sub: c("scanTypes") };
  return {
    needCount: `${need.filter((n) => n.ok).length} / ${need.length}`,
    need,
    scan: { show: true, state: scanDone ? "done" : f.scan.kind === "scanning" ? "reading" : "idle", ...scanCopy, failed: f.scan.kind === "failed" ? f.scan.message : null },
    name: text("name", c("name"), shown.has("name") ? "" : c("namePh"), tagOf("name"), err("name")),
    company: text("company", c(marks.company ? "company" : "companyOpt"), c("companyPh"), tagOf("company")),
    title: text("title", c(marks.title ? "title" : "titleOpt"), c("titlePh"), tagOf("title")),
    place: text("homeMarket", c(marks.homeMarket ? "place" : "placeOpt"), c("placePh"), tagOf("homeMarket")),
    seniority: { text: seniority || c("selectM"), placeholder: !seniority, label: c(marks.seniorityLevel ? "seniority" : "seniorityOpt"), tag: tagOf("seniorityLevel") },
    birth: { text: f.birthLabel ?? c("datePh"), placeholder: !isValidProfileBirthDate(basic.birthDate, f.today), error: err("birthDate") },
    identity: {
      text: identity || c("select"), placeholder: !identity, tag: match.inferred.identity !== undefined ? ai : null,
      hint: match.inferred.identity ? c("basis", { t: match.inferred.identity }) : null, error: err("identity"),
    },
    sellsTo: {
      show: visible.includes("sellsTo"), error: err("sellsTo"), tag: match.inferred.sellsTo !== undefined ? ai : null,
      options: (["business", "consumer", "both"] as const).map((key) => ({ key, label: x.t(`matchFields.sell.${key}` as MessageKey), on: match.sellsTo === key })),
    },
    business: {
      show: visible.includes("businessCategoryIds"), error: err("businessCategoryIds"), tag: match.inferred.businessCategoryIds !== undefined ? ai : null,
      items: match.businessCategoryIds.map((id) => ({ id, label: categoryLabel(id, L) })), hint: derived ? c("derivedM", { t: derived }) : null, full: match.businessCategoryIds.length >= 2,
    },
    // 顧客の業界：「誰に売るか」还没选时也画出来（选填，同 Web）；选「個人」才收起。保存体由 matchFieldsUpdate 按身份决定，不变。
    industries: investor
      ? { show: true, invest: true, error: err("customerIndustryIds"), tag: match.inferred.customerIndustryIds !== undefined ? ai : null,
        items: match.customerIndustryIds.map((id) => ({ id, label: anyIndustryLabel(id, L) })), cands: [], full: match.customerIndustryIds.length >= 3 }
      : { show: visible.includes("businessCategoryIds") && match.sellsTo !== "consumer", invest: false, error: null, tag: match.inferred.customerIndustryIds !== undefined ? ai : null,
        items: match.customerIndustryIds.map((id) => ({ id, label: anyIndustryLabel(id, L) })),
        cands: customerCandidates(match).map((id) => ({ id, label: anyIndustryLabel(id, L) })), full: match.customerIndustryIds.length >= 3 },
    stages: {
      show: visible.includes("investStages"), error: err("investStages"), tag: match.inferred.investStages !== undefined ? ai : null,
      options: (["seed", "angel", "series_a", "series_b_plus", "growth"] as const).map((key) => ({ key, label: x.t(`matchFields.stage.${key}` as MessageKey), on: match.investStages.includes(key) })),
    },
    contact: {
      line: text("lineId", c("line"), c("linePh"), tagOf("lineId") ?? rec, null, none),
      wechat: text("wechatId", c("wechat"), c("wechatPh"), tagOf("wechatId") ?? rec, null, none),
      email: text("email", c("email"), c("emailPh"), tagOf("email"), bad.includes("email") ? c("emailFormat") : null),
      phone: text("phone", c("phone"), c("phonePh"), tagOf("phone"), bad.includes("phone") ? c("phoneFormat") : null),
      more: x.contactMore || Boolean(basic.email.trim() || basic.phone.trim()) || bad.length > 0,
      none: none ? c("contactNone") : null,
    },
  };
}

/** 一组标签：已选 + 剩下的选项补到画板的个数 + AI 候选（带 ✦ 的未选项）。 */
function groupOf(f: OnboardingFlow, L: OrbitLanguage, key: ObGroupVm["key"]): ObGroupVm {
  const cfg = key === "offer" ? { title: "offer" as const, limit: "upTo5" as const, max: OFFER_LIMIT, options: OFFER_OPTIONS, shown: 5, values: f.offer, ai: f.marks.offer === "ai", cands: [] as readonly string[] }
    : key === "seek" ? { title: "seek" as const, limit: "upTo5" as const, max: SEEK_LIMIT, options: SEEK_OPTIONS, shown: 3, values: f.seek, ai: false, cands: f.goals.length ? f.seekSuggestions : [] }
      : { title: "topics" as const, limit: "upTo8" as const, max: TOPIC_LIMIT, options: TOPIC_OPTIONS, shown: 6, values: f.topics, ai: f.marks.topics === "ai", cands: [] as readonly string[] };
  const same = (a: string, b: string) => a === b || cfg.options.some((o: Copy) => optionMatches(o, a) && optionMatches(o, b));
  const cands = cfg.cands.filter((label) => !cfg.values.some((v) => same(v, label)));
  const off = cfg.options
    .filter((option) => !cfg.values.some((value) => optionMatches(option, value)) && !cands.some((label) => optionMatches(option, label)))
    .slice(0, Math.max(0, cfg.shown - cfg.values.length))
    .map((option) => optionLabel(option, L));
  return { key, title: obCopy(L, cfg.title), limit: obCopy(L, cfg.limit), ai: cfg.ai, on: [...cfg.values], off, cands, full: cfg.values.length >= cfg.max };
}

function step2Of(f: OnboardingFlow, L: OrbitLanguage): ObStep2Vm {
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(L, key, params);
  const goals = PROFILE_ONBOARDING_GOALS.map((option) => {
    const selected = f.goals.find((value) => value === option.zh || value === option.en || value === option.ja);
    return {
      id: option.id, icon: OB_GOAL_ICONS[option.id] ?? "flag", title: option[L], sub: c(`goalSubs.${option.id}` as ObCopyKey), value: option[L],
      n: selected ? f.goals.indexOf(selected) + 1 : 0, disabled: !selected && f.goals.length >= GOAL_LIMIT,
    };
  });
  const fromAi = f.marks.offer === "ai" || f.marks.topics === "ai";
  return {
    goals,
    count: c("goalN", { n: f.goals.length }),
    goalError: f.shown.includes("goals") ? c("goalErr") : null,
    line: f.focus,
    lead: c(!fromAi ? "leadPick" : f.goals.length ? "leadCardGoal" : "leadCard") + c("leadFree"),
    groups: [groupOf(f, L, "offer"), groupOf(f, L, "seek"), groupOf(f, L, "topics")],
  };
}

function step3Of(f: OnboardingFlow, x: LiveExtras): ObStep3Vm {
  const L = x.language;
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(L, key, params);
  const status = f.introStatus;
  const mode: ObStep3Vm["mode"] = status === "generating" || (status === "idle" && !f.bio.trim()) ? "gen" : status === "error" || status === "limit" || status === "monthlyLimit" ? "err" : "ready";
  const errText = mode !== "err" ? null
    : status === "limit" ? c("genLimit")
      : status === "monthlyLimit" ? `${x.t("onboarding.v3.introMonthlyLimit", f.introLimitParams ?? undefined)}${c("genMonthlyTail")}`
        : c("genFail");
  const count = f.bioCount;
  const problem = f.shown.includes("intro") && mode !== "gen" ? (count.over ? c("bioOver", { limit: count.limit }) : f.bio.trim() ? null : c("bioEmpty")) : null;
  const left = INTRO_REGENERATE_LIMIT - f.regenerations;
  return {
    mode, tone: f.tone, bio: f.bio, count: c("count", { n: count.count, limit: count.limit }), over: count.over, editing: f.editing,
    errText, retry: status === "error",
    used: c("usedM", { g: f.goals.length || (f.focus.trim() ? 1 : 0), o: f.offer.length, t: f.topics.length }),
    another: c("another", { n: Math.max(0, left) }), regenLeft: left, problem, message: f.message,
  };
}

function footOf(f: OnboardingFlow, x: LiveExtras): ObFootVm {
  const L = x.language;
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(L, key, params);
  const shown = f.shown;
  const generating = f.introStatus === "generating";
  let note: ObFootVm["note"] = null;
  if (shown.length) {
    if (f.view === "profile" && f.contactFormat && shown.length === 1 && shown[0] === "contact") note = { icon: "flag", text: c("formatOnly", { what: c(f.contactFormat === "phone" ? "fmtPhone" : "fmtEmail") }) };
    else if (f.introBlocked) note = { icon: "flag", text: c("wait") };
    else if (f.view === "intro" && f.bioCount.over) note = { icon: "flag", text: c("overMiss") };
    else if (f.view === "profile") {
      const [before = "", after = ""] = c("missN").split("{n}");
      note = { icon: "flag", text: c("missN", { n: shown.length }), strong: { before, value: String(shown.length), after } };
    } else {
      const sep = L === "en" ? ", " : "、";
      note = { icon: "flag", text: c("missList", { n: shown.length, list: shown.map((key) => c(MISSING_KEY[key] ?? "intro")).join(sep) }) };
    }
  } else if (f.noticeText) note = { icon: "flag", text: f.noticeText };
  else if (f.view === "intro" && generating) note = { text: c("wait") };
  // 草稿每次改动都存在本机（use-onboarding-flow 的 flushDraft），与 Web「自動保存済み」同一句。
  else note = { icon: "check", text: c("saved") };
  return {
    back: f.index > 0,
    note,
    label: f.saving ? c("saving") : f.view === "intro" ? c("start") : c("next"),
    arrow: f.view !== "intro" && !f.saving,
    off: f.view === "intro" && generating,
    busy: f.saving,
  };
}
