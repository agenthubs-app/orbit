// Task › メモ（NSW4-E · task-detail 稿 メモ 段）的视图数据。设计稿：
//   电脑 task-detail-new-style.html 的 MEMO_LIST / mrow / MEMO_VIEW / MEMO_USE / 空（tk2-gh）
//   手机 task-detail-mobile.html 的 MEMO_LIST / mrow / メモ · 詳細（整页）/ メモ · 空
// 界面文字 = NsText；数据（标题、正文、人名、活动名）= string。示例数据在 shared/mock/ns-design/tasks-memo.ts。
import type { NsTagKind } from "../../home/home-vm";
import type { NsMsg, NsTasksVM } from "../tasks-vm";

export type NsMemoKind = "meeting" | "free" | "voice";
export type NsMemoScope = "all" | "meeting" | "free";

/** 名单一行（电脑 .crow / 手机 .mw-row）。 */
export interface NsMemoRow {
  id: string;
  title: string;
  kind: NsMemoKind;
  /** 要点：プラン（话せた に使う）/ 音声由来。 */
  tag: { label: NsMsg; kind: NsTagKind } | null;
  /** 正文一行。 */
  excerpt: string;
  /** 関連：人（头像 + 名字）或 图标 + 名称（活动 / 関連なし）。 */
  rel: { kind: "person"; initial: string; name: string; seed?: string } | { kind: "icon"; icon: string; label: NsMsg };
  /** 更新日 M/D。 */
  date: string;
  /** 分组（电脑 今週 / 先週 / それ以前）。 */
  group: "week" | "last" | "older";
}

/** 选中的一条（电脑右栏 / 手机整页）。 */
export interface NsMemoDetail {
  id: string;
  title: string;
  kind: NsMemoKind;
  /** 更新日 M/D。 */
  updated: string;
  /** 正文切段：普通字 / @ 关联（主色深字，可点）。 */
  body: ({ text: string } | { at: string; href: string | null })[];
  /** 关联 chip：人（头像）/ 活动（ticket 图标）。 */
  links: ({ kind: "person"; id: string; initial: string; name: string } | { kind: "event"; id: string; name: string })[];
  /** 「プランの話せたに使う」开关行：面談メモ才画；on = 已用；sub = 说明一句（演示数据里是 タイプ · 問数 · 点）。 */
  plan: { on: boolean; sub: NsMsg } | null;
}

export interface NsMemoVM {
  rows: NsMemoRow[];
  /** 当前条件下的件数（pager「/ N 件」）。 */
  total: number;
  more: boolean;
  selected: NsMemoDetail | null;
  /** 一条都没有（没有检索、种类=すべて）。 */
  empty: boolean;
  side: Pick<NsTasksVM, "head" | "openTotal" | "designOnly"> | null;
  designOnly: boolean;
  /** 「このメモから」（这条メモ带出来的任务 / 加点）。现有接口没有 → 真实数据为 null（只在演示数据里画）。 */
  fromMemo?: { icon: string; title: string; sub: NsMsg | null; mobileSub: NsMsg; date: NsMsg }[] | null;
  /** 只在演示数据里：手机名单只画前 n 行 + 读取中骨架行（设计稿 8 行）。 */
  mobileShown?: number;
}

/** 演示数据选画板：多い（电脑选第一条）/ 詳細（手机整页）/ 空。 */
export type NsMemoFixtureVariant = "many" | "detail" | "empty";
