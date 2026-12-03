// 受信箱 一级页（新风格 · NSW3 P5）的视图数据。设计稿：
//   电脑 inbox-new-style-proposal.html 的 build(mode)（页头 / 页签 + 工具条 / メッセージ = 对话列表 + 对话 / 通知 = 確認待ち + 列表 + 右栏 通知の詳細 · 通知の状態 / 新用户）
//   手机 inbox-iorbit-mobile.html 的 受信箱 画板 1–6（ibxMsg / ibxThread / ibxNotif / det / kind / ibxFresh）
// 每个字段对应设计稿上的一处文字 / 数字；数据来源见 sprints/NS-new-style/WEB-1TO1-PLAN.md §10 P5。
// 界面文字 = NsText { ja, zh, en }（带参数 = { t, p }）；数据（人名、消息正文、通知标题…）= string，原样显示。
// 设计稿示例数据在 shared/mock/ns-design/inbox.ts。
import type { InboxNotificationUnreadByKind } from "../../../../../shared/contract/inbox-summary";
import type { NsMsg } from "../ns-text";
import type { NsAvatarTone, NsTagKind } from "../home/home-vm";

export type { NsMsg };
export type NsInboxTab = "msg" | "notif";
/** 種類 下拉（電脑 .pop / 手机底部面板）。与旧受信箱、接口的 kind / history 参数相同。 */
export type NsNotifFilter = "all" | "secretary" | "reminder" | "suggestion" | "update" | "history";

/** 对话列表一行（电脑 .crow.cmp.thr / 手机 .mw-row）。 */
export interface NsThreadRow {
  id: string;
  initial: string;
  /** 电脑头像底色（mc1–5）；手机行不带色（设计稿 avM m）。 */
  tone: NsAvatarTone;
  name: string;
  /** 最后一句。 */
  preview: string;
  /** 今天 = 10:42，昨天 = 昨日，更早 = 11/26。 */
  time: NsMsg;
  unread: number;
}

/** 对话里的一条：气泡（me = 自己发的，靠右）；带日程提案的消息后面跟一张 .apt 卡。 */
export interface NsBubble { id: string; me: boolean; text: string; time: string; appointmentId: string | null }
/** 演示数据里的日程提案卡（真实数据由 appointmentId 读 /api/appointments/<id>）。 */
export interface NsAptFixture { meta: NsMsg; slots: NsMsg[]; on: number }

/** 打开的对话（电脑右半 .cv2 / 手机整页）。 */
export interface NsThreadView {
  id: string;
  name: string;
  initial: string;
  tone: NsAvatarTone;
  /** 会社 · 役職。会话接口只有名字 → 真实数据为 null（只在演示数据里画）。 */
  org: string | null;
  /** 要点标签（プラン Step 3 / SaaS 投資）。同上，真实数据为空。 */
  tags: { kind: NsTagKind; text: NsMsg }[];
  /** 手机对象小卡的 求めていること / 出会い。同上。 */
  facts: { label: NsMsg; value: string }[];
  /** 人物ページ。会话不知道对方在自己人脈里的哪一张卡 → 真实数据为 null。 */
  profileHref: string | null;
  days: { key: string; label: NsMsg; items: NsBubble[] }[];
  /** 更早的消息还有（接口一次 30 条）。 */
  older: boolean;
  /** 正在看更早的一页。 */
  history: boolean;
  /** 演示数据的日程提案卡（接在最后一条之后）。 */
  aptFixture: NsAptFixture | null;
  /** 回复框里已有的字（演示数据为空；真实数据 = 保存过的下書き）。 */
  replyTo: string;
}

/** 通知一行（电脑 .crow.cmp.nrow / 手机 .mw-row）。 */
export interface NsNotifRow {
  id: string;
  icon: string;
  title: string;
  /** 理由一行（种类标签之后）。 */
  sub: string;
  kind: NsMsg;
  kc: NsTagKind;
  time: NsMsg;
  unread: boolean;
  /** 电脑悬停出的行内操作（準備を開く / タスクに追加 / 対応済みにする…）；key = open（去处）或通知动作。没有能做的就不画。 */
  act: { key: string; label: NsMsg } | null;
  /** 电脑按 今日 / 昨日 / 今週 / それ以前 分组的组名。 */
  group: NsMsg;
}

/** 通知の詳細（电脑右栏 .card.ndt / 手机底部面板）。 */
export interface NsNotifDetail {
  id: string;
  icon: string;
  title: string;
  kind: NsMsg;
  kc: NsTagKind;
  reason: string;
  source: { icon: string; text: NsMsg } | null;
  /** 推荐按钮（主色）在前；其余白底。 */
  buttons: { key: string; label: NsMsg; primary: boolean }[];
  /** iOrbit / 外部工具的确认卡、定期タスク的结果：沿用旧受信箱的详情组件（NSW4 换新）。 */
  legacy: boolean;
  /** Verified original note failed its owner/revision check (N2). */
  sourceUnavailable?: boolean;
  object?: { name: string; initial: string; org?: string };
  draft?: string;
  sourceHref?: string;
  fullPage?: boolean;
}

/** 確認待ち（电脑 .dec / 手机 .mw-nudge）。 */
export interface NsInboxDecision { id: string; src: NsMsg; mobileSrc: NsMsg; title: string; sub: string; canSkip: boolean }

/** 通知の状態（电脑右栏 .card.nst）。每块数据没有就不画。 */
export interface NsNotifStatus {
  push: { used: number; cap: number } | null;
  quiet: { on: boolean; text: NsMsg } | null;
  week: { reminder: number; suggestion: number; update: number; history: number } | null;
}

export interface NsInboxVM {
  /** 演示数据（门禁）。 */
  designOnly: boolean;
  /** 页头主数字 = メッセージ + 通知 的未読。 */
  unread: number;
  /** 「今週 N 件」：没有按周计数的接口 → 真实数据为 null（不画）。 */
  week: number | null;
  /** 页头「最新」一句；还没有消息 = null（写 まだ届いていません）。 */
  latest: NsMsg | null;
  counts: { msg: number; notif: number };
  notificationUnreadByKind?: InboxNotificationUnreadByKind;
  /** 还没有任何对话（新用户画板）。 */
  fresh: boolean;
  threads: NsThreadRow[];
  /** 对话总数：读完了才知道（游标接口）；null = 还有下一批。 */
  threadTotal: number | null;
  threadsMore: boolean;
  /** 选中的对话（电脑默认第一条，只预览不记已读）。 */
  selectedThread: string | null;
  thread: NsThreadView | null;
  notifs: NsNotifRow[];
  notifTotal: number | null;
  notifsMore: boolean;
  notifPageSize: number;
  decisions: NsInboxDecision[];
  selectedNotif: string | null;
  detail: NsNotifDetail | null;
  status: NsNotifStatus | null;
}
