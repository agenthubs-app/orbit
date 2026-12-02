"use client";

// iOrbit（对话域）对话状态 hook：从 `../orbit-real-agent.tsx` 逐字搬入的
// messages/panel/thinking/chatDraft/activeSessionId 状态、`ask`、
// `persistCurrentSession`、`restoreSession`、hydration、`?q=` / `?session=` /
// localStorage、navigate/pushState 与全局提问接线。R21 为进行中的回复增加
// 停止等待与同一可靠请求的再开，并在切换会话后忽略迟到结果。
import { FRESH, answerFresh, lastAnswer } from "../../orbit-last-answer";
import { FIRST_PAGE_KEY, type AgentHistoryFirstPage } from "./use-agent-history";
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
  AiSessionOriginInputContract,
  AiSessionReferenceContract,
  AiPageContextContract,
} from "../../../../../shared/contract/ai-sessions";
import { reliableAiSendReceiptSchema } from "../../../../../shared/api-schema/ai-sessions";
import { agentSendFailureKind, sendAgentV1, type AgentSendFailureKind, type AgentV1SendInput } from "../../orbit-2026/iorbit/action-preview-client";
import type {
  OrbitAgentHistoryView,
  OrbitAgentViewModel,
} from "../../orbit-agent-route-view-model";
import { useOrbitAskTarget } from "../../orbit-global-ask/orbit-ask-context";
import { takeAgentPrefill, takePendingAsk, type OrbitAgentPrefill } from "../../orbit-global-ask/orbit-ask-draft";
import { useOrbitLanguage } from "../../orbit-language-context";
import { productHref } from "../../orbit-public-shell";
import { createAgentChatSessionMutationQueue } from "../agent-chat-session-mutations";
import {
  loadAgentChatGroups,
  patchAgentChatSessionOrganization,
} from "../agent-chat-history-organization";
import { useAgentTaskSuggestions } from "../agent-task-interaction-client";
import { parseAgentTaskInteraction } from "../agent-task-interaction-view-model";
import {
  AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY,
  AgentRequestTimeoutError,
  agentSuggestLabel,
  artifactOfKind,
  createAgentSessionId,
  currentAgentQuery,
  currentAgentSessionId,
  eventItemsFromArtifact,
  evidenceRefsFromArtifacts,
  fetchAgentConversation,
  historyContentFor,
  isRecord,
  loadStoredAgentChatSession,
  panelFromMessages,
  peopleItemsFromArtifact,
  persistStoredAgentChatSession,
  prepareAgentFailedRequestRetry,
  titleFromMessages,
  todoItemsFromArtifact,
  upsertAgentChatSummary,
  type AgentHistoryFeedback,
  type AgentMessage,
  type AgentPanel,
  type AgentSessionSummary,
  type AgentReliableRequest,
  type AgentStoredChatSession,
} from "./iorbit-model";

function pickCopy(language: "en" | "ja" | "zh", copy: { en: string; ja: string; zh: string }): string {
  return copy[language];
}

// 任务 1c：会话列表 / 分组 / 乐观写队列 / toast 的所有权在 `use-agent-history`，
// 这里只接收它的 ref 与 setter（不复制一份 state）。
export interface AgentChatHistoryStore {
  historyMutationQueue: ReturnType<typeof createAgentChatSessionMutationQueue>;
  setHistoryFeedback: Dispatch<SetStateAction<AgentHistoryFeedback | null>>;
  setSessionGroups: Dispatch<SetStateAction<AiSessionGroupContract[]>>;
  setStoredSessions: Dispatch<SetStateAction<AgentSessionSummary[]>>;
  storedSessionsRef: MutableRefObject<AgentSessionSummary[]>;
}

/** Sprint 0112: paging back through a restored session from the top of the thread. */
export interface AgentEarlierMessages {
  allLoaded: boolean;
  hasMore: boolean;
  status: "idle" | "loading" | "error";
}
type EarlierState = { cursor: string | null; hasMore: boolean; loadedPages: number; status: AgentEarlierMessages["status"] };
const NO_EARLIER: EarlierState = { cursor: null, hasMore: false, loadedPages: 0, status: "idle" };
type AgentChatMessage = AgentMessage & { failureKind?: AgentSendFailureKind };

export function useAgentChat({ history, suggests, agentV1 = false }: { history: AgentChatHistoryStore; suggests: OrbitAgentViewModel["suggests"]; /** AG07: ORBIT_AGENT_V1_MODE=on — send protocol 3, show the result documents. */ agentV1?: boolean }) {
  const {
    historyMutationQueue,
    setHistoryFeedback,
    setSessionGroups,
    setStoredSessions,
    storedSessionsRef,
  } = history;
  const { language, preserveHref } = useOrbitLanguage();
  // dashboard ⇄ 对话页：有消息（或点了「新对话」）即进入对话页，返回键回 dashboard。
  const [chatOpen, setChatOpen] = useState(false);
  const [agentPrefill, setAgentPrefill] = useState<OrbitAgentPrefill | null>(null);
  const [messages, setMessages] = useState<AgentChatMessage[]>([]);
  const failedV1Sends = useRef(new WeakMap<AgentMessage, AgentV1SendInput>());
  const retryingV1Sends = useRef(new WeakSet<AgentV1SendInput>());
  const [retryingSend, setRetryingSend] = useState<AgentMessage | null>(null);
  const taskSuggestions = useAgentTaskSuggestions((original, next) => {
    // Object identity confines a delayed response to its original message.
    // Switching sessions or starting a new chat must not patch the new thread.
    setMessages((current) => current.map((message) =>
      message.role === "assistant" && message.taskInteraction === original
        ? { ...message, taskInteraction: next } : message,
    ));
  });
  const [panel, setPanel] = useState<AgentPanel | null>(null);
  const [thinking, setThinking] = useState(false);
  const requestInFlightRef = useRef(false);
  const requestRunRef = useRef(0);
  const activeRequestRef = useRef<AbortController | null>(null);
  const pendingReliableRequestRef = useRef<AgentReliableRequest | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [histOpen, setHistOpen] = useState(false);
  const [activeQ, setActiveQ] = useState("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const languageRef = useRef(language);
  const messagesRef = useRef<AgentMessage[]>(messages);
  const activeSessionIdRef = useRef<string | null>(activeSessionId);
  const historyHydratedRef = useRef(false);
  const [initializing, setInitializing] = useState(true);
  const skipRestoredSessionPersistenceRef = useRef(false);
  const suppressReliableSessionPersistenceRef = useRef(false);
  const reliableMessageRevisionRef = useRef<number | null>(null);
  const initialGroupIdRef = useRef<string | null>(null);
  const initialOrganizationRef = useRef<{ organization: AiSessionOrganizationContract; sessionId: string } | null>(null);
  const activeSessionDetailRef = useRef<AgentStoredChatSession | null>(null);
  const [earlierState, setEarlierStateValue] = useState<EarlierState>(NO_EARLIER);
  const earlierRef = useRef<EarlierState>(NO_EARLIER);
  const setEarlierState = useCallback((next: EarlierState) => {
    earlierRef.current = next;
    setEarlierStateValue(next);
  }, []);
  // What the server already has for the active session, by message id, so a
  // save sends only new or changed messages (0112: never the whole session).
  const persistedMessagesRef = useRef<Map<string, string>>(new Map());
  const persistedPanelRef = useRef<string>("null");
  const rememberPersisted = useCallback((messages: readonly AgentMessage[], panel?: AgentPanel | null) => {
    for (const message of messages) if (message.id) persistedMessagesRef.current.set(message.id, JSON.stringify(message));
    if (panel !== undefined) persistedPanelRef.current = JSON.stringify(panel ?? null);
  }, []);
  const forgetPersisted = useCallback(() => {
    persistedMessagesRef.current = new Map();
    persistedPanelRef.current = "null";
  }, []);

  languageRef.current = language;
  messagesRef.current = messages;
  activeSessionIdRef.current = activeSessionId;

  const invalidateActiveRequest = useCallback((showRetry: boolean) => {
    if (!requestInFlightRef.current) return;
    requestRunRef.current += 1;
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;
    requestInFlightRef.current = false;
    setThinking(false);
    const request = pendingReliableRequestRef.current;
    pendingReliableRequestRef.current = null;
    if (showRetry && request) {
      setMessages((current) => [...current, {
        items: [], kind: "people", panelTitle: "", reliableRequest: request,
        retryRequest: request.message, role: "assistant", stopped: true,
        text: pickCopy(languageRef.current, {
          ja: "応答の確認を停止しました。再開すると同じリクエストを確認します。",
          zh: "已停止等待回复。继续时会确认同一条请求。",
          en: "Stopped waiting for the reply. Resuming checks the same request.",
        }),
      }]);
    }
  }, []);
  const stopResponse = useCallback(() => invalidateActiveRequest(true), [invalidateActiveRequest]);
  useEffect(() => () => {
    requestRunRef.current += 1;
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;
    requestInFlightRef.current = false;
  }, []);

  const navigate = useCallback((prototypeHref: string) => {
    const href = preserveHref(productHref(prototypeHref));
    if (typeof window === "undefined") return;

    if (href.startsWith("/app/agent")) {
      window.history.pushState({}, "", href);
      setActiveQ(new URL(href, window.location.origin).searchParams.get("q") ?? "");
      return;
    }

    window.location.href = href;
  }, [preserveHref]);

  const restoreSession = useCallback((session: AgentStoredChatSession) => {
    invalidateActiveRequest(false);
    activeSessionDetailRef.current = session;
    skipRestoredSessionPersistenceRef.current = true;
    forgetPersisted();
    rememberPersisted(session.messages, session.panel ?? panelFromMessages(session.messages));
    setEarlierState(session.page?.hasMore && session.page.nextCursor
      ? { cursor: session.page.nextCursor, hasMore: true, loadedPages: 0, status: "idle" }
      : NO_EARLIER);
    setHistOpen(false);
    setMessages(session.messages);
    setPanel(session.panel ?? panelFromMessages(session.messages));
    setChatOpen(true);
    setThinking(false);
    setChatDraft("");
    setActiveQ("");
    setActiveSessionId(session.id);
    activeSessionIdRef.current = session.id;
    initialGroupIdRef.current = session.organization?.groupId ?? null;
    reliableMessageRevisionRef.current = session.messageRevision ?? session.messages.length;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY,
        session.id,
      );
    }
  }, [forgetPersisted, invalidateActiveRequest, rememberPersisted, setEarlierState]);

  const persistCurrentSession = useCallback((
    nextMessages: readonly AgentMessage[],
    nextPanel: AgentPanel | null,
  ) => {
    if (!historyHydratedRef.current || nextMessages.length === 0) {
      return;
    }

    if (skipRestoredSessionPersistenceRef.current) {
      skipRestoredSessionPersistenceRef.current = false;
      return;
    }

    if (suppressReliableSessionPersistenceRef.current) {
      return;
    }

    const hasUserMessage = nextMessages.some((message) => message.role === "user");
    if (!hasUserMessage) {
      return;
    }

    const sessionId = activeSessionIdRef.current ?? createAgentSessionId();
    const now = new Date().toISOString();
    const existingSession = storedSessionsRef.current.find(
      (item) => item.id === sessionId,
    );
    const existingDetail = activeSessionDetailRef.current?.id === sessionId
      ? activeSessionDetailRef.current
      : null;
    const customTitle = (existingSession?.organization.customTitle ?? existingDetail?.customTitle)?.trim();
    // A restored session shows one page, so its stored title is kept rather than
    // re-derived from whatever page happens to be loaded.
    const autoTitle = existingDetail?.title || existingSession?.title || titleFromMessages(nextMessages);
    const changedMessages = nextMessages.filter((message) =>
      message.id && persistedMessagesRef.current.get(message.id) !== JSON.stringify(message));
    const panelChanged = JSON.stringify(nextPanel ?? null) !== persistedPanelRef.current;
    const lastWithId = [...nextMessages].reverse().find((message) => message.id);
    const outgoingMessages = changedMessages.length ? changedMessages : panelChanged && lastWithId ? [lastWithId] : [];
    if (outgoingMessages.length === 0) {
      return;
    }
    const session: AgentStoredChatSession = {
      createdAt: existingSession?.createdAt ?? now,
      customTitle,
      id: sessionId,
      messageRevision:
        reliableMessageRevisionRef.current ??
        existingSession?.messageRevision ??
        nextMessages.length,
      messages: [...nextMessages],
      origin: existingDetail?.origin,
      organization:
        existingSession?.organization ??
        existingDetail?.organization ??
        (initialOrganizationRef.current?.sessionId === sessionId
          ? initialOrganizationRef.current.organization
          : undefined),
      panel: nextPanel,
      pinned: existingSession?.organization.pinned ?? existingDetail?.pinned,
      title: customTitle || autoTitle,
      updatedAt: now,
    };
    const nextSessions = upsertAgentChatSummary(
      storedSessionsRef.current,
      session,
    );
    activeSessionDetailRef.current = session;

    activeSessionIdRef.current = sessionId;
    setActiveSessionId(sessionId);
    storedSessionsRef.current = nextSessions;
    setStoredSessions(nextSessions);
    void historyMutationQueue.save(session.id, () => {
      // A name/pin change ahead of this queued snapshot may have just committed.
      const latest = storedSessionsRef.current.find((item) => item.id === session.id);
      return persistStoredAgentChatSession({
        ...session,
        customTitle: latest?.organization.customTitle ?? session.customTitle,
        // Only what changed; the server merges by message id and keeps the rest.
        messages: outgoingMessages,
        organization: latest?.organization ?? session.organization,
        pinned: latest?.organization.pinned ?? session.pinned,
        title: latest?.organization.customTitle?.trim() || session.title,
      });
    }).then((persisted) => {
      if (persisted && activeSessionIdRef.current === session.id) rememberPersisted(outgoingMessages, nextPanel);
      if (!persisted) {
        setHistoryFeedback({
          kind: "error",
          text:
            pickCopy(languageRef.current, { ja: "会話はこの画面に表示されていますが、履歴に保存できませんでした。保存設定を確認してもう一度お試しください。", zh: "对话已显示在当前页面，但未能保存到历史记录。请检查存储配置后重试。", en: "This conversation is visible for now but could not be saved to history. Check storage and try again." }),
        });
      }
    });

    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY,
        sessionId,
      );
    }
  }, [historyMutationQueue, rememberPersisted]);

  // agent-design AG07: protocol 3. The send is only acknowledged; the turn shows the request's result document
  // (it arrives on the session channel). The composer stays open: a message sent while another runs waits its turn
  // ("已收到，等前一条处理完"). The server writes the session's messages; this page does not persist them.
  // AG11: the @ references picked in the composer go with the message (protocol 3 only), each with its marker's place.
  const askV1 = useCallback(async (query: string, originOverride?: AiSessionOriginInputContract, pageContext?: AiPageContextContract, references: readonly AiSessionReferenceContract[] = [], retryAssistantIndex?: number) => {
    const failedMessage = typeof retryAssistantIndex === "number" ? messagesRef.current[retryAssistantIndex] : undefined;
    const retryInput = failedMessage ? failedV1Sends.current.get(failedMessage) : undefined;
    if (retryInput && retryingV1Sends.current.has(retryInput)) return;
    const sessionId = activeSessionIdRef.current ?? createAgentSessionId();
    const clientMessageId = `message:${globalThis.crypto?.randomUUID?.() ?? createAgentSessionId()}`;
    const started = messagesRef.current.some((message) => message.role === "user");
    suppressReliableSessionPersistenceRef.current = true;
    activeSessionIdRef.current = sessionId;
    setActiveSessionId(sessionId);
    const marks = references.flatMap((reference) => (typeof reference.start === "number" && typeof reference.end === "number" ? [{ end: reference.end, start: reference.start }] : []));
    if (!retryInput) setMessages((current) => [...current, { id: clientMessageId, role: "user", text: query, ...(marks.length ? { marks } : {}) }]);
    const language = languageRef.current === "ja" || languageRef.current === "zh" ? languageRef.current : "en";
    const input: AgentV1SendInput = retryInput ?? {
      clientMessageId,
      locale: language,
      message: query,
      references,
      sessionId,
      ...(started ? {} : { origin: originOverride ?? { entryClient: "web", entryPointId: "ai.new_chat", initialGroupId: initialGroupIdRef.current, kind: "manual", template: null } }),
      ...(pageContext ? { pageContext } : {}),
    };
    if (retryInput && failedMessage) { retryingV1Sends.current.add(retryInput); setRetryingSend(failedMessage); }
    const { receipt, failureKind } = await sendAgentV1(input, undefined, { includeFailure: true }).finally(() => {
      if (retryInput) { retryingV1Sends.current.delete(retryInput); setRetryingSend((current) => current === failedMessage ? null : current); }
    });
    if (activeSessionIdRef.current !== sessionId) return;
    const reply: AgentChatMessage = receipt
      ? { id: `assistant:${receipt.requestId}`, items: [], kind: "people", panelTitle: "", role: "assistant", text: "", v1RequestId: receipt.requestId }
      : { failureKind, items: [], kind: "people", panelTitle: "", retryRequest: query, role: "assistant", text: { en: "The agent could not complete this reply. Please try again.", ja: "iOrbit は今回の返信を完了できませんでした。少し待ってからもう一度お試しください。", zh: "iOrbit 暂时无法完成这次回复，请稍后再试。" }[language] };
    if (!receipt) failedV1Sends.current.set(reply, input);
    setMessages((current) => [
      ...current.filter((message) => !retryInput || message !== failedMessage),
      reply,
    ]);
  }, []);

  // 真实链路：把用户消息发给 Orbit Agent conversation API（planner → 白名单工具 →
  // 可复核 artifact → synthesis），并把 contact_recommendations artifact 映射到侧边栏。
  const ask = useCallback(async (
    query: string,
    retryAssistantIndex?: number,
    originOverride?: AiSessionOriginInputContract,
    pageContext?: AiPageContextContract,
    references?: readonly AiSessionReferenceContract[],
  ) => {
    if (agentV1) return askV1(query, originOverride, pageContext, references, retryAssistantIndex);
    // A second click can arrive before React paints `thinking`. Keep the
    // reliable request and its billable execution single-flight per screen.
    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;
    const requestRun = ++requestRunRef.current;
    const requestController = new AbortController();
    activeRequestRef.current = requestController;
    const locale = languageRef.current === "zh" ? "zh" : "en";
    const uiLanguage = languageRef.current;
    const failureText =
      pickCopy(uiLanguage, { ja: "iOrbit が今回の返信を完了できませんでした。しばらくしてからもう一度お試しください。", zh: "iOrbit 暂时无法完成这次回复，请稍后再试。", en: "The agent could not complete this reply. Please try again." });

    // 发送前抓取已有轮次作为对话历史，让服务端 planner 能接住追问里的指代；
    // 推荐轮附带结构化明细，追问时间/地点/理由时模型可直接作答。
    const retry =
      typeof retryAssistantIndex === "number"
        ? prepareAgentFailedRequestRetry(
            messagesRef.current,
            retryAssistantIndex,
          )
        : null;
    const failedMessage =
      typeof retryAssistantIndex === "number"
        ? messagesRef.current[retryAssistantIndex]
        : null;
    const retryRequest =
      failedMessage?.role === "assistant"
        ? failedMessage.reliableRequest
        : undefined;
    const sessionId =
      retryRequest?.sessionId ??
      activeSessionIdRef.current ??
      createAgentSessionId();
    const existingSession = storedSessionsRef.current.find(
      (session) => session.id === sessionId,
    );
    const stableId = (kind: "message" | "request") => {
      const id = globalThis.crypto?.randomUUID?.() ?? createAgentSessionId();
      return `${kind}:${id}`;
    };
    const reliableRequest: AgentReliableRequest =
      retryRequest ?? {
        clientMessageId: stableId("message"),
        // The revision of the session on screen: a restored (possibly deep-linked)
        // session is not always in the loaded history list.
        expectedMessageRevision:
          (activeSessionIdRef.current === sessionId ? reliableMessageRevisionRef.current : null) ??
          existingSession?.messageRevision ?? 0,
        locale,
        message: query,
        ...(pageContext ? { pageContext } : {}),
        ...(existingSession
          ? {}
          : {
              origin: originOverride ?? {
                entryClient: "web",
                entryPointId: "ai.new_chat",
                initialGroupId: initialGroupIdRef.current,
                kind: "manual",
                template: null,
              },
            }),
        protocolVersion: 2,
        references: [],
        requestId: stableId("request"),
        sessionId,
      };
    pendingReliableRequestRef.current = reliableRequest;
    const historySource = retry?.historyMessages ?? messagesRef.current;
    const history = historySource
      .map((turn) => ({ content: historyContentFor(turn), role: turn.role }))
      .filter((turn) => turn.content)
      .slice(-8);

    suppressReliableSessionPersistenceRef.current = true;
    activeSessionIdRef.current = sessionId;
    setActiveSessionId(sessionId);
    if (retry) {
      setMessages(retry.visibleMessages);
    } else {
      setMessages((current) => [
        ...current,
        { id: reliableRequest.clientMessageId, role: "user", text: query },
      ]);
    }
    setThinking(true);
    // 等待回复期间保留现有侧边栏；新回复带结果时才替换。

    let transportFailure: AgentSendFailureKind = "other";
    try {
      const response = await fetchAgentConversation(
        JSON.stringify({ history, ...reliableRequest }),
        requestController.signal,
      ).catch((error: unknown) => {
        transportFailure = agentSendFailureKind(undefined, error);
        throw error;
      });
      if (requestRun !== requestRunRef.current) return;
      const payload = (await response.json().catch(() => null)) as {
        data?: {
          actionIds?: unknown;
          artifacts?: unknown;
          assistantMessage?: string;
          runId?: unknown;
          taskInteraction?: unknown;
          messages?: unknown;
          reliableSend?: unknown;
        };
        error?: { code?: string; message?: string };
        success?: boolean;
      } | null;
      if (requestRun !== requestRunRef.current) return;
      const reliableReceipt = reliableAiSendReceiptSchema.safeParse(
        payload?.data?.reliableSend,
      );

      if (
        reliableReceipt.success &&
        reliableReceipt.data.state !== "completed"
      ) {
        setMessages((current) => [
          ...current,
          {
            items: [],
            kind: "people",
            panelTitle: "",
            reliableRequest,
            retryRequest: query,
            role: "assistant",
            text:
              pickCopy(uiLanguage, { ja: "結果はまだ確定していません。もう一度確認しても同じリクエストを使うので、二重に生成されることはありません。", zh: "请求结果尚未确认。再次检查会复用同一请求，不会重复生成。", en: "The result is not confirmed yet. Checking again reuses this request without generating twice." }),
          },
        ]);
        return;
      }

      if (
        !response.ok ||
        payload?.success !== true ||
        !payload.data ||
        !reliableReceipt.success
      ) {
        // 服务端错误原文是内部诊断（provider 名、英文超时串），不拼进用户文案——
        // 这里只做归类：超时给「通常重试一次即可」的可操作说法，其余走通用文案。
        // 原文进 console 供排查，与「普通用户对话不展示内部诊断」的边界一致。
        if (payload?.error?.message) {
          console.warn("[agent] conversation request failed:", payload.error.code, payload.error.message);
        }
        const providerTimedOut =
          payload?.error?.code === "MODEL_REQUEST_FAILED" ||
          /timed out/i.test(payload?.error?.message ?? "");
        const errorText = providerTimedOut
          ? pickCopy(uiLanguage, { ja: "モデルの応答が間に合いませんでした。たいていは一時的なものなので、もう一度送信してください。外部への操作は行っていません。", zh: "iOrbit 的模型没有按时返回，这通常是临时的，请重新提交一次。未执行任何外部动作。", en: "The model did not answer in time — this is usually temporary. Resubmit the request. No external action was taken." })
          : failureText;

        setMessages((current) => [
          ...current,
          {
            items: [],
            kind: "people",
            panelTitle: "",
            reliableRequest,
            retryRequest: query,
            role: "assistant",
            text: errorText,
            failureKind: agentSendFailureKind(response.status),
          },
        ]);
        return;
      }

      const contactArtifact = artifactOfKind(
        payload.data.artifacts,
        "contact_recommendations",
      );
      const eventArtifact = artifactOfKind(
        payload.data.artifacts,
        "event_recommendations",
      );
      const followupArtifact = artifactOfKind(
        payload.data.artifacts,
        "followup_queue",
      );
      const peopleItems = peopleItemsFromArtifact(contactArtifact);
      const eventItems =
        peopleItems.length > 0 ? [] : eventItemsFromArtifact(eventArtifact);
      const todoItems =
        peopleItems.length > 0 || eventItems.length > 0
          ? []
          : todoItemsFromArtifact(followupArtifact);
      const kind: "people" | "events" | "todos" =
        eventItems.length > 0 ? "events" : todoItems.length > 0 ? "todos" : "people";
      const items =
        kind === "events" ? eventItems : kind === "todos" ? todoItems : peopleItems;
      const activeArtifact =
        kind === "events"
          ? eventArtifact
          : kind === "todos"
            ? followupArtifact
            : contactArtifact;
      const panelTitle =
        activeArtifact?.result?.presentation?.title?.trim() ||
        (kind === "events"
          ? pickCopy(uiLanguage, { ja: "おすすめのイベント", zh: "活动推荐", en: "Recommended events" })
          : kind === "todos"
            ? pickCopy(uiLanguage, { ja: "予定とフォローアップ", zh: "行程与跟进", en: "Schedule & follow-ups" })
            : pickCopy(uiLanguage, { ja: "おすすめの人脈", zh: "人脉推荐", en: "Recommended contacts" }));
      const evidenceRefs = evidenceRefsFromArtifacts(payload.data.artifacts);
      const taskInteraction = parseAgentTaskInteraction(payload.data.taskInteraction);
      const taskOnlyMessage = taskInteraction?.state === "created"
        ? pickCopy(uiLanguage, { ja: `タスクを作成しました：${taskInteraction.title}`, zh: `已创建待办：${taskInteraction.title}`, en: `Task created: ${taskInteraction.title}` })
        : taskInteraction?.state === "suggested"
          ? pickCopy(uiLanguage, { ja: `「${taskInteraction.title}」をタスクに追加しますか？`, zh: `要把“${taskInteraction.title}”加入待办吗？`, en: `Add "${taskInteraction.title}" to your tasks?` })
          : taskInteraction?.state === "failed"
            ? pickCopy(uiLanguage, { ja: `タスク「${taskInteraction.title}」を保存できませんでした。しばらくしてからもう一度お試しください。`, zh: `待办“${taskInteraction.title}”暂时没有写入成功，请稍后重试。`, en: `The task "${taskInteraction.title}" was not saved. Please try again.` })
            : null;
      const assistantText = items.length === 0 && evidenceRefs.length === 0
        ? taskOnlyMessage ?? (pickCopy(uiLanguage, { ja: "許可済みの人脈・イベント・フォロー記録から、確かめられる結果は見つかりませんでした。一般的な回答をおすすめとして出すことはせず、外部への操作も行っていません。連絡先を取り込むか記録を追加してから、もう一度お試しください。", zh: "本次没有从你已授权的人脉、活动或跟进记录中找到可核查的结果，因此不会把泛化回答展示成真实推荐，也没有执行任何外部动作。请先导入联系人或补充可用记录后重试。", en: "No verifiable result was found in your authorized contacts, events, or follow-ups. A generic answer will not be presented as a real recommendation, and no external action was taken. Import contacts or add usable records, then retry." }))
        : payload.data.assistantMessage?.trim() ||
          activeArtifact?.result?.generatedView?.summary ||
          failureText;
      const runId =
        typeof payload.data.runId === "string" && payload.data.runId.trim()
          ? payload.data.runId.trim()
          : undefined;
      const actionIds = Array.isArray(payload.data.actionIds)
        ? payload.data.actionIds.flatMap((actionId) =>
            typeof actionId === "string" && actionId.trim()
              ? [actionId.trim()]
              : [],
          )
        : [];
      const assistantMessageId = Array.isArray(payload.data.messages)
        ? [...payload.data.messages]
            .reverse()
            .find(
              (message) =>
                isRecord(message) &&
                message.role === "assistant" &&
                typeof message.messageId === "string",
            )?.messageId
        : undefined;
      reliableMessageRevisionRef.current =
        reliableReceipt.data.messageRevision ??
        reliableRequest.expectedMessageRevision + 2;
      if (!existingSession && initialGroupIdRef.current) {
        const organization = await patchAgentChatSessionOrganization(sessionId, {
          expectedRevision: 0,
          mutationId: stableId("request"),
          patch: { groupId: initialGroupIdRef.current },
        });
        if (requestRun !== requestRunRef.current) return;
        if (organization) {
          initialOrganizationRef.current = { organization, sessionId };
        } else {
          setHistoryFeedback({
            kind: "error",
            text: pickCopy(uiLanguage, { ja: "返信は保存しましたが、会話を選んだグループに入れられませんでした。履歴から移動し直してください。", zh: "回复已保存，但会话暂未加入所选分组。请在历史记录中重试移动。", en: "The reply was saved, but the conversation was not added to the selected group. Move it from history to retry." }),
          });
        }
      }
      suppressReliableSessionPersistenceRef.current = false;
      setMessages((current) => [
        ...current,
        {
          actionIds,
          evidenceRefs,
          items,
          kind,
          id:
            typeof assistantMessageId === "string"
              ? assistantMessageId
              : `assistant:${reliableRequest.requestId}`,
          panelTitle,
          role: "assistant",
          runId,
          taskInteraction,
          text: assistantText,
        },
      ]);

      setPanel(items.length > 0 ? { items, kind, panelTitle } : null);
    } catch (error) {
      if (requestRun !== requestRunRef.current) return;
      const requestFailureText =
        error instanceof AgentRequestTimeoutError
          ? pickCopy(uiLanguage, { ja: "サーバーの結果が確定する前にブラウザーの待機が終わりました。もう一度確認しても同じリクエストを使うので、二重に生成されることはありません。", zh: "浏览器已停止等待，服务器结果尚未确认。再次检查会复用同一请求，不会重复生成。", en: "The browser stopped waiting before the server confirmed a result. Checking again reuses the same request and will not generate it twice." })
          : failureText;
      setMessages((current) => [
        ...current,
          {
            items: [],
            kind: "people",
            panelTitle: "",
            reliableRequest,
            retryRequest: query,
          role: "assistant",
          text: requestFailureText,
          failureKind: transportFailure,
        },
      ]);
    } finally {
      if (requestRun === requestRunRef.current) {
        activeRequestRef.current = null;
        pendingReliableRequestRef.current = null;
        requestInFlightRef.current = false;
        setThinking(false);
      }
    }
  }, [agentV1, askV1]);

  // Sprint 0112: the 20 messages before the oldest one shown, prepended in order.
  const loadEarlier = useCallback(async () => {
    const sessionId = activeSessionIdRef.current;
    const current = earlierRef.current;
    if (!sessionId || !current.hasMore || !current.cursor || current.status === "loading") return;
    setEarlierState({ ...current, status: "loading" });
    const page = await loadStoredAgentChatSession(sessionId, current.cursor);
    if (activeSessionIdRef.current !== sessionId || earlierRef.current.cursor !== current.cursor) return;
    if (!page || page.id !== sessionId) {
      setEarlierState({ ...current, status: "error" });
      return;
    }
    rememberPersisted(page.messages);
    setMessages((shown) => {
      const ids = new Set(shown.flatMap((message) => message.id ? [message.id] : []));
      return [...page.messages.filter((message) => !message.id || !ids.has(message.id)), ...shown];
    });
    setEarlierState({
      cursor: page.page?.hasMore ? page.page.nextCursor : null,
      hasMore: page.page?.hasMore === true && Boolean(page.page.nextCursor),
      loadedPages: current.loadedPages + 1,
      status: "idle",
    });
  }, [rememberPersisted, setEarlierState]);

  const earlier: AgentEarlierMessages = {
    allLoaded: !earlierState.hasMore && earlierState.loadedPages > 0,
    hasMore: earlierState.hasMore,
    status: earlierState.status,
  };

  const submitChatDraft = useCallback(() => {
    const query = chatDraft.trim();

    if (!query || thinking) return;

    setChatDraft("");
    void ask(query);
  }, [ask, chatDraft, thinking]);

  useEffect(() => {
    let cancelled = false;

    const hydrateHistory = async () => {
      const sessionId = currentAgentSessionId();
      // The history rail's fresh first page already carries the groups (orbit-last-answer): no second read.
      const rememberedGroups = answerFresh(FIRST_PAGE_KEY, FRESH.list) ? lastAnswer<AgentHistoryFirstPage>(FIRST_PAGE_KEY)?.groups : undefined;
      const [session, groups] = await Promise.all([
        sessionId ? loadStoredAgentChatSession(sessionId) : Promise.resolve(null),
        rememberedGroups ? Promise.resolve(rememberedGroups) : loadAgentChatGroups(),
      ]);

      if (cancelled) {
        return;
      }

      setSessionGroups(groups);
      historyHydratedRef.current = true;

      if (session) {
        restoreSession(session);
        return;
      }

      const query = currentAgentQuery();
      setActiveQ(query);
      if (query) {
        setMessages([]);
        setPanel(null);
        setActiveSessionId(null);
        activeSessionIdRef.current = null;
        setChatDraft(query);
        setChatOpen(true);
        return;
      }
      setAgentPrefill(takeAgentPrefill());
    };

    // Reading a deep link must not expose the default welcome screen first.
    // Every settled read (including missing/offline) releases the initial skeleton.
    void hydrateHistory().finally(() => { if (!cancelled) setInitializing(false); });

    return () => {
      cancelled = true;
    };
  }, [ask, restoreSession]);

  useEffect(() => {
    persistCurrentSession(messages, panel);
  }, [messages, panel, persistCurrentSession]);

  const pickHistory = (item: OrbitAgentHistoryView) => {
    invalidateActiveRequest(false);
    if (item.sessionId) {
      void loadStoredAgentChatSession(item.sessionId).then((storedSession) => {
        if (!storedSession) {
          return;
        }

        const nextSessions = upsertAgentChatSummary(
          storedSessionsRef.current,
          storedSession,
        );
        storedSessionsRef.current = nextSessions;
        setStoredSessions(nextSessions);
        restoreSession(storedSession);
        navigate(`/agent?session=${encodeURIComponent(storedSession.id)}`);
      });
      return;
    }

    setHistOpen(false);
    setMessages([]);
    setPanel(null);
    setActiveSessionId(null);
    activeSessionIdRef.current = null;
    activeSessionDetailRef.current = null;
    forgetPersisted();
    setEarlierState(NO_EARLIER);
    reliableMessageRevisionRef.current = null;
    suppressReliableSessionPersistenceRef.current = false;
    navigate(`/agent?q=${encodeURIComponent(item.q)}`);
    void ask(item.q);
  };

  const clearConversation = (openChat: boolean, initialGroupId: string | null = null) => {
    invalidateActiveRequest(false);
    setHistOpen(false);
    setMessages([]);
    setPanel(null);
    setThinking(false);
    setChatDraft("");
    setActiveQ("");
    setActiveSessionId(null);
    setChatOpen(openChat);
    activeSessionIdRef.current = null;
    activeSessionDetailRef.current = null;
    forgetPersisted();
    setEarlierState(NO_EARLIER);
    initialGroupIdRef.current = initialGroupId;
    initialOrganizationRef.current = null;
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY);
    }
    navigate("/agent");
  };

  // 「新对话」：进入对话页的空态；「返回」：回 dashboard（当前对话已在历史里）。
  const newChat = () => clearConversation(true);
  const newChatInGroup = (groupId: string) => clearConversation(true, groupId);
  const backToDashboard = () => clearConversation(false);

  // 记忆化：useOrbitAskTarget 用引用相等判断是否重新注册，每次渲染都造新数组会死循环。
  const orbChips = useMemo(
    () =>
      suggests.slice(0, 3).map((suggest) => ({
        label: agentSuggestLabel(suggest.label, language),
        query: suggest.q,
      })),
    [language, suggests],
  );

  // 全局输入框在这一页直接落到当前对话，不再跳转。
  const askTarget = useMemo(
    () => ({ busy: thinking, chips: orbChips, onAsk: ask }),
    [ask, orbChips, thinking],
  );

  useOrbitAskTarget(askTarget);

  // 从别的页面发起的提问：来源页把它暂存在 sessionStorage，这里取出来跑一次。
  // takePendingAsk 读完即删，配合 ref 兜住 StrictMode 的双次挂载。
  const pendingAskRan = useRef(false);

  useEffect(() => {
    if (pendingAskRan.current) return;
    pendingAskRan.current = true;

    const pending = takePendingAsk();

    if (!pending) return;

    setChatOpen(true);
    // The source-page label is untrusted handoff data. A confirmed submit sends
    // the user's words only; structured page context uses the explicit toggle.
    void ask(pending.query);
  }, [ask]);
  return {
    activeQ,
    activeSessionId,
    activeSessionIdRef,
    agentPrefill,
    ask,
    backToDashboard,
    chatDraft,
    chatOpen,
    clearConversation,
    earlier,
    histOpen,
    languageRef,
    loadEarlier,
    initializing,
    messages,
    navigate,
    newChat,
    newChatInGroup,
    panel,
    pickHistory,
    restoreSession,
    retryingSend: retryingSend !== null && messages.at(-1) === retryingSend,
    setActiveQ,
    setActiveSessionId,
    setAgentPrefill,
    setChatDraft,
    setChatOpen,
    setHistOpen,
    setMessages,
    setPanel,
    setThinking,
    stopResponse,
    submitChatDraft,
    taskSuggestions,
    thinking,
  };
}
