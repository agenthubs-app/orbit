// 人物ページ（/app/contacts/[id]，新风格 P7）的视图数据。设计稿：contact-new-style-proposal.html（电脑）/ contact-mobile.html（手机）。
// 每个字段对应设计稿上的一处文字 / 数字；数据来源对照见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P7。
// 界面文字 = NsText / NsMsg；数据（人名、公司、备忘、接口给的句子）= string。设计稿示例数据在 shared/mock/ns-design/contact.ts。
import type { ProfileAvatarContract } from "../../../../../shared/contract/profile";
import type { NsMsg, NsText } from "../ns-text";
import type { NsAvatarTone, NsTagKind } from "../network/network-vm";

export interface NsContactTag { text: NsMsg; kind: NsTagKind }
export interface NsContactBasis { icon: string; text: NsMsg }
/** やりとり 一条：方式图标 + 标题 + 一句 + 日期。 */
export interface NsContactEntry { id: string; icon: string; title: NsMsg; body: string; date: string }
/** 资料一行（电脑 .kv2 / 手机 .mw-kv）。value null = 未入力；src = 右侧来源标（本人 / 名刺 / あなたの編集），own = 本人。 */
export interface NsContactKv { label: NsText; icon: string; value: string | null; /** つながり 行：值是界面文字（招待コード … / 名刺交換 …），优先于 value */ via?: NsMsg; small?: string; src: NsText | null; own?: boolean }
/** 连絡先一行：图标 + 值；mail = 有「メール」按钮（mailto）；name = Toast「{name} をコピーしました」。 */
export interface NsContactMethod { icon: string; value: string; mail: boolean; name: NsText }

/** 12-06 出会ったイベント：会場の記録で見ていた情報（读时按 contact ↔ 报名者现算；不是在活动上认识的人 = 不画）。 */
export interface NsContactMet {
  eventId: string;
  title: string;
  /** 东京日期 YYYY/M/D */
  date: string;
  why: string | null;
  whyDetail: string | null;
  tables: { round: number; table: string }[];
  intro: string | null;
  answers: { q: string; a: string }[];
  memo: string | null;
}

export interface NsContactVM {
  id: string;
  name: string;
  initial: string;
  tone: NsAvatarTone;
  /** 2026-11-30 プロフィール画像：已连上的 Orbit 用户选的头像（列表卡的 avatar）；没有 = 按 ID 挑。 */
  avatar?: ProfileAvatarContract;
  /** 「会社 · 役職」（电脑头卡 .co；手机头卡第二行） */
  org: string;
  /** 「会社 · 役職」（手机 その他の操作 面板的对象预览；设计稿这里不带括号补充） */
  orgShort: string;
  /** 关系强度 1–3（电脑名字旁 ●●○、手机 関係の強さ 三格）；null = 还没算出（不画） */
  strength: 1 | 2 | 3 | null;
  /** 电脑头卡事实标签（業界 / 出どころ / 本人が入力） */
  facts: { icon: string; text: NsMsg; self?: boolean }[];
  email: string;
  phone: string;
  /** 招待コードでつながった人（その他の操作 才有 共有する項目 / つながりを解除） */
  linked: boolean;
  /** なぜ〇〇さんか（电脑卡片；手机并进 次の一手 卡）；null = 没有可说的依据，不画 */
  why: { title: NsMsg; tags: NsContactTag[]; text: string; /** 只示例数据用：设计稿手机版「プランなし」的句子与电脑版替换得不一样 */ mobileText?: string; basis: NsContactBasis[] } | null;
  /** プランの確認待ち（人物タイプ候选）；null = 没有 */
  fit: { label: string; basis: NsMsg; planId: string; itemId: string } | null;
  /** 次の一手；null = 没有 */
  next: { title: string; /** 手机提醒卡的一句（设计稿手机去掉了括号里的期限，期限在日期块） */ short?: string; sub: NsMsg | null; cal: { month: NsMsg; day: string } | null } | null;
  timeline: NsContactEntry[];
  /** やりとり 回数（手机三格） */
  interactions: number;
  /** 共通の知人 人数（手机三格）；null = 接口没有，不画 */
  mutual: number | null;
  /** 电脑 プロフィール 卡的行 */
  profile: NsContactKv[];
  /** 手机资料卡的行（含 業界 / つながり） */
  mobileProfile: NsContactKv[];
  methods: NsContactMethod[];
  /** Overlay specimen has fewer desktop contact rows than the full mobile page. */
  desktopMethods?: NsContactMethod[];
  /** 出会ったイベント；没有 = 不画（示例数据不带） */
  met?: NsContactMet | null;
  /** 电脑 つながり方 卡；null = 不画 */
  via: { text: NsMsg; mutual: { names: string; avatars: { initial: string; tone: NsAvatarTone }[] } | null } | null;
}
