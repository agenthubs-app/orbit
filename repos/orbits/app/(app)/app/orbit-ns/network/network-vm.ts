// 人脈一级页（新风格）的视图数据。设计稿：network-new-style-proposal.html（电脑）/ network-mobile.html（手机）。
// 每个字段对应设计稿上的一处文字 / 数字；数据来源对照见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10。
// 界面文字（标签、标题）= NsText { ja, zh, en }；数据（人名、公司、备忘、已按语言排好的字）= string。
// 设计稿示例数据在 shared/mock/ns-design/network.ts。
import type { ProfileAvatarContract } from "../../../../../shared/contract/profile";
import type { NsMsg, NsText } from "../ns-text";

export type NsTagKind = "goal" | "offer" | "todo" | "ask" | "plain";
export type NsAvatarTone = "mc1" | "mc2" | "mc3" | "mc4" | "mc5";

export interface NsNetworkPerson {
  id: string;
  initial: string;
  name: string;
  /** 「会社 · 役職」 */
  org: string;
  tone: NsAvatarTone;
  /** 2026-11-30 プロフィール画像：已连上的 Orbit 用户选的头像（卡片的 avatar）；没有 = 按 ID 挑。 */
  avatar?: ProfileAvatarContract;
  density: 1 | 2 | 3;
  /** 要点标签；没有可说的 → null（只显示备忘） */
  tag: NsText | null;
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
  addedPeople: { id: string; initial: string; tone: NsAvatarTone; name: string; avatar?: ProfileAvatarContract }[];
  addedOthers: number;
  goalBasis?: "plan" | "profile" | "none";
  tabs: { all: number; goal: number; follow: number };
  people: NsNetworkPerson[];
  /** 手机名单（同一批人；设计稿手机板的示例文字与电脑板略有不同，只在演示数据里分开） */
  mobilePeople: NsNetworkPerson[];
  /** 少量时（未满 1 页）显示名单下方的「まだ N 人です…」脚注；多时显示翻页 */
  many: boolean;
  /** 电脑翻页（many 时）：当前页（1 起）、总页数、本页起止、匹配总数；手机滑到底：还有没有下一批 */
  paging: { page: number; pages: number; from: number; to: number; matched: number; mobileHasMore: boolean };
  opportunities: { id?: string; initial: string; tone: NsAvatarTone; avatar?: ProfileAvatarContract; name: string; tag: NsText | null; tagKind: NsTagKind; reason: string }[];
  /** 招待コード；还没有码 → null */
  inviteCode: string | null;
  analysis: {
    /** 構造：页签 業界 / 役職層 / 出会った場所 各自的分布（[标签, 人数]）；役職層 只在分析解锁后有 */
    structure: { industry: [NsMsg, number][]; seniority: [NsMsg, number][] | null; met: [NsMsg, number][] };
    /** 関係の濃さ（よく知る / 少し / 名前だけ）：现有数据没有 → null 不显示（§11 D4） */
    strength: { strong: number; some: number; nameOnly: number } | null;
    /** 話した人 · 月ごと：现有数据没有 → null 不显示 */
    talked: { monthly: number[]; thisMonth: number; lastMonth: number } | null;
    /** プランとのギャップ（有 プラン 时）；没有 → null */
    gap: { title: NsMsg; rows: [NsMsg, number, number][]; reading: NsMsg | null } | null;
    /** インサイト：锁住时 = 还差几人；解锁后 = 一句结论 + 依据 */
    insight: { locked: true; left: number } | { locked: false; text: string; evidence: { icon: string; text: string }[] } | null;
  };
  /** 手机主卡（人多时）：关系强度 4 档人数（summary.tierGroupCounts）；没有 = null 不画 */
  tiers: { core: number; active: number; new: number; dormant: number } | null;
  /** 手机主卡：12 个月的每月新增（百分比高度） */
  monthlyAddedBars: number[];
  /** 只示例数据（絞り込み · 該当なし 画板）：空状态里列出的条件（设计稿电脑 / 手机画的条件不同；真实数据按当前筛选算） */
  fixtureEmptyChips?: { desktop: NsMsg[]; mobile: NsMsg[] };
}
