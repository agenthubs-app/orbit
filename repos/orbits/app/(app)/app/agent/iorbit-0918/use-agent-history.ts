"use client";

// iOrbit（对话域）历史记录状态 hook：从 `../orbit-real-agent.tsx` 与
// `./use-agent-chat.ts` 逐字搬入的会话列表 / 分组 / 置顶 / 重命名 / 删除 /
// 乐观写队列 / toast 反馈 / 跨标签 `window.focus` 刷新。
//
// 归属划分（任务 1c）：会话列表与分组的**唯一所有者**是本 hook——
// `storedSessions` / `storedSessionsRef` / `sessionGroups` /
// `historyMutationQueue` / `historyFeedback` 都只在这里声明一次，
// `use-agent-chat` 通过入参拿到这几个 setter / ref（不再自己持有一份）。
// 反方向（删除当前会话后要清空对话线程）走 `bindChat` 注册的桥接对象，
// 因为两个 hook 互相需要对方的一小块，而 state 不允许复制。
// 行为零改动：被搬的语句本体逐字保留，唯一的文本改动是删除当前会话那段
// 对话侧重置改为 `chat.` 前缀（见任务报告）。
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import type {
  AiSessionGroupContract,
  AiSessionOrganizationContract,
} from "../../../../../shared/contract/ai-sessions";
import type { OrbitAgentHistoryView } from "../../orbit-agent-route-view-model";
import { FRESH, answerFresh, lastAnswer, rememberAnswer } from "../../orbit-last-answer";
import { useSharedReadAccount } from "../../orbit-shared-read-account";
import { useOrbitLanguage } from "../../orbit-language-context";
import { createAgentChatSessionMutationQueue } from "../agent-chat-session-mutations";
import {
  createAgentChatGroup,
  deleteAgentChatGroup,
  loadAgentChatGroups,
  patchAgentChatSessionOrganization,
  renameAgentChatGroup,
} from "../agent-chat-history-organization";
import {
  AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY,
  agentChatHistorySessionsToHistory,
  createAgentSessionId,
  deleteStoredAgentChatSession,
  restoreStoredAgentChatSession,
  loadStoredAgentChatSessions,
  upsertAgentChatSummary,
  type AgentHistoryFeedback,
  type AgentMessage,
  type AgentPanel,
  type AgentSessionSummary,
  type AgentSessionUndoReceipt,
} from "./iorbit-model";
import { useAreaChanges } from "../../orbit-change-watch";

// 删除当前会话时要重置的对话侧状态。`use-agent-chat` 在组件里通过 `bindChat`
// 注册；它们全是 `useState` 的 setter 与 ref，引用稳定。
export interface AgentHistoryChatBridge {
  activeSessionIdRef: MutableRefObject<string | null>;
  navigate: (prototypeHref: string) => void;
  setActiveQ: Dispatch<SetStateAction<string>>;
  setActiveSessionId: Dispatch<SetStateAction<string | null>>;
  setChatOpen: Dispatch<SetStateAction<boolean>>;
  setHistOpen: Dispatch<SetStateAction<boolean>>;
  setMessages: Dispatch<SetStateAction<AgentMessage[]>>;
  setPanel: Dispatch<SetStateAction<AgentPanel | null>>;
  setThinking: Dispatch<SetStateAction<boolean>>;
}

/** The unfiltered first page of conversations, remembered per account so a revisit shows the list at once (orbit-last-answer). */
export const FIRST_PAGE_KEY = "agent:history:first-page";
export type AgentHistoryFirstPage = { total?: number; items: AgentSessionSummary[]; nextCursor: string | null; hasMore: boolean; groups: AiSessionGroupContract[] };

export function useAgentHistory() {
  const { language, t } = useOrbitLanguage();
  useSharedReadAccount();
  const [remembered] = useState(() => lastAnswer<AgentHistoryFirstPage>(FIRST_PAGE_KEY));

  // 对话侧桥接：组件在 `useAgentChat` 返回后调用 `bindChat` 写入。只有事件
  // 处理器（删除二次确认）会读它，那时必定已经渲染过一次。
  const chatRef = useRef<AgentHistoryChatBridge | null>(null);
  const bindChat = useCallback((bridge: AgentHistoryChatBridge) => {
    chatRef.current = bridge;
  }, []);


  const [storedSessions, setStoredSessions] = useState<AgentSessionSummary[]>(() => remembered?.items ?? []);
  const [sessionGroups, setSessionGroups] = useState<AiSessionGroupContract[]>(() => remembered?.groups ?? []);

  const [historyMutationQueue] = useState(createAgentChatSessionMutationQueue);

  const [historyFeedback, setHistoryFeedback] = useState<AgentHistoryFeedback | null>(null);

  const storedSessionsRef = useRef<AgentSessionSummary[]>(storedSessions);
  storedSessionsRef.current = storedSessions;
  const [selectedSessionGroupId, setSelectedSessionGroupId] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyPageTotal, setHistoryPageTotal] = useState<number | null>(() => remembered?.total ?? null);
  const countSessionIds = useRef(new Set(remembered?.items.map(item => item.id) ?? []));
  const [historyPageHasMore, setHistoryPageHasMore] = useState(() => remembered?.hasMore ?? false);
  const [historyPageCursor, setHistoryPageCursor] = useState<string | null>(() => remembered?.nextCursor ?? null);
  // Not read yet counts as loading, so the list is not first drawn as 「まだ会話はありません」.
  const [historyPageLoading, setHistoryPageLoading] = useState(!remembered);
  const [historyReadError, setHistoryReadError] = useState<"page" | "more" | null>(null);
  const [historyRefreshVersion, setHistoryRefreshVersion] = useState(0);
  // A conversation changed elsewhere (another device): the history reads again behind the list on screen.
  useAreaChanges(["agent"], () => setHistoryRefreshVersion((version) => version + 1));
  const [groupMutationPending, setGroupMutationPending] = useState(false);
  const [historyDeleteError, setHistoryDeleteError] = useState<string | null>(null);
  const [historyMutationSessionId, setHistoryMutationSessionId] = useState<string | null>(null);
  const [pendingDeleteHistory, setPendingDeleteHistory] = useState<OrbitAgentHistoryView | null>(null);
  const [pendingUndo, setPendingUndo] = useState<(AgentSessionUndoReceipt & { sessionId: string; summary: AgentSessionSummary | null }) | null>(null);
  const historyMutationSessionIdRef = useRef<string | null>(null);
  const historyPageGenerationRef = useRef(0);

  useEffect(() => {
    if (!pendingUndo) return;
    const timer = window.setTimeout(() => setPendingUndo((current) => current?.undoToken === pendingUndo.undoToken ? null : current), Math.max(0, Date.parse(pendingUndo.undoUntil) - Date.now()));
    return () => window.clearTimeout(timer);
  }, [pendingUndo]);

  const storedHistory = useMemo(
    () => agentChatHistorySessionsToHistory(storedSessions, language, sessionGroups)
      .filter((item) => !selectedSessionGroupId || item.groupId === selectedSessionGroupId),
    [language, selectedSessionGroupId, sessionGroups, storedSessions],
  );

  // A local create/delete/undo changes membership before the next server read.
  // Do not keep presenting that previous count as current, or infer a new DB count from cached rows.
  useEffect(() => {
    const ids = new Set(storedSessions.map(item => item.id));
    if (historyPageTotal !== null && (ids.size !== countSessionIds.current.size || [...ids].some(id => !countSessionIds.current.has(id)))) setHistoryPageTotal(null);
  }, [storedSessions, historyPageTotal]);

  useEffect(() => {
    let cancelled = false;
    const refreshAcrossClients = (clearCurrentPage: boolean) => {
      const generation = ++historyPageGenerationRef.current;
      // The remembered first page stays on screen while it is read again (only while it is still what is shown).
      const keepRemembered = Boolean(remembered) && storedSessionsRef.current === remembered?.items && !historyQuery && !selectedSessionGroupId;
      if (clearCurrentPage && !keepRemembered) {
        storedSessionsRef.current = [];
        setStoredSessions([]);
        setHistoryPageCursor(null);
        setHistoryPageHasMore(false);
        setHistoryPageTotal(null);
      }
      setHistoryReadError(null);
      setHistoryPageLoading(true);
      void Promise.all([
        loadStoredAgentChatSessions({ groupId: selectedSessionGroupId, q: historyQuery }),
        loadAgentChatGroups(),
      ]).then(([page, groups]) => {
        if (cancelled || generation !== historyPageGenerationRef.current) return;
        if (page) {
          countSessionIds.current = new Set(page.items.map(item => item.id));
          storedSessionsRef.current = page.items;
          setStoredSessions(page.items);
          setHistoryPageCursor(page.nextCursor);
          setHistoryPageHasMore(page.hasMore);
          setHistoryPageTotal(page.total ?? null);
          setHistoryReadError(null);
          if (!selectedSessionGroupId && !historyQuery) {
            rememberAnswer<AgentHistoryFirstPage>(FIRST_PAGE_KEY, { total: page.total, items: page.items, nextCursor: page.nextCursor, hasMore: page.hasMore, groups });
          }
        } else {
          setHistoryPageTotal(null);
          setHistoryReadError("page");
        }
        setSessionGroups(groups);
      }).finally(() => {
        if (!cancelled && generation === historyPageGenerationRef.current) setHistoryPageLoading(false);
      });
    };
    // The unfiltered first page younger than FRESH.list (and no write since) is not read again on mount; a focus reads it unless just read.
    const freshFirstPage = () => !historyQuery && !selectedSessionGroupId && historyRefreshVersion === 0 && answerFresh(FIRST_PAGE_KEY, FRESH.list);
    const refreshOnFocus = () => { if (historyQuery || selectedSessionGroupId || !answerFresh(FIRST_PAGE_KEY, FRESH.focus)) refreshAcrossClients(false); };
    if (freshFirstPage() && storedSessionsRef.current === remembered?.items) setHistoryPageLoading(false);
    else refreshAcrossClients(true);
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, [historyQuery, selectedSessionGroupId, historyRefreshVersion]);

  const loadMoreHistory = async () => {
    const cursor = historyPageCursor;
    if (!historyPageHasMore || !cursor || historyPageLoading) return;
    const generation = historyPageGenerationRef.current;
    setHistoryPageLoading(true);
    try {
      const page = await loadStoredAgentChatSessions({ cursor, groupId: selectedSessionGroupId, q: historyQuery });
      if (generation !== historyPageGenerationRef.current) return;
      if (!page) { setHistoryReadError("more"); return; }
      const merged = [...storedSessionsRef.current];
      const existing = new Set(merged.map((session) => session.id));
      for (const session of page.items) if (!existing.has(session.id)) merged.push(session);
      countSessionIds.current = new Set(merged.map(item => item.id));
      storedSessionsRef.current = merged;
      setStoredSessions(merged);
      setHistoryPageCursor(page.nextCursor);
      setHistoryPageHasMore(page.hasMore);
      setHistoryPageTotal(page.total ?? null);
      setHistoryReadError(null);
    } finally {
      if (generation === historyPageGenerationRef.current) setHistoryPageLoading(false);
    }
  };

  const retryHistoryRead = () => {
    if (historyReadError === "more") void loadMoreHistory();
    else setHistoryRefreshVersion((version) => version + 1);
  };

  const updateHistorySession = async (
    sessionId: string,
    patch: Partial<Pick<AiSessionOrganizationContract, "customTitle" | "groupId" | "pinned">>,
    successText: string,
  ): Promise<boolean> => {
    if (historyMutationSessionIdRef.current) {
      return false;
    }

    const currentSession = storedSessionsRef.current.find(
      (session) => session.id === sessionId,
    );

    if (!currentSession) {
      return false;
    }

    historyMutationSessionIdRef.current = sessionId;
    setHistoryMutationSessionId(sessionId);
    setHistoryFeedback(null);

    try {
      let savedOrganization: AiSessionOrganizationContract | null = null;
      let errorCode: string | null = null;
      const persisted = await historyMutationQueue.save(sessionId, () => {
        const latest = storedSessionsRef.current.find((session) => session.id === sessionId) ?? currentSession;
        return patchAgentChatSessionOrganization(sessionId, {
          expectedRevision: latest.organization?.revision ?? 0,
          mutationId: globalThis.crypto?.randomUUID?.() ?? createAgentSessionId(),
          patch,
        }, (code) => { errorCode = code; }).then((organization) => {
          savedOrganization = organization;
          return organization !== null;
        });
      });
      if (!persisted) {
        setHistoryFeedback({
          kind: "error",
          text: errorCode === "PIN_LIMIT"
            ? t({ ja: "ピン留めは5件までです。別の会話のピン留めを外してください。", zh: "最多置顶 5 个对话。请先取消其他对话的置顶。", en: "You can pin up to five conversations. Unpin another conversation first." })
            : t({ ja: "履歴の変更を保存できなかったため、元のままです。しばらくしてからもう一度お試しください。", zh: "未能保存对话历史更改，页面保持原状态。请稍后重试。", en: "The history change could not be saved, so nothing changed. Please try again." }),
        });
        if (errorCode === "PIN_LIMIT" || errorCode === "CONFLICT") setHistoryRefreshVersion((version) => version + 1);
        return false;
      }

      const latest = storedSessionsRef.current.find((session) => session.id === sessionId) ?? currentSession;
      if (!savedOrganization) return false;
      const nextSessions = upsertAgentChatSummary(storedSessionsRef.current, {
        ...latest,
        organization: savedOrganization,
      });
      storedSessionsRef.current = nextSessions;
      setStoredSessions(nextSessions);
      setHistoryFeedback({ kind: "success", text: successText });
      return true;
    } finally {
      historyMutationSessionIdRef.current = null;
      setHistoryMutationSessionId(null);
    }
  };

  const togglePinnedHistorySession = (item: OrbitAgentHistoryView) => {
    if (!item.sessionId) {
      return;
    }

    void updateHistorySession(
      item.sessionId,
      { pinned: !item.pinned },
      item.pinned
        ? t({ ja: "ピン留めを外しました", en: "Conversation unpinned", zh: "已取消置顶" })
        : t({ ja: "会話をピン留めしました", en: "Conversation pinned", zh: "对话已置顶" }),
    );
  };

  const renameHistorySession = (
    item: OrbitAgentHistoryView,
    title: string,
  ) => {
    if (!item.sessionId) {
      return;
    }

    const customTitle = title.trim();
    if (!customTitle) {
      return;
    }

    void updateHistorySession(
      item.sessionId,
      { customTitle },
      t({ ja: "会話の名前を変更しました", en: "Conversation renamed", zh: "对话已重命名" }),
    );
  };

  const moveHistorySession = (item: OrbitAgentHistoryView, groupId: string | null) => {
    if (!item.sessionId) return;
    void updateHistorySession(
      item.sessionId,
      { groupId },
      t({ ja: "会話を移動しました", en: "Conversation moved", zh: "已移动对话" }),
    );
  };

  const createHistoryGroup = async (name: string) => {
    if (groupMutationPending) return;
    setGroupMutationPending(true);
    const id = `group:${globalThis.crypto?.randomUUID?.() ?? createAgentSessionId()}`;
    const group = await createAgentChatGroup({
      id,
      mutationId: globalThis.crypto?.randomUUID?.() ?? createAgentSessionId(),
      name: name.trim(),
    });
    if (group) {
      setSessionGroups((current) => [...current.filter((item) => item.id !== group.id), group]);
      setHistoryFeedback({ kind: "success", text: t({ ja: "グループを作成しました", en: "Group created", zh: "已创建分组" }) });
    } else {
      setHistoryFeedback({ kind: "error", text: t({ ja: "グループを保存できませんでした。再読み込みしてもう一度お試しください。", en: "The group was not saved. Refresh and try again.", zh: "分组尚未保存，请刷新后重试。" }) });
    }
    setGroupMutationPending(false);
  };

  const renameHistoryGroup = async (group: AiSessionGroupContract, name: string) => {
    if (groupMutationPending) return;
    setGroupMutationPending(true);
    const saved = await renameAgentChatGroup(group.id, {
      expectedRevision: group.revision,
      mutationId: globalThis.crypto?.randomUUID?.() ?? createAgentSessionId(),
      name: name.trim(),
    });
    if (saved) {
      setSessionGroups((current) => current.map((item) => item.id === saved.id ? saved : item));
      setHistoryFeedback({ kind: "success", text: t({ ja: "グループ名を変更しました", en: "Group renamed", zh: "已重命名分组" }) });
    } else {
      setHistoryFeedback({ kind: "error", text: t({ ja: "グループ名を保存できませんでした。再読み込みしてもう一度お試しください。", en: "The group name was not saved. Refresh and try again.", zh: "分组名称尚未保存，请刷新后重试。" }) });
    }
    setGroupMutationPending(false);
  };

  const deleteHistoryGroup = async (group: AiSessionGroupContract) => {
    if (groupMutationPending) return;
    setGroupMutationPending(true);
    const deleted = await deleteAgentChatGroup(group.id, {
      expectedRevision: group.revision,
      mutationId: globalThis.crypto?.randomUUID?.() ?? createAgentSessionId(),
    });
    if (deleted) {
      setSessionGroups((current) => current.filter((item) => item.id !== group.id));
      setStoredSessions((current) => {
        const next = current.map((session) => session.organization?.groupId === group.id ? {
          ...session,
          organization: { ...session.organization, groupId: null, revision: session.organization.revision + 1 },
        } : session);
        storedSessionsRef.current = next;
        return next;
      });
      if (selectedSessionGroupId === group.id) setSelectedSessionGroupId(null);
      setHistoryFeedback({ kind: "success", text: t({ ja: "グループを削除しました（会話はそのまま残ります）", en: "Group deleted; conversations kept", zh: "已删除分组并保留全部对话" }) });
    } else {
      setHistoryFeedback({ kind: "error", text: t({ ja: "グループを削除できませんでした。再読み込みしてもう一度お試しください。", en: "The group was not deleted. Refresh and try again.", zh: "分组尚未删除，请刷新后重试。" }) });
    }
    setGroupMutationPending(false);
  };

  const deleteHistorySession = (item: OrbitAgentHistoryView) => {
    if (!item.sessionId) {
      return;
    }

    setHistoryDeleteError(null);
    setPendingDeleteHistory(item);
  };

  const confirmDeleteHistorySession = async () => {
    const item = pendingDeleteHistory;
    const sessionId = item?.sessionId;
    if (!item || !sessionId || historyMutationSessionIdRef.current) {
      return;
    }

    historyMutationSessionIdRef.current = sessionId;
    setHistoryMutationSessionId(sessionId);
    setHistoryDeleteError(null);
    setHistoryFeedback(null);

    try {
      let receipt: AgentSessionUndoReceipt | null = null;
      const persisted = await historyMutationQueue.remove(sessionId, async () => {
        receipt = await deleteStoredAgentChatSession(sessionId, item.organizationRevision);
        return receipt !== null;
      });
      if (!persisted) {
        setHistoryDeleteError(
          t({ ja: "この会話を削除できなかったため、履歴は変わっていません。しばらくしてからもう一度お試しください。", zh: "未能删除这个对话，历史记录保持不变。请稍后重试。", en: "This conversation could not be deleted, so your history is unchanged. Please try again." }),
        );
        return;
      }

      const previousSummary = storedSessionsRef.current.find((session) => session.id === sessionId) ?? null;
      const nextSessions = storedSessionsRef.current.filter(
        (session) => session.id !== sessionId,
      );
      storedSessionsRef.current = nextSessions;
      setStoredSessions(nextSessions);
      if (receipt) setPendingUndo({ ...receipt, sessionId, summary: previousSummary });
      setPendingDeleteHistory(null);
      setHistoryFeedback({
        kind: "success",
        text: t({ ja: "会話を削除しました", en: "Conversation deleted", zh: "对话已删除" }),
      });

      // 任务 1c 的唯一文本改动：对话侧重置改走 `bindChat` 注册的桥接对象。
      // `chat` 在组件首次渲染后必定非空（本函数只从删除二次确认里调用）；
      // 若为空说明接线写错了（hook 顺序反了、漏调 `bindChat`），必须响亮地炸，
      // 不能在「对话已删除」的成功 toast 下面静默留着被删的会话与陈旧深链。
      const chat = chatRef.current;
      if (!chat) {
        throw new Error("useAgentHistory: bindChat() was never called");
      }

      if (chat.activeSessionIdRef.current !== sessionId) {
        return;
      }

      chat.setHistOpen(false);
      chat.setMessages([]);
      chat.setPanel(null);
      chat.setThinking(false);
      chat.setActiveQ("");
      chat.setActiveSessionId(null);
      chat.setChatOpen(false);
      chat.activeSessionIdRef.current = null;
      if (typeof window !== "undefined") {
        window.localStorage.removeItem(AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY);
      }
      chat.navigate("/agent");
    } finally {
      historyMutationSessionIdRef.current = null;
      setHistoryMutationSessionId(null);
    }
  };

  const undoDeletedHistorySession = async () => {
    const pending = pendingUndo;
    if (!pending) return false;
    const restored = await historyMutationQueue.restore(pending.sessionId, () =>
      restoreStoredAgentChatSession(pending.sessionId, pending.undoToken));
    if (!restored) {
      setPendingUndo(null);
      setHistoryFeedback({ kind: "error", text: t({ ja: "元に戻せる期限が過ぎました。会話は削除されたままです。", en: "Undo expired. The conversation remains deleted.", zh: "撤销期限已过，对话仍已删除。" }) });
      return false;
    }
    if (pending.summary) {
      setStoredSessions((current) => {
        const next = [pending.summary!, ...current.filter((item) => item.id !== pending.sessionId)];
        storedSessionsRef.current = next;
        return next;
      });
    }
    setPendingUndo(null);
    setHistoryFeedback({ kind: "success", text: t({ ja: "会話を元に戻しました", en: "Conversation restored", zh: "对话已恢复" }) });
    return true;
  };

  return {
    bindChat,
    confirmDeleteHistorySession,
    createHistoryGroup,
    deleteHistoryGroup,
    deleteHistorySession,
    groupMutationPending,
    historyDeleteError,
    historyFeedback,
    historyMutationQueue,
    historyMutationSessionId,
    historyPageTotal,
    historyPageHasMore,
    historyPageLoading,
    historyReadError,
    historyQuery,
    moveHistorySession,
    loadMoreHistory,
    pendingDeleteHistory,
    pendingUndo,
    renameHistoryGroup,
    renameHistorySession,
    retryHistoryRead,
    selectedSessionGroupId,
    sessionGroups,
    setHistoryDeleteError,
    setHistoryFeedback,
    setHistoryQuery,
    setPendingDeleteHistory,
    setSelectedSessionGroupId,
    setSessionGroups,
    setStoredSessions,
    storedHistory,
    storedSessions,
    storedSessionsRef,
    togglePinnedHistorySession,
    undoDeletedHistorySession,
  };
}
