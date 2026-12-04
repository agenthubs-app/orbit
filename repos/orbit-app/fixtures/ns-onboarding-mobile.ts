// 新用户引导（auth-host-mobile.html 画板 15–23）的示例数据：直接给出视图数据，门禁 showcase 用。数据同 Web
// shared/mock/ns-design/onboarding.ts（佐藤 健一 / 株式会社ミナトリンク）；界面文字走 onboardingNs 三语。
import type { OrbitLanguage } from "../src/api/contract/language";
import { PROFILE_ONBOARDING_GOALS } from "../src/api/compute/profile-onboarding-goal";
import { OB_GOAL_ICONS, obStepHeader, type ObFootVm, type ObPersonVm, type ObStep1Vm, type ObStep2Vm, type ObStep3Vm, type ObTextVm, type ObVm } from "../src/ns/pages/onboarding/ns-onboarding-model";
import { obCopy, type ObCopyKey } from "../src/ns/pages/onboarding/onboarding-copy";

const EMAIL = "k.sato@minatolink.co.jp";
const BIO = "株式会社ミナトリンク代表の佐藤健一です。製造業向けに産業用ロボットと FA 機器の導入支援をしています。いまはシリーズA での資金調達と、自動車・電子部品メーカーの新しい取引先を探しています。日本市場での販路づくりや営業・事業開発のご相談なら力になれます。";
const OPENING = "株式会社ミナトリンク代表の佐藤健一です。";
const PV_OFFER = ["業界経験", "営業・事業開発", "日本市場のネットワーク"];

export const NS_ONBOARDING_BOARDS = [15, 16, 17, 18, 19, 20, 21, 22, 23] as const;

export function nsOnboardingFixture(board: number, language: OrbitLanguage): { vm: ObVm; pickOpen: boolean } {
  const c = (key: ObCopyKey, params?: Record<string, string | number>) => obCopy(language, key, params);
  const card = { label: c("fromCard"), tone: "plain" as const };
  const ai = { label: c("aiGuess"), tone: "goal" as const };
  const rec = { label: c("recommended"), tone: "plain" as const };
  const unsent = { icon: "mail" as const, text: c("vnNotice"), button: c("vnFirst") };
  const sent = { icon: "check" as const, text: c("vnSent", { email: EMAIL }) };
  const txt = (value: string, label: string, placeholder: string, tag: ObTextVm["tag"], error: string | null = null, ring = Boolean(error)): ObTextVm => ({ value, placeholder, label, tag, error, ring });

  const step1 = (F: boolean): ObStep1Vm => {
    const tag = <T,>(t: T) => (F ? t : null);
    return {
      needCount: F ? "4 / 4" : "0 / 4",
      need: [c("name"), c("identity"), c("business"), c("needContact")].map((label) => ({ label, ok: F })),
      scan: F ? { show: true, state: "done", title: c("scanDoneAi", { card: 6, ai: 3 }), sub: c("scanCheck"), failed: null }
        : { show: true, state: "idle", title: c("scanIdleM"), sub: c("scanTypes"), failed: null },
      name: txt(F ? "佐藤 健一" : "", c("name"), "", tag(card), F ? null : c("nameErr")),
      company: txt(F ? "株式会社ミナトリンク" : "", c(F ? "company" : "companyOpt"), c("companyPh"), tag(card)),
      title: txt(F ? "代表取締役" : "", c(F ? "title" : "titleOpt"), c("titlePh"), tag(card)),
      place: txt(F ? "東京" : "", c(F ? "place" : "placeOpt"), c("placePh"), tag(card)),
      seniority: { text: F ? ({ ja: "経営層", zh: "管理层", en: "Executive" } as const)[language] : c("selectM"), placeholder: !F, label: c(F ? "seniority" : "seniorityOpt"), tag: tag(ai) },
      birth: { text: c("datePh"), placeholder: true, error: null },
      identity: {
        text: F ? ({ ja: "起業家・経営者", zh: "创业者 · 经营者", en: "Founder / executive" } as const)[language] : c("select"), placeholder: !F, tag: tag(ai),
        hint: F ? c("basis", { t: ({ ja: "代表取締役", zh: "代表董事", en: "CEO" } as const)[language] }) : null, error: F ? null : c("errIdentity"),
      },
      sellsTo: { show: true, error: null, tag: null, options: [{ key: "business", label: "企業", on: F }, { key: "consumer", label: "個人", on: false }, { key: "both", label: "両方", on: false }] },
      business: {
        show: true, items: F ? [{ id: "robot", label: "産業用ロボット" }, { id: "fa", label: "FA・制御機器" }] : [], error: F ? null : c("errBusiness"), tag: tag(ai),
        hint: F ? c("derivedM", { t: ({ ja: "製造業", zh: "制造业", en: "manufacturing" } as const)[language] }) : null, full: F,
      },
      industries: { show: true, invest: false, items: F ? [{ id: "auto", label: "自動車" }, { id: "elec", label: "電子部品" }] : [], cands: [], error: null, tag: null, full: false },
      stages: { show: false, options: [], error: null, tag: null },
      contact: {
        line: txt(F ? "sato_minato" : "", c("line"), c("linePh"), rec, null, !F),
        wechat: txt("", c("wechat"), c("wechatPh"), rec, null, !F),
        email: txt(F ? EMAIL : "", c("email"), c("emailPh"), tag(card)),
        phone: txt(F ? "03-6812-4470" : "", c("phone"), c("phonePh"), tag(card)),
        more: F,
        none: F ? null : c("contactNone"),
      },
    };
  };

  const person = (o: { name?: boolean; offer?: boolean; bio?: boolean } = {}): ObPersonVm => ({
    initial: "佐", seed: null, name: o.name ? "佐藤 健一" : "", sub: o.name ? "株式会社ミナトリンク · 代表取締役" : "", tags: o.name ? ["製造業", "東京"] : [],
    offer: o.offer ? PV_OFFER : [], bio: o.bio ? BIO : "", mail: o.bio ? ({ ja: `突然のご連絡失礼いたします。${OPENING}…`, zh: `冒昧联系，${OPENING}…`, en: `Sorry to reach out out of the blue. ${OPENING} …` } as const)[language] : "",
  });

  const step2 = (resume: boolean): ObStep2Vm => ({
    goals: PROFILE_ONBOARDING_GOALS.map((g, k) => ({
      id: g.id, icon: OB_GOAL_ICONS[g.id] ?? "flag", title: g[language], value: g[language], sub: c(`goalSubs.${g.id}` as ObCopyKey),
      n: resume ? (k === 0 ? 1 : 0) : k === 0 ? 1 : k === 1 ? 2 : 0, disabled: false,
    })),
    count: c("goalN", { n: resume ? 1 : 2 }), goalError: null, line: resume ? "" : "シリーズAで3億円を調達", lead: c("leadCardGoal") + c("leadFree"),
    groups: [
      { key: "offer", title: c("offer"), limit: c("upTo5"), ai: true, on: PV_OFFER, off: ["投資・資金調達", "販路"], cands: [], full: false },
      { key: "seek", title: c("seek"), limit: c("upTo5"), ai: false, on: ["投資家", "見込み顧客"], off: ["販売代理店・チャネルパートナー"], cands: [], full: false },
      { key: "topics", title: c("topics"), limit: c("upTo8"), ai: true, on: ["起業・資金調達", "日本市場", "ロボティクス・ハードウェア", "生成 AI"], off: ["SaaS・企業向けサービス", "サステナビリティ"], cands: [], full: false },
    ],
  });

  const step3 = (mode: ObStep3Vm["mode"]): ObStep3Vm => ({
    mode, tone: "native", bio: mode === "ready" ? BIO : "", count: c("count", { n: mode === "ready" ? 148 : 0, limit: 200 }), over: false, editing: false,
    errText: mode === "err" ? c("genFail") : null, retry: mode === "err", used: c("usedM", { g: 2, o: 3, t: 4 }), another: c("another", { n: 2 }), regenLeft: 2, problem: null, message: null,
  });

  const saved = { icon: "check" as const, text: c("saved") };
  const foot = (o: Partial<ObFootVm>): ObFootVm => ({ back: false, note: null, label: c("next"), arrow: true, off: false, busy: false, ...o });
  const base = (step: ObVm["step"], banner: ObVm["banner"]): Pick<ObVm, "step" | "loadError" | "banner" | "resume" | "stepTitle" | "stepMeta" | "error"> => {
    const header = step ? obStepHeader(language, step) : { title: "", meta: "" };
    return { step, loadError: null, banner, resume: null, stepTitle: header.title, stepMeta: header.meta, error: null };
  };
  const [before = "", after = ""] = c("missN").split("{n}");

  switch (board) {
    case 15: return { pickOpen: false, vm: { ...base(0, unsent), s1: null, s2: null, s3: null, person: person(), foot: foot({}) } };
    case 16: return { pickOpen: false, vm: { ...base(1, unsent), s1: step1(true), s2: null, s3: null, person: person({ name: true }), foot: foot({ note: saved }) } };
    case 17:
    case 18: return { pickOpen: board === 18, vm: { ...base(1, unsent), s1: step1(false), s2: null, s3: null, person: person(), foot: foot({ note: { icon: "flag", text: c("missN", { n: 4 }), strong: { before, value: "4", after } } }) } };
    case 19: return { pickOpen: false, vm: { ...base(2, unsent), s1: null, s2: step2(false), s3: null, person: person({ name: true, offer: true }), foot: foot({ back: true, note: saved }) } };
    case 20: return { pickOpen: false, vm: { ...base(3, sent), s1: null, s2: null, s3: step3("ready"), person: person({ name: true, offer: true, bio: true }), foot: foot({ back: true, note: saved, label: c("start"), arrow: false }) } };
    case 21: return { pickOpen: false, vm: { ...base(3, sent), s1: null, s2: null, s3: step3("gen"), person: person({ name: true, offer: true }), foot: foot({ back: true, note: { text: c("wait") }, label: c("start"), arrow: false, off: true }) } };
    case 22: return { pickOpen: false, vm: { ...base(3, sent), s1: null, s2: null, s3: step3("err"), person: person({ name: true, offer: true }), foot: foot({ back: true, note: { icon: "flag", text: c("missList", { n: 1, list: c("intro") }) }, label: c("start"), arrow: false }) } };
    default: return {
      pickOpen: false,
      vm: { ...base(2, { icon: "mail", text: c("vnNotice"), button: c("vnResend") }), resume: c("resume", { n: 1 }), s1: null, s2: step2(true), s3: null, person: person({ name: true, offer: true }), foot: foot({ back: true, note: saved }) },
    };
  }
}
