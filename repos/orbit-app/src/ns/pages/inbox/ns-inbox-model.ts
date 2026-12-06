// 受信箱（NS · inbox-iorbit-mobile 画板 1–6）的视图数据与纯函数。数据口径同 Web 新风格受信箱（orbit-ns/inbox/inbox-live.ts）：
// 对话 = 本机镜像（或网络）的会话摘要；通知 = 类型化通知（useNotificationInbox）；確認待ち = 还在等确认的 iOrbit 卡 / 外部提议。
// 「今週 N 件」、对方的要点标签 / 求めていること / 出会い 没有接口 → 真实页不画（只在门禁示例数据里画），同 Web。
import type { IconName } from "../../../components/ui/Icon";
import type { InboxNotificationDTO } from "../../../api/contract/inbox-notifications";
import { secretaryKind } from "../../../api/compute/secretary-source";
import { agentEntryKind } from "../../../screens/inbox/AgentInboxEntries";
import type { NsTagTone } from "../../components";
import type { NsAvatarChoice } from "../../human";
import type { NsRichPart } from "../../home-components";
import { richParts } from "../task/ns-task-model";

import type { OrbitTranslator } from "../../../i18n/messages";

type T = OrbitTranslator;

export type NsInboxTab = "msg" | "notif";
/** 種類 面板（与旧受信箱、接口的 kind / history 参数相同）。 */
export type NsNotifFilter = "all" | "secretary" | "reminder" | "suggestion" | "update" | "history";
export const NS_NOTIF_FILTERS: readonly NsNotifFilter[] = ["all", "secretary", "reminder", "suggestion", "update", "history"];

export interface NsInboxThread { id: string; initial: string; seed?: string | undefined; choice?: NsAvatarChoice | null | undefined; name: string; preview: string; time: string; unread: number }
export interface NsInboxNotif { id: string; icon: IconName; title: string; kind: string; tone: NsTagTone; sub: string; time: string; unread: boolean }
export interface NsInboxDecision { id: string; title: string; sub: string; canSkip: boolean }

export interface NsInboxData {
  unread: number;
  /** 「今週 N 件」：没有按周计数的接口 → 真实数据 null（不画）。 */
  week: number | null;
  counts: { msg: number; notif: number };
  /** 还没有任何对话（新用户画板 6）：工具行不画，列表 = 示例 + 空状态。 */
  fresh: boolean;
  threads: readonly NsInboxThread[];
  threadsMore: boolean;
  notifs: readonly NsInboxNotif[];
  notifsMore: boolean;
  decisions: readonly NsInboxDecision[];
}

/** 名字的第一个字（人像头像的回退 seed 规则 = 设计稿的首字）。 */
export function nsInitial(name: string): string {
  return [...name.trim()][0] ?? "";
}

/** 页名下一行：「未読 5 件 · 今週 12 件」/「未読はありません」。 */
export function nsInboxSub(data: Pick<NsInboxData, "unread" | "week">, t: T): NsRichPart[] {
  if (!data.unread) return [{ t: t("inbox.ns.subNone") }];
  return [...richParts(t("inbox.ns.subUnread", { n: data.unread })), ...(data.week !== null ? [{ t: t("inbox.ns.subWeek", { n: data.week }) }] : [])];
}

const dayKey = (at: Date) => `${at.getFullYear()}-${at.getMonth() + 1}-${at.getDate()}`;
const pad = (n: number) => String(n).padStart(2, "0");

/** 名单右侧时间（设计稿）：今天 = 10:42，昨天 = 昨日，更早 = 11/26（跨年带年份 2025/11/26）。 */
export function nsListTime(iso: string, t: T, now: Date = new Date()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  if (dayKey(at) === dayKey(now)) return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (dayKey(at) === dayKey(yesterday)) return t("inbox.ns.yesterday");
  const md = `${at.getMonth() + 1}/${pad(at.getDate())}`;
  return at.getFullYear() === now.getFullYear() ? md : `${at.getFullYear()}/${md}`;
}

/** 对话里的日期分隔：今天 =「今日」，其余 = 11/26。 */
export function nsDayLabel(iso: string, t: T, now: Date = new Date()): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  if (dayKey(at) === dayKey(now)) return t("inbox.ns.today");
  return at.getFullYear() === now.getFullYear() ? `${at.getMonth() + 1}/${at.getDate()}` : `${at.getFullYear()}/${at.getMonth() + 1}/${at.getDate()}`;
}
export const nsBubbleTime = (iso: string) => { const at = new Date(iso); return Number.isNaN(at.getTime()) ? "" : `${pad(at.getHours())}:${pad(at.getMinutes())}`; };
export const nsDayKey = (iso: string) => dayKey(new Date(iso));

/** 一条通知的图标（同 Web）：活动 = ticket，iOrbit / 提案 = sparkle，提醒 = clock，其余 = refresh。 */
export function nsNotifIcon(n: Pick<InboxNotificationDTO, "sources" | "kind">): IconName {
  const s = n.sources[0]?.sourceKind as string | undefined;
  if (s === "event_deadline" || s === "event_pick" || s === "event_prep" || s === "event_host_notice") return "ticket";
  // 12-06 会后加人脈（#57）：活动结束次日「会った人を人脈に追加」——同 Web inbox-live。
  if (s === "event_after_add") return "users";
  const agent = agentEntryKind(n);
  if (agent === "card" || agent === "proposal" || secretaryKind(n as InboxNotificationDTO) || n.kind === "suggestion") return "sparkle";
  if (n.kind === "reminder") return "clock";
  return "refresh";
}

/** 种类标签：秘書 = 主色点，已处理 = 履歴，提醒 = 墨色点，提案 = 主色点，更新 = 灰点。 */
export function nsNotifKind(n: InboxNotificationDTO, t: T): [string, NsTagTone] {
  if (secretaryKind(n)) return [t("inbox.ns.kindSecretary"), "goal"];
  if (n.disposition !== "open") return [t("inbox.ns.kindHistory"), "plain"];
  if (n.kind === "reminder") return [t("inbox.ns.kindReminder"), "todo"];
  if (n.kind === "suggestion") return [t("inbox.ns.kindSuggestion"), "goal"];
  return [t("inbox.ns.kindUpdate"), "plain"];
}

const hoursLeft = (n: InboxNotificationDTO, nowMs: number) => (n.expiresAt ? Math.max(0, Math.round((Date.parse(n.expiresAt) - nowMs) / 3_600_000)) : null);
const shorten = (text: string, max: number) => { const chars = [...text.replace(/\s+/gu, " ").trim()]; return chars.length > max ? chars.slice(0, max).join("") + "…" : chars.join(""); };

export function nsNotifRow(n: InboxNotificationDTO, t: T, now: Date = new Date()): NsInboxNotif {
  const agent = agentEntryKind(n);
  const [kind, tone] = nsNotifKind(n, t);
  const h = hoursLeft(n, now.getTime());
  const sub = agent
    ? [n.object?.name, agent === "proposal" && h !== null ? t("inbox.ns.hoursLeft", { n: h }) : null].filter(Boolean).join(" · ")
    : [n.reason, n.sources[0]?.excerpt].filter(Boolean).join(" · ");
  return { id: n.id, icon: nsNotifIcon(n), title: n.title, kind, tone, sub, time: nsListTime(n.occurredAt, t, now), unread: !n.readAt && n.disposition === "open" };
}

/** 確認待ち一张：标题 + 「iOrbit の変更案 · 一句 · あと n 時間」。 */
export function nsDecision(n: InboxNotificationDTO, t: T, now: Date = new Date()): NsInboxDecision {
  const h = hoursLeft(n, now.getTime());
  const proposal = agentEntryKind(n) === "proposal";
  const who = proposal && n.object?.name ? t("inbox.ns.fromName", { name: n.object.name }) : t("inbox.ns.fromIorbit");
  const reason = n.reason || n.sources[0]?.excerpt || "";
  const sub = [who, reason ? shorten(reason, 30) : null, h !== null ? t("inbox.ns.hoursLeft", { n: h }) : null].filter(Boolean).join(" · ");
  // 「見送る」= 拒绝那张 iOrbit 卡：App 的受信箱没有这条写入口（旧页也没有）→ 不画，点「確認する」在卡的页面里处理。
  return { id: n.id, title: n.title, sub, canSkip: false };
}

export interface NsNotifDetailView {
  id: string; icon: IconName; title: string; kind: string; tone: NsTagTone; why: string;
  source: { icon: IconName; text: string } | null;
  buttons: { key: "open" | "accept" | "snooze" | "read"; label: string; primary: boolean }[];
  /** iOrbit / 外部工具的确认卡、定期タスク的结果：详情沿用旧页面（/inbox/notifications/[id]）。 */
  legacy: boolean;
}

/** 通知の詳細：种类 / 理由（理由 · 摘要 · 期限）/ この通知のもと；按钮 = 去处（推荐）· タスクに追加 · 1時間後 · 既読にする（接口允许的才画）。 */
export function nsNotifDetail(n: InboxNotificationDTO, href: string | null, t: T, sourceLabel: (kind: string) => string | null): NsNotifDetailView {
  const [kind, tone] = nsNotifKind(n, t);
  const open = n.disposition === "open" && n.target.status === "available";
  const can = (a: "accept" | "snooze" | "read") => open && n.actions.includes(a);
  const buttons: NsNotifDetailView["buttons"] = [];
  if (n.disposition === "open" && href) buttons.push({ key: "open", label: t((n.sources[0]?.sourceKind as string | undefined) === "event_after_add" ? "inbox.ns.chooseAfterAdd" : "inbox.ns.open"), primary: true });
  if (can("accept")) buttons.push({ key: "accept", label: t("inbox.ns.addTask"), primary: !href });
  if (can("snooze")) buttons.push({ key: "snooze", label: t("inbox.ns.snooze"), primary: false });
  if (can("read") && !n.readAt) buttons.push({ key: "read", label: t("inbox.ns.markRead"), primary: false });
  const src = n.sources[0];
  const due = n.dueAt ? t("inbox.ns.due", { v: (() => { const d = new Date(n.dueAt); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; })() }) : null;
  const label = src ? sourceLabel(src.sourceKind) : null;
  return {
    id: n.id, icon: nsNotifIcon(n), title: n.title, kind, tone,
    why: [n.reason, src?.excerpt, due].filter(Boolean).join(" · "),
    source: label ? { icon: src?.sourceKind === "schedule" || src?.sourceKind === "appointment" ? "calendar" : src?.sourceKind === "contact" || src?.sourceKind === "connection" ? "user" : src?.sourceKind === "note" ? "note" : src?.sourceKind === "message" ? "chat" : "bell",
      text: n.object?.name ? `${label}「${n.object.name}」` : label } : null,
    buttons, legacy: Boolean(agentEntryKind(n)),
  };
}

/** 旧地址参数（?deliveryId 推送打开 / ?participantName / ?organization / ?contactId 新建或找会话）——新页面还没有画板的流程交给旧页面。
 *  ?open=（任务页「受信箱で見る」）新页面自己处理：切到通知、打开那一条。 */
export function nsInboxKeepsOld(params: { deliveryId?: string; participantName?: string; organization?: string; contactId?: string }): boolean {
  return Boolean(params.deliveryId || params.participantName || params.organization || params.contactId);
}

/** ?tab= 的旧写法（notifications / alerts → 通知；messages / threads → メッセージ）。 */
export function nsInboxTabParam(value: string | undefined): NsInboxTab | null {
  if (value === "notifications" || value === "alerts") return "notif";
  if (value === "messages" || value === "threads") return "msg";
  return null;
}
