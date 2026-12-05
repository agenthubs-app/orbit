"use client";

// iOrbit 一级页（新风格）接现有数据：会话列表 / 发送 / 停止 / 实时通道 / 确认卡 / 新建草稿 / @ 记录 / 页面文脈，
// 全部沿用旧 iOrbit 2026（agent/iorbit-2026/IOrbit2026.tsx）的同一组 hook 与接口，只把结果整理成 NsIOrbitVM。
// 页头本月次数 = GET /api/account/usage 的 agent_chat（套餐页同一来源）。
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { answerBlocksOf, type AnswerBlock } from "../../../../../shared/compute/agent-answer-blocks";
import { cardTurnedReminderOn } from "../../../../../shared/compute/agent-reminder";
import { BrowserReminderLine } from "../../orbit-2026/account/ScheduledTaskReminder";
import type { AiPageContextContract } from "../../../../../shared/contract/ai-sessions";
import type { AgentResultDocument } from "../../../../../shared/contract/agent-v1";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { type ReferenceLanguage } from "../../../../../shared/compute/agent-references";
import { AgentActionStatusCard } from "../../agent/agent-action-status-card";
import type { AgentTaskInteractionView } from "../../agent/agent-task-interaction-view-model";
import { groupTodosByContact } from "../../agent/iorbit-0918/iorbit-model";
import { useAgentChat } from "../../agent/iorbit-0918/use-agent-chat";
import { useAgentHistory } from "../../agent/iorbit-0918/use-agent-history";
import { checkPickedReferences, ReferenceChips, type PickerKeys } from "../../agent/iorbit-2026/ReferencePicker";
import refStyles from "../../agent/iorbit-2026/IOrbit2026.module.css";
import { NsReferencePicker, NsReferenceChips, useNsReferenceComposer } from "./NsIOrbitReferences";
import { IO2 } from "./iorbit-secondary-copy";
import { useNsIOrbitSuggestions } from "./iorbit-suggest-live";
import { rememberNsIOrbitResume, takeNsIOrbitResumeDraft } from "./iorbit-open";
import type { OrbitAgentConnectionView, OrbitAgentEventView, OrbitAgentHistoryView, OrbitAgentSuggestView, OrbitAgentTodoResultView } from "../../orbit-agent-route-view-model";
import { standardCopyFor } from "../../orbit-2026/copy/standard";
import { agentLinkHref, agentRecordHref, cancelAgentV1, decideAgentCard, latestCard, memorySettingsHref, regenerateAgentCard, removeAgentCardItem, requestIdOfAssistantMessage, selectAgentOption, useAgentV1Session, useAnswerRecordsGone } from "../../orbit-2026/iorbit/action-preview-client";
import { answerTextOf } from "../../orbit-2026/iorbit/confirmation-card";
import { readIOrbitEntityDraft, type IOrbitEntityDraft } from "../../orbit-2026/iorbit/entity-draft";
import { contactPageContextSource, createContactPageContextLoader } from "../../orbit-2026/iorbit/page-context";
import { Orbit2026Scope } from "../../orbit-2026/ui";
import { useOrbitLanguage } from "../../orbit-language-context";
import { tasksErrorMessage } from "../../tasks/tasks-client";
import type { NsMsg, NsText } from "../ns-text";
import { attOfEntityDraft, attOfRecords, attOfReplyFailure, attOfTaskInteraction, CARD_TX } from "./iorbit-cards";
import type { NsAtt, NsConvGroup, NsConvGroupKey, NsIOrbitVM, NsPart, NsTurn } from "./iorbit-vm";
import { NsAgentCard } from "./NsAgentCard";
import { IO_SUGGESTIONS, type NsComposer, type NsConvMenu, type NsIOrbitActions } from "./NsIOrbitScreen";
import { nsUsesNewPalette, useNsPages } from "../ns-pages-context";
import type { NsSearchLandingContext } from "../global/NsSearchIOrbitLanding";
import { networkApi } from "../../orbit-2026/network/network-api";
import { initials } from "../../orbit-2026/ui/Basics";
import { industryLabel, isIndustryIdCode } from "../../../../../shared/domain/industries";

const LIVE_TX = {
  inConversation: { ja: "会話中", zh: "对话中", en: "In conversation" },
  startedToday: { ja: "今日 {t} から", zh: "今天 {t} 开始", en: "Started today {t}" },
  startedOn: { ja: "{d} から", zh: "{d} 开始", en: "Started {d}" },
  pendingN: { ja: "確認待ち {n}", zh: "待确认 {n}", en: "{n} pending" },
  copiedLink: { ja: "リンクをコピーしました", zh: "已复制链接", en: "Link copied" },
  deleted: { ja: "削除しました", zh: "已删除", en: "Deleted" },
  composing: { ja: "回答をまとめています…", zh: "正在整理回答…", en: "Putting the answer together…" },
  usually: { ja: "通常 1 分以内です", zh: "通常不到 1 分钟", en: "Usually under a minute" },
  sources: { ja: "参照：{list}", zh: "参考：{list}", en: "Sources: {list}" },
  contextOn: { ja: "{route} · {n}人", zh: "{route} · {n}位联系人", en: "{route} · {n} people" },
  contextOff: { ja: "オフ · 人脈ページの情報は送信しません", zh: "关闭 · 不发送人脉页面信息", en: "Off · Contact page data is excluded" },
  searchContext: { ja: "人脈{industry} · {n}人", zh: "人脉{industry} · {n}人", en: "Network{industry} · {n} people" },
  searchIndustry: { ja: " · 業界 {industry}", zh: " · 行业 {industry}", en: " · Industry {industry}" },
  industryUnset: { ja: "未設定", zh: "未设置", en: "Not set" },
  contextFailed: { ja: "このページの人数を確認できません。もう一度お試しください。", zh: "无法确认此页面的人数，请重试。", en: "Could not verify this page's count. Try again." },
  draftReadFailed: { ja: "下書きを確認できません。ページを更新してもう一度お試しください。", zh: "无法读取草稿，请刷新页面后重试。", en: "Could not read the draft. Refresh and try again." },
  draftActionFailed: { ja: "下書きの操作を確認できません。もう一度お試しください。", zh: "无法确认草稿操作，请重试。", en: "Could not confirm the draft action. Try again." },
  draftMissing: { ja: "この会話に確認待ちの下書きはありません。", zh: "此对话没有待确认的草稿。", en: "This conversation has no pending draft." },
  earlier: { ja: "以前のメッセージを読み込む", zh: "加载更早的消息", en: "Load earlier messages" },
  earlierRetry: { ja: "もう一度読み込む", zh: "重试加载", en: "Retry loading" },
  deleteTitle: { ja: "この会話を削除しますか？", zh: "删除此对话？", en: "Delete this conversation?" },
  deleteMessage: { ja: "会話内で追加したタスクや予定は削除されません。", zh: "对话中创建的任务和日程不会删除。", en: "Tasks and events created in this conversation will remain." },
  cancel: { ja: "キャンセル", zh: "取消", en: "Cancel" },
  delete: { ja: "削除", zh: "删除", en: "Delete" },
} satisfies Record<string, NsText>;

type HistoryStore = ReturnType<typeof useAgentHistory>;
type ChatMessage = ReturnType<typeof useAgentChat>["messages"][number];

const tokyoDay = (value: string | Date): string | null => {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone: "Asia/Tokyo", year: "numeric" }).format(date);
};
const localeOf = (language: string) => (language === "ja" ? "ja-JP" : language === "zh" ? "zh-CN" : "en-US");
const dayNo = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/** 会话的时间：今天 = 時刻，本周 = 星期，更早 = M/D（旧 iOrbit 会话列表同一规则）。 */
function stampOf(raw: string, language: string): { section: Exclude<NsConvGroupKey, "pinned">; stamp: string; day: string | null } {
  const today = tokyoDay(new Date())!;
  const day = tokyoDay(raw);
  const monday = dayNo(today) - ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7);
  if (!day) return { day: null, section: "older", stamp: "" };
  const when = new Date(raw);
  const n = dayNo(day);
  if (n === dayNo(today)) return { day, section: "today", stamp: new Intl.DateTimeFormat(localeOf(language), { hour: "2-digit", hour12: false, minute: "2-digit", timeZone: "Asia/Tokyo" }).format(when) };
  if (n >= monday) return { day, section: "week", stamp: new Intl.DateTimeFormat(localeOf(language), { timeZone: "Asia/Tokyo", weekday: "short" }).format(when).replace(/曜日?$/u, "") };
  return { day, section: "older", stamp: `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}` };
}

/** 旧协议的回答正文（可能带 Markdown）：去掉符号，按行分成结论 / 段落 / 要点（与新协议 textBlocks 同一约定）。 */
function legacyTextParts(text: string): NsPart[] {
  const lines = text.split("\n").map((line) => line.replace(/^\s{0,3}#{1,6}\s*/u, "").replace(/\*{1,3}|`+|~~/gu, "").trim()).filter(Boolean);
  const parts: NsPart[] = [];
  let points: { head?: string; text: string }[] = [];
  const flush = () => { if (points.length) parts.push({ items: points, t: "pts" }); points = []; };
  for (const line of lines) {
    const point = /^(?:[・•●▪◦]|[-–—*+]\s|\d+[.)]\s)\s*(.*)$/u.exec(line);
    if (point) { points.push({ text: point[1]!.trim() }); continue; }
    flush();
    parts.push({ t: "p", text: line });
  }
  flush();
  if (parts.length > 1 && parts[0]!.t === "p") parts[0] = { t: "concl", text: (parts[0] as { text: string }).text };
  return parts;
}

/** 新协议回答块 → 结论 / 段落 / 要点 / 记录卡 / 「没做的部分」。 */
function blockParts(blocks: readonly AnswerBlock[], key: string, ctx: { expanded: ReadonlySet<string>; toggle(k: string): void; gone: ReadonlySet<string>; language: OrbitLanguage; navigate(href: string): void }): NsPart[] {
  const ui = standardCopyFor(ctx.language).aiCard;
  return blocks.flatMap((block, index): NsPart[] => {
    if (block.type === "conclusion") return [{ t: "concl", text: block.text }];
    if (block.type === "paragraph") return [{ t: "p", text: block.text }];
    if (block.type === "points") return [{ items: block.items, t: "pts" }];
    if (block.type === "records") {
      const k = `${key}:${index}`;
      return [{ att: attOfRecords(block, k, { caption: block.caption ?? "", expanded: ctx.expanded.has(k), gone: ctx.gone, goneWord: ui.recordGone, hrefOf: agentRecordHref, navigate: ctx.navigate, toggle: () => ctx.toggle(k) }), t: "att" }];
    }
    // 「这次没做的部分」：设计稿没有这张卡，用同一个 .att 框（头 = 标题，身 = 每条一句，脚 = 去设置 ›）。
    const go = block.go ? memorySettingsHref(block.go.memoryId) : null;
    const att: NsAtt = {
      icon: "note", key: `${key}:note:${index}`, title: block.title,
      pl: block.items.map((item) => [item.quote ? `「${item.quote}」` : "", item.text, item.action ? ` ${item.action}` : ""].join("")),
      ...(go && block.go ? { foot: { buttons: [], link: { label: block.go.label, onClick: () => ctx.navigate(go) } } } : {}),
    };
    return [{ att, t: "att" }];
  });
}

type SpeechRecognitionLike = { lang: string; interimResults: boolean; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
/** 浏览器自带的语音输入（不调 AI）；不支持的浏览器不显示（同旧 iOrbit）。 */
function useDictation(language: string, onText: (text: string) => void) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const ref = useRef<SpeechRecognitionLike | null>(null);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setSupported(Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition));
    return () => ref.current?.stop();
  }, []);
  const toggle = () => {
    if (listening) { ref.current?.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = language === "zh" ? "zh-CN" : language === "en" ? "en-US" : "ja-JP";
    recognition.interimResults = false;
    recognition.onresult = (event) => { const text = Array.from(event.results).map((result) => result[0]?.transcript ?? "").join(""); if (text) onText(text); };
    recognition.onend = () => setListening(false);
    ref.current = recognition;
    setListening(true);
    recognition.start();
  };
  return { listening, supported, toggle };
}

/** 本月和 iOrbit 的对话次数（GET /api/account/usage 的 agent_chat：已用 / 上限）。读不到 = null（页头不画）。 */
function useChatUsage(refreshKey: unknown) {
  const [usage, setUsage] = useState<NsIOrbitVM["usage"]>(null);
  const [pending, setPending] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/account/usage", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { data?: { items?: { feature: string; used: number; limit: number }[] } } | null) => {
        const item = body?.data?.items?.find((entry) => entry.feature === "agent_chat");
        if (!item || !Number.isFinite(item.limit) || !(item.limit > 0)) { setUsage(null); return; }
        setUsage({ left: Math.max(0, item.limit - item.used), pct: Math.min(100, Math.round((item.used / item.limit) * 100)), used: item.used });
      }).catch(() => { if (!controller.signal.aborted) setUsage(null); })
      .finally(() => { if (!controller.signal.aborted) setPending(false); });
    return () => controller.abort();
  }, [refreshKey]);
  return { usage, pending };
}

function legacyPanel(message: Extract<ChatMessage, { role: "assistant" }>, key: string, navigate: (href: string) => void): NsAtt | null {
  if (!message.items.length) return null;
  const items = message.items as readonly unknown[];
  if (message.kind === "todos") {
    const groups = groupTodosByContact(items.filter((item): item is OrbitAgentTodoResultView => Boolean(item) && typeof item === "object" && "due" in (item as object)));
    return {
      icon: "task", key, n: { t: CARD_TX.people, p: { n: groups.length } }, title: message.panelTitle || "",
      items: groups.map((group) => ({ initial: [...group.contactName][0] ?? "·", key: group.key, meta: group.items.map((item) => item.title).join(" · "), title: group.contactName, ...(group.contactId ? { go: () => navigate(`/app/contacts/${encodeURIComponent(group.contactId!)}`) } : {}) })),
    };
  }
  if (message.kind === "people") {
    const rows = items.flatMap((item) => (item && typeof item === "object" && "connection" in item ? [item as { connection: OrbitAgentConnectionView; reason: string }] : []));
    return {
      icon: "users", key, n: { t: CARD_TX.people, p: { n: rows.length } }, title: message.panelTitle || "",
      items: rows.map(({ connection, reason }, index) => ({ go: () => navigate(`/app/contacts/${encodeURIComponent(connection.id)}`), initial: connection.initial || ([...connection.displayName][0] ?? "·"), key: connection.id || `${index}`, meta: [[connection.title, connection.company].filter(Boolean).join(" · "), reason].filter(Boolean).join(" · "), title: connection.displayName })),
    };
  }
  const rows = items.flatMap((item) => (item && typeof item === "object" && "event" in item ? [item as { event: OrbitAgentEventView; reason: string }] : []));
  return {
    icon: "ticket", key, n: { t: CARD_TX.items, p: { n: rows.length } }, title: message.panelTitle || "",
    items: rows.map(({ event, reason }, index) => {
      const day = tokyoDay(event.startsAt);
      return { go: () => navigate(`/events/${encodeURIComponent(event.code)}`), key: event.code || `${index}`, meta: [day ? `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}` : "", event.place, reason].filter(Boolean).join(" · "), title: event.name };
    }),
  };
}

export function useNsIOrbitLive({ accountName, agentV1, initialHistoryOpen }: { accountName: string | null; agentV1: boolean; initialHistoryOpen: boolean }): { vm: NsIOrbitVM; act: NsIOrbitActions; initializing: boolean } {
  const searchEnabled = nsUsesNewPalette(useNsPages());
  const { language, t: oldT } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const pick = (text: NsText) => (lang === "ja" ? text.ja : lang === "zh" ? text.zh : text.en);
  const suggests = useMemo<OrbitAgentSuggestView[]>(() => IO_SUGGESTIONS.map((s) => ({ icon: s.icon, label: pick(s.label), q: pick(s.q) })), [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  const history = useAgentHistory();
  const chat = useAgentChat({ agentV1, history: {
    historyMutationQueue: history.historyMutationQueue,
    setHistoryFeedback: history.setHistoryFeedback,
    setSessionGroups: history.setSessionGroups,
    setStoredSessions: history.setStoredSessions,
    storedSessionsRef: history.storedSessionsRef,
  }, suggests });
  const v1 = useAgentV1Session(chat.activeSessionId, agentV1);
  const v1Of = (message: ChatMessage | undefined) => (agentV1 && message?.role === "assistant" ? message.v1RequestId ?? requestIdOfAssistantMessage(message.id) : null);
  const v1Key = agentV1 ? chat.messages.map((message) => v1Of(message)).filter((id): id is string => Boolean(id)).join(",") : "";
  const loadV1 = v1.load;
  useEffect(() => { if (v1Key) loadV1(v1Key.split(",")); }, [v1Key, loadV1]);
  const gone = useAnswerRecordsGone(v1.documents, agentV1);
  history.bindChat({
    activeSessionIdRef: chat.activeSessionIdRef, navigate: chat.navigate, setActiveQ: chat.setActiveQ,
    setActiveSessionId: chat.setActiveSessionId, setChatOpen: chat.setChatOpen, setHistOpen: chat.setHistOpen,
    setMessages: chat.setMessages, setPanel: chat.setPanel, setThinking: chat.setThinking,
  });

  const [mobileList, setMobileListState] = useState(initialHistoryOpen);
  const setMobileList = useCallback((open: boolean) => {
    setMobileListState(open);
    try { if (open) window.history.pushState({ nsIOrbitList: 1 }, ""); else if ((window.history.state as { nsIOrbitList?: number } | null)?.nsIOrbitList) window.history.back(); } catch { /* 浏览器不让写历史 = 只切状态 */ }
  }, []);
  useEffect(() => {
    const pop = (e: PopStateEvent) => setMobileListState(Boolean((e.state as { nsIOrbitList?: number } | null)?.nsIOrbitList));
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const toggle = useCallback((k: string) => setExpanded((cur) => { const next = new Set(cur); if (next.has(k)) next.delete(k); else next.add(k); return next; }), []);
  const [toast, setToast] = useState<{ text: NsMsg; tone?: "bad" } | null>(null);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(null), 4000); return () => window.clearTimeout(timer); }, [toast]);

  // ——— 页面文脈（人脈页带来的「这页的人」）与 新建草稿（/api/ai/entity-drafts）：同旧 iOrbit ———
  const [contextEnabled, setContextEnabled] = useState(false);
  const [pageContext, setPageContext] = useState<AiPageContextContract | null>(null);
  const [contextError, setContextError] = useState(false);
  const loaderRef = useRef<ReturnType<typeof createContactPageContextLoader> | null>(null);
  loaderRef.current ??= createContactPageContextLoader();
  const loader = loaderRef.current;
  useEffect(() => () => loader.clear(), [loader]);
  const [source, setSource] = useState<string[] | null>(null);
  const [prefillOrigin, setPrefillOrigin] = useState<NonNullable<typeof chat.agentPrefill>["origin"]>(null);
  const [searchPeople, setSearchPeople] = useState<NsSearchLandingContext["people"]>([]);
  useEffect(() => {
    setSearchPeople([]);
    if (!searchEnabled || !chat.agentPrefill || !contextEnabled || !pageContext || !source) return;
    let alive = true;
    const params = new URLSearchParams({ limit: "3" });
    for (const industry of source) params.append("industry", industry);
    void networkApi.page(params.toString()).then((result) => {
      if (alive && result.ok) setSearchPeople(result.data.items.map((person) => ({ id: person.id, initial: initials(person.displayName), avatar: person.avatar })));
    });
    return () => { alive = false; };
  }, [searchEnabled, chat.agentPrefill, contextEnabled, pageContext, source]);
  const [draft, setDraft] = useState<IOrbitEntityDraft | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftError, setDraftError] = useState<NsText | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const draftBusyRef = useRef(false);
  const [requestedDraftId, setRequestedDraftId] = useState<string | null>(null);
  useEffect(() => { const id = new URLSearchParams(window.location.search).get("draftId"); setRequestedDraftId(id && id.length <= 160 ? id : null); }, []);
  useEffect(() => {
    const sessionId = chat.activeSessionId;
    setDraft(null); setDraftLoaded(false); setDraftError(null);
    if (!sessionId || chat.thinking) return;
    const controller = new AbortController();
    void fetch(`/api/ai/entity-drafts?conversationId=${encodeURIComponent(sessionId)}`, { credentials: "same-origin", signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error("DRAFT_READ_FAILED"); return response.json() as Promise<unknown>; })
      .then((body) => {
        if (controller.signal.aborted) return;
        if (!body || typeof body !== "object" || !("data" in body)) throw new Error("DRAFT_READ_INVALID");
        setDraft(readIOrbitEntityDraft((body.data as { draft?: unknown } | null)?.draft));
        setDraftLoaded(true);
      }).catch(() => { if (!controller.signal.aborted) setDraftError(LIVE_TX.draftReadFailed); });
    return () => controller.abort();
  }, [chat.activeSessionId, chat.thinking]);
  const resolveDraft = async (action: "confirm" | "cancel") => {
    if (!draft || draft.state !== "pending_confirmation" || draftBusyRef.current) return;
    draftBusyRef.current = true; setDraftBusy(true); setDraftError(null);
    try {
      const response = await fetch(`/api/ai/entity-drafts/${encodeURIComponent(draft.draftId)}`, { body: JSON.stringify({ action }), credentials: "same-origin", headers: { "content-type": "application/json" }, method: "POST" });
      const body: unknown = await response.json().catch(() => null);
      const next = body && typeof body === "object" && "data" in body ? readIOrbitEntityDraft((body.data as { draft?: unknown } | null)?.draft) : null;
      if (!response.ok || !next || next.draftId !== draft.draftId) throw new Error("DRAFT_ACTION_UNCONFIRMED");
      setDraft(next);
    } catch { setDraftError(LIVE_TX.draftActionFailed); } finally { draftBusyRef.current = false; setDraftBusy(false); }
  };

  // ——— 输入条：@ 记录（协议 3）、语音、⌘Z ———
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const refLanguage: ReferenceLanguage = lang === "ja" || lang === "en" ? lang : "zh";
  const refs = useNsReferenceComposer(chat.chatDraft, chat.setChatDraft, refLanguage);
  const pickerKeys = useRef<PickerKeys | null>(null);
  const refBindings = refs.bindings;
  const markGone = refs.markGone;
  useEffect(() => {
    if (!agentV1 || !refBindings.length) return;
    const check = () => { if (document.visibilityState === "visible") void checkPickedReferences(refBindings).then((g) => { if (g.size) markGone(g); }).catch(() => undefined); };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => { document.removeEventListener("visibilitychange", check); window.removeEventListener("focus", check); };
  }, [agentV1, refBindings, markGone]);
  const oncePrefill = useRef(false);
  useEffect(() => {
    if (!chat.agentPrefill || oncePrefill.current) return;
    oncePrefill.current = true;
    chat.setChatDraft(chat.agentPrefill.query);
    setPrefillOrigin(chat.agentPrefill.origin);
    setSource(contactPageContextSource(chat.agentPrefill.returnTo));
    inputRef.current?.focus();
  }, [chat.agentPrefill, chat.setChatDraft]);
  const resetContext = () => { loader.clear(); setContextEnabled(false); setPageContext(null); setContextError(false); };
  const enableContext = async (enabled: boolean) => {
    resetContext();
    if (!enabled || !source) return;
    try { const context = await loader.resolve(source); if (!context) return; setPageContext(context); setContextEnabled(true); } catch { setContextError(true); }
  };
  const placeCaret = (result: { caret: number }) => requestAnimationFrame(() => { const input = inputRef.current; if (!input) return; input.focus(); input.setSelectionRange(result.caret, result.caret); });
  const send = () => {
    const sent = refs.forSend(chat.chatDraft);
    const query = sent.message;
    if (!query || chat.thinking || (contextEnabled && !pageContext)) return;
    chat.setChatDraft(""); refs.clear(); chat.setAgentPrefill(null);
    void chat.ask(query, undefined, prefillOrigin ?? undefined, contextEnabled ? pageContext ?? undefined : undefined, agentV1 ? sent.references : undefined);
    setPrefillOrigin(null); resetContext();
  };
  const suggest = (query: string) => {
    if (chat.thinking || (contextEnabled && !pageContext)) return;
    chat.setAgentPrefill(null); setPrefillOrigin(null);
    void chat.ask(query, undefined, undefined, contextEnabled ? pageContext ?? undefined : undefined);
    resetContext();
  };
  const reset = () => { chat.setAgentPrefill(null); setPrefillOrigin(null); refs.clear(); resetContext(); setSource(null); setRequestedDraftId(null); setMobileListState(false); };
  const newChat = () => { reset(); chat.newChat(); };
  const dictation = useDictation(lang, (text) => { chat.setChatDraft(`${chat.chatDraft}${chat.chatDraft ? " " : ""}${text}`); inputRef.current?.focus(); });
  const referencePicker = (mobile: boolean) => agentV1 && refs.picker ? <NsReferencePicker key={refs.picker.mode} composer={refs} language={refLanguage} keysRef={pickerKeys} onPicked={placeCaret} mobile={mobile} /> : null;
  const referenceChips = (mobile: boolean) => agentV1 && refs.bindings.length ? refs.bindings.some(binding => binding.gone) ? <Orbit2026Scope language={lang} className={`${refStyles.scope} ns-refs-chips`}><ReferenceChips composer={refs} language={refLanguage} t={oldT} onRemoved={() => inputRef.current?.focus()} /></Orbit2026Scope> : <NsReferenceChips bindings={refs.bindings} language={refLanguage} mobile={mobile} remove={binding => { refs.remove(binding); inputRef.current?.focus(); }} /> : null;
  const { usage, pending: usagePending } = useChatUsage(chat.thinking ? "busy" : `${chat.messages.length}`);
  const [opened, setOpened] = useState(false);
  const initialReadPending = chat.initializing || (history.historyPageLoading && !history.storedHistory.length) || usagePending;
  useEffect(() => { if (!initialReadPending) setOpened(true); }, [initialReadPending]);
  const lastMessage = chat.messages.at(-1);
  const unavailable = lastMessage?.role === "assistant" && lastMessage.retryRequest && lastMessage.failureKind && lastMessage.failureKind !== "other";
  const composer: NsComposer = {
    atLimit: usage?.left === 0,
    chips: referenceChips(false),
    chipsMobile: referenceChips(true),
    disabled: Boolean(unavailable) || chat.thinking || usage?.left === 0 || (contextEnabled && !pageContext),
    ...(unavailable ? { unavailable: { busy: chat.retryingSend || chat.thinking, retry: () => { if (!chat.thinking && !chat.retryingSend) void chat.ask(lastMessage.retryRequest!, chat.messages.length - 1); } } } : {}),
    inputRef,
    mic: { listening: dictation.listening, supported: dictation.supported, toggle: dictation.toggle },
    onKeyDown: (e) => {
      if (agentV1 && refs.picker && pickerKeys.current?.onKeyDown(e)) return true;
      if (agentV1 && (e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey && refs.undo(chat.chatDraft)) { e.preventDefault(); return true; }
      return false;
    },
    picker: referencePicker(false),
    pickerMobile: referencePicker(true),
    ...(agentV1 ? { plus: { expanded: Boolean(refs.picker), onClick: () => { if (refs.picker) refs.close(); else { refs.openPlus(inputRef.current?.selectionStart ?? chat.chatDraft.length); inputRef.current?.focus(); } } } } : {}),
    send,
    set: (value, caret) => { if (agentV1) { if (refs.picker?.mode === "plus") refs.setPlusQuery(value); else refs.onTextChange(value, caret ?? value.length); } else chat.setChatDraft(value); },
    value: agentV1 && refs.picker?.mode === "plus" ? refs.query : chat.chatDraft,
  };

  // ——— 会话列表 ———
  const byId = useMemo(() => new Map(history.storedHistory.map((item) => [item.id, item])), [history.storedHistory]);
  const sessionDates = useMemo(() => new Map(history.storedSessions.map((s) => [s.id, s])), [history.storedSessions]);
  const groups = useMemo<NsConvGroup[]>(() => {
    const out = new Map<NsConvGroupKey, NsConvGroup>([["pinned", { key: "pinned", rows: [] }], ["today", { key: "today", rows: [] }], ["week", { key: "week", rows: [] }], ["older", { key: "older", rows: [] }]]);
    for (const item of history.storedHistory) {
      const stored = sessionDates.get(item.sessionId ?? "");
      const raw = stored ? stored.updatedAt || stored.createdAt : "";
      const s = stampOf(raw, lang);
      const section: NsConvGroupKey = item.pinned ? "pinned" : s.section;
      out.get(section)!.rows.push({ id: item.id, on: Boolean(item.sessionId) && item.sessionId === chat.activeSessionId, pinned: Boolean(item.pinned), stamp: s.day ? s.stamp : item.date ?? "", title: item.title });
    }
    return [...out.values()].filter((g) => g.rows.length);
  }, [history.storedHistory, sessionDates, chat.activeSessionId, lang]);
  const latest = useMemo(() => {
    let best: { title: string; stamp: string; at: number } | null = null;
    for (const item of history.storedHistory) {
      const stored = sessionDates.get(item.sessionId ?? "");
      const raw = stored ? stored.updatedAt || stored.createdAt : "";
      const at = Date.parse(raw);
      if (!Number.isFinite(at) || (best && best.at >= at)) continue;
      best = { at, stamp: stampOf(raw, lang).stamp, title: item.title };
    }
    return best ? { stamp: best.stamp, title: best.title } : null;
  }, [history.storedHistory, sessionDates, lang]);
  const pickRow = (id: string) => { const item = byId.get(id); if (!item) return; reset(); chat.pickHistory(item as OrbitAgentHistoryView); };
  const menu: NsConvMenu = {
    copyLink: (id) => {
      const item = byId.get(id);
      if (!item?.sessionId) return;
      void navigator.clipboard?.writeText(`${window.location.origin}/app/agent?session=${encodeURIComponent(item.sessionId)}`).then(() => setToast({ text: LIVE_TX.copiedLink })).catch(() => undefined);
    },
    groups: history.sessionGroups.map((g) => ({ id: g.id, name: g.name })),
    inGroup: (id) => Boolean(byId.get(id)?.groupId),
    moveTo: (id, groupId) => { const item = byId.get(id); if (item) history.moveHistorySession(item, groupId); },
    pinned: (id) => Boolean(byId.get(id)?.pinned),
    remove: (id) => { const item = byId.get(id); if (item) history.deleteHistorySession(item); },
    rename: (id, title) => { const item = byId.get(id); if (item) history.renameHistorySession(item, title); },
    togglePin: (id) => { const item = byId.get(id); if (item) history.togglePinnedHistorySession(item); },
  };
  const [search, setSearchState] = useState(history.historyQuery);
  const setHistoryQuery = history.setHistoryQuery;
  useEffect(() => { const timer = window.setTimeout(() => setHistoryQuery(search), 250); return () => window.clearTimeout(timer); }, [search, setHistoryQuery]);

  // ——— 对话 ———
  const navigate = chat.navigate;
  const inChat = chat.messages.length > 0 || chat.thinking;
  const activeTitle = history.storedHistory.find((item) => item.sessionId === chat.activeSessionId)?.title;
  const firstQuestion = chat.messages.find((m) => m.role === "user")?.text;
  let waiting = 0;
  const turns: NsTurn[] = [];
  chat.messages.forEach((message, index) => {
    const key = message.id ?? `${message.role}:${index}`;
    if (message.role === "user") {
      const next = v1Of(chat.messages[index + 1]);
      const queued = next && v1.documents.get(next)?.status === "queued" ? standardCopyFor(lang).aiCard.queued : undefined;
      turns.push({ key, text: message.text, who: "me", ...(queued ? { queued } : {}) });
      return;
    }
    const parts: NsPart[] = [];
    const requestId = v1Of(message);
    if (requestId) {
      const doc: AgentResultDocument | undefined = v1.documents.get(requestId);
      const fromDoc = doc?.actionPreview;
      const card = latestCard(fromDoc, fromDoc ? v1.cards.get(fromDoc.actionId) : undefined);
      const running = !doc || doc.status === "running" || doc.status === "queued";
      const ui = standardCopyFor(lang).aiCard;
      if (running) {
        if (doc?.status !== "queued") { const stage = v1.stages.get(requestId) ?? null; parts.push({ note: ui.progressNote, phase: stage === "reading" ? 0 : stage === "web" ? 1 : 2, stop: () => void cancelAgentV1(requestId), t: "prog", text: stage === "reading" ? ui.progressReading : stage === "web" ? ui.progressWeb : ui.progressComposing }); }
      } else {
        const blocks = answerBlocksOf(doc, Boolean(card));
        const previous = chat.messages[index - 1];
        if (blocks) parts.push(...blockParts(blocks, key, { expanded, gone, language: lang, navigate, toggle }));
        else if (doc.status === "failed" || doc.status === "cancelled") parts.push({ att: attOfReplyFailure(`${key}:failed`, doc.status === "cancelled", previous?.role === "user" ? () => void chat.ask(previous.text) : null, chat.thinking), t: "att" });
        else { const text = answerTextOf(doc, Boolean(card)); if (text) parts.push(...legacyTextParts(text)); }
        if (doc.clarifications?.length) {
          const shown = doc.clarifications.filter((c) => c.options.length > 0 && c.kind !== "entry");
          const sessionId = chat.activeSessionId;
          for (const set of shown) parts.push({ disabled: !v1.online || !sessionId || set.state !== "open", hint: set.state === "open" ? ui.typeToAnswer : undefined, options: set.options.map((o) => ({ key: o.optionId, label: o.label, on: set.selectedOptionId === o.optionId, onClick: () => { if (sessionId) void selectAgentOption({ clarificationId: set.clarificationId, optionId: o.optionId, requestId, sessionId }); } })), t: "clar" });
        }
        if (card) {
          if (card.status === "awaiting_confirmation" || card.status === "deferred") waiting += 1;
          parts.push({ node: <NsAgentCard secondary basis={doc.answer?.basis} key={card.actionId} card={card} language={lang} online={v1.online} navigate={navigate}
            onDecide={async (decision, operationId) => { const r = await decideAgentCard(card, decision, operationId); v1.noteCard(r.card); return r.ok; }}
            onRegenerate={async () => { const r = await regenerateAgentCard(card); v1.noteCard(r.card); return r.ok; }}
            onRemove={async (operationId) => { const r = await removeAgentCardItem(card, operationId); v1.noteCard(r.card); return r.ok; }} />, t: "el" });
          // AG16：卡打开了任务提醒时，卡下一行说这个浏览器会不会提醒（旧组件，NSW4 换新）。
          if (cardTurnedReminderOn(card)) parts.push({ node: <BrowserReminderLine afterCard language={lang} />, t: "node" });
        }
        const onlyNote = Boolean(blocks?.length) && blocks!.every((b) => b.type === "note");
        const basis = doc.answer?.basis;
        const one = basis && basis.links.length === 1 ? agentLinkHref(basis.links[0]!) : null;
        const chips = (doc.answer?.memoryUse ?? []).map((chip) => ({ key: `${chip.kind}:${chip.memoryId}`, text: chip.kind === "skipped" ? chip.text : `${chip.text} ${ui.memoryEdit} ›`, ...(chip.kind === "skipped" ? {} : { go: () => navigate(memorySettingsHref(chip.memoryId)) }) }));
        const copy = doc.answer?.text && !onlyNote ? answerTextOf(doc, false) : undefined;
        if (basis || chips.length || copy) parts.push({ chips, copy, t: "refs", text: basis?.text, ...(one ? { go: () => navigate(one) } : {}) });
      }
    } else {
      if (message.retryRequest) {
        parts.push({ att: attOfReplyFailure(`${key}:failed`, Boolean(message.stopped), () => void chat.ask(message.retryRequest!, index), chat.thinking), t: "att" });
      } else {
        if (message.note) parts.push({ t: "p", text: message.note });
        parts.push(...legacyTextParts(message.text));
        if (message.taskInteraction) {
          const interaction: AgentTaskInteractionView = message.taskInteraction;
          const ops = chat.taskSuggestions.forInteraction(interaction);
          if (interaction.state === "suggested") waiting += 1;
          const due = interaction.dueAt ? `${pick(CARD_TX.due).replace("{d}", new Intl.DateTimeFormat(localeOf(lang), { day: "numeric", hour: "2-digit", minute: "2-digit", month: "numeric", timeZone: "Asia/Tokyo" }).format(new Date(interaction.dueAt)))}` : null;
          parts.push({ att: attOfTaskInteraction(interaction, { busy: ops.busy, due, error: ops.error ? tasksErrorMessage(ops.error, lang) : null, open: navigate, resolve: (action) => void ops.onResolve(action) }), t: "att" });
        }
        const panel = legacyPanel(message, `${key}:panel`, navigate);
        if (panel?.items?.length) parts.push({ att: panel, t: "att" });
        if (message.runId && message.actionIds?.length) parts.push({ node: <AgentActionStatusCard actionIds={message.actionIds} language={lang} navigate={navigate} runId={message.runId} showRunDetails={false} />, t: "node" });
        const refsList = message.evidenceRefs?.map((ref) => ref.label).join(" · ");
        parts.push({ copy: message.text, t: "refs", ...(refsList ? { text: `${pick(LIVE_TX.sources).replace("{list}", refsList)}` } : {}) });
      }
    }
    if (parts.length) turns.push({ key, parts, who: "ai" });
  });
  const last = chat.messages[chat.messages.length - 1];
  if (chat.thinking && (!last || last.role === "user")) turns.push({ key: "thinking", parts: [{ note: LIVE_TX.usually, stop: chat.stopResponse, t: "prog", text: LIVE_TX.composing }], who: "ai" });
  const draftParts: NsPart[] = [];
  if (draft && (!requestedDraftId || requestedDraftId === draft.draftId)) {
    if (draft.state === "pending_confirmation") waiting += 1;
    draftParts.push({ att: attOfEntityDraft(draft, draftBusy, (action) => void resolveDraft(action)), t: "att" });
  }
  if (requestedDraftId && draftLoaded && draft?.draftId !== requestedDraftId) draftParts.push({ t: "line", text: LIVE_TX.draftMissing, tone: "bad" });
  if (draftError) draftParts.push({ t: "line", text: draftError, tone: "bad" });
  if (draftParts.length) turns.push({ key: "entity-draft", parts: draftParts, who: "ai" });
  useEffect(() => { if (requestedDraftId && draft?.draftId === requestedDraftId) requestAnimationFrame(() => document.querySelector(`[data-orbit-agent-card="draft:${CSS.escape(requestedDraftId)}"]`)?.scrollIntoView({ block: "center" })); }, [draft?.draftId, requestedDraftId]);

  const started = chat.activeSessionId ? sessionDates.get(chat.activeSessionId)?.createdAt : undefined;
  const startedSub: NsMsg | null = started ? (() => {
    const s = stampOf(started, lang);
    return s.section === "today" ? { p: { t: s.stamp }, t: LIVE_TX.startedToday } : s.day ? { p: { d: s.stamp }, t: LIVE_TX.startedOn } : null;
  })() : null;
  const sub: NsMsg | null = startedSub && waiting ? { j: [startedSub, { p: { n: waiting }, t: LIVE_TX.pendingN }] } : waiting ? { p: { n: waiting }, t: LIVE_TX.pendingN } : startedSub;
  const titlePending = !activeTitle && Boolean(chat.activeSessionId) && history.historyPageLoading && !history.storedHistory.length;

  const suggestions = useNsIOrbitSuggestions(!inChat);
  // 手机全屏（12-05）：生成中 / 有未发送文字 → 记住会话，下次从底栏打开回到这里；否则下次 = 新会话。
  useEffect(() => { rememberNsIOrbitResume(chat.activeSessionId, chat.thinking, chat.chatDraft); }, [chat.activeSessionId, chat.thinking, chat.chatDraft]);
  const resumeSession = chat.activeSessionId;
  const setResumeDraft = chat.setChatDraft;
  useEffect(() => { const text = takeNsIOrbitResumeDraft(resumeSession); if (text) setResumeDraft((cur: string) => cur || text); }, [resumeSession, setResumeDraft]);

  const vm: NsIOrbitVM = {
    suggestions,
    secondary: inChat || mobileList || usage?.left === 0,
    chat: inChat ? { sub, title: activeTitle || (titlePending ? " " : firstQuestion || pick(LIVE_TX.inConversation)) } : null,
    earlier: chat.earlier.hasMore || chat.earlier.status === "error" ? { disabled: chat.earlier.status === "loading", label: chat.earlier.status === "error" ? LIVE_TX.earlierRetry : LIVE_TX.earlier, onClick: () => void chat.loadEarlier() } : undefined,
    groups,
    hasMore: history.historyPageHasMore,
    ...(typeof history.historyPageTotal === "number" && history.storedSessions.length ? { historyCount: { t: IO2.historyCount, p: { shown: history.storedSessions.length, total: history.historyPageTotal } } } : {}),
    inChat,
    latest,
    listState: history.historyReadError ? "error" : history.historyPageLoading && !history.storedHistory.length ? "loading" : "ready",
    loadingMore: history.historyPageLoading && history.storedHistory.length > 0,
    name: accountName ? accountName.split(/\s+/u)[0] ?? null : null,
    noConversations: !history.historyPageLoading && !history.historyReadError && !history.storedHistory.length && !history.historyQuery && !search,
    turns,
    usage,
    usagePending,
  };

  const feedback = history.historyFeedback;
  const shownToast = history.pendingUndo ? { text: LIVE_TX.deleted, undo: () => void history.undoDeletedHistorySession() }
    : history.historyDeleteError ? { text: history.historyDeleteError, tone: "bad" as const }
      : feedback ? { text: feedback.text, ...(feedback.kind === "error" ? { tone: "bad" as const } : {}) } : toast;
  const pendingDelete = history.pendingDeleteHistory;
  const deleteSummary = history.storedSessions.find(session => session.id === pendingDelete?.sessionId);
  const deleteStamp = deleteSummary ? stampOf(deleteSummary.updatedAt, lang) : null;
  const deleteDetail = [deleteStamp ? (deleteStamp.section === "today" ? `${pick({ ja: "今日", zh: "今天", en: "Today" })} ${deleteStamp.stamp}` : deleteStamp.stamp) : "", deleteSummary?.lastMessagePreview ? `「${deleteSummary.lastMessagePreview}」` : ""].filter(Boolean).join(" · ");
  const act: NsIOrbitActions = {
    composer,
    ...(searchEnabled && chat.agentPrefill && source ? { searchLanding: {
      query: chat.agentPrefill.query,
      context: {
        on: contextEnabled,
        label: contextError ? LIVE_TX.contextFailed : contextEnabled && pageContext ? { t: LIVE_TX.searchContext, p: {
          n: pageContext.count,
          industry: source.length ? pick(LIVE_TX.searchIndustry).replace("{industry}", source.map((id) => isIndustryIdCode(id) ? industryLabel(id, lang) : pick(LIVE_TX.industryUnset)).join(", ")) : "",
        } } : LIVE_TX.contextOff,
        people: contextEnabled ? searchPeople : [],
        toggle: () => void enableContext(!contextEnabled),
      },
    } } : {}),
    context: source ? { error: contextError ? LIVE_TX.contextFailed : null, on: contextEnabled, text: contextEnabled && pageContext ? { p: { n: pageContext.count, route: `${pageContext.route}${source.length ? ` · ${source.join(", ")}` : ""}` }, t: LIVE_TX.contextOn } : LIVE_TX.contextOff, toggle: () => void enableContext(!contextEnabled) } : null,
    ...(pendingDelete ? { deleteConfirmation: { id: pendingDelete.id, title: pendingDelete.title, detail: deleteDetail, busy: Boolean(history.historyMutationSessionId), confirm: () => void history.confirmDeleteHistorySession(), cancel: () => history.setPendingDeleteHistory(null) } } : {}),
    menu,
    mobileList,
    more: () => { if (!history.historyPageLoading) void history.loadMoreHistory(); },
    newChat,
    pick: pickRow,
    retryList: history.retryHistoryRead,
    search,
    setMobileList,
    setSearch: setSearchState,
    suggest,
    toast: shownToast,
  };
  // History chooses fresh/home, the restored session chooses home/chat, and
  // usage chooses the quota variant. Once opened, search/background reads keep
  // the ready page mounted and use their own data-slot skeletons.
  return { act, vm, initializing: !opened };
}
