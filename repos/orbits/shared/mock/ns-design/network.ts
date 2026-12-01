// 人脈一级页（新风格）的设计稿示例数据（5 人）。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-network）用。
// 设计稿：network-new-style-proposal.html（电脑）/ network-mobile.html（手机）。界面文字写成 { ja, zh, en }（ja = 设计稿原文）。
// 从 app/(app)/app/orbit-ns/network/network-vm.ts 移来（11-30：app/ 下不放写死的示例文字）。
import type { NsText } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsAvatarTone, NsNetworkPerson, NsNetworkVM, NsTagKind } from "../../../app/(app)/app/orbit-ns/network/network-vm";

export function nsNetworkDesignFixture(): NsNetworkVM {
  const p = (id: string, initial: string, name: string, org: string, tone: NsAvatarTone, density: 1 | 2 | 3, tag: NsText, tagKind: NsTagKind, memo: string, touchIcon: string, touchHow: string, touchWhen: string, touchWarn = false): NsNetworkPerson =>
    ({ id, initial, name, org, tone, density, tag, tagKind, memo, touchIcon, touchHow, touchWhen, touchWarn });
  return {
    total: 5,
    addedThisMonth: 2,
    addedPeople: [{ id: "a1", initial: "伊", tone: "mc4", name: "伊藤 直子" }, { id: "a2", initial: "松", tone: "mc2", name: "松井 遥" }],
    addedOthers: 0,
    tabs: { all: 5, goal: 2, follow: 1 },
    many: false,
    paging: { page: 1, pages: 1, from: 1, to: 5, matched: 5, mobileHasMore: false },
    people: [
      p("d1", "伊", "伊藤 直子", "ハルモニア · 事業開発", "mc4", 3, { ja: "提携", zh: "合作", en: "Partnership" }, "offer", "「製造業の販路を探している」と話していた", "msg", "面談", "3日前"),
      p("d2", "高", "高橋 美咲", "青葉ベンチャーズ · VC", "mc1", 2, { ja: "プラン", zh: "计划", en: "Plan" }, "goal", "Step 3 の候補 · シード〜シリーズA の SaaS に投資", "ticket", "第4回 交流会", "6/21"),
      p("d3", "山", "山本 彩", "東都キャピタル · シニアアソシエイト", "mc3", 2, { ja: "約束", zh: "约定", en: "Promise" }, "todo", "DD 資料の最新版を送ると伝えた", "mail", "メール", "24日前", true),
      p("d4", "松", "松井 遥", "ソラノテ · 代表", "mc2", 2, { ja: "紹介", zh: "引荐", en: "Intro" }, "ask", "紹介できる人 2 · 高橋さん・伊藤さんと共通の知人", "ticket", "第4回 交流会", "6/21"),
      p("d5", "鈴", "鈴木 大輔", "北辰製作所", "mc5", 1, { ja: "情報不足", zh: "信息不足", en: "Incomplete" }, "plain", "役職と「求めていること」が未入力", "card", "名刺交換", "9/12"),
    ],
    mobilePeople: [
      p("d1", "伊", "伊藤 直子", "ハルモニア · 事業開発", "mc4", 3, { ja: "提携", zh: "合作", en: "Partnership" }, "plain", "「製造業の販路を探している」と話していた", "msg", "面談", "3日前"),
      p("d2", "高", "高橋 美咲", "青葉ベンチャーズ · VC", "mc1", 2, { ja: "プラン", zh: "计划", en: "Plan" }, "goal", "Step 3 の候補 · SaaS に投資", "ticket", "第4回 交流会", "6/21"),
      p("d3", "山", "山本 彩", "東都キャピタル · アソシエイト", "mc3", 2, { ja: "約束", zh: "约定", en: "Promise" }, "todo", "DD 資料の最新版を送ると伝えた", "mail", "メール", "24日前"),
      p("d4", "松", "松井 遥", "ソラノテ · 代表", "mc2", 2, { ja: "紹介", zh: "引荐", en: "Intro" }, "plain", "紹介できる人 2 · 共通の知人", "ticket", "第4回 交流会", "6/21"),
      p("d5", "鈴", "鈴木 大輔", "北辰製作所", "mc5", 1, { ja: "情報不足", zh: "信息不足", en: "Incomplete" }, "plain", "役職と「求めていること」が未入力", "card", "名刺交換", "9/12"),
    ],
    opportunities: [
      { initial: "山", tone: "mc3", name: "山本 彩", tag: { ja: "約束", zh: "约定", en: "Promise" }, tagKind: "todo", reason: "資料の再送 · 24 日間 連絡なし" },
      { initial: "高", tone: "mc1", name: "高橋 美咲", tag: { ja: "プラン", zh: "计划", en: "Plan" }, tagKind: "goal", reason: "Step 3 の候補 · シリーズA の投資先を探している" },
      { initial: "松", tone: "mc2", name: "松井 遥", tag: { ja: "紹介", zh: "引荐", en: "Intro" }, tagKind: "ask", reason: "伊藤さんにつなげられる" },
    ],
    inviteCode: "K7Q-29M",
    analysis: {
      structure: { industry: [[{ ja: "投資・金融", zh: "投资与金融", en: "Investment" }, 2], [{ ja: "SaaS・IT", zh: "SaaS 与 IT", en: "SaaS & IT" }, 1], [{ ja: "製造業", zh: "制造业", en: "Manufacturing" }, 1], [{ ja: "未設定", zh: "未填写", en: "Not set" }, 1]], seniority: null, met: [] },
      strength: { strong: 1, some: 3, nameOnly: 1 },
      talked: { monthly: [0, 0, 0, 1, 0, 2], thisMonth: 2, lastMonth: 0 },
      gap: { title: { ja: "プランとのギャップ · Step 3 投資家リスト", zh: "与计划的差距 · Step 3 投资人名单", en: "Gap vs. plan · Step 3 Investor list" }, rows: [[{ ja: "VC・投資家", zh: "VC / 投资人", en: "VCs & investors" }, 1, 7], [{ ja: "事業会社の購買担当", zh: "企业采购负责人", en: "Corporate buyers" }, 0, 3], [{ ja: "紹介者", zh: "引荐人", en: "Introducers" }, 1, 2]], reading: { ja: "足りないのは「事業会社の購買担当」。次のイベントで探せます。", zh: "缺的是「企业采购负责人」，可以在下一场活动里找。", en: "Missing: “Corporate buyers”. You can find them at your next event." } },
      insight: { locked: true, left: 5 },
    },
    tiers: null,
    monthlyAddedBars: [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100],
  };
}

/** 人脈 · 大量（286 人）：手机稿 network-mobile.html 第 3 张（net(true)）——主卡 286 / 今月 24 / 每月新增柱 / 关系强度 4 档，名单 8 行 + 底部 2 行骨架（滑到底加载下一批）。nsfx=large。 */
export function nsNetworkLargeFixture(): NsNetworkVM {
  const base = nsNetworkDesignFixture();
  const p = (id: string, initial: string, name: string, org: string, tone: NsAvatarTone, tag: NsText, tagKind: NsTagKind, memo: string, touchIcon: string, touchHow: string, touchWhen: string): NsNetworkPerson =>
    ({ id, initial, name, org, tone, density: 2, tag, tagKind, memo, touchIcon, touchHow, touchWhen, touchWarn: false });
  return {
    ...base,
    total: 286,
    addedThisMonth: 24,
    tabs: { all: 286, goal: 41, follow: 12 },
    many: true,
    paging: { page: 1, pages: 15, from: 1, to: 20, matched: 286, mobileHasMore: true },
    mobilePeople: [
      ...base.mobilePeople,
      p("d6", "陳", "陳 婷", "星海資本 · VP", "mc1", { ja: "プラン", zh: "计划", en: "Plan" }, "goal", "Step 3 の候補 · 投資", "ticket", "第4回 交流会", "6/21"),
      p("d7", "王", "王 浩然", "星海資本 · 投資", "mc3", { ja: "紹介", zh: "引荐", en: "Intro" }, "plain", "共通の知人が 3 人", "ticket", "第3回 交流会", "3/15"),
      p("d8", "中", "中村 由美", "みらい信託 · 法人営業", "mc4", { ja: "提携", zh: "合作", en: "Partnership" }, "plain", "販路を探していると話していた", "phone", "電話", "1週間前"),
    ],
    tiers: { core: 18, active: 64, new: 192, dormant: 12 },
    monthlyAddedBars: [30, 42, 25, 38, 55, 40, 62, 48, 70, 58, 90, 100],
  };
}
