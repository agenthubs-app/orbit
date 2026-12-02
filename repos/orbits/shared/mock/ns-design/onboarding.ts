// 新用户引导（新风格 · auth-onboarding 稿 C 画板 15–23 / 手机稿同名 C 画板）的设计稿示例数据。只在本机门禁 / 预览
// （ORBIT_REDESIGN_MOCK=ns-onboarding，非生产）用；`?nsfx=` 选画板：loading / filled / empty / qr / step2 / step3 / generating / genFail / resume。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文）；人名、公司、目录名等数据是 string（照设计稿日文）。
import { OB } from "../../../app/(app)/app/orbit-ns/onboarding/onboarding-copy";
import type { ObFixture, ObFixtureVariant, ObFoot, ObPerson, ObStep1, ObStep2, ObStep3, ObTag, ObText, ObVM, ObVN } from "../../../app/(app)/app/orbit-ns/onboarding/onboarding-vm";

const CARD: ObTag = { l: OB.fromCard, k: "plain" };
const AI: ObTag = { l: OB.aiGuess, k: "goal" };
const REC: ObTag = { l: OB.recommended, k: "plain" };
const EMAIL = "k.sato@minatolink.co.jp";
const MAIL_PREVIEW = {
  t: { ja: "突然のご連絡失礼いたします。{opening}…", zh: "冒昧联系，{opening}…", en: "Sorry to reach out out of the blue. {opening} …" },
  p: { opening: { ja: "株式会社ミナトリンク代表の佐藤健一です。", zh: "我是株式会社ミナトリンク的代表 佐藤健一。", en: "I'm 佐藤健一, CEO of 株式会社ミナトリンク." } },
} as const;
const BIO = "株式会社ミナトリンク代表の佐藤健一です。製造業向けに産業用ロボットと FA 機器の導入支援をしています。いまはシリーズA での資金調達と、自動車・電子部品メーカーの新しい取引先を探しています。日本市場での販路づくりや営業・事業開発のご相談なら力になれます。";
const PV_OFFER = ["業界経験", "営業・事業開発", "日本市場のネットワーク"];

/** 设计稿 QR：固定种子的 21×21 点阵 + 三个定位角（只是示意）。 */
export const NS_ONBOARDING_QR_SVG = (() => {
  let s = 7;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let p = "";
  const fin = (x: number, y: number) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#1E1A24"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#1E1A24"/>`;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { const inF = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12); if (!inF && r() > 0.52) p += `<rect x="${x}" y="${y}" width="1" height="1" fill="#1E1A24"/>`; }
  return `<svg viewBox="0 0 21 21" shape-rendering="crispEdges">${p}${fin(0, 0)}${fin(14, 0)}${fin(0, 14)}</svg>`;
})();

const txt = (id: string, v: string, label: ObText["label"], ph: ObText["ph"], tag: ObTag | null, err: ObText["err"] = null): ObText => ({ id, v, label, ph, tag, err });

function step1(F: boolean): ObStep1 {
  const tag = (t: ObTag) => (F ? t : null);
  return {
    scan: { show: true, state: F ? "done" : "idle", card: 6, ai: 3 },
    name: txt("onb-name", F ? "佐藤 健一" : "", OB.name, "", tag(CARD), F ? null : OB.nameErr),
    company: txt("onb-company", F ? "株式会社ミナトリンク" : "", F ? OB.company : OB.companyOpt, OB.companyPh, tag(CARD)),
    title: txt("onb-title", F ? "代表取締役" : "", F ? OB.title : OB.titleOpt, OB.titlePh, tag(CARD)),
    birth: { id: "onb-birth", v: "", text: "", err: null, max: "2026-11-30" },
    seniority: { id: "onb-seniority", v: F ? "c_level" : "", text: F ? { ja: "経営層", zh: "管理层", en: "Executive" } : OB.select, ph: !F, tag: tag(AI), options: [] },
    place: txt("onb-place", F ? "東京" : "", F ? OB.place : OB.placeOpt, OB.placePh, tag(CARD)),
    identity: { id: "onb-mf-identity", v: F ? "founder" : "", text: F ? { ja: "起業家・経営者", zh: "创业者 · 经营者", en: "Founder / executive" } : OB.select, ph: !F, err: F ? null : OB.errIdentity, tag: tag(AI), hint: F ? { t: OB.basis, p: { t: { ja: "代表取締役", zh: "代表董事", en: "CEO" } } } : null, options: [] },
    sellsTo: { show: true, id: "onb-mf-sellsTo", err: null, tag: null, options: [{ v: "business", l: "企業", on: F }, { v: "consumer", l: "個人", on: false }, { v: "both", l: "両方", on: false }] },
    business: { show: true, id: "onb-mf-business", items: F ? [{ id: "robot", l: "産業用ロボット" }, { id: "fa", l: "FA・制御機器" }] : [], err: F ? null : OB.errBusiness, tag: tag(AI), derived: F ? { ja: "製造業", zh: "制造业", en: "manufacturing" } : "", full: F },
    industries: { show: true, kind: "customers", id: "onb-mf-customers", items: F ? [{ id: "auto", l: "自動車" }, { id: "elec", l: "電子部品" }] : [], cands: [], err: null, tag: null, full: false },
    stages: { show: false, id: "onb-mf-investStages", options: [], err: null, tag: null },
    contact: {
      line: txt("onb-lineId", F ? "sato_minato" : "", OB.line, OB.linePh, REC, F ? null : ""),
      wechat: txt("onb-wechatId", "", OB.wechat, OB.wechatPh, REC, F ? null : ""),
      email: txt("onb-email", F ? EMAIL : "", OB.email, OB.emailPh, tag(CARD)),
      phone: txt("onb-phone", F ? "03-6812-4470" : "", OB.phone, OB.phonePh, tag(CARD)),
      more: F,
      none: !F,
    },
    need: [OB.name, OB.identity, OB.business, OB.needContact].map((l) => ({ l, ok: F })),
  };
}

const person = (o: { name?: boolean; offer?: boolean; bio?: boolean } = {}): ObPerson => ({
  initial: "佐", seed: null,
  name: o.name ? "佐藤 健一" : "", sub: o.name ? "株式会社ミナトリンク · 代表取締役" : "", tags: o.name ? ["製造業", "東京"] : [],
  offer: o.offer ? PV_OFFER : [], bio: o.bio ? BIO : "", opening: o.bio ? "株式会社ミナトリンク代表の佐藤健一です。" : "", mailPreview: o.bio ? MAIL_PREVIEW : undefined,
});

function step2(resume: boolean): ObStep2 {
  const icons = [["funding", "wallet", "資金調達", "寻找投资", "Raise funding"], ["customers", "building", "新規顧客開拓", "获取客户", "Win customers"], ["hiring", "user", "採用", "招聘人才", "Hire talent"], ["partners", "hand", "提携先探し", "寻找合作伙伴", "Find partners"], ["awareness", "share", "認知拡大", "提升品牌曝光", "Build brand awareness"], ["research", "book", "情報収集", "学习行业趋势", "Learn industry trends"]] as const;
  const goals = icons.map(([id, icon, ja, zh, en], k) => {
    const n = resume ? (k === 0 ? 1 : 0) : k === 0 ? 1 : k === 1 ? 2 : 0;
    return { id, icon, l: { ja, zh, en }, sub: OB.goalSubs[id]!, n, disabled: false };
  });
  return {
    goals, count: resume ? 1 : 2, goalErr: null, line: resume ? "" : "シリーズAで3億円を調達",
    lead: { ja: OB.leadCardGoal.ja + OB.leadFree.ja, zh: OB.leadCardGoal.zh + OB.leadFree.zh, en: OB.leadCardGoal.en + OB.leadFree.en },
    groups: [
      { key: "offer", title: OB.offer, limit: OB.upTo5, ai: true, on: PV_OFFER, off: ["投資・資金調達", "販路"], cands: [], full: false },
      { key: "seek", title: OB.seek, limit: OB.upTo5, ai: false, on: ["投資家", "見込み顧客"], off: ["販売代理店・チャネルパートナー"], cands: [], full: false },
      { key: "topics", title: OB.topics, limit: OB.upTo8, ai: true, on: ["起業・資金調達", "日本市場", "ロボティクス・ハードウェア", "生成 AI"], off: ["SaaS・企業向けサービス", "サステナビリティ"], cands: [], full: false },
    ],
  };
}

function step3(mode: ObStep3["mode"]): ObStep3 {
  const ready = mode === "ready";
  return {
    mode, tone: "native", bio: ready ? BIO : "", count: ready ? 148 : 0, limit: 200, over: false, editing: false,
    errText: mode === "err" ? OB.genFail : null, retry: mode === "err",
    used: { g: 2, o: 3, t: 4 }, regenLeft: 2, problem: null,
  };
}

const foot = (o: Partial<ObFoot>): ObFoot => ({ back: false, saved: false, miss: null, missN: null, wait: null, label: OB.next, arrow: true, busy: false, off: false, ...o });
const base = (vn: ObVN | null): Omit<ObVM, "step" | "s1" | "s2" | "s3" | "person" | "foot"> => ({ loadError: null, vn, resume: null, error: null, qrText: "" });
const UNSENT: ObVN = { kind: "unsent" };

export function nsOnboardingDesignFixture(variant: ObFixtureVariant): ObFixture {
  const fx = (vm: ObVM, sheet: ObFixture["sheet"] = null): ObFixture => ({ vm, sheet, qrSvg: NS_ONBOARDING_QR_SVG });
  switch (variant) {
    case "loading":
      return fx({ ...base(UNSENT), step: 0, s1: null, s2: null, s3: null, person: person(), foot: foot({}) });
    case "filled":
      return fx({ ...base(UNSENT), step: 1, s1: step1(true), s2: null, s3: null, person: person({ name: true }), foot: foot({ saved: true }) });
    case "empty":
    case "qr":
      return fx({ ...base(UNSENT), step: 1, s1: step1(false), s2: null, s3: null, person: person(), foot: foot({ miss: { t: OB.missN, p: { n: 4 } }, missN: 4 }) }, variant === "qr" ? "qr" : null);
    case "step2":
    case "resume":
      return fx({ ...base(variant === "resume" ? { kind: "again" } : UNSENT), resume: variant === "resume" ? 1 : null, step: 2, s1: null, s2: step2(variant === "resume"), s3: null, person: person({ name: true, offer: true }), foot: foot({ back: true, saved: true }) });
    case "step3":
      return fx({ ...base({ kind: "sent", email: EMAIL }), step: 3, s1: null, s2: null, s3: step3("ready"), person: person({ name: true, offer: true, bio: true }), foot: foot({ back: true, saved: true, label: OB.start, arrow: false }) });
    case "generating":
      return fx({ ...base({ kind: "sent", email: EMAIL }), step: 3, s1: null, s2: null, s3: step3("gen"), person: person({ name: true, offer: true }), foot: foot({ back: true, wait: OB.wait, label: OB.start, arrow: false, off: true }) });
    case "genFail":
      return fx({ ...base({ kind: "sent", email: EMAIL }), step: 3, s1: null, s2: null, s3: step3("err"), person: person({ name: true, offer: true }), foot: foot({ back: true, saved: true, miss: { t: OB.missList, p: { n: 1, list: OB.intro } }, label: OB.start, arrow: false }) });
  }
}

export const NS_ONBOARDING_VARIANTS: readonly ObFixtureVariant[] = ["loading", "filled", "empty", "qr", "step2", "step3", "generating", "genFail", "resume"];
