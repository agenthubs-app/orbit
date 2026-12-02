import { withFixtureLocales, type LocalizedFixture } from "./fixture-locales";
import dictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/network-detail-new-style.json";
// 人物ページ（新风格 P7）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-contact，非生产，地址 /app/contacts/ns-design）用。
// 设计稿：contact-new-style-proposal.html（电脑）/ contact-mobile.html（手机）。界面文字写成 { ja, zh, en }（ja = 设计稿原文，zh / en 取 kit i18n）。
// ?nsfx= 选画板：noplan（プランなし）/ thin（名刺だけ · 鈴木）/ fit（プランの確認待ち · 小林）/ menu（その他の操作 面板）/ copied（コピー直後 Toast）/ loading（骨架）。
import type { NsContactKv, NsContactVM } from "../../../app/(app)/app/orbit-ns/contact/contact-vm";
import contactDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/contact-new-style-proposal.json";
import { CX } from "../../../app/(app)/app/orbit-ns/contact/contact-copy";
import { NS_CONTACT_DESIGN_ID } from "../../../app/(app)/app/orbit-ns/ns-fixture-keys";

export type NsContactFixtureVariant = "default" | "noplan" | "thin" | "fit" | "menu" | "copied" | "loading";
export const NS_CONTACT_VARIANTS: readonly NsContactFixtureVariant[] = ["default", "noplan", "thin", "fit", "menu", "copied", "loading"];
/** 门禁地址里的人物 id（定义在 orbit-ns/ns-fixture-keys.ts）。 */
export { NS_CONTACT_DESIGN_ID };

const kv = (label: NsContactKv["label"], icon: string, value: string | null, src: NsContactKv["src"] = null, small?: string): NsContactKv =>
  ({ label, icon, value, src, own: src === CX.srcSelf, ...(small ? { small } : {}) });

function takahashi(noplan: boolean): NsContactVM {
  return {
    id: NS_CONTACT_DESIGN_ID, name: "高橋 美咲", initial: "高", tone: "mc1",
    org: "青葉ベンチャーズ · パートナー（VC）", orgShort: "青葉ベンチャーズ · パートナー", strength: 2,
    facts: [
      { icon: "building", text: { ja: "投資・金融", zh: "投资与金融", en: "Investment" } },
      { icon: "ticket", text: { ja: "第4回 中日创业交流会で", zh: "相识于 第4回 中日创业交流会", en: "Met at 第4回 中日创业交流会" } },
      { icon: "check", text: CX.selfFact, self: true },
    ],
    email: "m.takahashi@aoba-vc.jp", phone: "090-xxxx-2841", linked: true,
    why: {
      title: { t: CX.why, p: { name: "高橋" } },
      tags: [
        { text: noplan ? { ja: "求めている · 投資家", zh: "在寻找 · 投资人", en: "Looking for · Investor" } : { ja: "プラン Step 3", zh: "计划 Step 3", en: "Plan Step 3" }, kind: "goal" },
        { text: { ja: "SaaS 投資", zh: "SaaS 投资", en: "SaaS investing" }, kind: "offer" },
        { text: { ja: "紹介 2", zh: "引荐 2", en: "Referrals 2" }, kind: "ask" },
      ],
      text: noplan
        ? "あなたが求めている「投資家」に当てはまります（SaaS · シリーズA）。第4回の交流会で同じテーブルでした。"
        : "シリーズA の投資先を探していて、あなたのプラン「シリーズA で 3 億円を調達」の Step 3「投資家リスト」に合います。第4回の交流会で同じテーブルでした。",
      ...(noplan ? { mobileText: "シリーズA の投資先を探していて、あなたが求めている「投資家」に当てはまります（SaaS · シリーズA）。第4回の交流会で同じテーブルでした。" } : {}),
      basis: [
        { icon: "card", text: CX.basisCard },
        { icon: "flag", text: noplan ? { ja: "あなたの「求めていること」", zh: "你的「在寻找」", en: "Your \"Looking for\"" } : { ja: "プラン「シリーズA 資金調達」", zh: "计划「A 轮融资」", en: "Plan “Series A fundraising”" } },
        { icon: "note", text: { ja: "メモ「6/21 交流会」", zh: "笔记「6/21 交流会」", en: "Note “6/21 meetup”" } },
      ],
    },
    fit: null,
    next: { title: "DD 資料を送る（10/20 まで）", short: "DD 資料を送る", sub: { ja: "面談で約束 · あと 3 日", zh: "会谈时约定 · 还剩 3 天", en: "Promised at a meeting · 3 days left" }, cal: { month: { t: CX.month, p: { m: 10, mon: "Oct" } }, day: "20" } },
    timeline: [
      { id: "t1", icon: "mail", title: { ja: "メール：資料のお礼", zh: "邮件：道谢并发送资料", en: "Email: thanks and deck" }, body: "ピッチ資料を送付。「DD は 10/20 までに」と返信あり。", date: "10/14" },
      { id: "t2", icon: "msg", title: { ja: "オンライン面談 · 30 分", zh: "线上会谈 · 30 分钟", en: "Online meeting · 30 min" }, body: "シリーズA の進め方。製造業の PoC 実績を聞かれた。次は数字を持って再面談。", date: "9/28" },
      { id: "t3", icon: "ticket", title: { ja: "第4回 中日创业交流会で名刺交換", zh: "在 第4回 中日创业交流会 交换名片", en: "Swapped cards at 第4回 中日创业交流会" }, body: "同じテーブル（3 番）。SaaS の投資テーマについて話した。", date: "6/21" },
    ],
    interactions: 3, mutual: 2,
    profile: [
      kv(CX.offering, "hand", "シード〜シリーズA の資金調達、SaaS の事業計画レビュー", CX.srcSelf),
      kv(CX.seeking, "target", "製造業 × SaaS のスタートアップ", CX.srcSelf),
      kv(CX.orgRole, "building", "青葉ベンチャーズ · パートナー", CX.srcCard),
    ],
    mobileProfile: [
      kv(CX.offering, "hand", "シード〜シリーズA の資金調達、SaaS の事業計画レビュー", CX.srcSelf),
      kv(CX.seeking, "target", "製造業 × SaaS のスタートアップ", CX.srcSelf),
      kv(CX.orgRole, "building", "青葉ベンチャーズ · パートナー", CX.srcCard),
      kv(CX.industry, "brief", "投資・金融", CX.srcSelf),
      kv(CX.link, "link", "招待コード K7Q-29M · 2026/6/21", null, "共通の知人：松井 遥、伊藤 直子"),
    ],
    methods: [
      { icon: "mail", value: "m.takahashi@aoba-vc.jp", mail: true, name: CX.emailName },
      { icon: "phone", value: "090-xxxx-2841", mail: false, name: CX.phoneName },
      { icon: "lineapp", value: "misaki_aoba", mail: false, name: CX.lineName },
      { icon: "wechat", value: "misaki_tk", mail: false, name: CX.wechatName },
    ],
    via: { text: { t: CX.inviteVia, p: { code: "K7Q-29M", date: "2026/6/21" } }, mutual: { names: "松井 遥、伊藤 直子", avatars: [{ initial: "松", tone: "mc2" }, { initial: "伊", tone: "mc4" }] } },
  };
}

function suzuki(): NsContactVM {
  return {
    id: NS_CONTACT_DESIGN_ID, name: "鈴木 大輔", initial: "鈴", tone: "mc5", org: "北辰製作所", orgShort: "北辰製作所", strength: 1,
    facts: [], email: "d.suzuki@hokushin-mfg.co.jp", phone: "03-xxxx-5120", linked: false, why: null, fit: null, next: null, timeline: [], interactions: 0, mutual: 0,
    profile: [], mobileProfile: [kv(CX.org, "building", "北辰製作所", CX.srcCard), kv(CX.role, "user", null), kv(CX.seeking, "target", null), kv(CX.link, "link", "名刺交換 · 2026/9/12")],
    methods: [{ icon: "mail", value: "d.suzuki@hokushin-mfg.co.jp", mail: true, name: CX.emailName }, { icon: "phone", value: "03-xxxx-5120", mail: false, name: CX.phoneName }],
    via: null,
  };
}

function kobayashi(): NsContactVM {
  return {
    id: NS_CONTACT_DESIGN_ID, name: "小林 誠", initial: "小", tone: "mc3", org: "K2 パートナーズ", orgShort: "K2 パートナーズ", strength: 1,
    facts: [], email: "", phone: "", linked: false, why: null,
    fit: { label: "VC・投資家", basis: "プラン「シリーズA 資金調達」· 会社と役職から", planId: "p", itemId: "i" },
    next: null,
    timeline: [{ id: "t1", icon: "ticket", title: { ja: "第4回 中日创业交流会で名刺交換", zh: "在 第4回 中日创业交流会 交换名片", en: "Swapped cards at 第4回 中日创业交流会" }, body: "投資先の探し方について少し話した。", date: "6/21" }],
    interactions: 1, mutual: 0,
    profile: [], mobileProfile: [kv(CX.org, "building", "K2 パートナーズ", CX.srcCard), kv(CX.seeking, "target", null), kv(CX.link, "link", "名刺交換 · 2026/6/21")],
    methods: [], via: null,
  };
}

/** loading = null（骨架）。 */
export function nsContactDesignFixture(variant: NsContactFixtureVariant): LocalizedFixture<NsContactVM> | null {
  if (variant === "loading") return null;
  if (variant === "thin") return withFixtureLocales(suzuki(), contactDictionary);
  if (variant === "fit") return withFixtureLocales(kobayashi(), contactDictionary);
  const vm = takahashi(variant === "noplan");
  if (variant === "menu") { vm.profile = []; vm.via = null; vm.desktopMethods = vm.methods.filter(method => method.icon !== "wechat"); }
  return withFixtureLocales(vm, variant === "menu" ? dictionary : contactDictionary);
}
