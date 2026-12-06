"use client";

// 受信箱 一级页（新风格）接现有接口：与旧受信箱（inbox/relationship-inbox-panel.tsx · bounded-contact-messages-tab.tsx ·
// typed-notifications-tab.tsx）同样的读写、同样的身份确认（inbox-request 的每轮共用 / 写前屏障）、同样的刷新（变更游标 + 慢速兜底）。
// 只把回答整理成 NsInboxVM（inbox-vm.ts）；没有接口能给的设计元素不编（WEB-1TO1-PLAN §10 P5「缺」）。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { inboxDeliveryPreferencesSchema } from "../../../../../shared/api-schema/notification-delivery-policy";
import type { InboxDeliveryPreferencesDTO } from "../../../../../shared/contract/notification-delivery-policy";
import { notificationDisplayZone, notificationLocalDay } from "../../../../../shared/compute/inbox-notification-day";
import { scanSecretaryNotificationPage, secretaryKind } from "../../../../../shared/compute/secretary-source";
import { useOrbitLanguage } from "../../orbit-language-context";
import { lastAnswer, rememberAnswer } from "../../orbit-last-answer";
import { AREA_FALLBACK_MS, shouldRefreshInBackground, useAreaChanges } from "../../orbit-change-watch";
import { initials } from "../../orbit-2026/ui/Basics";
import { decideAgentCard } from "../../orbit-2026/iorbit/action-preview-client";
import { communicationRequest, invalidateInboxActorConfirmation, readContactMessageActor, readContactMessageActorForWrite } from "../../inbox/inbox-request";
import { readNsInboxCounts, type NsInboxCounts } from "./inbox-counts-reader";
import { BoundedMessageReadError, confirmMessageWindowRead, readMessageCards, readMessageWindow, readReplyDraft, saveReplyDraft, sendWindowMessage, type MessageCardView, type MessageWindowView } from "../../inbox/bounded-contact-messages-view-model";
import { notificationDetailView, notificationInboxView, type NotificationList, type NotificationRow } from "../../inbox/notification-inbox-view-model";
import { notificationWebSourceHref } from "../../inbox/notification-source-view-model";
import { inboxListTime } from "../../inbox/inbox-list-time";
import { agentEntryKind, useAgentCardStates, waitsForClick } from "../../inbox/agent-inbox-entries";
import { isExternalProposal } from "../../inbox/external-proposal-entry";
import type { NsAvatarTone, NsTagKind } from "../home/home-vm";
import { nsText, type NsMsg, type NsText } from "../ns-text";
import type { NsBubble, NsInboxDecision, NsInboxTab, NsInboxVM, NsNotifDetail, NsNotifFilter, NsNotifRow, NsNotifStatus, NsThreadRow, NsThreadView } from "./inbox-vm";

export const NS_INBOX_PAGE_SIZE = 10;

// ——— 文字（ja = 设计稿 / 旧受信箱原文；zh / en = kit/i18n/inbox-new-style-proposal.json 与旧受信箱同一句）———
export const IX = {
  today: { ja: "今日", zh: "今天", en: "Today" },
  yesterday: { ja: "昨日", zh: "昨天", en: "Yesterday" },
  week: { ja: "今週", zh: "本周", en: "This week" },
  earlier: { ja: "それ以前", zh: "更早", en: "Earlier" },
  latest: { ja: "{name}：「{text}」 · {time}", zh: "{name}：「{text}」 · {time}", en: "{name}: “{text}” · {time}" },
  secretary: { ja: "秘書", zh: "助手", en: "Assistant" },
  reminder: { ja: "リマインダー", zh: "提醒", en: "Reminder" },
  suggestion: { ja: "提案", zh: "建议", en: "Suggestion" },
  update: { ja: "更新", zh: "更新", en: "Update" },
  history: { ja: "履歴", zh: "记录", en: "History" },
  addTask: { ja: "タスクに追加", zh: "加入 Task", en: "Add to Task" },
  notNeeded: { ja: "不要", zh: "不需要", en: "Not needed" },
  snooze: { ja: "1時間後", zh: "1 小时后", en: "In 1 hour" },
  handle: { ja: "対応済みにする", zh: "标为已处理", en: "Mark as done" },
  due: { ja: "期限", zh: "截止", en: "Due" },
  fromIorbit: { ja: "iOrbit からの変更案", zh: "来自 iOrbit 的修改建议", en: "Change suggested by iOrbit" },
  fromName: { ja: "{name} からの変更案", zh: "来自 {name} 的修改建议", en: "Change suggested by {name}" },
  hoursLeft: { ja: "あと {n} 時間有効", zh: "{n} 小时后失效", en: "expires in {n} hours" },
  mFromIorbit: { ja: "iOrbit の変更案", zh: "iOrbit 的修改建议", en: "iOrbit change" },
  mFromName: { ja: "{name} の変更案", zh: "{name} 的修改建议", en: "Change from {name}" },
  mHoursLeft: { ja: "あと {n} 時間", zh: "还剩 {n} 小时", en: "{n} h left" },
  quietOff: { ja: "オフ", zh: "已关闭", en: "Off" },
  meetingException: { ja: "面談前は例外", zh: "面谈前除外", en: "except before meetings" },
  loadFailed: { ja: "読み込めませんでした。再試行してください。", zh: "读取失败，请重试。", en: "Could not load. Please retry." },
  actionFailed: { ja: "操作を確認できません。同じ操作を再試行するか、更新してください。", zh: "操作尚未确认。可以重试同一操作，或刷新查看最新状态。", en: "Action unconfirmed. Retry the same action or refresh its state." },
  someNotRead: { ja: "一部の通知を既読にできませんでした。更新して再試行してください。", zh: "部分通知未能标记，请刷新后重试。", en: "Some notifications could not be marked. Refresh and retry." },
  quietFailed: { ja: "静かな時間帯を変更できません。再試行してください。", zh: "无法更新免打扰时段，请重试。", en: "Could not update quiet hours. Retry." },
  muteFailed: { ja: "このスレッドの通知を変更できません。再試行してください。", zh: "无法更改此会话的通知，请重试。", en: "Could not change this thread's notifications. Retry." },
  sessionChanged: { ja: "ログイン状態が変わりました。受信トレイを開き直してください。", zh: "登录状态已变化，请重新打开收件箱。", en: "Your session changed. Please reopen the inbox." },
} satisfies Record<string, NsText>;

const SOURCE_LABELS: Record<string, NsText> = {
  reminder_plan: { zh: "提醒设置", en: "Reminder", ja: "リマインダー" }, task: { zh: "待办", en: "Task", ja: "タスク" }, schedule: { zh: "日程", en: "Schedule", ja: "予定" }, appointment: { zh: "会面", en: "Meeting", ja: "面談" },
  batch: { zh: "名片导入", en: "Card import", ja: "名刺の取り込み" }, connection: { zh: "联系", en: "Connection", ja: "つながり" }, note: { zh: "笔记", en: "Note", ja: "メモ" }, message: { zh: "消息", en: "Message", ja: "メッセージ" },
  contact: { zh: "联系人", en: "Contact", ja: "連絡先" }, goal: { zh: "目标", en: "Goal", ja: "目標" }, read_cost_alert: { zh: "用量", en: "Usage", ja: "利用量" }, event_contact_request: { zh: "活动联系请求", en: "Event contact request", ja: "イベントの連絡先リクエスト" },
  event_deadline: { zh: "报名截止", en: "Registration deadline", ja: "申込の期限" }, event_prep: { zh: "活动准备", en: "Event prep", ja: "イベントの準備" }, event_pick: { zh: "推荐活动", en: "Event pick", ja: "おすすめイベント" }, mail_summary: { zh: "邮件", en: "Mail", ja: "メール" }, event_host_notice: { zh: "主办方通知", en: "Host notice", ja: "主催者からのお知らせ" }, event_after_add: { zh: "活动", en: "Event", ja: "イベント" },
  automation_result: { zh: "定时任务", en: "Scheduled task", ja: "定期タスク" }, agent_card: { zh: "等你确认的修改", en: "Change waiting for you", ja: "確認待ちの変更" }, external_proposal: { zh: "外部提议", en: "External proposal", ja: "外部からの提案" },
};
const SOURCE_ICONS: Record<string, string> = { schedule: "calendar", appointment: "calendar", event_deadline: "ticket", event_prep: "ticket", event_pick: "ticket", event_host_notice: "ticket", event_after_add: "calendar", event_contact_request: "users", task: "task", contact: "user", connection: "users", note: "note", message: "mail", mail_summary: "mail", goal: "target", batch: "layers", reminder_plan: "clock" };
const TARGET_LABELS: Record<string, NsText> = {
  task: { zh: "打开待办", en: "Open task", ja: "タスクを開く" }, schedule: { zh: "打开日程", en: "Open schedule", ja: "予定を開く" }, appointment: { zh: "打开面谈准备", en: "Open meeting prep", ja: "面談の準備を開く" }, event: { zh: "打开活动", en: "Open event", ja: "イベントを開く" },
  conversation: { zh: "打开消息", en: "Open messages", ja: "メッセージを開く" }, batch: { zh: "查看导入", en: "Open import", ja: "取り込みを開く" }, source: { zh: "打开原始信息", en: "Open source", ja: "元の情報を開く" },
};
/** 行内操作（悬停出的小按钮）用短一点的说法（设计稿 N()：準備を開く）；详情按钮用 TARGET_LABELS。 */
const ROW_TARGET_LABELS: Record<string, NsText> = { ...TARGET_LABELS, appointment: { ja: "準備を開く", zh: "打开准备", en: "Open prep" } };
// AE-WEB2（设计 #49 / #57）：会后加人脉通知的行尾 / 详情主按钮 =「選ぶ」（去 ふりかえり 的卡）。
const AFTER_ADD_LABEL: NsText = { ja: "選ぶ", zh: "去选择", en: "Choose" };
const isAfterAdd = (n: { sources: readonly { sourceKind: string }[] }) => n.sources[0]?.sourceKind === "event_after_add";
const TONES: NsAvatarTone[] = ["mc1", "mc2", "mc3", "mc4", "mc5"];
const toneOf = (id: string): NsAvatarTone => TONES[[...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % TONES.length]!;
const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo"; } catch { return "Asia/Tokyo"; } };
const dayIndex = (day: string) => Math.round(Date.parse(day + "T00:00:00Z") / 86400000);
/** 今日 / 昨日 / 今週（周一起）/ それ以前，按读者时区（同旧受信箱 notificationDayGroup）。 */
function dayGroup(at: string, now: string, zone: string): NsText {
  const today = notificationLocalDay(now, zone), diff = dayIndex(today) - dayIndex(notificationLocalDay(at, zone));
  if (diff <= 0) return IX.today;
  if (diff === 1) return IX.yesterday;
  const sinceMonday = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
  return diff <= sinceMonday ? IX.week : IX.earlier;
}
const shorten = (text: string, n = 24) => { const chars = [...text.replace(/\s+/gu, " ").trim()]; return chars.length > n ? chars.slice(0, n).join("") + "…" : chars.join(""); };

// ——— 身份确认后的请求（同旧通知页 request：读用每轮共用确认，写过写前屏障，前后都确认）———
class IdentityChanged extends Error {}
async function inboxRequest(actorId: string, path: string, options: RequestInit, signal: AbortSignal, allowMissing = false): Promise<unknown> {
  const write = !!options.method && options.method.toUpperCase() !== "GET";
  if (await (write ? readContactMessageActorForWrite : readContactMessageActor)(signal) !== actorId) { invalidateInboxActorConfirmation(); throw new IdentityChanged(); }
  let result: unknown;
  try { result = await communicationRequest(path, { ...options, signal }); }
  catch (error) { if (!signal.aborted && !(allowMissing && error instanceof Error && error.message === "NOT_FOUND")) invalidateInboxActorConfirmation(); throw error; }
  if (signal.aborted) throw new DOMException("Cancelled", "AbortError");
  if (await readContactMessageActor(signal) !== actorId) { invalidateInboxActorConfirmation(); throw new IdentityChanged(); }
  return result;
}

type NotifAction = "read" | "dismiss" | "handle" | "accept" | "snooze";
type WeekCounts = { reminder: number; suggestion: number; update: number; history: number };
type DraftState = "idle" | "saving" | "saved" | "error";

export interface NsInboxLive {
  vm: NsInboxVM | null;
  tab: NsInboxTab;
  setTab: (tab: NsInboxTab) => void;
  error: NsMsg | null;
  clearError: () => void;
  // メッセージ
  pickThread: (id: string | null) => void;
  loadMoreThreads: () => void;
  olderMessages: () => void;
  latestMessages: () => void;
  body: string;
  setBody: (value: string) => void;
  saveDraft: () => void;
  send: () => void;
  draftState: DraftState;
  draftSaving: boolean;
  sending: boolean;
  sendError: "failed" | "offline" | null;
  muted: boolean | null;
  toggleMute: () => void;
  // 通知
  filter: NsNotifFilter;
  setFilter: (filter: NsNotifFilter) => void;
  pickNotif: (id: string | null, explicit: boolean) => void;
  act: (id: string, key: string) => void;
  markAll: () => void;
  loadMoreNotifs: () => void;
  review: (id: string) => void;
  skip: (id: string) => void;
  setQuiet: (next: boolean) => void;
  busy: boolean;
  /** 旧详情组件（iOrbit 确认卡 / 外部提议 / 定期タスク结果）要用的原始通知与时区。 */
  raw: (id: string) => NotificationRow | null;
  now: string;
  timeZone: string;
  refreshNotifs: () => void;
}

/** `?tab=` 先，其次这个账号上次离开时的页签（同旧受信箱）。 */
function initialTab(actor: string | null): NsInboxTab {
  try {
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (requested === "notifications") return "notif";
    if (requested === "messages") return "msg";
    return actor && localStorage.getItem("orbit:inbox:tab:" + actor) === "alerts" ? "notif" : "msg";
  } catch { return "msg"; }
}
const isDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;

export function useNsInboxLive(): NsInboxLive {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const [actorId, setActorId] = useState<string | null>(() => lastAnswer<string>("inbox:actor") ?? null);
  const [identityError, setIdentityError] = useState(false);
  const [tab, setTabState] = useState<NsInboxTab>("msg");
  const [error, setError] = useState<NsMsg | null>(null);
  const [counts, setCounts] = useState<NsInboxCounts | null>(() => lastAnswer<NsInboxCounts>("inbox:counts") ?? null);
  const [moved, setMoved] = useState(0);
  useAreaChanges(["inbox"], () => setMoved((n) => n + 1));
  const changed = useCallback(() => { setActorId(null); setIdentityError(true); }, []);

  // 身份
  useEffect(() => {
    const controller = new AbortController();
    void readContactMessageActor(controller.signal).then((actor) => {
      if (controller.signal.aborted) return;
      setActorId(actor); rememberAnswer("inbox:actor", actor); setTabState(initialTab(actor));
    }).catch(() => { if (!controller.signal.aborted) setIdentityError(true); });
    return () => controller.abort();
  }, []);
  useEffect(() => { if (identityError) setError(IX.sessionChanged); }, [identityError]);
  const setTab = useCallback((next: NsInboxTab) => {
    setTabState(next);
    try { if (actorId) localStorage.setItem("orbit:inbox:tab:" + actorId, next === "notif" ? "alerts" : "threads"); } catch { /* 记忆页签可有可无 */ }
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next === "notif" ? "notifications" : "messages");
    window.history.replaceState(window.history.state, "", url);
  }, [actorId]);

  // 未読（页头主数字 + 页签数字）
  useEffect(() => {
    if (!actorId) return;
    let alive = true, loading = false;
    const refresh = async () => {
      if (loading || document.visibilityState === "hidden") return;
      loading = true;
      try { const next = await readNsInboxCounts(actorId); if (alive) { setCounts(next); rememberAnswer("inbox:counts", next); } }
      catch { if (alive) setCounts((c) => c ?? { threads: 0, alerts: 0 }); }
      finally { loading = false; }
    };
    void refresh();
    const timer = setInterval(() => { if (shouldRefreshInBackground()) void refresh(); }, AREA_FALLBACK_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [actorId, lang, moved]);

  // ——— メッセージ：对话列表（游标每批 20）———
  const [cards, setCards] = useState<{ items: MessageCardView[]; nextCursor: string | null } | null>(() => (actorId ? lastAnswer(`inbox:cards:${actorId}`) ?? null : null));
  const cardsRef = useRef(cards); cardsRef.current = cards;
  const [moreBusy, setMoreBusy] = useState(false);
  useEffect(() => {
    if (!actorId) return;
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      try {
        const first = await readMessageCards(actorId, controller.signal);
        if (controller.signal.aborted) return;
        rememberAnswer(`inbox:cards:${actorId}`, first);
        // 已经往下读过：第一批换新，后面读过的留着（顶上来的会话在第一批里，去重）。
        setCards((prev) => {
          if (!prev || prev.items.length <= first.items.length) return first;
          const ids = new Set(first.items.map((i) => i.id));
          return { items: [...first.items, ...prev.items.slice(first.items.length).filter((i) => !ids.has(i.id))], nextCursor: prev.nextCursor };
        });
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e instanceof BoundedMessageReadError && [401, 403].includes(e.status)) changed();
        else setError(IX.loadFailed);
      } finally { busy = false; }
    };
    void refresh();
    const timer = setInterval(() => { if (shouldRefreshInBackground()) void refresh(); }, AREA_FALLBACK_MS);
    return () => { controller.abort(); clearInterval(timer); };
  }, [actorId, moved, changed]);
  const loadMoreThreads = useCallback(() => {
    const current = cardsRef.current;
    if (!actorId || !current?.nextCursor || moreBusy) return;
    setMoreBusy(true);
    const controller = new AbortController();
    void readMessageCards(actorId, controller.signal, current.nextCursor).then((next) => {
      setCards((prev) => prev === current ? { items: [...new Map([...current.items, ...next.items].map((i) => [i.id, i])).values()], nextCursor: next.nextCursor } : prev);
    }).catch(() => setError(IX.loadFailed)).finally(() => setMoreBusy(false));
  }, [actorId, moreBusy]);

  // ——— 选中的对话（电脑默认第一条：只预览，点了才记已读；手机点一行进整页）———
  const [selected, setSelected] = useState<{ id: string; explicit: boolean } | null>(() => {
    if (typeof window === "undefined") return null;
    const id = new URLSearchParams(window.location.search).get("thread");
    return id ? { id, explicit: true } : null;
  });
  useEffect(() => {
    if (selected || !cards?.items.length || !isDesktop()) return;
    setSelected({ id: cards.items[0]!.id, explicit: false });
  }, [cards, selected]);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const [detail, setDetail] = useState<MessageWindowView | null>(null);
  const refreshWindow = useRef<(() => void) | null>(null);
  useEffect(() => {
    setDetail(null);
    if (!actorId || !selected) return;
    const controller = new AbortController();
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState === "hidden") return;
      busy = true;
      try { const next = await readMessageWindow(actorId, selected.id, controller.signal, historyCursor); if (!controller.signal.aborted) setDetail(next); }
      catch (e) {
        if (controller.signal.aborted) return;
        if (e instanceof BoundedMessageReadError && [401, 403].includes(e.status)) changed();
        else setError(IX.loadFailed);
      } finally { busy = false; }
    };
    void refresh();
    refreshWindow.current = historyCursor ? null : () => void refresh();
    const timer = historyCursor ? undefined : setInterval(() => { if (shouldRefreshInBackground()) void refresh(); }, AREA_FALLBACK_MS);
    return () => { controller.abort(); clearInterval(timer); refreshWindow.current = null; };
  }, [actorId, selected?.id, historyCursor, changed]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { refreshWindow.current?.(); }, [moved]);
  // 已读：用户点开的对话，看到对方最新一条时记（同旧页 confirmMessageWindowRead）。
  const readKey = useRef("");
  useEffect(() => {
    if (!actorId || !detail || !selected?.explicit || detail.id !== selected.id || historyCursor) return;
    const remote = [...detail.messages].reverse().find((m) => m.authorId !== actorId);
    if (!remote) return;
    const key = `${detail.id}:${remote.id}`;
    if (readKey.current === key) return;
    readKey.current = key;
    const controller = new AbortController();
    let confirmed = false;
    void confirmMessageWindowRead(actorId, detail.id, remote.id, controller.signal)
      .then(() => { confirmed = true; setMoved((n) => n + 1); })
      .catch((e) => { if (controller.signal.aborted) return; readKey.current = ""; if (e instanceof BoundedMessageReadError && [401, 403].includes(e.status)) changed(); });
    return () => { controller.abort(); if (!confirmed && readKey.current === key) readKey.current = ""; };
  }, [actorId, detail, selected, historyCursor, changed]);

  // 回复框：保存过的下書き / 下書きを保存 / 送信（同旧页：同一句重试用同一个请求 id，不会重复发送）
  const [body, setBodyState] = useState("");
  const [draftState, setDraftState] = useState<DraftState>("idle");
  const [draftSaving, setDraftSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<"failed" | "offline" | null>(null);
  const bodyEdited = useRef(false);
  const currentBody = useRef(body); currentBody.current = body;
  const pending = useRef<{ conversationId: string; body: string; id: string; version: string } | null>(null);
  const sendLock = useRef(false);
  const lifetime = useRef<AbortController | null>(null);
  useEffect(() => { const c = new AbortController(); lifetime.current = c; return () => c.abort(); }, [actorId]);
  useEffect(() => {
    bodyEdited.current = false; setBodyState(""); setDraftState("idle"); setSendError(null); pending.current = null;
    if (!actorId || !selected) return;
    const controller = new AbortController();
    void readReplyDraft(actorId, selected.id, controller.signal)
      .then((draft) => { if (!controller.signal.aborted && !bodyEdited.current && draft.body) setBodyState(draft.body); })
      .catch((e) => { if (!controller.signal.aborted && e instanceof BoundedMessageReadError && [401, 403].includes(e.status)) changed(); });
    return () => controller.abort();
  }, [actorId, selected?.id, changed]); // eslint-disable-line react-hooks/exhaustive-deps
  const setBody = useCallback((value: string) => { bodyEdited.current = true; setDraftState("idle"); setSendError(null); setBodyState(value); }, []);
  const saveDraft = useCallback(() => {
    const controller = lifetime.current;
    if (!actorId || !detail || detail.id !== selected?.id || !controller || draftSaving) return;
    const request = { conversationId: detail.id, body: currentBody.current };
    setDraftSaving(true); setDraftState("saving");
    void saveReplyDraft(actorId, request.conversationId, request.body, controller.signal)
      .then(() => { if (currentBody.current === request.body) setDraftState("saved"); })
      .catch((e) => { if (e instanceof BoundedMessageReadError && [401, 403].includes(e.status)) changed(); setDraftState("error"); })
      .finally(() => setDraftSaving(false));
  }, [actorId, detail, selected?.id, draftSaving, changed]);
  const send = useCallback(() => {
    const controller = lifetime.current;
    const text = currentBody.current.trim();
    if (!actorId || !detail || detail.id !== selected?.id || sendLock.current || !controller || !text) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) { setSendError("offline"); return; }
    const request = pending.current && pending.current.conversationId === detail.id && pending.current.body === text ? pending.current : { conversationId: detail.id, body: text, id: crypto.randomUUID(), version: detail.version };
    pending.current = request; sendLock.current = true; setSending(true); setSendError(null);
    void sendWindowMessage(actorId, request, controller.signal).then(() => {
      pending.current = null;
      if (currentBody.current.trim() === request.body) setBodyState("");
      setDraftState("idle"); setHistoryCursor(null);
      setSelected((s) => (s ? { ...s, explicit: true } : s));
      refreshWindow.current?.(); setMoved((n) => n + 1);
    }).catch((e) => {
      if (controller.signal.aborted) return;
      setSendError("failed");
      if (e instanceof BoundedMessageReadError && [401, 403].includes(e.status)) changed();
    }).finally(() => { sendLock.current = false; setSending(false); });
  }, [actorId, detail, selected?.id, changed]);
  const pickThread = useCallback((id: string | null) => {
    if (sendLock.current) return;
    setHistoryCursor(null); readKey.current = "";
    setSelected(id ? { id, explicit: true } : null);
  }, []);

  // ——— 通知の配信設定（静かな時間帯 / このスレッドの通知）———
  const [preferences, setPreferences] = useState<InboxDeliveryPreferencesDTO | null>(null);
  const [usage, setUsage] = useState<{ used: number; cap: number } | null>(null);
  const [week, setWeek] = useState<WeekCounts | null>(null);
  const [timeZone, setTimeZone] = useState<string>(deviceZone);
  const [statsVersion, setStatsVersion] = useState(0);
  const [prefBusy, setPrefBusy] = useState(false);
  useEffect(() => {
    if (!actorId) return;
    const controller = new AbortController();
    void inboxRequest(actorId, "/api/inbox/delivery/preferences", {}, controller.signal, true).then((raw) => {
      const parsed = inboxDeliveryPreferencesSchema.safeParse(raw);
      if (!controller.signal.aborted && parsed.success && parsed.data.actorId === actorId) { setPreferences(parsed.data); setTimeZone(notificationDisplayZone(parsed.data.timeZone)); }
    }).catch((e) => { if (e instanceof IdentityChanged) changed(); });
    void inboxRequest(actorId, "/api/inbox/delivery/usage", {}, controller.signal, true).then((raw) => {
      const v = raw as { actorId?: unknown; used?: unknown; cap?: unknown };
      if (!controller.signal.aborted && v?.actorId === actorId && Number.isSafeInteger(v.used) && Number.isSafeInteger(v.cap) && (v.cap as number) > 0) setUsage({ used: v.used as number, cap: v.cap as number });
    }).catch(() => undefined);
    return () => controller.abort();
  }, [actorId, statsVersion, changed]);
  const changePreferences = useCallback(async (patch: Record<string, unknown>, failure: NsText) => {
    const current = preferences, controller = lifetime.current;
    if (!actorId || !current || !controller || prefBusy) return;
    setPrefBusy(true);
    try {
      const raw = await inboxRequest(actorId, "/api/inbox/delivery/preferences", { method: "PUT", body: JSON.stringify({ ...patch, expectedRevision: current.revision }) }, controller.signal);
      const parsed = inboxDeliveryPreferencesSchema.safeParse(raw);
      if (parsed.success && parsed.data.actorId === actorId) setPreferences(parsed.data);
    } catch (e) { if (e instanceof IdentityChanged) changed(); else { setError(failure); setStatsVersion((n) => n + 1); } }
    finally { setPrefBusy(false); }
  }, [actorId, preferences, prefBusy, changed]);
  const setQuiet = useCallback((next: boolean) => void changePreferences({ quietHoursEnabled: next }, IX.quietFailed), [changePreferences]);
  const muted = preferences && selected ? preferences.mutedConversationIds.includes(selected.id) : null;
  const toggleMute = useCallback(() => {
    if (!selected || muted === null) return;
    void changePreferences({ muteConversation: { conversationId: selected.id, muted: !muted } }, IX.muteFailed);
  }, [selected, muted, changePreferences]);

  // ——— 通知（種類 = 旧页同一 query；秘書 = 全部里只留秘书行）———
  const [filter, setFilterState] = useState<NsNotifFilter>(() => {
    if (typeof window === "undefined") return "all";
    const f = new URLSearchParams(window.location.search).get("filter");
    return (["secretary", "reminder", "suggestion", "update", "history"] as const).find((k) => k === f) ?? "all";
  });
  const query = `language=${lang}${filter === "history" ? "&history=true" : filter === "all" || filter === "secretary" ? "" : "&kind=" + filter}`;
  const listKey = actorId ? `inbox:notifications:${actorId}:${filter}:${query}` : "";
  const [notifs, setNotifs] = useState<NotificationList | null>(null);
  const notifsRef = useRef(notifs); notifsRef.current = notifs;
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [notifAttempt, setNotifAttempt] = useState(0);
  const loadPage = useCallback(async (signal: AbortSignal, cursor?: string | null) => {
    const load = async (c?: string) => notificationInboxView(await inboxRequest(actorId!, "/api/inbox/notifications?" + query + (c ? "&cursor=" + encodeURIComponent(c) : ""), {}, signal), actorId!);
    return filter === "secretary" ? scanSecretaryNotificationPage(load, cursor ?? undefined) : load(cursor ?? undefined);
  }, [actorId, query, filter]);
  useEffect(() => {
    if (!actorId) return;
    const controller = new AbortController();
    setNotifs(lastAnswer<NotificationList>(listKey) ?? null);
    let loading = false;
    const refresh = async () => {
      if (loading || document.visibilityState === "hidden") return;
      loading = true;
      try {
        const first = await loadPage(controller.signal);
        if (controller.signal.aborted) return;
        rememberAnswer(listKey, first);
        setNotifs((prev) => {
          if (!prev || prev.items.length <= first.items.length) return { ...first, items: [...first.items] };
          const ids = new Set(first.items.map((i) => i.id));
          return { ...first, items: [...first.items, ...prev.items.slice(first.items.length).filter((i) => !ids.has(i.id))], nextCursor: prev.nextCursor };
        });
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e instanceof IdentityChanged) changed(); else setError(IX.loadFailed);
      } finally { loading = false; }
    };
    void refresh();
    const timer = setInterval(() => { if (shouldRefreshInBackground()) void refresh(); }, AREA_FALLBACK_MS);
    return () => { controller.abort(); clearInterval(timer); };
  }, [actorId, listKey, loadPage, moved, notifAttempt, changed]);
  const loadMoreNotifs = useCallback(() => {
    const current = notifsRef.current, controller = lifetime.current;
    if (!actorId || !current?.nextCursor || lock.current || !controller) return;
    lock.current = true; setBusy(true);
    void loadPage(controller.signal, current.nextCursor).then((next) => {
      setNotifs((old) => old === current ? { ...next, items: [...new Map([...current.items, ...next.items].map((n) => [n.id, n])).values()] } : old);
    }).catch(() => setError(IX.loadFailed)).finally(() => { lock.current = false; setBusy(false); });
  }, [actorId, loadPage]);
  const setFilter = useCallback((next: NsNotifFilter) => {
    setFilterState(next); setSelectedNotif(null);
    const url = new URL(window.location.href); url.searchParams.set("filter", next); window.history.replaceState(window.history.state, "", url);
  }, []);
  // 今週の内訳（同旧右栏：history=true 最多 4 页，数到本周一为止）
  useEffect(() => {
    if (!actorId) return;
    const controller = new AbortController();
    void (async () => {
      const now = new Date().toISOString(), c: WeekCounts = { reminder: 0, suggestion: 0, update: 0, history: 0 };
      let cursor: string | null = null;
      for (let page = 0; page < 4; page++) {
        const list = notificationInboxView(await inboxRequest(actorId, "/api/inbox/notifications?language=" + lang + "&history=true" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""), {}, controller.signal), actorId);
        let older = false;
        for (const n of list.items) {
          if (dayGroup(n.occurredAt, now, timeZone) === IX.earlier) { older = true; continue; }
          if (n.disposition !== "open") c.history++; else c[n.kind]++;
        }
        cursor = list.nextCursor;
        if (older || !cursor) break;
      }
      if (!controller.signal.aborted) setWeek(c);
    })().catch(() => { if (!controller.signal.aborted) setWeek(null); });
    return () => controller.abort();
  }, [actorId, lang, timeZone, statsVersion, moved]);

  const [selectedNotif, setSelectedNotif] = useState<string | null>(null);
  const [autoNotif, setAutoNotif] = useState(true);
  const cardStates = useAgentCardStates(notifs?.items);
  const notifPending = useRef<{ id: string; request: { action: NotifAction; expectedRevision: number; idempotencyKey: string; scheduledFor?: string } } | null>(null);
  const actFor = useCallback(async (record: NotificationRow, action: NotifAction) => {
    const controller = lifetime.current;
    if (!actorId || !controller || lock.current || (notifPending.current && notifPending.current.id !== record.id)) return;
    lock.current = true; setBusy(true);
    const intent = notifPending.current ?? { id: record.id, request: { action, expectedRevision: record.revision, idempotencyKey: crypto.randomUUID(), ...(action === "snooze" ? { scheduledFor: new Date(Date.now() + 3600000).toISOString() } : {}) } };
    notifPending.current = intent;
    try {
      const result = await inboxRequest(actorId, "/api/inbox/notifications/" + encodeURIComponent(intent.id) + "/actions?language=" + lang, { method: "POST", body: JSON.stringify(intent.request) }, controller.signal) as { notification: unknown };
      const n = notificationDetailView(result.notification, actorId, intent.id);
      notifPending.current = null; setError(null);
      setNotifs((old) => old ? { ...old, items: old.items.map((row) => (row.id === n.id ? n : row)) } : old);
      setStatsVersion((v) => v + 1); setMoved((v) => v + 1);
    } catch (e) { if (e instanceof IdentityChanged) changed(); else setError(IX.actionFailed); }
    finally { lock.current = false; setBusy(false); }
  }, [actorId, lang, changed]);
  const raw = useCallback((id: string) => notifsRef.current?.items.find((n) => n.id === id) ?? null, []);
  const pickNotif = useCallback((id: string | null, explicit: boolean) => {
    setSelectedNotif(id); setAutoNotif(!explicit);
    if (!id || !explicit) return;
    const record = notifsRef.current?.items.find((n) => n.id === id);
    if (record && !record.readAt && record.disposition === "open" && record.actions.includes("read")) void actFor(record, "read");
  }, [actFor]);
  const act = useCallback((id: string, key: string) => {
    const record = notifsRef.current?.items.find((n) => n.id === id);
    if (!record) return;
    if (key === "open") { const href = notificationWebSourceHref(record); if (href) window.location.assign(href); return; }
    void actFor(record, key as NotifAction);
  }, [actFor]);
  const markAll = useCallback(() => {
    const data = notifsRef.current, controller = lifetime.current;
    if (!actorId || !data || lock.current || !controller) return;
    const snapshot = data.items.filter((n) => !n.readAt && n.actions.includes("read")).map((n) => ({ id: n.id, expectedRevision: n.revision }));
    if (!snapshot.length) return;
    lock.current = true; setBusy(true);
    void (async () => {
      for (let i = 0; i < snapshot.length; i += 50) {
        const items = snapshot.slice(i, i + 50);
        const result = await inboxRequest(actorId, "/api/inbox/notifications/read", { method: "POST", body: JSON.stringify({ items, idempotencyKey: crypto.randomUUID() }) }, controller.signal) as { results?: { id: string; error?: string; notification?: NotificationRow }[] };
        if (!result.results || items.some((n) => !result.results!.some((r) => r.id === n.id && !r.error && r.notification?.actorId === actorId && r.notification.readAt))) throw new Error();
      }
      setNotifAttempt((n) => n + 1); setMoved((n) => n + 1);
    })().catch((e) => { if (e instanceof IdentityChanged) changed(); else setError(IX.someNotRead); }).finally(() => { lock.current = false; setBusy(false); });
  }, [actorId, changed]);
  const review = useCallback((id: string) => pickNotif(id, true), [pickNotif]);
  const skip = useCallback((id: string) => {
    const record = notifsRef.current?.items.find((n) => n.id === id);
    const card = record ? cardStates?.get(record.target.id) : null;
    if (!record || !card || lock.current) return;
    lock.current = true; setBusy(true);
    void decideAgentCard(card, "reject").then((r) => { if (!r.ok) setError(IX.actionFailed); setNotifAttempt((n) => n + 1); setMoved((n) => n + 1); })
      .catch(() => setError(IX.actionFailed)).finally(() => { lock.current = false; setBusy(false); });
  }, [cardStates]);
  // ?open=<来源或目标 id>（任务页的「受信箱で見る」）/ ?delivery=<提醒 id>（浏览器提醒点开）：选中那一条（同旧页）。
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current || !notifs || !actorId) return;
    const params = new URLSearchParams(window.location.search);
    const open = params.get("open"), delivery = params.get("delivery");
    if (!open && !delivery) { opened.current = true; return; }
    opened.current = true;
    if (open) { const match = notifs.items.find((n) => n.sources[0]?.sourceId === open || n.target.id === open); if (match) { setTabState("notif"); pickNotif(match.id, true); } return; }
    void import("../../inbox/delivery-entry").then(({ inboxEntryOfDelivery }) => inboxEntryOfDelivery(delivery!)).then((entry) => {
      const match = entry ? notifsRef.current?.items.find((n) => n.id === entry) : null;
      if (match) { setTabState("notif"); pickNotif(match.id, true); }
    }).catch(() => undefined);
  }, [notifs, actorId, pickNotif]);

  // ——— 视图数据 ———
  const vm = useMemo<NsInboxVM | null>(() => {
    if (!actorId || !cards) return null;
    const zone = deviceZone();
    const nowIso = new Date().toISOString();
    const listTime = (at: string): NsMsg => {
      const tday = notificationLocalDay(at, zone), today = notificationLocalDay(nowIso, zone);
      if (tday !== today && dayIndex(today) - dayIndex(tday) === 1) return IX.yesterday;
      return inboxListTime(at, nowIso, zone, lang, "");
    };
    const threads: NsThreadRow[] = cards.items.map((c) => ({ id: c.id, initial: initials(c.name), tone: toneOf(c.id), name: c.name, preview: c.preview, time: listTime(c.updatedAt), unread: c.unread }));
    const first = cards.items[0];
    const latest: NsMsg | null = first ? { t: IX.latest, p: { name: first.name, text: shorten(first.preview), time: nsText(listTime(first.updatedAt), lang) } } : null;

    let thread: NsThreadView | null = null;
    if (selected && detail && detail.id === selected.id) {
      const card = cards.items.find((c) => c.id === detail.id);
      const days: NsThreadView["days"] = [];
      const dayOf = (at: string) => notificationLocalDay(at, zone);
      const today = dayOf(nowIso);
      for (const m of detail.messages) {
        const key = dayOf(m.at);
        let day = days[days.length - 1];
        if (!day || day.key !== key) {
          day = { key, label: key === today ? IX.today : new Intl.DateTimeFormat(lang, { timeZone: zone, month: "numeric", day: "numeric" }).format(new Date(m.at)), items: [] };
          days.push(day);
        }
        const bubble: NsBubble = { id: m.id, me: m.authorId === actorId, text: m.body, time: new Intl.DateTimeFormat(lang, { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(m.at)), appointmentId: m.appointmentId };
        day.items.push(bubble);
      }
      thread = { id: detail.id, name: detail.name || card?.name || "", initial: initials(detail.name || card?.name || ""), tone: toneOf(detail.id), org: null, tags: [], facts: [], profileHref: detail.contactId ? `/app/contacts/${encodeURIComponent(detail.contactId)}` : null, days, older: Boolean(detail.nextCursor), history: Boolean(historyCursor), aptFixture: null, replyTo: "" };
    }

    // 通知
    const nNow = notifs?.asOf ?? nowIso;
    const waitingAll = cardStates && notifs ? notifs.items.filter((n) => waitsForClick(n, cardStates)) : [];
    const waiting = filter === "all" ? waitingAll : [];
    const rest = notifs ? notifs.items.filter((n) => !waiting.includes(n)) : [];
    const hours = (n: NotificationRow) => (n.expiresAt ? Math.max(0, Math.round((Date.parse(n.expiresAt) - Date.parse(nNow)) / 3_600_000)) : null);
    const iconOf = (n: NotificationRow) => {
      const s = n.sources[0]?.sourceKind;
      if (s === "event_deadline" || s === "event_pick" || s === "event_prep" || s === "event_host_notice") return "ticket";
      if (s === "event_after_add") return "users";
      if (agentEntryKind(n) === "card" || agentEntryKind(n) === "proposal" || secretaryKind(n) || n.kind === "suggestion") return "sparkle";
      if (n.kind === "reminder") return "clock";
      return "refresh";
    };
    const kindOf = (n: NotificationRow): [NsText, NsTagKind] => secretaryKind(n) ? [IX.secretary, "goal"] : n.disposition !== "open" ? [IX.history, "plain"] : n.kind === "reminder" ? [IX.reminder, "todo"] : n.kind === "suggestion" ? [IX.suggestion, "goal"] : [IX.update, "plain"];
    const dueText = (n: NotificationRow): NsMsg | null => n.dueAt ? { t: { ja: "期限 · {v}", zh: "截止 · {v}", en: "Due · {v}" }, p: { v: new Intl.DateTimeFormat(lang, { timeZone, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(n.dueAt)) } } : null;
    const rows: NsNotifRow[] = rest.map((n) => {
      const agent = agentEntryKind(n);
      const [kind, kc] = kindOf(n);
      const href = notificationWebSourceHref(n);
      const open = n.disposition === "open";
      const act: NsNotifRow["act"] = agent || !open ? null : href ? { key: "open", label: isAfterAdd(n) ? AFTER_ADD_LABEL : ROW_TARGET_LABELS[n.target.kind] ?? TARGET_LABELS.source! } : n.actions.includes("accept") ? { key: "accept", label: IX.addTask } : n.actions.includes("handle") ? { key: "handle", label: IX.handle } : null;
      const h = hours(n);
      const sub = agent ? [n.object?.name, agent === "proposal" && h !== null ? nsText(IX.mHoursLeft, lang, { n: h }) : null].filter(Boolean).join(" · ") : [n.reason, n.sources[0]?.excerpt].filter(Boolean).join(" · ");
      return { id: n.id, icon: iconOf(n), title: n.title, sub, kind, kc, time: listTime(n.occurredAt), unread: !n.readAt && open, act, group: dayGroup(n.occurredAt, nNow, timeZone) };
    });
    const decisions: NsInboxDecision[] = waiting.map((n) => {
      const h = hours(n);
      const proposal = isExternalProposal(n) || agentEntryKind(n) === "proposal";
      const who: NsMsg = proposal && n.object?.name ? { t: IX.fromName, p: { name: n.object.name } } : IX.fromIorbit;
      const mwho: NsMsg = proposal && n.object?.name ? { t: IX.mFromName, p: { name: n.object.name } } : IX.mFromIorbit;
      const sub = n.reason || n.sources[0]?.excerpt || "";
      return {
        id: n.id,
        src: h !== null ? { j: [who, { t: IX.hoursLeft, p: { n: h } }] } : who,
        mobileSrc: { j: [mwho, ...(sub ? [shorten(sub, 30)] : []), ...(h !== null ? [{ t: IX.mHoursLeft, p: { n: h } }] : [])] },
        title: n.title, sub, canSkip: Boolean(cardStates?.get(n.target.id)) && agentEntryKind(n) === "card",
      };
    });
    const pickedNotif = selectedNotif && notifs?.items.some((n) => n.id === selectedNotif) ? selectedNotif : autoNotif && isDesktop() && (notifs?.nextCursor || rows.length > 2 || decisions.length) ? rows[0]?.id ?? null : null;
    const chosen = pickedNotif ? notifs?.items.find((n) => n.id === pickedNotif) ?? null : null;
    let notifDetail: NsNotifDetail | null = null;
    if (chosen) {
      const [kind, kc] = kindOf(chosen);
      const legacy = Boolean(agentEntryKind(chosen) || isExternalProposal(chosen));
      const href = notificationWebSourceHref(chosen);
      const open = chosen.disposition === "open";
      const can = (a: NotifAction) => open && chosen.actions.includes(a);
      const buttons: NsNotifDetail["buttons"] = [];
      if (open && href) buttons.push({ key: "open", label: isAfterAdd(chosen) ? AFTER_ADD_LABEL : TARGET_LABELS[chosen.target.kind] ?? TARGET_LABELS.source!, primary: true });
      if (can("accept")) buttons.push({ key: "accept", label: IX.addTask, primary: !href });
      if (can("accept") && can("dismiss")) buttons.push({ key: "dismiss", label: IX.notNeeded, primary: false });
      if (can("snooze")) buttons.push({ key: "snooze", label: IX.snooze, primary: false });
      if (can("handle")) buttons.push({ key: "handle", label: IX.handle, primary: false });
      const src = chosen.sources[0];
      const due = dueText(chosen);
      notifDetail = {
        id: chosen.id, icon: iconOf(chosen), title: chosen.title, kind, kc,
        reason: [chosen.reason, src?.excerpt, due ? nsText(due, lang) : null].filter(Boolean).join(" · "),
        source: src ? { icon: SOURCE_ICONS[src.sourceKind] ?? "bell", text: chosen.object?.name ? { j: [SOURCE_LABELS[src.sourceKind] ?? { ja: "もと", zh: "来源", en: "Source" }, `「${chosen.object.name}」`] } : SOURCE_LABELS[src.sourceKind] ?? { ja: "もと", zh: "来源", en: "Source" } } : null,
        buttons, legacy,
        fullPage: chosen.kind === "suggestion" && !legacy,
        object: chosen.kind === "suggestion" && !legacy && chosen.object ? { name: chosen.object.name, initial: initials(chosen.object.name) } : undefined,
        sourceHref: src && (src.sourceKind === "note" || href?.startsWith("/app/inbox/sources/")) ? `/app/inbox?source=${encodeURIComponent(chosen.id)}` : undefined,
      };
    }
    const status: NsNotifStatus = {
      push: usage,
      quiet: preferences ? { on: preferences.quietHoursEnabled, text: preferences.quietHoursEnabled ? { j: [...(preferences.quietStart && preferences.quietEnd ? [`${preferences.quietStart}–${preferences.quietEnd}`] : []), ...(preferences.meetingException ? [IX.meetingException] : [])] } : IX.quietOff } : null,
      week: week && Object.values(week).some((v) => v > 0) ? week : null,
    };
    return {
      designOnly: false,
      unread: (counts?.threads ?? 0) + (counts?.alerts ?? 0),
      week: null,
      latest,
      counts: { msg: counts?.threads ?? 0, notif: counts?.alerts ?? 0 },
      notificationUnreadByKind: counts?.byKind,
      fresh: cards.items.length === 0 && !cards.nextCursor,
      threads,
      threadTotal: cards.nextCursor ? null : cards.items.length,
      threadsMore: Boolean(cards.nextCursor),
      selectedThread: selected?.id ?? null,
      thread,
      notifs: rows,
      notifTotal: notifs && !notifs.nextCursor ? rows.length : null,
      notifsMore: Boolean(notifs?.nextCursor),
      notifPageSize: NS_INBOX_PAGE_SIZE,
      decisions,
      selectedNotif: pickedNotif,
      detail: notifDetail,
      status,
    };
  }, [actorId, cards, counts, selected, detail, historyCursor, notifs, cardStates, filter, selectedNotif, autoNotif, usage, preferences, week, timeZone, lang]);

  return {
    vm, tab, setTab, error, clearError: () => setError(null),
    pickThread, loadMoreThreads, olderMessages: () => detail?.nextCursor && setHistoryCursor(detail.nextCursor), latestMessages: () => setHistoryCursor(null),
    body, setBody, saveDraft, send, draftState, draftSaving, sending, sendError, muted, toggleMute,
    filter, setFilter, pickNotif, act, markAll, loadMoreNotifs, review, skip, setQuiet, busy: busy || prefBusy,
    raw, now: notifs?.asOf ?? new Date().toISOString(), timeZone, refreshNotifs: () => setNotifAttempt((n) => n + 1),
  };
}

