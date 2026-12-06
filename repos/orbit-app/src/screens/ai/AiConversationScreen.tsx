import { Ionicons } from "@expo/vector-icons";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { randomUUID } from "expo-crypto";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  AppState,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useEmailNoticeSpace } from "../../email-verification/EmailNotice";
import { useOrbitApiBaseUrl } from "../../api/ApiBaseUrlProvider";
import { AppScreen } from "../../components/AppScreen";
import { ActionSheet, Button as UiButton, Card as UiCard, EmptyState as UiEmptyState, Icon as UiIcon, IconButton as UiIconButton, RetryCard, Skeleton, UiText } from "../../components/ui";
import { useOrbitAuthSession } from "../../api/AuthSessionProvider";
import {
  ORBIT_API_ENDPOINTS,
  aiConversationPath,
  aiConversationSessionPath,
  aiEntityDraftActionPath,
  taskSuggestionAcceptPath,
  taskSuggestionDismissPath
} from "../../api/endpoints";
import { AiEntityDraftCard } from "./cards/AiEntityDraftCard";
import {
  aiEntityDraftCardView,
  readAiEntityDraft,
  type AiEntityDraft
} from "../../view-models/ai-entity-draft";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingState } from "../../components/LoadingState";
import { NeedsNetworkState } from "../../components/NeedsNetworkState";
import { OfflineNotice } from "../../components/OfflineNotice";
import { useLocalAiConversation, useLocalAiSessions } from "../../hooks/useLocalAiSessions";
import { layout, textStyles, radius, spacing, typography } from "../../design/tokens";
import { createControlStyles } from "../../design/controls";
import { createThemedStyles } from "../../design/theme";
import { iorbitBrandMark } from "../../design/iorbit-brand";
import { useApiResource } from "../../hooks/useApiResource";
import type { OrbitApiClient } from "../../api/client";
import { aiRunPath } from "../../api/endpoints";
import { useOrbitApiClient } from "../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../i18n/OrbitLocaleContext";
import { iorbitR21Copy } from "../../i18n/iorbitR21";
import type { OrbitTranslator } from "../../i18n/messages";
import { useNotesWriteStatus } from "../notes/notes-source";
import { aiConversationListSchema, aiSessionReadSchema, aiSessionReceiptMatches, aiReplyPayload, aiReliableSendReceipt, aiReliableSendRecovery, aiTaskReceipt, type AiConversationPayload, type AiSession } from "../../api/ai-history-contract";
import type { AiSessionOriginInputContract, AiSessionReferenceContract } from "../../api/contract/ai-sessions";
import { updateAiSessionOrganization } from "../../api/ai-session-management";
import { useMobileViewport } from "../../platform/use-mobile-viewport";
import { atPickerQuery, ContactMentionPicker, referenceKey, useGoneReferences } from "./ContactMentionPicker";
import { ContactReferenceChip, MarkedDraft, ReferenceChip } from "./ContactReferenceChip";
import { bindingHolds, insertReference, reconcileBindings, referenceChipHint, referencesForSend, removeBinding, sameNamedKeys, type ReferenceBinding, type ReferenceLanguage } from "../../api/compute/agent-references";
import type { AgentAnswerContract, AgentReferenceCandidateContract } from "../../api/contract/agent-v1";
import { AiEntityCardList } from "./cards/AiEntityCard";
import { sessionContactArtifacts, sessionEntityCardTurns } from "../../view-models/ai-artifacts";
import { aiSessionArtifactRecoverySchema } from "../../api/schema/ai-artifacts";
import {
  conversationAiRunReferencesFor,
  conversationPayloadToThreadView,
  conversationQuickRoutes,
  conversationRecordKindLabel,
  conversationRecordLinks,
  conversationTaskDetailHref,
  markdownBlocksFor,
  pendingConversationThreadView,
  type ChatMessageView,
  type ConversationQuickRouteView,
  type ConversationThreadView,
  type MarkdownBlockView,
  type MarkdownInlineView,
  type TaskInteractionView
} from "../../view-models/conversations";
import { noteSourceFromParams } from "../../view-models/note-suggestions";
import { pendingWriteItems, usePendingWriteCounts } from "../../hooks/usePendingWriteCounts";
import { agentProtocolForSend, agentProtocolVersion, requestIdOfAssistantMessage, sendAgentV1 } from "../../api/agent-v1-client";
import { useAgentV1Turns, latestAgentCard, type AgentV1TurnsState } from "../../hooks/useAgentV1Turns";
import { useCardLocalPendingEdits } from "../../hooks/useCardLocalPendingEdits";
import { AgentBasisLine, AgentConfirmationCard, AgentMemoryChips, AgentProgress, AgentQuestionOptions, answerTextOf } from "./cards/AgentConfirmationCard";
import { AgentAnswerBlocks, AgentAnswerText } from "./cards/AgentAnswerBlocks";
import { answerBlocksOf } from "../../api/compute/agent-answer-blocks";
import { useAgentAnswerGone } from "../../hooks/useAgentAnswerGone";
import { chooseReplyPolish, replyPolishTarget } from "../../data/reply-polish-handoff";

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "conversation";
  }

  return value ?? "conversation";
}

function optionalParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

function assetUrl(baseUrl: string, path: string): string {
  if (/^https?:\/\//iu.test(path)) {
    return path;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl.replace(/\/+$/u, "")}${normalizedPath}`;
}

type ReliableSendAttempt = {
  clientMessageId: string;
  expectedMessageRevision: number;
  origin?: AiSessionOriginInputContract;
  references: readonly AiSessionReferenceContract[];
  requestId: string;
  sessionId: string;
};
type SendRequest = { path: string; message: string; history?: { content: string; role: "user" | "assistant" }[] | undefined; reliable?: ReliableSendAttempt; revision: number; sourceNote?: { id: string; version: number }; /** QA-A2: when it was first sent (never sent to the server). */ sentAt?: number };
/** QA-A2: a reliable send still "pending" this long after it was sent has stopped (the server run timed out). */
const STALE_PENDING_MS = 5 * 60 * 1000;

// conversationRecordLinks tags each link with a fixed kind code; the label comes from
// conversationRecordKindLabel in the screen language, the icon from here.
const RECORD_KIND_ICONS = {
  人脉: "person-outline",
  待办: "checkbox-outline",
  行动: "flash-outline",
  活动: "calendar-outline",
  日历活动: "calendar-outline"
} as const satisfies Record<ReturnType<typeof conversationRecordLinks>[number]["kind"], string>;
/** AG07-3: how often a failed conversation read is tried again while the screen is open. */
const READ_RETRY_MS = 3000;
/** QA-A2: the check found the message never reached the server, or the run stopped; 重试 is safe. */
const RETRYABLE_SEND_CODES = ["NOT_DELIVERED", "TIMED_OUT"];
type PendingSessionSave = { session: AiSession; revision: number; canonicalize: boolean; waitForTask: boolean; delta?: AiSession["messages"] };
/** Sprint 0112: an older page of the opened session, loaded from the top of the history. */
type EarlierPage = { cursor: string; hasMore: boolean; messages: AiSession["messages"]; nextCursor: string | null; recovery: unknown };
type EarlierStatus = "idle" | "loading" | "error";
export type EarlierMessagesView = { allLoaded: boolean; hasMore: boolean; onLoad: () => void; status: EarlierStatus };

function mergeRecovery(recoveries: readonly unknown[]): unknown {
  const parsed = recoveries.flatMap((recovery) => {
    const result = aiSessionArtifactRecoverySchema.safeParse(recovery);
    return result.success ? [result.data] : [];
  });
  if (parsed.length === 0) return recoveries[0];
  return {
    turns: parsed.flatMap((recovery) => recovery.turns),
    truncated: parsed.some((recovery) => recovery.truncated),
    ...(parsed.some((recovery) => recovery.unavailable) ? { unavailable: true } : {}),
    ...(parsed.some((recovery) => recovery.oversized) ? { oversized: true } : {}),
  };
}

function recoveryIncomplete(recovery: unknown): boolean {
  const parsed = aiSessionArtifactRecoverySchema.safeParse(recovery);
  return parsed.success && Boolean(parsed.data.unavailable || parsed.data.oversized);
}
type ConversationJournalState = {
  draftMessage: string; latestData: AiConversationPayload | null; resolvedConversationId: string | null;
  savedSessionId: string | null; sessionSnapshot: AiSession | null; pendingSave: PendingSessionSave | null;
  saveError: string | null; saveNotice: string | null; sendError: string | null; sendCode: string | null; failedRequest: SendRequest | null;
  actionError: string | null; acceptedTaskId: string | null; taskInteractionResolution: "accepted" | "dismissed" | null;
  selectedReferences: AiSessionReferenceContract[];
  /** AG11: the records picked with @ or 「＋」 and where their marks sit in the draft (restored with it; a removed one stays removed). */
  referenceBindings: ReferenceBinding[];
};
export type AiConversationJournal = Partial<ConversationJournalState> & { draftRevision?: number; interruptedRequest?: SendRequest };

function useJournalState<K extends keyof ConversationJournalState>(journal: AiConversationJournal, key: K, initial: ConversationJournalState[K]) {
  const [value, setValue] = useState<ConversationJournalState[K]>(() => key in journal ? journal[key] as ConversationJournalState[K] : initial);
  function update(next: ConversationJournalState[K]) {
    Object.assign(journal, { [key]: next });
    setValue(next);
  }
  return [value, update] as const;
}

function rawConversationThread(payload: AiConversationPayload, fallbackTitle: string, language: "en" | "ja" | "zh"): ConversationThreadView {
  return {
    ...conversationPayloadToThreadView(payload, language),
    title: payload.conversations.find(item => item.conversationId === payload.activeConversationId)?.title || fallbackTitle,
    assistantMessage: payload.assistantMessage,
    messages: payload.messages.map(item => ({ id: item.messageId, role: item.role, content: item.content, createdAt: item.createdAt }))
  };
}

function rawSessionThread(session: AiSession, recovery: unknown, translate: OrbitTranslator, language: "en" | "ja" | "zh"): ConversationThreadView {
  const parsed = aiSessionArtifactRecoverySchema.safeParse(recovery);
  return {
    activeConversationId: session.id, title: session.customTitle?.trim() || session.title,
    assistantMessage: session.messages.findLast(item => item.role === "assistant")?.text ?? "",
    messages: session.messages.map((item, index) => ({ id: item.id ?? `${session.id}:message:${index}`, role: item.role, content: item.text, createdAt: typeof item.createdAt === "string" ? item.createdAt : session.updatedAt })),
    nextAction: "", proposedToolIntents: [], contactArtifacts: sessionContactArtifacts(session, recovery),
    // Sprint 0112: a restored turn's cards render under that turn's reply.
    entityCards: null, entityCardTurns: sessionEntityCardTurns(session, recovery, translate, language),
    contactArtifactNotice: parsed.success && Boolean(parsed.data.truncated || parsed.data.unavailable || parsed.data.oversized)
  };
}

type RenderAgentProgress = (input: { queued: boolean; online: boolean; client: OrbitApiClient; sessionId: string; requestId: string; onStop: () => Promise<boolean> }) => React.ReactNode;

type RenderAgentEvidence = (answer: AgentAnswerContract, openHref: (href: string) => void) => React.ReactNode;

export function useAiConversationController({ scopeKey, isScopeCurrent = () => true, claimInitialPrompt, allowInitialPrompt = true, initialDraft, initialReferences = [], journal: providedJournal, sessionOrigin, renderAgentEvidence, renderAgentProgress }: {
  scopeKey?: string; isScopeCurrent?: () => boolean; claimInitialPrompt?: () => boolean; allowInitialPrompt?: boolean; initialDraft?: string; initialReferences?: readonly AiSessionReferenceContract[]; journal?: AiConversationJournal; sessionOrigin?: AiSessionOriginInputContract; renderAgentEvidence?: RenderAgentEvidence; renderAgentProgress?: RenderAgentProgress;
} = {}) {
  const locale = useOrbitLocale();
  const auth = useOrbitAuthSession();
  const noteWriteStatus = useNotesWriteStatus(auth.actorId ?? "");
  // Sprint 0136: every kind still on the device (notes, tasks, schedule, unsent messages), by kind, counts only.
  const pendingCounts = usePendingWriteCounts(Boolean(auth.signedIn && auth.actorId));
  const pendingNoteChanges = auth.signedIn && auth.actorId && !noteWriteStatus.offline
    && (noteWriteStatus.syncLabelKey === null || noteWriteStatus.syncLabelKey === "sync.fresh")
    ? pendingWriteItems(pendingCounts, locale.t)
    : "";
  const { colors, styles } = useStyles();
  const insets = useSafeAreaInsets();
  const viewport = useMobileViewport();
  const { id, draftId, initialMessage, initialMessageConsumed, source, sourceNoteId, sourceNoteVersion } = useLocalSearchParams<{
    id?: string | string[]; draftId?: string | string[]; initialMessage?: string | string[]; initialMessageConsumed?: string | string[]; source?: string | string[]; sourceNoteId?: string | string[]; sourceNoteVersion?: string | string[];
  }>();
  const conversationId = firstParam(id);
  const initialPrompt = allowInitialPrompt ? optionalParam(initialMessage).trim() : "";
  const sourceNote = noteSourceFromParams({ sourceNoteId, sourceNoteVersion });
  const isStoredAgentSession = optionalParam(source) === "session";
  const isDraftConversation = conversationId === "new";
  const router = useRouter();
  const { baseUrl } = useOrbitApiBaseUrl();
  const client = useOrbitApiClient(scopeKey === undefined ? {} : { scopeKey });
  // agent-design AG07: with the new entry on (the server says protocol 3), messages go through it and each turn shows
  // its result document: the answer with its basis line, the options under a question, the confirmation card.
  const [protocolV3, setProtocolV3] = useState(false);
  useEffect(() => {
    let current = true;
    void agentProtocolVersion(client).then((version) => { if (current) setProtocolV3(version === 3); });
    return () => { current = false; };
  }, [client]);
  const localJournal = useRef<AiConversationJournal>({});
  const journal = providedJournal ?? localJournal.current;
  const readOptions = scopeKey === undefined ? {} : { scopeKey };
  const path = isDraftConversation ? ORBIT_API_ENDPOINTS.conversations
    : isStoredAgentSession ? aiConversationSessionPath(conversationId) : aiConversationPath(conversationId);
  // Private artifact evidence must be reauthorized, not retained after a failed refresh.
  const state = useApiResource<unknown>(path, () => false, { ...readOptions, cachePolicy: "network-only" });
  const draftRead = useApiResource<unknown>(`/api/ai/entity-drafts?conversationId=${encodeURIComponent(conversationId)}`, () => false, {
    ...readOptions, cachePolicy: "network-only", enabled: isStoredAgentSession && !isDraftConversation,
  });
  const [draftMessage, setDraftMessage] = useJournalState(journal, "draftMessage", isDraftConversation && optionalParam(initialMessageConsumed) !== "1" ? initialDraft ?? initialPrompt : "");
  const draftValue = useRef(draftMessage);
  const draftRevision = useRef(journal.draftRevision ?? 0);
  const [latestData, setLatestData] = useJournalState(journal, "latestData", null);
  const [resolvedConversationId, setResolvedConversationId] = useJournalState(journal, "resolvedConversationId", null);
  const [savedSessionId, setSavedSessionId] = useJournalState(journal, "savedSessionId", null);
  const [sessionSnapshot, setSessionSnapshot] = useJournalState(journal, "sessionSnapshot", null);
  const [pendingSave, setPendingSave] = useJournalState(journal, "pendingSave", null);
  const pendingSaveRef = useRef(pendingSave);
  const [saveError, setSaveError] = useJournalState(journal, "saveError", null);
  const [saveNotice, setSaveNotice] = useJournalState(journal, "saveNotice", null);
  const [sendError, setSendError] = useJournalState(journal, "sendError", null);
  const [sendCode, setSendCode] = useJournalState(journal, "sendCode", null);
  const [failedRequest, setFailedRequest] = useJournalState(journal, "failedRequest", null);
  const [actionError, setActionError] = useJournalState(journal, "actionError", null);
  const [selectedReferences, setSelectedReferences] = useJournalState(journal, "selectedReferences", initialReferences.map(reference => ({ ...reference })));
  const [referenceBindings, setReferenceBindings] = useJournalState(journal, "referenceBindings", []);
  const bindingsRef = useRef(referenceBindings);
  bindingsRef.current = referenceBindings;
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [taskInteractionBusy, setTaskInteractionBusy] = useState(false);
  // Sprint 0085: the card the user is being asked to confirm. Edits live here
  // until they confirm, so a correction never writes on its own.
  const [entityDraftBusy, setEntityDraftBusy] = useState(false);
  const [entityDraftOverride, setEntityDraftOverride] = useState<AiEntityDraft | null>(null);
  const [entityDraftEdits, setEntityDraftEdits] = useState<Record<string, string>>({});
  const [acceptedTaskId, setAcceptedTaskId] = useJournalState(journal, "acceptedTaskId", null);
  const [taskInteractionResolution, setTaskInteractionResolution] = useJournalState(journal, "taskInteractionResolution", null);
  const submittedInitialPrompt = useRef<string | null>(null);
  const mounted = useRef(true);
  const requests = useRef(new Set<AbortController>());
  const sendOperation = useRef<AbortController | null>(null);
  const saveOperation = useRef<AbortController | null>(null);
  const taskOperation = useRef<AbortController | null>(null);
  const earlierOperation = useRef<AbortController | null>(null);
  const [earlierPages, setEarlierPages] = useState<EarlierPage[]>([]);
  const [earlierStatus, setEarlierStatus] = useState<EarlierStatus>("idle");
  const [firstRecoveryOverride, setFirstRecoveryOverride] = useState<unknown>(undefined);
  const refreshOverlay = useRef<unknown>(undefined);
  const owns = () => mounted.current && isScopeCurrent();
  const ownsRequest = (controller: AbortController) => owns() && !controller.signal.aborted;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (journal.interruptedRequest) {
        journal.failedRequest = journal.interruptedRequest;
        journal.sendError = locale.t("aiConversation.interrupted");
      }
      if (journal.pendingSave) journal.saveError = locale.t("aiConversation.savePending");
      requests.current.forEach(controller => controller.abort()); requests.current.clear();
    };
  }, [client, scopeKey]);
  useEffect(() => {
    setEarlierPages([]); setEarlierStatus("idle"); setFirstRecoveryOverride(undefined);
  }, [conversationId]);
  useEffect(() => {
    if (refreshOverlay.current !== undefined && (state.kind === "success" || state.kind === "empty")
      && state.data !== refreshOverlay.current && !state.refreshing) {
      refreshOverlay.current = undefined;
      setLatestData(null); setSessionSnapshot(null);
    }
  }, [state]);

  const loadedData = !isDraftConversation && (state.kind === "success" || state.kind === "empty") ? state.data : null;
  const sessionRead = loadedData && isStoredAgentSession ? aiSessionReadSchema.safeParse(loadedData) : null;
  const loadedSession = sessionRead?.success && sessionRead.data.storage.configured && sessionRead.data.session?.id === conversationId ? sessionRead.data.session : null;
  // Sprint 0118 (AI B3): an opened stored session is kept on the device. Opening marks it opened; the
  // device copy shows at once and whenever the server cannot be read, with the cards of the last online read.
  const localConversation = useLocalAiConversation(isStoredAgentSession && !isDraftConversation ? conversationId : null);
  const localSessionList = useLocalAiSessions(false);
  const serverUnreachable = state.kind === "offline" || state.kind === "failure";
  const localSummary = localSessionList.rows.find((row) => row.id === conversationId) ?? null;
  const localSession: AiSession | null = isStoredAgentSession && !loadedSession && localConversation.messages.length > 0 && (state.kind === "loading" || serverUnreachable)
    ? {
        id: conversationId, title: localSummary?.title ?? locale.t("aiConversation.sessionTitle"), createdAt: localSummary?.createdAt ?? new Date(0).toISOString(),
        updatedAt: localSummary?.updatedAt ?? new Date(0).toISOString(), ...(localSummary?.organization.customTitle ? { customTitle: localSummary.organization.customTitle } : {}),
        messages: localConversation.messages.map((message) => ({ id: message.id, role: message.role, text: message.text, ...(message.references ? { references: message.references } : {}) })),
      } as AiSession
    : null;
  const conversationOffline = Boolean(localSession) && serverUnreachable;
  const missingLocalSessionOffline = isStoredAgentSession && !localSession
    && localConversation.freshness.readable && localConversation.freshness.offline && serverUnreachable;
  const saveLocalCards = localConversation.saveCards;
  // Keyed on the read itself (a new object only when the server answered again), not on the parsed
  // session, which is a new object on every render.
  useEffect(() => {
    if (loadedSession && sessionRead?.success && sessionRead.data.artifactRecovery !== undefined) saveLocalCards(sessionRead.data.artifactRecovery);
  }, [loadedData, saveLocalCards]);
  const conversationRead = loadedData && !isStoredAgentSession ? aiConversationListSchema.safeParse(loadedData) : null;
  const readInvalid = loadedData !== null && (isStoredAgentSession ? !loadedSession : !conversationRead?.success);
  const previousSession = sessionSnapshot ?? loadedSession;
  // AG07: this device's protocol-3 turns are shown from the snapshot until the server's copy of the session has them.
  const v1Snapshot = protocolV3 && sessionSnapshot && !(loadedSession && sessionSnapshot.messages.every((message) => !message.id || loadedSession.messages.some((stored) => stored.id === message.id))) ? sessionSnapshot : null;
  const v1Session = v1Snapshot ?? loadedSession ?? localSession;
  const v1RequestIds = protocolV3 && v1Session ? v1Session.messages.flatMap((message) => (message.role === "assistant" ? [requestIdOfAssistantMessage(message.id)].filter((id): id is string => Boolean(id)) : [])) : [];
  const cardEdits = useCardLocalPendingEdits(protocolV3 && Boolean(auth.signedIn && auth.actorId));
  const v1 = useAgentV1Turns({ client, enabled: protocolV3, pendingTargets: cardEdits.pendingTargets, requestIds: v1RequestIds, sessionId: v1Session?.id ?? null, syncedAt: cardEdits.syncedAt });
  // AG19-5: cards of older answers whose record is gone or cannot be seen any more.
  const v1Gone = useAgentAnswerGone(client, v1.documents, protocolV3);
  // AG07 repair 2 (item 10): a server error (5xx) is not offline; only a server that cannot be reached is.
  const v1Online = v1.online && state.kind !== "offline";
  // AG07-3: a read that failed — the server unreachable or answering with an error — is tried again on its own
  // while the screen is open and when the App comes back; once one succeeds the conversation shows again, no restart.
  const retryRead = useRef(state.refresh);
  retryRead.current = state.refresh;
  useEffect(() => {
    if (!serverUnreachable || isDraftConversation) return;
    const timer = setInterval(() => { if (owns()) retryRead.current(); }, READ_RETRY_MS);
    const subscription = AppState.addEventListener("change", (next) => { if (next === "active" && owns()) retryRead.current(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, [serverUnreachable, isDraftConversation]);
  // Sprint 0112: the first page comes from the resource; older pages are
  // prepended as the reader asks for them, each with its own turns' cards.
  const firstPage = sessionRead?.success ? sessionRead.data.page : undefined;
  const lastEarlierPage = earlierPages.at(-1);
  const earlierCursor = lastEarlierPage ? lastEarlierPage.nextCursor : firstPage?.nextCursor ?? null;
  const hasEarlier = Boolean(earlierCursor) && (lastEarlierPage ? lastEarlierPage.hasMore : firstPage?.hasMore === true);
  const earlierMessages = [...earlierPages].reverse().flatMap((page) => page.messages);
  const firstRecovery = firstRecoveryOverride ?? (sessionRead?.success ? sessionRead.data.artifactRecovery : undefined);
  const combinedRecovery = earlierPages.length ? mergeRecovery([firstRecovery, ...earlierPages.map((page) => page.recovery)]) : firstRecovery;
  const withEarlier = (session: AiSession): AiSession => {
    if (earlierMessages.length === 0) return session;
    const ids = new Set(session.messages.flatMap((message) => message.id ? [message.id] : []));
    return { ...session, messages: [...earlierMessages.filter((message) => !message.id || !ids.has(message.id)), ...session.messages] };
  };
  const earlier: EarlierMessagesView = {
    allLoaded: Boolean(firstPage) && !hasEarlier && earlierPages.length > 0,
    hasMore: hasEarlier,
    onLoad: () => { void loadEarlier(); },
    status: earlierStatus,
  };
  const generatedThread = latestData ? rawConversationThread(latestData, locale.t("aiConversation.sessionTitle"), locale.language) : null;
  const previousThread = generatedThread && previousSession ? rawSessionThread(withEarlier(previousSession), combinedRecovery, locale.t, locale.language) : null;
  const submittedMessage = journal.interruptedRequest?.message ?? failedRequest?.message;
  const initialThread: ConversationThreadView | null = !isDraftConversation ? null : submittedMessage ? pendingConversationThreadView(submittedMessage, locale.language)
    : { activeConversationId: null, assistantMessage: "", messages: [], nextAction: "", proposedToolIntents: [], title: locale.t("aiConversation.newChat") };
  const resolvedThread = v1Snapshot ? rawSessionThread(withEarlier(v1Snapshot), combinedRecovery, locale.t, locale.language)
    : generatedThread
    ? previousThread
      ? { ...generatedThread, title: previousThread.title, messages: previousThread.messages, entityCardTurns: previousThread.entityCardTurns ?? [] }
      : generatedThread
    : loadedSession ? rawSessionThread(withEarlier(loadedSession), combinedRecovery, locale.t, locale.language)
    : localSession ? rawSessionThread(localSession, localConversation.cards, locale.t, locale.language)
    : conversationRead?.success ? rawConversationThread(conversationRead.data, locale.t("aiConversation.sessionTitle"), locale.language)
    : initialThread && failedRequest ? { ...initialThread, title: locale.t("aiConversation.noAnswer"), messages: initialThread.messages.filter(item => item.role === "user") } : initialThread;
  const resultScopeReady = owns() && (isDraftConversation || (!state.refreshing && (state.kind === "success" || state.kind === "empty") && !readInvalid));
  const thread = resolvedThread ? { ...resolvedThread, contactArtifacts: resultScopeReady ? resolvedThread.contactArtifacts ?? [] : [] } : null;
  const pendingDraft = draftRead.kind === "success" || draftRead.kind === "empty"
    ? readAiEntityDraft((draftRead.data as { draft?: unknown } | null)?.draft)
    : null;
  const focusedDraftId = optionalParam(draftId).trim();
  const currentDraft = focusedDraftId
    ? entityDraftOverride ?? pendingDraft
    : entityDraftOverride ?? pendingDraft ?? thread?.entityDraft ?? null;
  const visibleDraft = focusedDraftId && currentDraft?.draftId !== focusedDraftId ? null : currentDraft;
  const draftLinkNotice = focusedDraftId && !visibleDraft
    ? draftRead.kind === "failure" || draftRead.kind === "offline"
      ? iorbitR21Copy[locale.language].draftUnavailable
      : draftRead.kind === "success" || draftRead.kind === "empty"
        ? iorbitR21Copy[locale.language].noPendingDraft
        : null
    : null;

  function changeDraft(value: string) {
    if (!owns()) return;
    // AG11: the marks move with the edit; a mark whose words were edited is no longer sent.
    const kept = reconcileBindings(draftValue.current, value, bindingsRef.current);
    if (kept.length !== bindingsRef.current.length || kept.some((binding, index) => binding !== bindingsRef.current[index])) { bindingsRef.current = kept; setReferenceBindings(kept); }
    draftValue.current = value;
    draftRevision.current++;
    journal.draftRevision = draftRevision.current;
    setDraftMessage(value);
  }

  async function loadEarlier() {
    const cursor = earlierCursor;
    if (!owns() || !cursor || !hasEarlier || earlierOperation.current) return;
    const controller = new AbortController(); earlierOperation.current = controller; requests.current.add(controller);
    setEarlierStatus("loading");
    const result = await client.get<unknown>(`${aiConversationSessionPath(conversationId)}?${new URLSearchParams({ cursor }).toString()}`, { signal: controller.signal });
    if (!ownsRequest(controller)) return;
    requests.current.delete(controller); earlierOperation.current = null;
    const parsed = result.success && result.status >= 200 && result.status < 300 ? aiSessionReadSchema.safeParse(result.data) : null;
    const read = parsed?.success ? parsed.data : null;
    if (!read?.session || read.session.id !== conversationId || !read.page) { setEarlierStatus("error"); return; }
    const page: EarlierPage = { cursor, hasMore: read.page.hasMore, messages: read.session.messages, nextCursor: read.page.nextCursor, recovery: read.artifactRecovery };
    setEarlierPages(earlierPages.some((existing) => existing.cursor === cursor) ? earlierPages : [...earlierPages, page]);
    setEarlierStatus("idle");
  }

  /** Re-reads only the pages whose cards could not all be restored. */
  async function retryCards() {
    if (!owns() || earlierOperation.current) return;
    const controller = new AbortController(); earlierOperation.current = controller; requests.current.add(controller);
    const reread = async (cursor: string | null) => {
      const path = cursor ? `${aiConversationSessionPath(conversationId)}?${new URLSearchParams({ cursor }).toString()}` : aiConversationSessionPath(conversationId);
      const result = await client.get<unknown>(path, { signal: controller.signal });
      const parsed = result.success && result.status >= 200 && result.status < 300 ? aiSessionReadSchema.safeParse(result.data) : null;
      return parsed?.success && parsed.data.session?.id === conversationId ? parsed.data.artifactRecovery : undefined;
    };
    if (recoveryIncomplete(firstRecovery)) {
      const recovery = await reread(null);
      if (!ownsRequest(controller)) return;
      if (recovery !== undefined) setFirstRecoveryOverride(recovery);
    }
    const next: EarlierPage[] = [];
    for (const page of earlierPages) {
      const recovery = recoveryIncomplete(page.recovery) ? await reread(page.cursor) : undefined;
      if (!ownsRequest(controller)) return;
      next.push(recovery !== undefined ? { ...page, recovery } : page);
    }
    setEarlierPages(next);
    requests.current.delete(controller); earlierOperation.current = null;
  }

  function refresh() {
    if (!owns()) return;
    // Refresh reads only. It never consumes a draft or replays an initial write.
    if (!isDraftConversation && !sendOperation.current && !saveOperation.current && !taskOperation.current && !pendingSaveRef.current
      && (state.kind === "success" || state.kind === "empty")) refreshOverlay.current = state.data;
    state.refresh();
  }

  function conversationHistoryForRequest() {
    return thread?.messages.filter((item): item is ChatMessageView & { role: "user" | "assistant" } =>
      (item.role === "user" || item.role === "assistant") && Boolean(item.content.trim()))
      .map(item => ({ content: item.content, role: item.role })).slice(-8);
  }

  function requestForSend(input: Omit<SendRequest, "reliable">): SendRequest {
    if (!(isDraftConversation || isStoredAgentSession || previousSession)) return input;
    const sessionId = previousSession?.id ?? `agent-session-mobile-${randomUUID()}`;
    return {
      ...input,
      sentAt: Date.now(),
      reliable: {
        clientMessageId: randomUUID(),
        expectedMessageRevision: previousSession?.messageRevision ?? previousSession?.messages.length ?? 0,
        ...(!previousSession ? {
          origin: sessionOrigin ?? {
            entryClient: "app",
            entryPointId: "ai.new_chat",
            initialGroupId: null,
            kind: "manual",
            template: null,
          }
        } : {}),
        requestId: randomUUID(),
        // AG11: protocol 2 knows contact, event and note; a picked record of those kinds goes too (without its place).
        references: [...selectedReferences, ...bindingsRef.current.flatMap((binding): AiSessionReferenceContract[] => {
          const type = binding.type === "memo" ? "note" : binding.type;
          return (type === "contact" || type === "event" || type === "note") && bindingHolds(draftValue.current, binding) && !selectedReferences.some((item) => item.id === binding.id) ? [{ id: binding.id, type }] : [];
        })],
        sessionId,
      },
    };
  }

  async function persistAndCanonicalizeDraftConversation(pending: PendingSessionSave) {
    if (!owns() || saveOperation.current) return;
    const controller = new AbortController();
    saveOperation.current = controller; requests.current.add(controller);
    setSaving(true); setSaveError(null);
    // Sprint 0112: only this turn's messages are sent; the server merges them by
    // id and never drops messages the client has not loaded.
    const posted: AiSession = pending.delta ? { ...pending.session, messages: pending.delta } : pending.session;
    const result = await client.post<unknown>(ORBIT_API_ENDPOINTS.aiConversationSessions, { body: { session: posted }, signal: controller.signal });
    if (!ownsRequest(controller)) return;
    if (result.success && result.status >= 200 && result.status < 300 && aiSessionReceiptMatches(result.data, posted)) {
      const receipt = aiSessionReadSchema.parse(result.data).session!;
      const saved: AiSession = pending.delta ? { ...receipt, messages: pending.session.messages } : receipt;
      const limited = posted.messages.length > receipt.messages.length
        || posted.messages.some(message => message.text.trim().length > 12000)
        || pending.session.title.trim().length > 120 || (pending.session.customTitle?.trim().length ?? 0) > 120;
      setSavedSessionId(saved.id);
      setSessionSnapshot(saved);
      if (limited) setSaveNotice(locale.t("aiConversation.savedTruncated"));
      pendingSaveRef.current = null; setPendingSave(null);
      if (pending.canonicalize && !pending.waitForTask && !limited && !saveNotice && draftRevision.current === pending.revision && !draftValue.current.trim()) {
        router.replace({ params: { id: saved.id, source: "session", layer: "swap" }, pathname: "/ai/[id]" });
      }
    } else {
      setSaveError(result.success ? locale.t("aiConversation.generatedUnsaved") : locale.t("aiConversation.saveFailure", { error: result.error.message }));
    }
    requests.current.delete(controller); saveOperation.current = null; setSaving(false);
  }

  async function submitRequest(request: SendRequest) {
    if (!owns() || sendOperation.current || saveOperation.current || taskOperation.current || pendingSaveRef.current) return;
    const controller = new AbortController();
    sendOperation.current = controller; requests.current.add(controller);
    refreshOverlay.current = undefined;
    journal.interruptedRequest = request;
    setSending(true); setSendError(null); setSendCode(null); setFailedRequest(null);
    setActionError(null);
    // QA-A: the sent text stayed in the composer until the reply arrived (20–60 s), so the
    // question looked unsent. Clear it now; a failure offers 「编辑问题」 to bring it back.
    if (!request.sourceNote && draftValue.current.trim() === request.message.trim()) { draftValue.current = ""; setDraftMessage(""); }
    // Sprint 0085: a new question clears the card the previous reply offered.
    setEntityDraftOverride(null); setEntityDraftEdits({});
    const result = await client.post<unknown>(request.path, {
      body: {
        locale: locale.language,
        message: request.message,
        ...(request.history ? { history: request.history } : {}),
        ...(request.sourceNote ? { sourceNote: request.sourceNote } : {}),
        ...(request.reliable ? {
          ...request.reliable,
          protocolVersion: 2,
          references: request.reliable.references
        } : {})
      }, signal: controller.signal
    });
    if (!ownsRequest(controller)) return;
    delete journal.interruptedRequest;
    const receipt = result.success && result.status >= 200 && result.status < 300 ? aiReliableSendReceipt(result.data) : null;
    const payload = result.success && result.status >= 200 && result.status < 300 ? aiReplyPayload(result.data, request.message) : null;
    if (payload) {
      setTaskInteractionResolution(null); setAcceptedTaskId(null);
      setLatestData(payload); setResolvedConversationId(payload.activeConversationId);
      const nextThread = rawConversationThread(payload, locale.t("aiConversation.sessionTitle"), locale.language);
      const preserveSourceDraft = Boolean(request.sourceNote && ["failed", "needs_date_confirmation"].includes(nextThread.taskInteraction?.state ?? ""));
      if (draftRevision.current === request.revision && !preserveSourceDraft) { draftValue.current = ""; setDraftMessage(""); }
      if (request.reliable && receipt?.state === "completed") {
        const turnStart = payload.messages.findLastIndex(item => item.role === "user");
        const messages = payload.messages.slice(turnStart).filter((item): item is typeof item & { role: "user" | "assistant" } => item.role === "user" || item.role === "assistant")
          .map((item, index) => ({
            createdAt: item.createdAt,
            id: index === 0 ? request.reliable!.clientMessageId : item.messageId,
            role: item.role,
            text: item.content
          }));
        const now = new Date().toISOString();
        let session: AiSession = previousSession
          ? { ...previousSession, messageRevision: receipt?.messageRevision, messages: [...previousSession.messages, ...messages], updatedAt: now }
          : { id: request.reliable.sessionId, title: request.message.slice(0, 120), createdAt: messages[0]?.createdAt ?? now, updatedAt: now, pinned: false, messageRevision: receipt?.messageRevision, messages };
        if (!previousSession && sessionOrigin?.initialGroupId) {
          const grouped = await updateAiSessionOrganization(client, session.id, {
            expectedRevision: 0,
            mutationId: randomUUID(),
            patch: { groupId: sessionOrigin.initialGroupId },
          }, controller.signal);
          if (!ownsRequest(controller)) return;
          if (grouped.ok && grouped.value.organization) {
            session = {
              ...session,
              customTitle: grouped.value.organization.customTitle ?? undefined,
              organization: grouped.value.organization,
              pinned: grouped.value.organization.pinned,
            };
          } else {
            setSaveNotice(locale.t("aiConversation.groupFailure"));
          }
        }
        setSavedSessionId(session.id);
        setSessionSnapshot(session);
        pendingSaveRef.current = null; setPendingSave(null);
        if (isDraftConversation && !nextThread.taskInteraction?.state && draftRevision.current === request.revision && !draftValue.current.trim()) {
          router.replace({ params: { id: session.id, source: "session", layer: "swap" }, pathname: "/ai/[id]" });
        }
      } else if (isDraftConversation || isStoredAgentSession || previousSession) {
        const turnStart = payload.messages.findLastIndex(item => item.role === "user");
        const messages = payload.messages.slice(turnStart).filter((item): item is typeof item & { role: "user" | "assistant" } => item.role === "user" || item.role === "assistant")
          .map(item => ({
            ...(item.role === "user" && request.reliable?.references.length
              ? { references: request.reliable.references.map(reference => ({ ...reference })) }
              : {}),
            role: item.role,
            text: item.content,
          }));
        const runId = conversationAiRunReferencesFor(payload)[0]?.id;
        const identity = (runId || `${payload.activeConversationId}-${Date.now()}`).replace(/[^A-Za-z0-9_-]/gu, "-");
        const now = new Date().toISOString();
        const session: AiSession = previousSession
          ? { ...previousSession, messages: [...previousSession.messages, ...messages], updatedAt: now }
          : { id: `agent-session-mobile-${identity}`, title: request.message.slice(0, 120), createdAt: now, updatedAt: now, pinned: false, messages };
        const pending: PendingSessionSave = { session, delta: messages, revision: request.revision, canonicalize: isDraftConversation, waitForTask: ["suggested", "needs_date_confirmation"].includes(nextThread.taskInteraction?.state ?? "") };
        setSessionSnapshot(session); pendingSaveRef.current = pending; setPendingSave(pending);
        await persistAndCanonicalizeDraftConversation(pending);
      }
    } else {
      setFailedRequest(request);
      if (!request.sourceNote && !draftValue.current.trim()) { draftValue.current = request.message; setDraftMessage(request.message); }
      const unknown = Boolean(request.reliable) && (!result.success || receipt?.state === "pending" || receipt?.state === "outcome_unknown");
      setSendError(unknown ? locale.t("aiConversation.outcomeUnknown") : result.success ? locale.t("aiConversation.incomplete") : result.error.message);
      setSendCode(unknown ? receipt?.state ?? "OUTCOME_UNKNOWN" : result.success ? null : result.error.code);
    }
    if (!ownsRequest(controller)) return;
    requests.current.delete(controller); sendOperation.current = null; setSending(false);
  }

  /**
   * AG07: protocol 3. The send is only acknowledged; the turn shows its result document. Another message can be sent
   * while one runs (it waits its turn). Offline nothing is sent: the composer says it needs the network.
   */
  async function sendV1(message: string, marked: readonly AiSessionReferenceContract[] = []) {
    if (!owns() || sendOperation.current) return;
    const controller = new AbortController();
    sendOperation.current = controller; requests.current.add(controller);
    setSendError(null); setSendCode(null);
    // AG11: the picked records go with this message (each with its mark's place); the draft's marks go with it.
    const picked = bindingsRef.current;
    draftValue.current = ""; setDraftMessage("");
    bindingsRef.current = []; setReferenceBindings([]);
    const sessionId = previousSession?.id ?? `session_${randomUUID()}`;
    const clientMessageId = `message:${randomUUID()}`;
    const receipt = await sendAgentV1(client, {
      clientMessageId,
      locale: locale.language,
      message,
      references: [...selectedReferences, ...marked],
      sessionId,
      ...(previousSession ? {} : { origin: sessionOrigin ?? { entryClient: "app", entryPointId: "ai.new_chat", initialGroupId: null, kind: "manual", template: null } }),
    }).catch(() => null);
    requests.current.delete(controller); sendOperation.current = null;
    if (!owns()) return;
    if (!receipt) {
      setSendError(locale.t("aiConversation.incomplete"));
      // The draft comes back trimmed; its marks come back with it.
      const restored = picked.flatMap((binding) => {
        const at = marked.find((item) => item.id === binding.id && item.type === binding.type && typeof item.start === "number" && message.slice(item.start, item.end) === `@${binding.name}`);
        return at ? [{ ...binding, end: at.end!, start: at.start! }] : [];
      });
      draftValue.current = message; setDraftMessage(message);
      bindingsRef.current = restored; setReferenceBindings(restored);
      return;
    }
    const now = new Date().toISOString();
    const added = [{ createdAt: now, id: clientMessageId, role: "user" as const, text: message }, { createdAt: now, id: `assistant:${receipt.requestId}`, role: "assistant" as const, text: "" }];
    const base = sessionSnapshot ?? loadedSession;
    const session: AiSession = base
      ? { ...base, messages: [...base.messages, ...added], updatedAt: now }
      : { createdAt: now, id: sessionId, messages: added, pinned: false, title: message.slice(0, 120), updatedAt: now } as AiSession;
    setSessionSnapshot(session);
    setSavedSessionId(session.id);
  }

  async function sendMessage() {
    if (!owns()) return;
    // AG11: the trimmed message and the places of the marks that still hold in it.
    const sent = referencesForSend(draftValue.current, bindingsRef.current);
    const message = sent.message;
    if (!message) return;
    if (isDraftConversation || isStoredAgentSession || Boolean(previousSession)) {
      // AG07 repair 2: a send waits for the protocol check; a slow check never sends through protocol 2, and a
      // check that cannot be answered sends nothing (the draft stays).
      const version = protocolV3 ? 3 : await agentProtocolForSend(client);
      if (!owns()) return;
      if (version === 3) {
        setProtocolV3(true);
        await sendV1(message, sent.references);
        return;
      }
      if (version === null) {
        setSendError(locale.t("aiConversation.notDelivered"));
        return;
      }
    }
    const usesSessionHistory = isDraftConversation || isStoredAgentSession || Boolean(previousSession);
    const history = previousSession ? conversationHistoryForRequest() : undefined;
    const sendPath = usesSessionHistory ? ORBIT_API_ENDPOINTS.conversations
      : resolvedConversationId ? aiConversationPath(resolvedConversationId) : path;
    await submitRequest(requestForSend({ path: sendPath, message, revision: draftRevision.current, history: history?.length ? history : undefined, ...(sourceNote ? { sourceNote } : {}) }));
  }

  function stopResponse() {
    const controller = sendOperation.current;
    const request = journal.interruptedRequest;
    if (!owns() || !controller || !request) return;
    controller.abort();
    requests.current.delete(controller);
    sendOperation.current = null;
    delete journal.interruptedRequest;
    setFailedRequest(request);
    setSendError(locale.t("aiConversation.outcomeUnknown"));
    setSendCode("OUTCOME_UNKNOWN");
    setSending(false);
  }

  /**
   * AG11 (D6): put picked records in the sentence — over the typed 「@words」 [from, to) when the @ opened the picker, at
   * the caret (from = to) when 「＋」 did — each as 「@名字 」 with its mark. Returns the new caret.
   */
  function pickReferences(candidates: readonly AgentReferenceCandidateContract[], from: number, to: number): number {
    if (!owns() || !candidates.length) return to;
    let state = { bindings: bindingsRef.current, caret: from, text: draftValue.current };
    let end = to;
    for (const candidate of candidates) {
      const hint = referenceChipHint(candidate, locale.language as ReferenceLanguage);
      const out = insertReference(state.text, state.caret, end, state.bindings, { id: candidate.id, name: candidate.name, type: candidate.type, ...(candidate.eventKind ? { eventKind: candidate.eventKind } : {}), ...(hint ? { hint } : {}) });
      state = out;
      end = out.caret;
    }
    bindingsRef.current = state.bindings; setReferenceBindings(state.bindings);
    draftValue.current = state.text; draftRevision.current++; journal.draftRevision = draftRevision.current; setDraftMessage(state.text);
    return state.caret;
  }

  /** AG11 (D2): × keeps the words and drops the @; the record is no longer sent. */
  function removeBindingChip(binding: ReferenceBinding) {
    if (!owns()) return;
    const out = removeBinding(draftValue.current, bindingsRef.current, binding);
    bindingsRef.current = out.bindings; setReferenceBindings(out.bindings);
    draftValue.current = out.text; draftRevision.current++; journal.draftRevision = draftRevision.current; setDraftMessage(out.text);
  }

  function markGoneReferences(keys: Set<string>) {
    if (!owns()) return;
    const next = bindingsRef.current.map((binding) => (keys.has(`${binding.type}:${binding.id}`) ? { ...binding, gone: true } : binding));
    bindingsRef.current = next; setReferenceBindings(next);
  }

  function removeReference(reference: AiSessionReferenceContract) {
    if (!owns()) return;
    setSelectedReferences(selectedReferences.filter(item => item.type !== reference.type || item.id !== reference.id));
  }

  useEffect(() => {
    if (!owns() || !isDraftConversation || !initialPrompt || submittedInitialPrompt.current === initialPrompt) return;
    submittedInitialPrompt.current = initialPrompt;
    if (!claimInitialPrompt?.()) {
      if (optionalParam(initialMessageConsumed) === "1" && !latestData && !failedRequest) {
        setFailedRequest({ path: ORBIT_API_ENDPOINTS.conversations, message: initialPrompt, revision: draftRevision.current, ...(sourceNote ? { sourceNote } : {}) });
        setSendError(locale.t("aiConversation.duplicateUnknown"));
      }
      return;
    }
    const legacy = () => submitRequest(requestForSend({ path: ORBIT_API_ENDPOINTS.conversations, message: initialPrompt, revision: draftRevision.current, ...(sourceNote ? { sourceNote } : {}) }));
    // A note handed to the conversation ("整理这篇笔记") is the protocol-2 entity-draft flow; it keeps that path.
    if (sourceNote) {
      void legacy();
      return;
    }
    // AG07 repair 2 (item 9): the first message from the iOrbit home waits for the protocol check, like any send.
    void (async () => {
      const version = await agentProtocolForSend(client);
      if (!owns()) return;
      if (version === 3) {
        setProtocolV3(true);
        await sendV1(initialPrompt);
        return;
      }
      if (version === null) {
        draftValue.current = initialPrompt; setDraftMessage(initialPrompt);
        setSendError(locale.t("aiConversation.notDelivered"));
        return;
      }
      await legacy();
    })();
  }, [client, initialPrompt, isDraftConversation, sourceNote?.id, sourceNote?.version]);

  async function recoverRequest(request: SendRequest) {
    if (!request.reliable || !owns() || sendOperation.current) {
      if (!request.reliable) await submitRequest(request);
      return;
    }
    const controller = new AbortController(); sendOperation.current = controller; requests.current.add(controller);
    setSending(true); setSendError(null); setSendCode(null);
    const recoveryPath = `${aiConversationSessionPath(request.reliable.sessionId)}?${new URLSearchParams({ requestId: request.reliable.requestId }).toString()}`;
    const result = await client.get<unknown>(recoveryPath, { signal: controller.signal });
    if (!ownsRequest(controller)) return;
    const recovery = result.success && result.status >= 200 && result.status < 300 ? aiReliableSendRecovery(result.data) : null;
    requests.current.delete(controller); sendOperation.current = null; setSending(false);
    if (recovery?.receipt.state === "completed" || recovery?.receipt.state === "failed_before_execution") {
      await submitRequest(request);
      return;
    }
    setFailedRequest(request);
    // QA-A2: 检查结果 used to swap one "not confirmed" sentence for another. Say what the check found:
    // the server never got the message (404 / no record of this request) → 重试 resends it with the same ids
    // (idempotent); a run still pending long after sending has stopped → 重试 sends it again as a new request.
    const notDelivered = (result.success && !recovery) || (!result.success && result.status === 404);
    const stale = Boolean(recovery) && Date.now() - (request.sentAt ?? Date.now()) > STALE_PENDING_MS;
    if (notDelivered) {
      setSendError(locale.t("aiConversation.notDelivered"));
      setSendCode("NOT_DELIVERED");
      return;
    }
    if (stale) {
      setSendError(locale.t("aiConversation.timedOut"));
      setSendCode("TIMED_OUT");
      return;
    }
    setSendError(recovery ? locale.t("aiConversation.stillUnknown") : result.success ? locale.t("aiConversation.inspectLater") : result.error.message);
    setSendCode(recovery?.receipt.state ?? (result.success ? "OUTCOME_UNKNOWN" : result.error.code));
  }

  /** 重试 after a check: the same request when it never arrived, a new one when the old run stopped. */
  async function retryAfterCheck(request: SendRequest) {
    if (sendCode === "TIMED_OUT") {
      const { reliable: _reliable, sentAt: _sentAt, ...rest } = request;
      await submitRequest(requestForSend(rest));
      return;
    }
    await submitRequest(request);
  }

  async function resolveTaskSuggestion(action: "accept" | "dismiss") {
    const suggestionId = thread?.taskInteraction?.suggestionId;
    if (!owns() || !suggestionId || taskOperation.current || sendOperation.current || saveOperation.current || pendingSaveRef.current) return;
    const controller = new AbortController(); taskOperation.current = controller; requests.current.add(controller);
    setTaskInteractionBusy(true); setActionError(null);
    const endpoint = action === "accept" ? taskSuggestionAcceptPath(suggestionId) : taskSuggestionDismissPath(suggestionId);
    const result = await client.post<unknown>(endpoint, {
      body: { idempotencyKey: `ios:agent-task-${action}:${suggestionId}` }, signal: controller.signal
    });
    if (!ownsRequest(controller)) return;
    const receipt = result.success && result.status >= 200 && result.status < 300 ? aiTaskReceipt(result.data, suggestionId, action) : null;
    if (receipt) {
      setAcceptedTaskId(receipt.taskId);
      setTaskInteractionResolution(action === "accept" ? "accepted" : "dismissed");
      if (savedSessionId && !saveNotice && !draftValue.current.trim()) router.replace({ params: { id: savedSessionId, source: "session", layer: "swap" }, pathname: "/ai/[id]" });
    } else setActionError(result.success ? locale.t("aiConversation.operationUnconfirmed") : result.error.message);
    requests.current.delete(controller); taskOperation.current = null; setTaskInteractionBusy(false);
  }

  /**
   * The only path from a card to a record. Field edits are sent as a revision
   * first, so the write carries what the user sees rather than what the model
   * first proposed.
   */
  async function resolveEntityDraft(action: "confirm" | "cancel") {
    const draft = visibleDraft;
    if (!owns() || !draft || entityDraftBusy || taskOperation.current || sendOperation.current) return;
    const controller = new AbortController(); taskOperation.current = controller; requests.current.add(controller);
    setEntityDraftBusy(true); setActionError(null);

    const edits = Object.entries(entityDraftEdits).filter(([, value]) => value.trim());
    let current = draft;
    if (action === "confirm" && edits.length > 0) {
      const revised = await client.post<unknown>(aiEntityDraftActionPath(draft.draftId), {
        body: { action: "revise", fields: Object.fromEntries(edits.map(([k, v]) => [k, v.trim()])) },
        signal: controller.signal,
      });
      if (!ownsRequest(controller)) return;
      const next = revised.success && revised.status >= 200 && revised.status < 300
        ? readAiEntityDraft((revised.data as { draft?: unknown } | null)?.draft)
        : null;
      if (!next) {
        setActionError(revised.success ? locale.t("aiConversation.operationUnconfirmed") : revised.error.message);
        requests.current.delete(controller); taskOperation.current = null; setEntityDraftBusy(false);
        return;
      }
      current = next;
      setEntityDraftOverride(next);
      setEntityDraftEdits({});
    }

    const result = await client.post<unknown>(aiEntityDraftActionPath(current.draftId), {
      body: { action }, signal: controller.signal,
    });
    if (!ownsRequest(controller)) return;
    const settled = result.success && result.status >= 200 && result.status < 300
      ? readAiEntityDraft((result.data as { draft?: unknown } | null)?.draft)
      : null;
    if (settled) {
      setEntityDraftOverride(settled);
    } else {
      // A refused write keeps the card confirmable; show the server's reason
      // rather than a generic failure the user cannot act on.
      setActionError(result.success ? locale.t("aiConversation.operationUnconfirmed") : result.error.message);
    }
    requests.current.delete(controller); taskOperation.current = null; setEntityDraftBusy(false);
  }

  function openHref(href: string) {
    if (owns()) router.push(href as Href);
  }

  if (!thread) return { thread: null, fallback: <AppScreen inset="kit" title={locale.t("ai.ns.title")} backIcon="x" onBack={() => { if (router.canGoBack()) router.back(); else router.replace("/ai" as Href); }}>
    {!isDraftConversation && state.kind === "loading" && !localSession ? <Skeleton onRetry={refresh} /> : null}
    {!isDraftConversation && !conversationOffline && (state.kind === "offline" || missingLocalSessionOffline) ? <RetryCard title={iorbitR21Copy[locale.language].cannotOpen} message={locale.t("sync.notOnDevice")} onRetry={refresh} /> : null}
    {!isDraftConversation && !conversationOffline && !missingLocalSessionOffline && state.kind === "failure" ? <RetryCard title={iorbitR21Copy[locale.language].cannotOpen} message={state.error.message} onRetry={refresh} /> : null}
    {readInvalid ? <RetryCard title={locale.t("aiConversation.readUnreadable")} message={locale.t("aiConversation.readInvalid")} onRetry={refresh} /> : null}
    {state.kind === "empty" ? <UiEmptyState message={locale.t("aiConversation.emptyBody")} title={locale.t("aiConversation.emptyTitle")} /> : null}
  </AppScreen> };
  return { fallback: null, thread: {
    baseUrl: baseUrl,
    scopeKey: scopeKey,
    draftMessage: draftMessage,
    selectedReferences: selectedReferences,
    referenceBindings: referenceBindings,
    onPickReferences: pickReferences,
    onRemoveBinding: removeBindingChip,
    onGoneReferences: markGoneReferences,
    referencesOnline: !conversationOffline && state.kind !== "offline",
    onBack: () => openHref("/ai"),
    onChangeDraft: changeDraft,
    onRemoveReference: removeReference,
    onOpenHref: openHref,
    onResolveTaskSuggestion: resolveTaskSuggestion,
    onRefresh: refresh,
    refreshing: state.refreshing,
    earlier: earlier,
    onRetryCards: recoveryIncomplete(combinedRecovery) ? () => { void retryCards(); } : undefined,
    onSend: sendMessage,
    onStopResponse: stopResponse,
    sendError: sendError,
    sendCode: sendCode,
    actionError: actionError,
    saveError: saveError,
    saveNotice: saveNotice,
    saving: saving,
    writingBlocked: !!pendingSave || saving || taskInteractionBusy || conversationOffline,
    offline: conversationOffline,
    offlineAt: localConversation.freshness.lastSyncedAt,
    sendLabelSuffix: conversationOffline ? locale.t("sync.needsNetwork") : undefined,
    pendingNoteChanges: conversationOffline ? "" : pendingNoteChanges,
    retrySendLabel: locale.t(failedRequest?.reliable && ["OUTCOME_UNKNOWN", "pending", "outcome_unknown"].includes(sendCode ?? "") ? "aiConversation.checkResult" : RETRYABLE_SEND_CODES.includes(sendCode ?? "") ? "aiConversation.retry" : "aiConversation.regenerate"),
    onRetrySend: () => { if (!failedRequest) return; if (RETRYABLE_SEND_CODES.includes(sendCode ?? "")) void retryAfterCheck(failedRequest); else void recoverRequest(failedRequest); },
    onEditQuestion: () => { if (failedRequest && owns()) { changeDraft(failedRequest.message); setSendError(null); setSendCode(null); } },
    onRetrySave: () => { if (pendingSave) void persistAndCanonicalizeDraftConversation(pendingSave); },
    sending: sending,
    taskInteractionBusy: taskInteractionBusy,
    taskInteractionResolution: taskInteractionResolution,
    entityDraftBusy: entityDraftBusy,
    entityDraftEdits: entityDraftEdits,
    entityDraftOverride: visibleDraft,
    focusDraftId: focusedDraftId,
    draftLinkNotice: draftLinkNotice,
    onEditEntityDraftField: (field, value) => setEntityDraftEdits((previous) => ({ ...previous, [field]: value })),
    onResolveEntityDraft: resolveEntityDraft,
    thread: acceptedTaskId && thread.taskInteraction ? { ...thread, taskInteraction: { ...thread.taskInteraction, taskId: acceptedTaskId } } : thread,
    v1Turn: protocolV3 ? (messageId) => {
      const requestId = requestIdOfAssistantMessage(messageId);
      if (!requestId) return null;
      const renderProgress = renderAgentProgress && v1Session ? (queued: boolean) => renderAgentProgress({
        queued, online: v1Online, client, sessionId: v1Session.id, requestId,
        onStop: async () => {
          if (!owns()) return false;
          const result = await client.post<unknown>(aiRunPath(requestId) + "/transition", { body: { action: "cancel" } });
          if (!owns()) return false;
          if (result.success) v1.refresh();
          return result.success;
        },
      }) : undefined;
      return <AgentV1Turn key={messageId} gone={v1Gone} requestId={requestId} turns={v1} online={v1Online}
        pendingTargets={cardEdits.pendingTargets} language={locale.language} onOpenHref={openHref}
        renderAgentEvidence={renderAgentEvidence} renderProgress={renderProgress} />;
    } : undefined,
  } satisfies Parameters<typeof ConversationThread>[0] };
}

export function AiConversationScreen(props: NonNullable<Parameters<typeof useAiConversationController>[0]> = {}) {
  const controller = useAiConversationController(props);
  return controller.thread ? <ConversationThread {...controller.thread} /> : controller.fallback;
}

function ConversationThread({
  baseUrl,
  scopeKey,
  draftMessage,
  selectedReferences,
  onBack,
  onChangeDraft,
  referenceBindings,
  onPickReferences,
  onRemoveBinding,
  onGoneReferences,
  referencesOnline,
  onRemoveReference,
  onOpenHref,
  onResolveTaskSuggestion,
  onRefresh,
  refreshing,
  earlier,
  onRetryCards,
  onSend,
  onStopResponse,
  sendError,
  sendCode,
  actionError,
  saveError,
  saveNotice,
  saving,
  writingBlocked,
  offline,
  offlineAt,
  sendLabelSuffix,
  pendingNoteChanges,
  onRetrySend,
  retrySendLabel,
  onEditQuestion,
  onRetrySave,
  sending,
  taskInteractionBusy,
  taskInteractionResolution,
  entityDraftBusy,
  entityDraftEdits,
  entityDraftOverride,
  focusDraftId,
  draftLinkNotice,
  onEditEntityDraftField,
  onResolveEntityDraft,
  thread,
  v1Turn
}: {
  baseUrl: string;
  scopeKey?: string | undefined;
  draftMessage: string;
  selectedReferences: readonly AiSessionReferenceContract[];
  onBack: () => void;
  onChangeDraft: (value: string) => void;
  referenceBindings: readonly ReferenceBinding[];
  onPickReferences: (candidates: readonly AgentReferenceCandidateContract[], from: number, to: number) => number;
  onRemoveBinding: (binding: ReferenceBinding) => void;
  onGoneReferences: (keys: Set<string>) => void;
  /** AG11: the server can be reached (the picker searches, picked records are checked); offline the picker lists the phone's contacts only. */
  referencesOnline: boolean;
  onRemoveReference: (reference: AiSessionReferenceContract) => void;
  onOpenHref: (href: string) => void;
  onResolveTaskSuggestion: (action: "accept" | "dismiss") => void;
  onRefresh: () => void;
  refreshing: boolean;
  earlier?: EarlierMessagesView;
  onRetryCards?: (() => void) | undefined;
  onSend: () => void;
  onStopResponse: () => void;
  sendError: string | null;
  sendCode: string | null;
  actionError: string | null;
  saveError: string | null;
  saveNotice: string | null;
  saving: boolean;
  writingBlocked: boolean;
  offline: boolean;
  offlineAt: string | null;
  /** Sprint 0118: "needs a connection" while the conversation shows its offline device copy. */
  sendLabelSuffix?: string | undefined;
  /** Sprint 0136: the pending items phrase (empty when nothing waits). */
  pendingNoteChanges: string;
  onRetrySend: () => void;
  retrySendLabel: string;
  onEditQuestion: () => void;
  onRetrySave: () => void;
  sending: boolean;
  taskInteractionBusy: boolean;
  taskInteractionResolution: "accepted" | "dismissed" | null;
  entityDraftBusy: boolean;
  entityDraftEdits: Record<string, string>;
  entityDraftOverride: AiEntityDraft | null;
  focusDraftId: string;
  draftLinkNotice: string | null;
  onEditEntityDraftField: (field: string, value: string) => void;
  onResolveEntityDraft: (action: "confirm" | "cancel") => void;
  thread: ConversationThreadView;
  /** AG07: a protocol-3 turn, shown from its result document instead of the message bubble. */
  v1Turn?: ((messageId: string) => React.ReactNode | null) | undefined;
}) {
  const locale = useOrbitLocale();
  const { colors, styles } = useStyles();
  const [routesOpen, setRoutesOpen] = useState(false);
  // AG11 (D5, D6): the 「添加上下文」 picker — opened by 「＋」 (pick several) or by typing @ (pick one).
  const [picker, setPicker] = useState<null | { kind: "at"; start: number } | { kind: "plus"; caret: number }>(null);
  const [plusQuery, setPlusQuery] = useState("");
  const selection = useRef(draftMessage.length);
  const shownBindings = referenceBindings.filter((binding) => bindingHolds(draftMessage, binding));
  const sameNamed = sameNamedKeys(shownBindings);
  // D1: the picked 「@名字」 tinted inside the input (nested Text children; react-native-web's input cannot hold styled runs, the chips show the picks there).
  const tintMarks = Platform.OS !== "web" && shownBindings.length > 0;
  // D7: a restored draft's records are checked once; one that cannot be opened shows 「打不开了」 and can still be sent.
  useGoneReferences(shownBindings, referencesOnline, scopeKey, onGoneReferences);
  const pickerQuery = picker?.kind === "at" ? draftMessage.slice(picker.start + 1, Math.max(picker.start + 1, selection.current)) : plusQuery;
  const typeDraft = (next: string) => {
    const previous = draftMessage;
    let suffix = 0;
    while (suffix < Math.min(previous.length, next.length) && previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]) suffix += 1;
    const caret = Math.max(0, next.length - suffix);
    selection.current = caret;
    onChangeDraft(next);
    setPicker((current) => {
      if (current?.kind === "plus") return current;
      const trigger = atPickerQuery(next, caret, referenceBindings);
      if (current?.kind === "at") return trigger && trigger.start === current.start ? current : null;
      return next.length > previous.length && next[caret - 1] === "@" && trigger ? { kind: "at", start: trigger.start } : null;
    });
  };
  const { fontScale, height: windowHeight } = useWindowDimensions();
  const safeInsets = useSafeAreaInsets();
  const minimumInputHeight = Math.max(44, Math.ceil(22 * fontScale + 12));
  const [inputHeight, setInputHeight] = useState(44);
  // QA-C4: a thread started by a conversation's "Polish" offers each quoted version back to that reply box.
  const threadRouter = useRouter();
  const polishFor = replyPolishTarget(thread.messages.find((message) => message.role === "user")?.content);
  const useVersion = polishFor ? (text: string) => {
    chooseReplyPolish(polishFor, text);
    if (threadRouter.canGoBack()) threadRouter.back();
    else threadRouter.replace(`/inbox/${encodeURIComponent(polishFor)}` as Href);
  } : undefined;
  // QA-A: the history has a fixed height; when the composer grows (the @ picker, reference chips)
  // the composer was pushed below the screen. Shrink the history by what the composer gained.
  const [composerExtra, setComposerExtra] = useState(0);
  const historyScroll = useRef<ScrollView>(null);
  const noticeSpace = useEmailNoticeSpace();
  const followNewMessages = useRef(false);
  useEffect(() => {
    if (!focusDraftId || entityDraftOverride?.draftId !== focusDraftId) return;
    followNewMessages.current = true;
    requestAnimationFrame(() => historyScroll.current?.scrollToEnd({ animated: true }));
  }, [focusDraftId, entityDraftOverride?.draftId]);
  // Sprint 0112: when earlier messages are prepended, keep what the reader sees in place.
  const contentHeight = useRef(0);
  const scrollOffset = useRef(0);
  const userDragged = useRef(false);
  const messageCount = useRef(thread.messages.length);
  messageCount.current = thread.messages.length;
  const pendingAnchor = useRef<{ count: number; height: number; offset: number } | null>(null);
  // Prepended messages can lay out in more than one pass (text, then cards); keep
  // compensating their growth briefly unless the reader starts scrolling.
  const settlingAnchor = useRef<{ height: number; until: number } | null>(null);
  const turnCards = new Map((thread.entityCardTurns ?? []).map((turn) => [turn.assistantMessageId, turn.cards]));
  const requestEarlier = () => {
    if (!earlier || earlier.status === "loading" || !earlier.hasMore) return;
    pendingAnchor.current = { count: thread.messages.length, height: contentHeight.current, offset: scrollOffset.current };
    earlier.onLoad();
  };
  useEffect(() => { if (earlier?.status === "error") pendingAnchor.current = null; }, [earlier?.status]);
  // The latest assistant turn anchors both the inline panels and the entity
  // cards. Matching on message id instead looks tidier but breaks on the
  // reliable-send path, which rebuilds the saved session's messages with
  // client-side ids — the cards then silently render nowhere.
  const inlinePanelAnchorIndex = thread.messages.reduce(
    (lastIndex, message, index) => (message.role === "assistant" ? index : lastIndex),
    -1
  );
  // The override is what the user has been acting on; the thread value is what
  // the latest reply carried. A settled card stays visible so the transcript
  // still reads as a sequence of decisions.
  const draft = focusDraftId ? entityDraftOverride : entityDraftOverride ?? thread.entityDraft ?? null;
  const draftCardView = draft
    ? aiEntityDraftCardView(
        Object.keys(entityDraftEdits).length > 0
          ? { ...draft, fields: { ...draft.fields, ...entityDraftEdits } }
          : draft,
        locale.t,
      )
    : null;

  const router = useRouter();
  const copy = iorbitR21Copy[locale.language];
  return (
    // The bar sits outside the scroll view (fixed), so scrolling a long answer never slides it under the status bar.
    <AppScreen inset="kit" title="iOrbit" subtitle={shortTitle(thread.title)} showBack backIcon="menu" backAccessibilityLabel={copy.conversations} onBack={() => onOpenHref("/ai?drawer=1")}
      headerActions={<UiIconButton icon="x" accessibilityLabel={copy.close} onPress={() => { Keyboard.dismiss(); if (router.canGoBack()) router.back(); else onBack(); }} />}>
      {offline ? <UiText accessibilityRole="alert" style={styles.r21Muted}>{copy.offline} · {offlineAt && !Number.isNaN(new Date(offlineAt).getTime()) ? `${new Intl.DateTimeFormat(locale.language, { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(offlineAt))} ${copy.conversationAt}` : copy.savedConversation}</UiText> : null}
      <ScrollView ref={historyScroll} testID="conversation-history" style={{ height: Math.max(180, windowHeight - safeInsets.top - safeInsets.bottom - (offline ? 220 : 190) - composerExtra - noticeSpace) }} contentContainerStyle={styles.r21Thread}
        keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" scrollEventThrottle={100}
        refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={refreshing} tintColor={colors.accentText} />}
        onScrollBeginDrag={() => { userDragged.current = true; settlingAnchor.current = null; }}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          followNewMessages.current = contentSize.height - contentOffset.y - layoutMeasurement.height < 80;
          const movingUp = contentOffset.y < scrollOffset.current;
          scrollOffset.current = contentOffset.y;
          if (userDragged.current && movingUp && contentOffset.y < 48) requestEarlier();
        }}
        onContentSizeChange={(_width, height) => {
          const anchor = pendingAnchor.current;
          contentHeight.current = height;
          if (anchor && messageCount.current > anchor.count) {
            pendingAnchor.current = null;
            settlingAnchor.current = { height, until: Date.now() + 1500 };
            const y = Math.max(0, anchor.offset + height - anchor.height);
            scrollOffset.current = y;
            historyScroll.current?.scrollTo({ y, animated: false });
            return;
          }
          const settling = settlingAnchor.current;
          if (settling && Date.now() < settling.until) {
            const y = Math.max(0, scrollOffset.current + height - settling.height);
            settlingAnchor.current = { ...settling, height };
            scrollOffset.current = y;
            historyScroll.current?.scrollTo({ y, animated: false });
            return;
          }
          settlingAnchor.current = null;
          if (followNewMessages.current) historyScroll.current?.scrollToEnd({ animated: true });
        }}>
        {earlier && (earlier.hasMore || earlier.status === "error") ? earlier.status === "loading"
          ? <UiText accessibilityLiveRegion="polite" style={styles.r21Muted}>{locale.t("aiConversation.loadingEarlier")}</UiText>
          : earlier.status === "error"
            ? <View style={styles.earlierFailure}><UiText accessibilityRole="alert" style={styles.r21Error}>{locale.t("aiConversation.loadEarlierFailed")}</UiText><UiButton label={locale.t("aiConversation.retryEarlier")} variant="ghost" onPress={requestEarlier} /></View>
            : <UiButton label={locale.t("aiConversation.loadEarlier")} variant="ghost" onPress={requestEarlier} />
          : earlier?.allLoaded ? <UiText style={styles.r21Muted}>{locale.t("aiConversation.allMessagesLoaded")}</UiText> : null}
        {thread.messages.map((message, index) => <Fragment key={message.id}>
          {(message.role !== "user" ? v1Turn?.(message.id) : null) ?? <View style={message.role === "user" ? styles.r21User : styles.r21Assistant}>
            {message.role !== "user" ? <View style={styles.r21AssistantIcon}><UiIcon name="sparkle" size={16} color={colors.accentText} /></View> : null}
            <View style={styles.r21Message}><MessageBubble baseUrl={baseUrl} message={message} onOpenHref={onOpenHref} onUseVersion={useVersion} /></View>
          </View>}
          {turnCards.get(message.id)?.length ? <AiEntityCardList onOpenHref={onOpenHref} views={turnCards.get(message.id)!} /> : null}
          {index === inlinePanelAnchorIndex && thread.entityCards?.cards.length ? <AiEntityCardList onOpenHref={onOpenHref} views={thread.entityCards.cards} /> : null}
        </Fragment>)}
        {thread.contactArtifactNotice ? <UiText accessibilityRole="alert" style={styles.r21Muted}>{locale.t("aiContactArtifact.partial")}</UiText> : null}
        {thread.contactArtifactNotice && onRetryCards ? <UiButton label={locale.t("aiConversation.retryCards")} onPress={onRetryCards} variant="secondary" /> : null}
        {thread.taskInteraction ? <TaskInteractionCard busy={taskInteractionBusy} interaction={thread.taskInteraction} onResolve={onResolveTaskSuggestion} onOpenHref={onOpenHref} resolution={taskInteractionResolution} /> : null}
        {draftCardView ? <AiEntityDraftCard busy={entityDraftBusy} onCancel={() => onResolveEntityDraft("cancel")} onConfirm={() => onResolveEntityDraft("confirm")} onEditField={onEditEntityDraftField} onOpenRecord={onOpenHref} view={draftCardView} /> : null}
        {draftLinkNotice ? <UiText accessibilityRole="alert" style={styles.r21Error}>{draftLinkNotice}</UiText> : null}
        {/* QA-A: proposedToolIntents are the agent's tool trace ("模型 provider 从用户请求中选择了这个 Orbit 允许工具…"),
            with no action to take; they are not shown to the user. */}
        {sendError ? <UiCard variant="line"><View style={styles.r21Stack}><UiText accessibilityRole="alert" style={styles.r21Error}>{locale.t("aiConversation.answerFailed")}</UiText><UiText style={styles.r21Muted}>{sendError}</UiText><View style={styles.r21Actions}><UiButton label={retrySendLabel} variant="primary" disabled={sending || writingBlocked} onPress={onRetrySend} /><UiButton label={locale.t("aiConversation.editQuestion")} variant="secondary" disabled={sending} onPress={onEditQuestion} /></View>{sendCode && !["OUTCOME_UNKNOWN", "pending", "outcome_unknown", "NOT_DELIVERED", "TIMED_OUT"].includes(sendCode) ? <UiText selectable style={styles.r21Muted}>{sendCode}</UiText> : null}</View></UiCard> : null}
        {actionError ? <UiText accessibilityRole="alert" style={styles.r21Error}>{actionError}</UiText> : null}
        {saveError ? <UiCard variant="line"><View style={styles.r21Stack}><UiText accessibilityRole="alert" style={styles.r21Error}>{saveError}</UiText><UiButton label={locale.t("aiConversation.retrySave")} onPress={onRetrySave} disabled={saving} /></View></UiCard> : null}
        {sending || saving ? <View style={styles.r21Actions}><UiText accessibilityLiveRegion="polite" style={styles.r21Muted}>{locale.t(saving ? "aiConversation.saving" : "aiConversation.replying")}</UiText>{sending ? <UiButton label={copy.stop} variant="ghost" size="sm" onPress={onStopResponse} /> : null}</View> : null}
        {saveNotice ? <UiText accessibilityRole="alert" style={styles.r21Error}>{saveNotice}</UiText> : null}
      </ScrollView>
      <View testID="conversation-composer" onLayout={(event) => { const extra = Math.max(0, Math.round(event.nativeEvent.layout.height - (minimumInputHeight + 18))); setComposerExtra((current) => (current === extra ? current : extra)); }} style={styles.r21Composer}>
        {sendLabelSuffix ? <UiText style={styles.r21Muted}>{locale.t("aiConversation.sendMessage") + " · " + sendLabelSuffix}</UiText> : null}
        {pendingNoteChanges ? <UiText style={styles.r21Muted}>{locale.t("aiConversation.pendingChanges", { items: pendingNoteChanges })}</UiText> : null}
        {picker ? <ContactMentionPicker scopeKey={scopeKey} mode={{ kind: picker.kind }} query={pickerQuery} onQuery={setPlusQuery} offline={!referencesOnline}
          pickedKeys={new Set([...shownBindings.map(referenceKey), ...selectedReferences.map(referenceKey)])}
          onClose={() => { setPicker(null); setPlusQuery(""); }}
          onPick={(candidate) => { if (picker.kind === "at") selection.current = onPickReferences([candidate], picker.start, Math.max(selection.current, picker.start + 1)); setPicker(null); }}
          onDone={(candidates) => { selection.current = onPickReferences(candidates, picker.kind === "plus" ? picker.caret : selection.current, picker.kind === "plus" ? picker.caret : selection.current); setPicker(null); setPlusQuery(""); }} /> : null}
        {selectedReferences.length || shownBindings.length ? <View style={styles.referenceRow}>
          {selectedReferences.map((reference) => <ContactReferenceChip key={reference.type + ":" + reference.id} id={reference.id} scopeKey={scopeKey} onRemove={() => onRemoveReference(reference)} style={styles.referenceChip} textStyle={styles.referenceChipText} />)}
          {shownBindings.map((binding) => <ReferenceChip key={`${referenceKey(binding)}@${binding.start}`} binding={binding} showHint={sameNamed.has(`${binding.type}:${binding.name}`)} onRemove={() => onRemoveBinding(binding)} />)}
        </View> : null}
        {shownBindings.some((binding) => binding.gone) ? <UiText style={styles.r21Muted}>{locale.t("aiMention.goneHint")}</UiText> : null}
        <View style={styles.r21ComposerLine}><UiIconButton icon="plus" accessibilityLabel={locale.t("aiMention.add")} onPress={() => { if (picker) { setPicker(null); return; } setPlusQuery(""); setPicker({ caret: selection.current, kind: "plus" }); }} /><TextInput accessibilityLabel={locale.t("ai.message")} multiline={false} onChangeText={typeDraft} onSelectionChange={(event) => { selection.current = event.nativeEvent.selection.start; }} onSubmitEditing={() => { followNewMessages.current = true; setPicker(null); onSend(); }} placeholder={locale.t("aiConversation.continuePlaceholder")} placeholderTextColor={colors.ink3Text} returnKeyType="send" style={styles.r21Input} {...(tintMarks ? {} : { value: draftMessage })}>{tintMarks ? <MarkedDraft text={draftMessage} bindings={shownBindings} /> : null}</TextInput><UiIconButton icon="send" accessibilityLabel={locale.t("aiConversation.sendMessage")} onPress={() => { followNewMessages.current = true; setPicker(null); onSend(); }} disabled={sending || writingBlocked || !draftMessage.trim()} solid /></View>
      </View>
      <ActionSheet visible={routesOpen} title={locale.t("aiConversation.commonEntries")} onClose={() => setRoutesOpen(false)} options={conversationQuickRoutes(locale.language).map((route) => ({ key: route.href, label: route.title }))} onSelect={(key) => { setRoutesOpen(false); onOpenHref(key); }} />
    </AppScreen>
  );
}

function TaskInteractionCard({
  busy,
  interaction,
  onResolve,
  onOpenHref,
  resolution
}: {
  busy: boolean;
  interaction: TaskInteractionView;
  onResolve: (action: "accept" | "dismiss") => void;
  onOpenHref: (href: string) => void;
  resolution: "accepted" | "dismissed" | null;
}) {
  const locale = useOrbitLocale();
  const { colors, styles } = useStyles();
  const completed = interaction.state === "created" || resolution === "accepted";
  const dismissed = resolution === "dismissed";
  const failed = interaction.state === "failed";
  const needsDate = interaction.state === "needs_date_confirmation";

  return (
    <View style={[styles.taskInteractionCard, failed ? styles.taskInteractionFailed : null]}>
      <View style={styles.taskInteractionHeader}>
        <View style={styles.taskInteractionIcon}>
          <Ionicons
            color={failed ? colors.coralText : completed ? colors.okText : colors.accentText}
            name={failed ? "alert-circle-outline" : completed ? "checkmark" : "sparkles-outline"}
            size={18}
          />
        </View>
        <View style={styles.taskInteractionCopy}>
          <Text style={styles.taskInteractionEyebrow}>
            {failed
              ? locale.t("aiConversation.taskFailed")
              : needsDate
                ? locale.t("aiConversation.taskNeedsDate")
              : completed
                ? locale.t("aiConversation.taskAdded")
                : dismissed
                  ? locale.t("aiConversation.taskDismissed")
                  : locale.t("aiConversation.taskSuggestion")}
          </Text>
          <Text style={styles.taskInteractionTitle}>{interaction.title}</Text>
          {!completed && !dismissed && interaction.reason ? (
            <Text style={styles.taskInteractionReason}>{interaction.reason}</Text>
          ) : null}
        </View>
      </View>
      {interaction.state === "suggested" && !resolution ? (
        <View style={styles.taskInteractionActions}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => onResolve("dismiss")}
            style={({ pressed }) => [
              styles.taskInteractionSecondary,
              pressed ? styles.pressed : null
            ]}
          >
            <Text style={styles.taskInteractionSecondaryText}>{locale.t("aiConversation.dismissTask")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => onResolve("accept")}
            style={({ pressed }) => [
              styles.taskInteractionPrimary,
              pressed ? styles.pressed : null
            ]}
          >
            <Text style={styles.taskInteractionPrimaryText}>
              {locale.t(busy ? "aiConversation.processing" : "aiConversation.addTask")}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {interaction.sourceNoteId ? (
        <Pressable accessibilityRole="button" accessibilityLabel={locale.t("aiConversation.returnSourceNote")} onPress={() => onOpenHref(`/notes/${encodeURIComponent(interaction.sourceNoteId!)}`)} style={styles.recordLink}>
          <Text style={styles.recordLinkText}>{locale.t("aiConversation.viewSourceNote")}</Text><Ionicons color={colors.accentText} name="arrow-up-right-box-outline" size={18} />
        </Pressable>
      ) : null}
      {completed && conversationTaskDetailHref(interaction.taskId) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={locale.t("aiConversation.openTaskNamed", { title: interaction.title })} onPress={() => onOpenHref(conversationTaskDetailHref(interaction.taskId)!)} style={styles.recordLink}>
          <Text style={styles.recordLinkText}>{locale.t("aiConversation.viewTask")}</Text><Ionicons color={colors.accentText} name="arrow-up-right-box-outline" size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

function QuickRouteDock({
  onOpenHref
}: {
  onOpenHref: (href: ConversationQuickRouteView["href"]) => void;
}) {
  const locale = useOrbitLocale();
  const { colors, styles } = useStyles();
  const iconForRoute = (
    href: ConversationQuickRouteView["href"]
  ): keyof typeof Ionicons.glyphMap => {
    if (href === "/events") return "calendar-outline";
    if (href === "/contacts" || href === "/contacts/list") {
      return "people-outline";
    }
    if (href === "/tasks" || href === "/followups") return "checkmark-done-outline";
    if (href === "/schedule") return "time-outline";
    return "person-circle-outline";
  };

  return (
    <View style={styles.quickRouteDock}>
      <Text style={styles.quickRouteLabel}>{locale.t("aiConversation.commonEntries")}</Text>
      <View style={styles.quickRouteGrid}>
        {conversationQuickRoutes(locale.language).map((route) => (
          <Pressable
            accessibilityRole="button"
            key={route.href}
            onPress={() => onOpenHref(route.href)}
            style={({ pressed }) => [
              styles.quickRouteButton,
              pressed ? styles.pressed : null
            ]}
          >
            <Ionicons
              color={colors.accentText}
              name={iconForRoute(route.href)}
              size={17}
            />
            <Text numberOfLines={1} style={styles.quickRouteTitle}>
              {route.title}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/**
 * agent-design AG07: one protocol-3 turn from its result document — progress while it runs (or the note that it waits
 * for the one before), then the basis line, the answer without the part that stands for the card, the options under a
 * question and the confirmation card. Offline the card shows only the count (D7: the answer text stays).
 */
function AgentV1Turn({ requestId, turns, online, pendingTargets, language, onOpenHref, gone, renderAgentEvidence, renderProgress }: { requestId: string; turns: AgentV1TurnsState; online: boolean; pendingTargets: readonly string[]; language: "en" | "ja" | "zh"; onOpenHref: (href: string) => void; gone: ReadonlySet<string>; renderAgentEvidence?: RenderAgentEvidence | undefined; renderProgress?: ((queued: boolean) => React.ReactNode) | undefined }) {
  const { colors, styles } = useStyles();
  const [picking, setPicking] = useState(false);
  const document = turns.documents.get(requestId);
  const fromDocument = document?.actionPreview;
  const card = latestAgentCard(fromDocument, fromDocument ? turns.cards.get(fromDocument.actionId) : undefined);
  const running = !document || document.status === "queued" || document.status === "running";
  const text = document ? answerTextOf(document, Boolean(card)) : "";
  // AG19: the answer in blocks (an older document has none and is shown as text, in the new type size).
  const blocks = !running && document ? answerBlocksOf(document, Boolean(card)) : null;
  const hasCards = Boolean(blocks?.some((block) => block.type === "records"));
  const evidence = !running && document?.answer ? renderAgentEvidence?.(document.answer, onOpenHref) : null;
  return (
    <View style={styles.r21Assistant} testID={`agent-turn-${requestId}`}>
      <View style={styles.r21AssistantIcon}><UiIcon name="sparkle" size={16} color={colors.accentText} /></View>
      <View style={styles.r21Message}>
        {running ? renderProgress?.(document?.status === "queued") ?? <AgentProgress language={language} queued={document?.status === "queued"} /> : null}
        {!evidence && !running && document?.answer?.basis ? <AgentBasisLine basis={document.answer.basis} language={language} onOpenHref={onOpenHref} cardsBelow={hasCards} /> : null}
        {/* AG14 (board 5, D4): the memory chips right after the basis chip. */}
        {!running && document?.answer?.memoryUse?.length ? <AgentMemoryChips memoryUse={document.answer.memoryUse} language={language} onOpenHref={onOpenHref} /> : null}
        {blocks ? <AgentAnswerBlocks blocks={blocks} gone={gone} language={language} onOpenHref={onOpenHref} /> : null}
        {!running && !blocks && text ? <AgentAnswerText text={text} /> : null}
        {evidence}
        {!running && document?.clarifications?.length ? <AgentQuestionOptions clarifications={document.clarifications} language={language} disabled={picking || !online} onSelect={(set, optionId) => {
          setPicking(true);
          void turns.select(requestId, set.clarificationId, optionId).finally(() => setPicking(false));
        }} /> : null}
        {card ? <AgentConfirmationCard card={card} language={language} online={online} pendingTargets={pendingTargets} onDecide={(decision, operationId) => turns.decide(card, decision, operationId)} onRegenerate={() => turns.regenerate(card)} /> : null}
      </View>
    </View>
  );
}

function MessageBubble({ baseUrl, message, onOpenHref, onUseVersion }: { baseUrl: string; message: ChatMessageView; onOpenHref: (href: string) => void; onUseVersion?: ((text: string) => void) | undefined }) {
  const locale = useOrbitLocale();
  const { colors, styles } = useStyles();
  const isUser = message.role === "user";
  const links = conversationRecordLinks(message.content, baseUrl);
  const [linkError, setLinkError] = useState<string | null>(null);

  return (
    <View accessibilityLabel={locale.t(isUser ? "aiConversation.myMessage" : "aiConversation.aiReply")} style={[styles.messageBubble, isUser ? styles.userBubble : null]}>
      <Text style={[styles.messageLabel, !isUser ? styles.assistantLabel : null]}>{isUser ? locale.t("aiConversation.you") : "IORBIT"}</Text>
      {isUser ? <Text selectable style={[styles.messageText, styles.messageTextUser]}>{message.content}</Text> : <MarkdownContent content={message.content} isUser={false} onUseVersion={onUseVersion} />}
      {links.map((link) => (
        <Pressable
          accessibilityLabel={locale.t("aiConversation.openRecordNamed", { kind: conversationRecordKindLabel(link.kind, locale.t), id: link.id })}
          accessibilityRole="link"
          key={link.href}
          onPress={() => {
            Keyboard.dismiss();
            setLinkError(null);
            if (link.external) void Linking.openURL(link.href).catch(() => setLinkError(locale.t("aiConversation.linkFailed")));
            else onOpenHref(link.href);
          }}
          style={styles.recordLink}
        >
          <Ionicons color={colors.accentText} name={RECORD_KIND_ICONS[link.kind]} size={20} />
          <Text style={styles.recordLinkText}>{locale.t("aiConversation.recordDetail", { kind: conversationRecordKindLabel(link.kind, locale.t), id: link.id, web: link.external ? locale.t("aiConversation.web") : "" })}</Text>
          <Ionicons color={colors.accentText} name="arrow-up-right-box-outline" size={18} />
        </Pressable>
      ))}
      {/(?:https?:\/\/|orbit:\/\/|\]\()/iu.test(message.content) ? <Text style={styles.linkBoundary}>{locale.t("aiConversation.linkBoundary")}</Text> : null}
      {linkError ? <Text accessibilityLiveRegion="polite" style={styles.errorText}>{linkError}</Text> : null}
    </View>
  );
}

function MarkdownContent({
  content,
  isUser,
  onUseVersion
}: {
  content: string;
  isUser: boolean;
  onUseVersion?: ((text: string) => void) | undefined;
}) {
  const { styles } = useStyles();
  const locale = useOrbitLocale();
  const blocks = markdownBlocksFor(content);

  if (blocks.length === 0) {
    return null;
  }

  const groups: MarkdownGroup[] = [];
  for (const block of blocks) {
    const number = !block.quote && block.kind === "listItem" ? /^(\d+)[.)]$/u.exec(block.marker ?? "")?.[1] : undefined;
    const previous = groups.at(-1);
    if (number) groups.push({ number, blocks: [{ ...block, kind: "paragraph" }] });
    else if (previous?.number && block.kind === "paragraph" && !block.quote) previous.blocks.push(block);
    else groups.push({ blocks: [block] });
  }

  const versionEnds = onUseVersion ? suggestedVersionEnds(groups) : new Set<number>();

  return (
    <View style={styles.markdownStack}>
      {groups.map((group, index) => group.number ? <View key={index} style={styles.numberedRow}>
        <Text style={styles.numberedMarker}>{group.number}</Text>
        <View style={styles.numberedCopy}>{group.blocks.map((block, blockIndex) => <MarkdownBlock block={block} isUser={isUser} detail={blockIndex > 0} key={blockIndex} />)}</View>
      </View> : <Fragment key={index}>
        <MarkdownBlock block={group.blocks[0]!} isUser={isUser} />
        {onUseVersion && versionEnds.has(index) ? <View style={styles.useVersionRow}>
          <UiButton label={locale.t("aiConversation.useVersion")} variant="secondary" size="sm" icon="check" onPress={() => onUseVersion(versionText(groups, index))} />
        </View> : null}
      </Fragment>)}
    </View>
  );
}

type MarkdownGroup = { number?: string; blocks: MarkdownBlockView[] };

const plainText = (block: MarkdownBlockView) => block.segments.map((segment) => segment.text).join("");
const isQuote = (group: MarkdownGroup | undefined) => Boolean(group && !group.number && group.blocks[0]?.quote);
/** A paragraph that is bold only, e.g. 「**可直接复制的草稿（简洁版）**」. */
const isBoldHeading = (group: MarkdownGroup | undefined) => Boolean(group && !group.number && group.blocks[0]?.kind === "paragraph" && !group.blocks[0].quote
  && group.blocks[0].segments.length > 0 && group.blocks[0].segments.every((segment) => segment.kind === "strong" || !segment.text.trim()));

/**
 * QA-C4: where each suggested version of a polished reply ends. The request asks for each version in a quote block;
 * a reply without quotes still lists versions as a bold heading followed by one paragraph.
 */
function suggestedVersionEnds(groups: readonly MarkdownGroup[]): Set<number> {
  const quoted = groups.flatMap((group, index) => isQuote(group) && !isQuote(groups[index + 1]) ? [index] : []);
  if (quoted.length) return new Set(quoted);
  return new Set(groups.flatMap((group, index) => index > 0 && isBoldHeading(groups[index - 1]) && !group.number
    && group.blocks[0]?.kind === "paragraph" && !isBoldHeading(group) ? [index] : []));
}

/** The plain text of the version that ends at `end`: the run of quote blocks, or the one paragraph. */
function versionText(groups: readonly MarkdownGroup[], end: number): string {
  let start = end;
  while (isQuote(groups[end]) && start > 0 && isQuote(groups[start - 1])) start -= 1;
  return groups.slice(start, end + 1).map((group) => plainText(group.blocks[0]!)).join("\n").trim();
}

function MarkdownBlock({
  block,
  isUser,
  detail = false
}: {
  block: MarkdownBlockView;
  isUser: boolean;
  detail?: boolean;
}) {
  const { styles } = useStyles();
  const textStyle = [
    styles.messageText,
    detail ? styles.numberedDetail : null,
    block.quote ? styles.markdownQuoteText : null,
    isUser ? styles.messageTextUser : null
  ];

  if (block.kind === "listItem") {
    return (
      <View
        style={[
          styles.listItemRow,
          block.quote ? styles.markdownQuoteBlock : null
        ]}
      >
        <Text style={[styles.listBullet, isUser ? styles.messageTextUser : null]}>
          {block.marker ?? "•"}
        </Text>
        <Text style={textStyle}>
          {block.segments.map((segment, index) => (
            <MarkdownSegment
              isUser={isUser}
              key={`${segment.kind}-${index}`}
              segment={segment}
            />
          ))}
        </Text>
      </View>
    );
  }

  const paragraph = (
    <Text selectable style={textStyle}>
      {block.segments.map((segment, index) => (
        <MarkdownSegment
          isUser={isUser}
          key={`${segment.kind}-${index}`}
          segment={segment}
        />
      ))}
    </Text>
  );

  if (block.quote) {
    return <View style={styles.markdownQuoteBlock}>{paragraph}</View>;
  }

  return paragraph;
}

function MarkdownSegment({
  isUser,
  segment
}: {
  isUser: boolean;
  segment: MarkdownInlineView;
}) {
  const { styles } = useStyles();
  return (
    <Text
      style={[
        segment.kind === "strong" ? styles.markdownStrong : null,
        segment.kind === "code" ? styles.markdownCode : null,
        isUser ? styles.messageTextUser : null
      ]}
    >
      {segment.text}
    </Text>
  );
}

const useStyles = createThemedStyles((colors) => StyleSheet.create({
  r21Header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: spacing.sm },
  r21TitleBlock: { flex: 1, minWidth: 0, alignItems: "center", paddingHorizontal: spacing.sm },
  r21Title: { color: colors.ink, fontSize: typography.titleSm, fontWeight: "800" },
  r21Subtitle: { color: colors.ink3Text, fontSize: typography.label },
  r21Thread: { gap: spacing.lg, paddingBottom: spacing.lg },
  r21User: { alignItems: "flex-end" },
  r21Assistant: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
  r21AssistantIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" },
  r21Message: { flex: 1, minWidth: 0 },
  r21Stack: { gap: spacing.sm },
  r21Section: { color: colors.ink, fontSize: typography.bodySm, fontWeight: "800" },
  r21Muted: { color: colors.ink2, fontSize: typography.bodySm, lineHeight: 23 },
  r21Error: { color: colors.coralText, fontSize: typography.bodySm, fontWeight: "700" },
  r21Actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  r21Composer: { gap: spacing.sm, borderRadius: radius.xl, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, padding: spacing.sm, marginBottom: spacing.lg },
  r21ComposerLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  r21Input: { flex: 1, minWidth: 0, color: colors.ink, fontSize: typography.body, minHeight: 44 },
  readingSafeArea: { backgroundColor: colors.surface, flex: 1 },
  readingRoot: { flex: 1, maxWidth: layout.contentMax, width: "100%", alignSelf: "center" },
  readingFallback: { paddingHorizontal: layout.pageInset, paddingTop: spacing.md, gap: spacing.lg },
  readingHistory: { flex: 1 },
  readingContent: { gap: 16, paddingTop: 16, paddingBottom: 24, paddingHorizontal: layout.pageInset },
  threadBrand: { flexDirection: "row", alignItems: "center", gap: 6 },
  brandMark: { width: 18, height: 18 },
  composerPlusButton: { width: 44, height: 44, borderRadius: 8, backgroundColor: colors.surface2, alignItems: "center", justifyContent: "center" },
  numberedRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  numberedMarker: { color: colors.accentText, fontSize: 24, fontWeight: "800", lineHeight: 26, minWidth: 22 },
  numberedCopy: { flex: 1, minWidth: 0, gap: 4 },
  numberedDetail: { color: colors.ink2, fontSize: 17, lineHeight: 28 },
  failureCard: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 16, gap: 12 },
  failureStack: { gap: 12 },
  failureHeading: { flexDirection: "row", alignItems: "center", gap: 8 },
  failureTitle: { color: colors.ink, fontSize: 17, lineHeight: 25, fontWeight: "800", flexShrink: 1 },
  failureBody: { color: colors.ink2, fontSize: 17, lineHeight: 27 },
  failureCode: { color: colors.ink3Text, fontSize: 14, lineHeight: 21 },
  failureActions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  failurePrimary: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  failurePrimaryText: { color: colors.surface, fontSize: 17, lineHeight: 27, fontWeight: "700" },
  failureSecondary: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.ink, alignItems: "center", justifyContent: "center" },
  failureSecondaryText: { color: colors.ink, fontSize: 17, lineHeight: 27, fontWeight: "600" },
  // Sprint 0112: the top-of-history row follows the ledger's load-more row (hairline border, link text).
  earlierRow: { minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: spacing.md },
  earlierButton: { borderColor: colors.line, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  earlierFailure: { flexDirection: "row", gap: spacing.sm },
  earlierInline: { minHeight: 44, justifyContent: "center", alignSelf: "flex-start" },
  earlierLink: { color: colors.accentText, fontSize: typography.bodySm, fontWeight: "700" },
  earlierMuted: { color: colors.ink2, fontSize: typography.bodySm, lineHeight: 23 },
  earlierError: { color: colors.coralText, fontSize: typography.bodySm, lineHeight: 23 },
  routesPanel: { padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.line },
  composerActions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pendingNoteChanges: { color: colors.ink2, fontSize: typography.bodySm, lineHeight: 21 },
  mentionButtonText: { color: colors.ink, fontSize: 22, fontWeight: "800" },
  referenceRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, paddingTop: spacing.xs },
  referenceChip: { backgroundColor: colors.surface2, borderRadius: radius.pill, minHeight: 36, justifyContent: "center", paddingHorizontal: spacing.sm },
  referenceChipText: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  recordLink: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: spacing.sm },
  recordLinkText: { flex: 1, color: colors.accentText, fontSize: typography.bodySm, fontWeight: "600", lineHeight: 23 },
  linkBoundary: { color: colors.ink2, fontSize: typography.bodySm, lineHeight: 23 },
  backButton: {
    alignItems: "center",
    borderRadius: radius.pill,
    height: 44,
    justifyContent: "center",
    width: 44
  },
  bodyText: {
    color: colors.ink,
    fontSize: typography.bodySm,
    lineHeight: 23
  },
  disabled: {
    opacity: 0.54
  },
  errorText: {
    color: colors.coralText,
    fontSize: typography.bodySm,
    lineHeight: 23
  },
  composerPanel: {
    backgroundColor: colors.surface,
    borderColor: colors.ink,
    borderWidth: 1.5,
    gap: 4,
    marginBottom: 0,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingTop: 6,
    paddingBottom: 6,
    borderRadius: 16,
    marginHorizontal: layout.pageInset
  },
  input: {
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 17,
    lineHeight: 25,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 4,
    paddingTop: 6,
    paddingBottom: 6
  },
  intentPanel: {
    gap: spacing.sm
  },
  taskInteractionActions: {
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "flex-end",
    flexWrap: "wrap"
  },
  taskInteractionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md
  },
  taskInteractionCopy: { flex: 1, gap: 4, minWidth: 0 },
  taskInteractionEyebrow: {
    color: colors.accentText,
    fontSize: typography.label,
    fontWeight: "800"
  },
  taskInteractionFailed: { borderColor: colors.coralText },
  taskInteractionHeader: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.sm
  },
  taskInteractionIcon: {
    alignItems: "center",
    backgroundColor: colors.surface2,
    borderRadius: radius.pill,
    height: 34,
    justifyContent: "center",
    width: 34
  },
  taskInteractionPrimary: {
    ...createControlStyles(colors).primaryButton
  },
  taskInteractionPrimaryText: {
    ...createControlStyles(colors).primaryButtonText,
    color: colors.onAccent
  },
  taskInteractionReason: {
    color: colors.ink3Text,
    fontSize: typography.label,
    lineHeight: 20
  },
  taskInteractionSecondary: {
    ...createControlStyles(colors).secondaryButton
  },
  taskInteractionSecondaryText: {
    ...createControlStyles(colors).secondaryButtonText,
    color: colors.ink2
  },
  taskInteractionTitle: {
    color: colors.ink,
    fontSize: typography.body,
    fontWeight: "800",
    lineHeight: 27
  },
  intentBlock: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.line,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.md
  },
  intentTitle: {
    color: colors.accentText,
    fontSize: typography.bodySm,
    fontWeight: "700"
  },
  listBullet: {
    color: colors.ink,
    fontSize: typography.bodySm,
    lineHeight: 23,
    width: 14
  },
  listItemRow: {
    alignItems: "flex-start",
    flexDirection: "row"
  },
  markdownCode: {
    backgroundColor: colors.surface3,
    borderRadius: radius.sm,
    color: colors.ink,
    fontSize: typography.label,
    overflow: "hidden"
  },
  markdownStack: {
    gap: 14
  },
  useVersionRow: { alignItems: "flex-start", marginTop: -2 },
  markdownQuoteBlock: {
    borderLeftColor: colors.line,
    borderLeftWidth: 3,
    paddingLeft: spacing.sm
  },
  markdownQuoteText: {
    color: colors.ink2
  },
  markdownStrong: {
    color: colors.ink,
    fontWeight: "800"
  },
  messageBubble: {
    alignSelf: "stretch",
    gap: spacing.sm
  },
  messageLabel: {
    color: colors.ink3Text,
    fontSize: typography.label,
    fontWeight: "600",
    lineHeight: 20
  },
  assistantLabel: { color: colors.accentText },
  messageStack: {
    gap: 14
  },
  messagePanel: {
    gap: spacing.sm
  },
  messageText: {
    color: colors.ink,
    fontSize: 17,
    lineHeight: 27,
    fontWeight: "400"
  },
  messageTextUser: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 27
  },
  panelTitle: {
    ...textStyles.section,
    color: colors.ink
  },
  pressed: {
    opacity: 0.78,
    transform: [{ translateY: 0.5 }]
  },
  quickRouteButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radius.md,
    borderWidth: 1,
    flexBasis: "18%",
    flexGrow: 1,
    gap: spacing.xs,
    justifyContent: "center",
    minHeight: 58,
    minWidth: 58,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm
  },
  quickRouteDock: {
    gap: spacing.sm
  },
  quickRouteGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  quickRouteLabel: {
    color: colors.ink3Text,
    fontSize: typography.label,
    fontWeight: "800",
    lineHeight: 18
  },
  quickRouteTitle: {
    color: colors.ink2,
    fontSize: 13,
    fontWeight: "800",
    lineHeight: 17
  },
  sendButton: {
    alignItems: "center",
    backgroundColor: colors.accentText,
    borderRadius: 10,
    height: 44,
    width: 44,
    justifyContent: "center",
  },
  threadEyebrow: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 23,
    letterSpacing: 0.6
  },
  threadHeader: {
    alignItems: "center",
    borderBottomColor: colors.line,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 3.5
  },
  threadNextAction: {
    color: colors.ink3Text,
    fontSize: typography.bodySm,
    lineHeight: 22
  },
  threadSurface: {
    backgroundColor: colors.surface,
    flex: 1
  },
  threadTitle: {
    color: colors.ink3Text,
    fontSize: 13,
    fontWeight: "400",
    lineHeight: 19
  },
  threadTitleBlock: {
    flex: 1,
    gap: 1,
    alignItems: "center",
    minWidth: 0
  },
  userBubble: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 16
  }
}));

// The nav bar grows rather than clipping, so a conversation titled by its whole first message is shortened here.
function shortTitle(title: string): string {
  const chars = Array.from(title.trim());
  return chars.length > 22 ? `${chars.slice(0, 21).join("")}…` : chars.join("");
}
