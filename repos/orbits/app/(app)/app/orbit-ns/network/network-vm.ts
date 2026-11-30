// 人脈一级页（新风格）的视图数据。设计稿：network-new-style-proposal.html（电脑）/ network-mobile.html（手机）。
// 每个字段对应设计稿上的一处文字 / 数字；数据来源对照见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10。

export type NsTagKind = "goal" | "offer" | "todo" | "ask" | "plain";
export type NsAvatarTone = "mc1" | "mc2" | "mc3" | "mc4" | "mc5";

export interface NsNetworkPerson {
  id: string;
  initial: string;
  name: string;
  /** 「会社 · 役職」 */
  org: string;
  tone: NsAvatarTone;
  density: 1 | 2 | 3;
  /** 要点标签；没有可说的 → null（只显示备忘） */
  tag: string | null;
  tagKind: NsTagKind;
  memo: string;
  /** 最終接点：方式图标（kit 图标名）+ 方式 + 时间；warn = 该联系了（日期标深色） */
  touchIcon: string;
  touchHow: string;
  touchWhen: string;
  touchWarn: boolean;
}

export interface NsNetworkVM {
  total: number;
  addedThisMonth: number;
  /** 今月追加：头像叠最多 3 个 + 名字（多于 2 人时「ほか N 人」） */
  addedPeople: { initial: string; tone: NsAvatarTone; name: string }[];
  addedOthers: number;
  tabs: { all: number; goal: number; follow: number };
  people: NsNetworkPerson[];
  /** 手机名单（同一批人；设计稿手机板的示例文字与电脑板略有不同，只在演示数据里分开） */
  mobilePeople: NsNetworkPerson[];
  /** 少量时（未满 1 页）显示名单下方的「まだ N 人です…」脚注；多时显示翻页 */
  many: boolean;
  /** 电脑翻页（many 时）：当前页（1 起）、总页数、本页起止、匹配总数；手机滑到底：还有没有下一批 */
  paging: { page: number; pages: number; from: number; to: number; matched: number; mobileHasMore: boolean };
  opportunities: { id?: string; initial: string; tone: NsAvatarTone; name: string; tag: string; tagKind: NsTagKind; reason: string }[];
  /** 招待コード；还没有码 → null */
  inviteCode: string | null;
  analysis: {
    /** 構造：页签 業界 / 役職層 / 出会った場所 各自的分布（[标签, 人数]）；役職層 只在分析解锁后有 */
    structure: { industry: [string, number][]; seniority: [string, number][] | null; met: [string, number][] };
    /** 関係の濃さ（よく知る / 少し / 名前だけ）：现有数据没有 → null 不显示（§11 D4） */
    strength: { strong: number; some: number; nameOnly: number } | null;
    /** 話した人 · 月ごと：现有数据没有 → null 不显示 */
    talked: { monthly: number[]; thisMonth: number; lastMonth: number } | null;
    /** プランとのギャップ（有 プラン 时）；没有 → null */
    gap: { title: string; rows: [string, number, number][]; reading: string | null } | null;
    /** インサイト：锁住时 = 还差几人；解锁后 = 一句结论 + 依据 */
    insight: { locked: true; left: number } | { locked: false; text: string; evidence: { icon: string; text: string }[] } | null;
  };
  /** 手机主卡（人多时）：关系强度 4 档人数（summary.tierGroupCounts）；没有 = null 不画 */
  tiers: { core: number; active: number; new: number; dormant: number } | null;
  /** 手机主卡：12 个月的每月新增（百分比高度） */
  monthlyAddedBars: number[];
}

/** 设计稿示例数据（5 人）。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-network）用。 */
export function nsNetworkDesignFixture(): NsNetworkVM {
  const p = (id: string, initial: string, name: string, org: string, tone: NsAvatarTone, density: 1 | 2 | 3, tag: string, tagKind: NsTagKind, memo: string, touchIcon: string, touchHow: string, touchWhen: string, touchWarn = false): NsNetworkPerson =>
    ({ id, initial, name, org, tone, density, tag, tagKind, memo, touchIcon, touchHow, touchWhen, touchWarn });
  return {
    total: 5,
    addedThisMonth: 2,
    addedPeople: [{ initial: "伊", tone: "mc4", name: "伊藤 直子" }, { initial: "松", tone: "mc2", name: "松井 遥" }],
    addedOthers: 0,
    tabs: { all: 5, goal: 2, follow: 1 },
    many: false,
    paging: { page: 1, pages: 1, from: 1, to: 5, matched: 5, mobileHasMore: false },
    people: [
      p("d1", "伊", "伊藤 直子", "ハルモニア · 事業開発", "mc4", 3, "提携", "offer", "「製造業の販路を探している」と話していた", "msg", "面談", "3日前"),
      p("d2", "高", "高橋 美咲", "青葉ベンチャーズ · VC", "mc1", 2, "プラン", "goal", "Step 3 の候補 · シード〜シリーズA の SaaS に投資", "ticket", "第4回 交流会", "6/21"),
      p("d3", "山", "山本 彩", "東都キャピタル · シニアアソシエイト", "mc3", 2, "約束", "todo", "DD 資料の最新版を送ると伝えた", "mail", "メール", "24日前", true),
      p("d4", "松", "松井 遥", "ソラノテ · 代表", "mc2", 2, "紹介", "ask", "紹介できる人 2 · 高橋さん・伊藤さんと共通の知人", "ticket", "第4回 交流会", "6/21"),
      p("d5", "鈴", "鈴木 大輔", "北辰製作所", "mc5", 1, "情報不足", "plain", "役職と「求めていること」が未入力", "card", "名刺交換", "9/12"),
    ],
    mobilePeople: [
      p("d1", "伊", "伊藤 直子", "ハルモニア · 事業開発", "mc4", 3, "提携", "plain", "「製造業の販路を探している」と話していた", "msg", "面談", "3日前"),
      p("d2", "高", "高橋 美咲", "青葉ベンチャーズ · VC", "mc1", 2, "プラン", "goal", "Step 3 の候補 · SaaS に投資", "ticket", "第4回 交流会", "6/21"),
      p("d3", "山", "山本 彩", "東都キャピタル · アソシエイト", "mc3", 2, "約束", "todo", "DD 資料の最新版を送ると伝えた", "mail", "メール", "24日前"),
      p("d4", "松", "松井 遥", "ソラノテ · 代表", "mc2", 2, "紹介", "plain", "紹介できる人 2 · 共通の知人", "ticket", "第4回 交流会", "6/21"),
      p("d5", "鈴", "鈴木 大輔", "北辰製作所", "mc5", 1, "情報不足", "plain", "役職と「求めていること」が未入力", "card", "名刺交換", "9/12"),
    ],
    opportunities: [
      { initial: "山", tone: "mc3", name: "山本 彩", tag: "約束", tagKind: "todo", reason: "資料の再送 · 24 日間 連絡なし" },
      { initial: "高", tone: "mc1", name: "高橋 美咲", tag: "プラン", tagKind: "goal", reason: "Step 3 の候補 · シリーズA の投資先を探している" },
      { initial: "松", tone: "mc2", name: "松井 遥", tag: "紹介", tagKind: "ask", reason: "伊藤さんにつなげられる" },
    ],
    inviteCode: "K7Q-29M",
    analysis: {
      structure: { industry: [["投資・金融", 2], ["SaaS・IT", 1], ["製造業", 1], ["未設定", 1]], seniority: null, met: [] },
      strength: { strong: 1, some: 3, nameOnly: 1 },
      talked: { monthly: [0, 0, 0, 1, 0, 2], thisMonth: 2, lastMonth: 0 },
      gap: { title: "プランとのギャップ · Step 3 投資家リスト", rows: [["VC・投資家", 1, 7], ["事業会社の購買担当", 0, 3], ["紹介者", 1, 2]], reading: "足りないのは「事業会社の購買担当」。次のイベントで探せます。" },
      insight: { locked: true, left: 5 },
    },
    tiers: null,
    monthlyAddedBars: [0, 0, 0, 0, 0, 0, 0, 20, 20, 40, 40, 100],
  };
}
