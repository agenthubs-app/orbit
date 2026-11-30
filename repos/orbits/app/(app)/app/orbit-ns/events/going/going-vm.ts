// イベント二级页 · 参加イベント / 評価（NSW4-D）的视图数据。设计稿：
//   电脑 events-detail-new-style.html 画板「参加イベント（一级页签 · 少量）」「参加イベント · 空」「参加コードを入力」
//        「評価（調べた結果）」「評価 · 読み取り中」「評価 · URL 読み取り失敗」「評価 · ポスター補完」
//   手机 events-detail-mobile.html 同名画板。
// 界面文字 = NsText / NsMsg；数据（活动标题、日期、地点…已按语言排好的字）= string。设计稿示例数据在 shared/mock/ns-design/events-going.ts。
import type { NsMsg } from "../../ns-text";
import type { NsEventsVM } from "../events-vm";

export type { NsMsg };

/** 页头（与 探す 同一个页头：参加予定 N 件 · 参加 N 回 · 次）+ 页签「参加イベント <i>n</i>」。 */
export interface NsEventsHead { going: number; attended: number; next: { date: string; rest: string } | null; tabCount: number }

/** ptag 的种类（kit .ptag.offer / plain / ask / goal / todo）。 */
export type NsTagKind = "offer" | "plain" | "ask" | "goal" | "todo";

/** 参加イベント 一行（电脑 crow / 手机 mw-row）。 */
export interface NsGoingRow {
  id: string;
  /** 点行去的地方（活动详情；私人活动 = 旧页面的私人活动面板）。 */
  href: string;
  month: number;
  day: number;
  /** 过去的活动：日期方块淡色（ev2-dts past / mw-cal off）。 */
  past: boolean;
  title: string;
  /** 「12/6（土）18:30 · 勝どき · あと 7 日」。 */
  sub: string;
  tag: { k: NsTagKind; l: NsMsg } | null;
  /** 状态列的一句（「席は開始 1 時間前に公開」）。 */
  mm: NsMsg | null;
  /** 人列：头像叠 + 一句（「会いたい人 2」）。 */
  people: { initials: readonly string[]; label: NsMsg } | null;
  /** 行尾按钮（会う準備 / ふりかえり）。 */
  act: { label: NsMsg; href: string } | null;
}

export interface NsGoingVM {
  head: NsEventsHead;
  upcoming: NsGoingRow[];
  past: NsGoingRow[];
  /** 右列「参加予定」卡（同 探す）；null = 没有要去的活动 → 右列换成 参加コード + URL で評価。 */
  prep: NsEventsVM["prep"];
  /** 电脑「参加コードを入力」画板的底页：空状态只有一句 + 探す（不画示例行），右列只有参加コード。只有示例数据用。 */
  emptyPlain?: boolean;
  /** 示例数据：参加コード 弹窗 / 底部面板一打开就带的值与错误。 */
  codeInit?: { value: string; error: boolean } | null;
}

/** 評価 · 调べたイベント 一行。 */
export interface NsAssessRow {
  id: string;
  month: number | null;
  day: number | null;
  title: string;
  /** 电脑：「12/12（金）19:00 · オンライン · ¥3,000」。 */
  sub: string;
  /** 手机第一行（标签之后）：「12/12（金）· オンライン · テーマが近い」。 */
  subM: string;
  tag: { k: NsTagKind; l: NsMsg } | null;
  /** 电脑「あなたに関係すること」列的一句。 */
  mm: NsMsg | null;
  source: { icon: string; label: NsMsg; when: NsMsg };
}

/** 右列（手机 = 输入卡下面）的结果面板。 */
export type NsAssessPanel =
  | { kind: "result"; id: string; src: NsMsg; url: string | null; month: number | null; day: number | null; title: string; org: string | null;
    kv: { l: NsMsg; v: string; s?: string | null; r?: NsMsg | null; desktopOnly?: boolean }[];
    rel: { icon: string; main: string; basis: string | null; warn: boolean }[];
    /** 手机画的行（设计稿手机只画了主题一行）；没有 = 同 rel。 */
    relM?: { icon: string; main: string; basis: string | null; warn: boolean }[];
    note: NsMsg | null; decision: "added" | "dismissed" | null }
  | { kind: "reading"; host: string; step: 0 | 1 | 2; firstSeconds: string | null }
  | { kind: "posterReading" }
  | { kind: "failed"; id: string; host: string; reason: "login_required" | "not_event_page";
    candidates: { title: string; url: string | null; line: string }[] }
  | null;

export interface NsAssessVM {
  head: NsEventsHead;
  /** これまでの評価：件数、与日程冲突的件数、按读取来源的件数（URL / ポスター / その他）。0 件 = 不画这一卡与列表。 */
  band: { total: number; clash: number; groups: { cls: string; label: NsMsg; n: number }[] } | null;
  rows: NsAssessRow[];
  /** 列表里高亮的行。 */
  selected: string | null;
  panel: NsAssessPanel;
  /** URL 框里的字（示例数据 / 读取中）与按钮是否显示「読み取り中」。 */
  url: string;
  busy: boolean;
  /** URL / 海报读取可用（付费 AI 开着）；关着时只能「日時・場所・参加費だけ入力」。 */
  aiRead: boolean;
  /** ポスター補完 弹窗（needs_input / 手入力）。 */
  fill: NsAssessFill | null;
}

export interface NsAssessFill {
  /** needs_input 的评估 id；null = 手入力（新建）。 */
  id: string | null;
  poster: string | null;
  blurry: boolean;
  title: string;
  organizer: string;
  /** datetime-local 的值（YYYY-MM-DDTHH:mm）与显示用的字。 */
  when: string;
  whenText: string;
  venue: string;
  fee: "free" | "paid" | "unknown" | null;
  amount: string;
  basis: { organizer?: "guessed"; startsAt?: "guessed" | "missing"; venue?: "guessed" | "missing"; price?: "guessed" | "missing" };
  /** 日時 下面的一句来源（只有示例数据有）。 */
  whenHint: string | null;
  /** 场所框聚焦（示例画板）。 */
  focusVenue?: boolean;
}

export type NsGoingFixtureVariant = "default" | "fresh" | "code";
export type NsAssessFixtureVariant = "default" | "reading" | "failed" | "fill";
