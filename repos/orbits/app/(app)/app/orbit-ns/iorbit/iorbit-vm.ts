// iOrbit 一级页（新风格 P6）的视图数据。界面文字 = NsMsg（{ ja, zh, en }）；数据（会话标题、回答正文、记录名…）= string。
// 设计稿：iorbit-new-style-proposal.html（电脑 build(mode)）、iorbit-cards-new-style.html（回答卡 .att 17 种）、
// inbox-iorbit-mobile.html（手机 ioChat / ioHome / ioList）。
import type { ReactNode } from "react";

import type { NsMsg } from "../ns-text";

export interface NsBtn {
  label: NsMsg;
  primary?: boolean;
  /** 按钮前的图标（设计稿「下書きを開く」带 pen）。 */
  icon?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** 只是一个去处（文字入口 .lk2）。 */
  href?: string;
}

/** 附件卡里的一行（.ati）：左 = 头像字 + 标题 / 说明；右 = 变化类型（.mk2）或「追加」XS 按钮；最右 × = この項目を外す。 */
export interface NsAttItem {
  key: string;
  initial?: string;
  title: string;
  meta?: string;
  mark?: { kind: "add" | "chg" | "del"; icon: string; label: NsMsg };
  /** 确定之后每项的结果（追加済み / 保存できず…）。 */
  status?: { label: NsMsg; kind: "plain" | "goal" | "offer" | "todo" };
  add?: NsBtn;
  remove?: () => void;
  /** 整行可点（人的候选 → 人物ページ）：右侧带 › 。 */
  go?: () => void;
  /** 记录已删除 / 看不到（不可点）。 */
  gone?: boolean;
  /** 需要人工确认的一项：三个 XS 按钮跟在行下。 */
  review?: NsBtn[];
}

/** AttachmentCard（.att）：头 44（图标 + 类型名 + 补充 + 右侧状态标签）/ 身 / 脚 44（左一句 + 右侧 XS 按钮）。 */
export interface NsAtt {
  key: string;
  icon: string;
  title: NsMsg;
  n?: NsMsg;
  chip?: { label: NsMsg; kind: "plain" | "goal" | "offer" | "todo" };
  /** 身的第一行说明（内容变了，请再确认一次）。 */
  banner?: NsMsg;
  items?: NsAttItem[];
  kv?: { label: NsMsg; value: string }[];
  pl?: string[];
  /** 跟进草稿正文（.ab.drf2）：只在演示数据里出现（现有回答没有草稿卡）。 */
  draft?: { subject: string; body: string };
  foot?: { note?: NsMsg; noteIcon?: "lock" | "spin" | "check"; link?: NsBtn; buttons: NsBtn[] };
  basis?: { links: readonly { title: string; icon: string; go(): void }[] };
  dim?: boolean;
  results?: readonly boolean[];
  /** 卡下的一行（期限切れの説明 / 操作失败）。 */
  after?: { text: NsMsg; tone?: "bad" };
  /** 记录列表折叠：「还有 N 条」。 */
  more?: NsBtn;
  /** 手机稿另写的头补充 / 标签 / 脚（设计稿 ioChat 的草稿卡：收件人移到脚、按钮缩短）；只在演示数据里出现。 */
  mobile?: Partial<Pick<NsAtt, "n" | "chip" | "foot">>;
}

export type NsRich = string | readonly (string | { b: string })[];

export type NsPart =
  | { t: "concl"; text: NsRich }
  | { t: "p"; text: string }
  | { t: "pts"; items: readonly { head?: string; text: string }[] }
  | { t: "att"; att: NsAtt }
  | { t: "prog"; text: NsMsg; note: NsMsg; phase?: number; stop?: () => void }
  | { t: "clar"; question?: string; options: readonly { key: string; label: string; on: boolean; onClick?: () => void }[]; disabled?: boolean; hint?: NsMsg }
  | { t: "refs"; text?: string; go?: () => void; chips?: readonly { key: string; text: string; go?: () => void }[]; copy?: string }
  | { t: "line"; text: NsMsg; tone?: "bad" }
  /** 新风格组件（确认卡 NsAgentCard：自己管按钮的忙 / 失败状态）。 */
  | { t: "el"; node: ReactNode }
  /** 没有新稿的旧组件（旧协议的操作状态卡；NSW4 换新），包在 Orbit2026Scope 里。 */
  | { t: "node"; node: ReactNode };

export type NsTurn =
  | { key: string; who: "me"; text: string; queued?: NsMsg }
  | { key: string; who: "ai"; parts: NsPart[] };

export interface NsConvRow { menuStamp?: string; id: string; title: string; stamp: string; on: boolean; pinned: boolean }
export type NsConvGroupKey = "pinned" | "today" | "week" | "older";
export interface NsConvGroup { key: NsConvGroupKey; rows: NsConvRow[] }

export interface NsIOrbitVM {
  /** Secondary-board DOM; live data keeps the existing chat and history owners. */
  secondary?: boolean;
  fixtureOverlay?: "menu" | "rename" | "quota";
  quota?: NsIOrbitUsageVM;
  referenceFixture?: import("./NsIOrbitReferences").NsReferenceFixture;
  fixtureBoard?: number;
  degraded?: boolean;
  mobileGroups?: NsConvGroup[];
  historyCount?: NsMsg;
  /** 新用户信息卡：設定 › iOrbit が使う情報 的目标 / 求助；读取失败或未读到时不画。 */
  information?: { goal: string | null; asks: string[] } | null;
  /** 本月对话次数 / 剩余（/api/account/usage 的 agent_chat）；读不到 = 不画。 */
  usage: { used: number; left: number; pct: number } | null;
  /** Initial usage read only; a failed/empty response is settled, not loading. */
  usagePending?: boolean;
  /** 页头「最新」：最近一次会话的标题 + 时间；null = まだ会話はありません。 */
  latest: { title: string; stamp: string } | null;
  /** 问候里的名字；null = こんにちは、 */
  name: string | null;
  inChat: boolean;
  chat: { title: string; sub: NsMsg | null } | null;
  mobileChat?: { title: string; sub: NsMsg | null };
  turns: NsTurn[];
  /** 「以前のメッセージを読み込む」。 */
  earlier?: NsBtn;
  groups: NsConvGroup[];
  /** 还没有任何会话（不是搜索没结果）。 */
  noConversations: boolean;
  listState: "ready" | "loading" | "error";
  hasMore: boolean;
  loadingMore?: boolean;
  /** 新会话首屏的建议叠放（12-05）：满足条件的卡按顺序；null / undefined = 还没读完（不画）。 */
  suggestions?: readonly import("./NsIOrbitScreen").NsIOrbitSuggestion[] | null;
  /** 示例数据：叠放一开始就展开（画板 6 / 10 / 20）。 */
  suggestOpen?: boolean;
}

export interface NsIOrbitUsageVM {
  reset: NsMsg;
  rows: readonly { key: string; label: NsMsg; used: number; limit: number; note?: NsMsg }[];
}
