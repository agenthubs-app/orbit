// iOrbit（对话域）纯模型层：从 `../orbit-real-agent.tsx` 逐字搬入的 React-free
// helper（解析 / 归一化 / 重试 / 标题与分组派生 / 常量）。本文件不得 import React、
// 不得带 "use client"（计划「审阅修订」29），以便 node 测试直接 import。
import { aiSessionOrganizationSchema, aiSessionOriginSchema, reliableAiSendInputSchema } from "../../../../../shared/api-schema/ai-sessions";
import { aiSessionMessagePageSchema, aiSessionSummaryPageSchema } from "../../../../../shared/api-schema/ai-session-page";
import { aiSessionArtifactRecoverySchema } from "../../../../../shared/api-schema/ai-artifacts";
import type {
  AiSessionGroupContract,
  AiSessionOrganizationContract,
  ReliableAiSendInputContract,
  StoredAiSessionOriginContract,
} from "../../../../../shared/contract/ai-sessions";
import type { AiSessionSummaryItemContract, AiSessionSummaryPageContract } from "../../../../../shared/contract/ai-session-page";
import type {
  OrbitAgentEventResultView,
  OrbitAgentHistoryView,
  OrbitAgentPeopleResultView,
  OrbitAgentScenarioView,
  OrbitAgentTodoResultView,
} from "../../orbit-agent-route-view-model";
import { gradientFromString } from "../../orbit-reference-primitives";
import { parseAgentTaskInteraction, type AgentTaskInteractionView } from "../agent-task-interaction-view-model";

type AgentPanel = Pick<OrbitAgentScenarioView, "items" | "kind" | "panelTitle">;
type AgentReliableRequest = ReliableAiSendInputContract;

type AgentMessage =
  | {
      id?: string;
      role: "user";
      /** W0008：固定问题的「补充一句」，在气泡里另起一行显示（仅前端）。 */
      supplement?: string;
      text: string;
      /** agent-design AG11 (视觉稿第 5 组): where the picked 「@名字」 marks sit in the text, coloured in the bubble. */
      marks?: readonly { start: number; end: number }[];
    }
  | {
      actionIds?: readonly string[];
      evidenceRefs?: readonly AgentEvidenceRef[];
      items: OrbitAgentScenarioView["items"];
      kind: OrbitAgentScenarioView["kind"];
      id?: string;
      note?: string;
      panelTitle: string;
      retryRequest?: string;
      reliableRequest?: AgentReliableRequest;
      stopped?: boolean;
      role: "assistant";
      runId?: string;
      taskInteraction?: AgentTaskInteractionView;
      text: string;
      /** agent-design AG07: a protocol-3 turn; what it shows comes from this request's result document. */
      v1RequestId?: string;
    };

export function agentRetryRequestForAssistant(
  messages: readonly AgentMessage[],
  assistantIndex: number,
): string | null {
  for (
    let index = Math.min(assistantIndex - 1, messages.length - 1);
    index >= 0;
    index -= 1
  ) {
    const message = messages[index];
    if (message?.role === "user") {
      const text = message.text.trim();
      return text || null;
    }
  }

  return null;
}

export function prepareAgentFailedRequestRetry(
  messages: readonly AgentMessage[],
  assistantIndex: number,
): {
  historyMessages: AgentMessage[];
  query: string;
  visibleMessages: AgentMessage[];
} | null {
  const failedMessage = messages[assistantIndex];
  if (
    failedMessage?.role !== "assistant" ||
    !failedMessage.retryRequest?.trim()
  ) {
    return null;
  }

  let userIndex = -1;
  for (let index = assistantIndex - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.role === "user") {
      userIndex = index;
      break;
    }
  }
  if (userIndex < 0) {
    return null;
  }

  return {
    historyMessages: messages.filter(
      (_message, index) => index !== userIndex && index !== assistantIndex,
    ),
    query: failedMessage.retryRequest.trim(),
    visibleMessages: messages.filter(
      (_message, index) => index !== assistantIndex,
    ),
  };
}

type Copy = { en: string; ja?: string; zh: string };
type Lang3 = "en" | "ja" | "zh";
const pick3 = (language: Lang3, copy: { en: string; ja: string; zh: string }) => copy[language];
type Translate = (copy: Copy) => string;
type AgentHistoryLanguage = "en" | "zh" | "ja";
type AgentHistoryFeedback = {
  kind: "error" | "success";
  text: string;
};

export interface AgentEvidenceRef {
  evidenceIds: readonly string[];
  generatedAt: string;
  itemCount: number;
  label: string;
  sourceModules: readonly string[];
}

function agentEvidenceRefIdentity(reference: AgentEvidenceRef): string {
  return JSON.stringify({
    evidenceIds: [...reference.evidenceIds].sort(),
    generatedAt: reference.generatedAt,
    itemCount: reference.itemCount,
    label: reference.label,
    sourceModules: [...reference.sourceModules].sort(),
  });
}

export function uniqueAgentEvidenceRefs(
  references: readonly AgentEvidenceRef[],
): AgentEvidenceRef[] {
  const merged: AgentEvidenceRef[] = [];
  const evidenceGroupIndexes = new Map<string, number>();
  const unkeyedReferences = new Set<string>();

  for (const reference of references) {
    const evidenceIds = [...new Set(reference.evidenceIds)];
    if (evidenceIds.length === 0) {
      const identity = agentEvidenceRefIdentity(reference);
      if (!unkeyedReferences.has(identity)) {
        unkeyedReferences.add(identity);
        merged.push(reference);
      }
      continue;
    }

    const groupIdentity = JSON.stringify({
      generatedAt: reference.generatedAt,
      label: reference.label,
      sourceModules: [...reference.sourceModules].sort(),
    });
    const existingIndex = evidenceGroupIndexes.get(groupIdentity);
    if (typeof existingIndex === "undefined") {
      evidenceGroupIndexes.set(groupIdentity, merged.length);
      merged.push({
        ...reference,
        evidenceIds,
        itemCount: Math.max(reference.itemCount, evidenceIds.length),
      });
      continue;
    }

    const existing = merged[existingIndex];
    const combinedEvidenceIds = [
      ...new Set([...existing.evidenceIds, ...evidenceIds]),
    ];
    merged[existingIndex] = {
      ...existing,
      evidenceIds: combinedEvidenceIds,
      itemCount: Math.max(
        existing.itemCount,
        reference.itemCount,
        combinedEvidenceIds.length,
      ),
    };
  }

  return merged;
}

const AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY = "orbit-agent-chat-active-session-v1";
const AGENT_CHAT_SESSIONS_API_PATH = "/api/ai/conversations/sessions";
const MAX_AGENT_CHAT_HISTORY_SESSIONS = 10_000;
const MAX_AGENT_CHAT_TITLE_LENGTH = 18;

function depthFor(t: Translate) {
  return {
    to_contact: { label: t({ ja: "これから · 一度会っただけ", en: "To break ice · Just met", zh: "待破冰 · 一面之缘" }), color: "var(--mac-apricot-text)", soft: "var(--mac-apricot)", text: "var(--mac-apricot-text)" },
    in_progress: { label: t({ ja: "進行中 · やり取りあり", en: "In progress · In touch", zh: "在推进 · 已有交流" }), color: "var(--mac-blue-text)", soft: "var(--mac-blue)", text: "var(--mac-blue-text)" },
    partnered: { label: t({ ja: "協業中 · 安定した関係", en: "Partnered · Solid", zh: "已合作 · 关系稳固" }), color: "var(--ok-text)", soft: "var(--ok-soft)", text: "var(--ok-text)" },
  };
}

/**
 * 本域所有日期派生的唯一时区（与 `plan-route-view-model.ts` 的 `PLAN_TZ`、
 * `iorbit-home.tsx` 的 `TZ` 同值）。服务端与浏览器同取东京日，SSR 与 hydration
 * 才不会算出两个日历日。
 */
const IORBIT_TZ = "Asia/Tokyo";

const TZ = { timeZone: IORBIT_TZ };

function fmtMonth(date: Date, language: Lang3) {
  return new Intl.DateTimeFormat(pick3(language, { ja: "ja-JP", zh: "zh-CN", en: "en-US" }), { month: "short", ...TZ }).format(date);
}

function fmtDay(date: Date, language: Lang3) {
  return new Intl.DateTimeFormat(pick3(language, { ja: "ja-JP", zh: "zh-CN", en: "en-US" }), { day: "2-digit", ...TZ }).format(date);
}

function parseDate(value: string) {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

type AgentResultItem =
  | OrbitAgentPeopleResultView
  | OrbitAgentEventResultView
  | OrbitAgentTodoResultView;

function isPeopleResult(item: AgentResultItem): item is OrbitAgentPeopleResultView {
  return "connection" in item;
}

function isTodoResult(item: AgentResultItem): item is OrbitAgentTodoResultView {
  return "due" in item;
}

// /api/ai/conversations 返回的 artifact 载荷里，本页消费联系人、活动和待办
// generatedView。这里做本页自己的 view-model 映射，不直接把 raw payload 交给卡片。
interface AgentArtifactViewItem {
  body?: string;
  confidenceLabel?: string;
  contactId?: string;
  dueAt?: string;
  id?: string;
  metadata?: readonly { label?: string; value?: string }[];
  reason?: string;
  subtitle?: string;
  title?: string;
  triggerKind?: string;
}

interface AgentArtifactRecord {
  result?: {
    generatedView?: {
      sections?: readonly { items?: readonly AgentArtifactViewItem[] }[];
      summary?: string;
    };
    kind?: string;
    presentation?: { title?: string };
    provenance?: {
      evidenceIds?: readonly string[];
      generatedAt?: string;
      sourceModules?: readonly string[];
    };
  };
  task?: { kind?: string };
}

function evidenceRefsFromArtifacts(artifacts: unknown): AgentEvidenceRef[] {
  if (!Array.isArray(artifacts)) return [];

  return uniqueAgentEvidenceRefs(
    (artifacts as AgentArtifactRecord[]).flatMap((artifact) => {
      const provenance = artifact.result?.provenance;
      const label = artifact.result?.presentation?.title?.trim();
      if (!provenance || !label) return [];
      const items =
        artifact.result?.generatedView?.sections?.flatMap(
          (section) => section.items ?? [],
        ) ?? [];
      return [
        {
          evidenceIds: [...new Set(provenance.evidenceIds ?? [])],
          generatedAt: provenance.generatedAt ?? "",
          itemCount: items.length,
          label,
          sourceModules: [...new Set(provenance.sourceModules ?? [])],
        },
      ];
    }),
  );
}

function artifactOfKind(
  artifacts: unknown,
  kind: "contact_recommendations" | "event_recommendations" | "followup_queue",
): AgentArtifactRecord | null {
  const list = Array.isArray(artifacts) ? (artifacts as AgentArtifactRecord[]) : [];

  return (
    list.find(
      (artifact) => (artifact.task?.kind ?? artifact.result?.kind) === kind,
    ) ?? null
  );
}

function artifactMetadataValue(
  item: AgentArtifactViewItem,
  labels: readonly string[],
): string {
  for (const entry of item.metadata ?? []) {
    if (entry.label && labels.includes(entry.label) && entry.value) {
      return entry.value;
    }
  }

  return "";
}

const CONTACT_RECOMMENDATION_ITEM_PREFIX = "contact-recommendation:";

export function contactIdFromArtifactItemId(value: unknown): string {
  const itemId = String(value ?? "");
  return itemId.startsWith(CONTACT_RECOMMENDATION_ITEM_PREFIX)
    ? itemId.slice(CONTACT_RECOMMENDATION_ITEM_PREFIX.length)
    : itemId;
}

function peopleItemsFromArtifact(
  artifact: AgentArtifactRecord | null,
): OrbitAgentPeopleResultView[] {
  const items =
    artifact?.result?.generatedView?.sections?.flatMap(
      (section) => section.items ?? [],
    ) ?? [];

  const mapped = items.map((item) => {
    const contactId = contactIdFromArtifactItemId(item.id);
    const displayName = item.title?.trim() || contactId || "Orbit";
    const score = Number(artifactMetadataValue(item, ["分数", "Score"]));

    return {
      connection: {
        company: artifactMetadataValue(item, ["组织", "Organization"]),
        displayName,
        g: gradientFromString(contactId || displayName),
        id: contactId,
        industry: item.confidenceLabel ?? "",
        initial: displayName.slice(0, 1).toUpperCase(),
        pipelineStatus: "in_progress" as const,
        title: item.subtitle ?? "",
      },
      match: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 80,
      opener: item.body ?? "",
      reason: item.reason ?? "",
    };
  });

  // artifact 的 sections 可能把同一个联系人分到多段（例如「强匹配」与「同场活动」），
  // flatMap 之后就会在面板里出现两张一模一样的卡和两个「生成跟进草稿」按钮——
  // 用户无法判断点哪个、会不会发两封。这里按 contact id 收敛成一条，保留最先出现
  // 的排序位置，并把后续重复项里非空的理由/证据补进来，避免丢证据。
  const byContact = new Map<string, OrbitAgentPeopleResultView>();
  for (const entry of mapped) {
    const key = entry.connection.id || entry.connection.displayName;
    const kept = byContact.get(key);
    if (!kept) {
      byContact.set(key, entry);
      continue;
    }
    byContact.set(key, {
      ...kept,
      match: Math.max(kept.match, entry.match),
      opener: kept.opener || entry.opener,
      reason: kept.reason || entry.reason,
    });
  }

  return [...byContact.values()];
}

// event_recommendations artifact → 活动卡片视图。startsAt 优先取 Start(ISO)，
// 其次 When(仅日期)；score 取 artifact 元数据分数。
function eventItemsFromArtifact(
  artifact: AgentArtifactRecord | null,
): OrbitAgentEventResultView[] {
  const items =
    artifact?.result?.generatedView?.sections?.flatMap(
      (section) => section.items ?? [],
    ) ?? [];

  return items.map((item) => {
    const eventId = String(item.id ?? "").split(":").pop() ?? "";
    const name = item.title?.trim() || eventId || "Orbit event";
    const score = Number(artifactMetadataValue(item, ["分数", "Score"]));
    const startsAt =
      artifactMetadataValue(item, ["开始", "Start"]) ||
      artifactMetadataValue(item, ["时间", "When"]);

    return {
      event: {
        code: eventId,
        g: gradientFromString(eventId || name),
        id: eventId,
        name,
        place: item.subtitle ?? "",
        startsAt,
      },
      howto: item.body ?? "",
      reason: item.reason ?? "",
      score: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 70,
    };
  });
}

// 发给服务端的对话历史不只带气泡文本：带推荐结果的 assistant 轮附加结构化明细
// （名称/时间/地点/分数），否则追问"第一个活动是什么时候"时模型确实看不到时间。
function historyContentFor(turn: AgentMessage): string {
  const text = turn.text.trim();

  if (turn.role === "user" || turn.items.length === 0) {
    return text;
  }

  const lines = turn.items.slice(0, 8).map((item, index) => {
    if (isPeopleResult(item)) {
      const connection = item.connection;
      const identity = [connection.title, connection.company]
        .filter(Boolean)
        .join(" · ");

      return `${index + 1}. ${connection.displayName}（${identity}）匹配度 ${item.match}% — ${item.reason}`;
    }

    if (isTodoResult(item)) {
      return `${index + 1}. ${item.title}（${[item.contactName, item.organization].filter(Boolean).join(" · ")}）到期 ${item.due} 优先级 ${item.priority} — ${item.reason}`;
    }

    return `${index + 1}. ${item.event.name}（${item.event.place}）时间 ${item.event.startsAt} 匹配分 ${item.score} — ${item.reason}`;
  });

  return `${text}\n[本轮推荐明细]\n${lines.join("\n")}`;
}

// followup_queue artifact → 待办/行程卡片视图。
function todoItemsFromArtifact(
  artifact: AgentArtifactRecord | null,
): OrbitAgentTodoResultView[] {
  const items =
    artifact?.result?.generatedView?.sections?.flatMap(
      (section) => section.items ?? [],
    ) ?? [];

  return items.map((item, index) => ({
    contactId: item.contactId,
    contactName: item.subtitle ?? "",
    due: artifactMetadataValue(item, ["到期", "Due"]),
    dueAt: item.dueAt,
    id: String(item.id ?? `todo-${index}`),
    organization: artifactMetadataValue(item, ["组织", "Organization"]),
    priority: artifactMetadataValue(item, ["优先级", "Priority"]) || item.confidenceLabel || "",
    reason: item.reason ?? "",
    sourceLabel: artifactMetadataValue(item, ["来源", "Source"]),
    task: item.body ?? "",
    title: item.title ?? "",
    triggerKind: item.triggerKind,
  }));
}

function currentAgentQuery() {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("q") ?? "";
}

function currentAgentSessionId() {
  if (typeof window === "undefined") return "";
  const params = new URLSearchParams(window.location.search);
  return params.get("session") || params.get("c") || "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStoredAgentMessage(value: unknown): value is AgentMessage {
  if (!isRecord(value) || typeof value.text !== "string") {
    return false;
  }

  if (
    (typeof value.id !== "undefined" && typeof value.id !== "string") ||
    (typeof value.reliableRequest !== "undefined" &&
      !reliableAiSendInputSchema.safeParse(value.reliableRequest).success)
  ) {
    return false;
  }

  if (value.role === "user") {
    return true;
  }

  return (
    value.role === "assistant" &&
    Array.isArray(value.items) &&
    (value.kind === "people" || value.kind === "events" || value.kind === "todos") &&
    typeof value.panelTitle === "string" &&
    (typeof value.runId === "undefined" || typeof value.runId === "string") &&
    (typeof value.retryRequest === "undefined" ||
      typeof value.retryRequest === "string") &&
    (typeof value.actionIds === "undefined" ||
      (Array.isArray(value.actionIds) &&
        value.actionIds.every((actionId) => typeof actionId === "string"))) &&
    (typeof value.evidenceRefs === "undefined" ||
      (Array.isArray(value.evidenceRefs) &&
        value.evidenceRefs.every(
          (reference) =>
            isRecord(reference) &&
            typeof reference.label === "string" &&
            typeof reference.itemCount === "number" &&
            typeof reference.generatedAt === "string" &&
            Array.isArray(reference.evidenceIds) &&
            Array.isArray(reference.sourceModules),
        )))
  );
}

export interface AgentStoredChatSession {
  createdAt: string;
  customTitle?: string;
  id: string;
  messageRevision?: number;
  messages: AgentMessage[];
  organization?: AiSessionOrganizationContract;
  origin?: StoredAiSessionOriginContract;
  /** Sprint 0112: the page of messages this read returned (latest page first). */
  page?: { hasMore: boolean; nextCursor: string | null };
  panel?: AgentPanel | null;
  pinned?: boolean;
  title: string;
  updatedAt: string;
}

export type AgentSessionSummary = AiSessionSummaryItemContract;

function parseStoredAgentMessage(value: unknown): AgentMessage | null {
  if (isStoredAgentMessage(value)) {
    if (value.role === "user") return value;
    const { taskInteraction: rawInteraction, ...message } = value;
    const taskInteraction = parseAgentTaskInteraction(rawInteraction);
    return {
      ...message,
      ...(value.evidenceRefs ? { evidenceRefs: uniqueAgentEvidenceRefs(value.evidenceRefs) } : {}),
      ...(taskInteraction ? { taskInteraction } : {}),
    };
  }

  if (
    isRecord(value) &&
    value.role === "assistant" &&
    typeof value.text === "string"
  ) {
    const taskInteraction = parseAgentTaskInteraction(value.taskInteraction);
    return {
      // 0112: keep the id so a restored turn can be matched to its recovered run.
      ...(typeof value.id === "string" && value.id.trim() ? { id: value.id } : {}),
      items: [],
      kind: "people",
      panelTitle: "",
      role: "assistant",
      text: value.text,
      ...(taskInteraction ? { taskInteraction } : {}),
    };
  }

  return null;
}

function parseAgentChatSessionsArray(value: unknown): AgentStoredChatSession[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(isRecord)
    .map((session) => {
      const origin = aiSessionOriginSchema.safeParse(session.origin);
      const organization = aiSessionOrganizationSchema.safeParse(session.organization);
      return {
      id: typeof session.id === "string" ? session.id : "",
      messageRevision:
        typeof session.messageRevision === "number" &&
        Number.isSafeInteger(session.messageRevision) &&
        session.messageRevision >= 0
          ? session.messageRevision
          : undefined,
      messages: Array.isArray(session.messages)
        ? session.messages
            .flatMap((message) => {
              const parsed = parseStoredAgentMessage(message);

              return parsed ? [parsed] : [];
            })
        : [],
      panel: isRecord(session.panel) ? (session.panel as AgentPanel) : null,
      origin: origin.success ? origin.data : undefined,
      organization: organization.success ? organization.data : {
        customTitle: typeof session.customTitle === "string" && session.customTitle.trim() ? session.customTitle.trim() : null,
        groupId: null,
        pinned: session.pinned === true,
        revision: 0,
      },
      createdAt:
        typeof session.createdAt === "string" ? session.createdAt : "",
      customTitle:
        typeof session.customTitle === "string" ? session.customTitle.trim() : "",
      pinned: organization.success ? organization.data.pinned : session.pinned === true,
      title: typeof session.title === "string" ? session.title.trim() : "",
      updatedAt:
        typeof session.updatedAt === "string" ? session.updatedAt : "",
      };
    })
    .map((session) => ({
      ...session,
      createdAt: session.createdAt || session.updatedAt,
    }))
    .filter(
      (session) =>
        Boolean(session.id && session.title && session.createdAt && session.updatedAt) &&
        session.messages.some((message) => message.role === "user"),
    )
    .slice(0, MAX_AGENT_CHAT_HISTORY_SESSIONS);
}

export function parseAgentChatHistoryStorage(
  value: string | null,
): AgentStoredChatSession[] {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value) as unknown;

    return parseAgentChatSessionsArray(parsed);
  } catch {
    return [];
  }
}

function parseAgentChatSessionsData(value: unknown): AgentSessionSummary[] {
  const parsed = aiSessionSummaryPageSchema.safeParse(value);
  return parsed.success ? parsed.data.items as AgentSessionSummary[] : [];
}

function parseAgentChatSessionData(value: unknown): AgentStoredChatSession | null {
  const sessions =
    isRecord(value) && isRecord(value.session)
      ? parseAgentChatSessionsArray([value.session])
      : [];
  const session = sessions[0];
  if (!session || !isRecord(value)) return session ?? null;
  const page = aiSessionMessagePageSchema.safeParse(value.page);
  // Sprint 0112 (0110 follow-up): a turn that proposed actions keeps its status
  // card when the session is restored, even if the stored reply is plain text
  // (asked from the App or saved before the web wrote rich replies).
  const recovery = aiSessionArtifactRecoverySchema.safeParse(value.artifactRecovery);
  const runs = new Map(recovery.success
    ? recovery.data.turns.flatMap((turn) => turn.sessionId === session.id && turn.runId && turn.actionIds?.length
      ? [[turn.assistantMessageId, { actionIds: turn.actionIds, runId: turn.runId }] as const] : [])
    : []);
  return {
    ...session,
    messages: session.messages.map((message) => {
      const run = message.role === "assistant" && message.id && !message.runId ? runs.get(message.id) : undefined;
      return run ? { ...message, actionIds: [...run.actionIds], runId: run.runId } : message;
    }),
    ...(page.success ? { page: { hasMore: page.data.hasMore, nextCursor: page.data.nextCursor } } : {}),
  };
}

export function agentChatHistorySessionsToHistory(
  sessions: readonly AgentSessionSummary[],
  language: AgentHistoryLanguage,
  groups: readonly AiSessionGroupContract[] = [],
): OrbitAgentHistoryView[] {
  const fallbackGroup = pick3(language, { ja: "未分類", zh: "未分组", en: "Ungrouped" });
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));

  return [...sessions]
    .map((session) => {
      const firstUserMessage = session.firstUserText || session.title;
      const title = session.organization.customTitle?.trim() || session.title;
      const groupId = session.organization?.groupId ?? null;

      return {
        // 设计 797 要日期，而 `when` 放的是分组名（审阅修订 12）：真实时间戳走新字段。
        date: iorbitHistoryDateLabel(session.updatedAt || session.createdAt, language) ?? undefined,
        group: groupId ? groupNames.get(groupId) ?? fallbackGroup : fallbackGroup,
        groupId,
        id: `session:${session.id}`,
        organizationRevision: session.organization?.revision ?? 0,
        pinned: session.organization.pinned,
        q: firstUserMessage,
        sessionId: session.id,
        title,
        when: groupId ? groupNames.get(groupId) ?? fallbackGroup : fallbackGroup,
      };
    });
}

function cleanAgentTitleText(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[?？!！。.,，;；:：]+$/g, "");
}

function truncateAgentChatTitle(value: string): string {
  const text = cleanAgentTitleText(value);

  return text.length > MAX_AGENT_CHAT_TITLE_LENGTH
    ? `${text.slice(0, MAX_AGENT_CHAT_TITLE_LENGTH).trim()}...`
    : text;
}

function compactTitlePhrase(subject: string, suffix: string): string {
  const text = cleanAgentTitleText(subject)
    .replace(/^基于我在\s*Orbit\s*中(?:已有|现有)的?\s*/i, "")
    .replace(/^在我(?:已有|现有)的?\s*/i, "")
    .replace(/^(今天|明天|本周|下周|这个月|本月|适合|適合|关于|有关|围绕)\s*/i, "")
    .replace(/(的人|的联系人|联系人|人脉|活动|会议|峰会|邮件|消息|草稿)$/i, "")
    .replace(/^(人脉|联系人)中$/i, "现有人脉")
    .trim();
  const joiner = /^[\x00-\x7F]+$/.test(text) && /[^\x00-\x7F]/.test(suffix) ? " " : "";
  const title = suffix && text && !text.includes(suffix) ? `${text}${joiner}${suffix}` : text;

  return truncateAgentChatTitle(title || subject || suffix);
}

export function compactAgentChatTitleFromQuestion(question: string): string {
  const cleaned = cleanAgentTitleText(question);
  const firstClause = cleanAgentTitleText(
    cleaned.split(/[，,。.!！?？；;\n]/)[0] ?? cleaned,
  );

  if (!firstClause) {
    return "New chat";
  }

  const existingNetworkSubject = firstClause.match(
    /^在我(?:已有|现有)的?(?:人脉|联系人)中(?:找|推荐|筛选)?\s*(.*)$/i,
  );
  if (existingNetworkSubject) {
    const subject = cleanAgentTitleText(existingNetworkSubject[1] ?? "");
    return subject ? compactTitlePhrase(subject, "人脉") : "现有人脉";
  }

  const chatSubject = firstClause.match(/聊\s*([^，,。.!！?？；;的人]+?)\s*的人/);
  if (chatSubject?.[1]) {
    return compactTitlePhrase(chatSubject[1], "人脉");
  }

  const meetingEvent = firstClause.match(/见\s*([^，,。.!！?？；;的活动]+?)\s*的?活动/i);
  if (meetingEvent?.[1]) {
    return compactTitlePhrase(meetingEvent[1], "见面活动");
  }

  const hasEventIntent = /活动|会议|峰会|event|conference/i.test(cleaned);
  const hasNegatedDraftIntent =
    /(?:不要|无需|不需要|禁止|请勿).{0,8}(?:发送|起草|生成)?(?:邮件|消息|草稿)|(?:do not|don't|without).{0,16}(?:send|write|draft)?(?:email|message|draft)/i.test(
      cleaned,
    );
  const hasDraftIntent =
    !hasNegatedDraftIntent &&
    /邮件|消息|草稿|email|message|draft/i.test(cleaned);
  const hasPeopleIntent =
    /人脉|联系人|认识|找人|找.*人|适合聊|connect|contact|people/i.test(cleaned);
  const suffix = hasDraftIntent ? "消息草稿" : hasEventIntent ? "活动" : hasPeopleIntent ? "人脉" : "";
  const subject = firstClause
    .replace(/^(请|请帮我|帮我|麻烦|可以|能不能|能否|我想|想|给我|帮忙)\s*/i, "")
    .replace(/^(找|寻找|推荐|认识|安排|写|起草|总结|生成)\s*/i, "")
    .replace(/^(一下|一些|几个|一个|适合|適合)\s*/i, "")
    .replace(/^(今天|明天|本周|下周|这个月|本月)\s*/i, "");

  return compactTitlePhrase(subject || firstClause, suffix);
}

export function titleFromMessages(messages: readonly AgentMessage[]): string {
  const firstUserMessage =
    messages.find((message) => message.role === "user")?.text.trim() ?? "";

  if (!firstUserMessage) {
    return "New chat";
  }

  return compactAgentChatTitleFromQuestion(firstUserMessage);
}

function displayTitleForStoredSession(session: AgentStoredChatSession): string {
  return (
    session.customTitle?.trim() ||
    titleFromMessages(session.messages) ||
    session.title
  );
}

function panelFromMessages(messages: readonly AgentMessage[]): AgentPanel | null {
  const message = [...messages]
    .reverse()
    .find(
      (item): item is Extract<AgentMessage, { role: "assistant" }> =>
        item.role === "assistant" && item.items.length > 0,
    );

  return message
    ? { items: message.items, kind: message.kind, panelTitle: message.panelTitle }
    : null;
}

function createAgentSessionId(): string {
  return `agent-session-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function upsertAgentChatSession(
  sessions: readonly AgentStoredChatSession[],
  session: AgentStoredChatSession,
): AgentStoredChatSession[] {
  return [
    session,
    ...sessions.filter((item) => item.id !== session.id),
  ].slice(0, MAX_AGENT_CHAT_HISTORY_SESSIONS);
}

function agentChatSummaryFromStoredSession(session: AgentStoredChatSession): AgentSessionSummary {
  const organization = session.organization ?? {
    customTitle: session.customTitle?.trim() || null,
    groupId: null,
    pinned: session.pinned === true,
    revision: 0,
  };
  const codePoints = (value: string) => [...value].slice(0, 240).join("");
  return {
    id: session.id,
    title: session.title,
    firstUserText: codePoints(session.messages.find((message) => message.role === "user")?.text ?? ""),
    lastMessagePreview: codePoints(session.messages.at(-1)?.text ?? ""),
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    messageRevision: session.messageRevision ?? session.messages.length,
    organization,
  };
}

function upsertAgentChatSummary(
  summaries: readonly AgentSessionSummary[],
  session: AgentStoredChatSession | AgentSessionSummary,
): AgentSessionSummary[] {
  const summary = "messages" in session ? agentChatSummaryFromStoredSession(session) : session;
  return [summary, ...summaries.filter((item) => item.id !== summary.id)];
}

function agentChatSessionsApiPath(sessionId?: string): string {
  return sessionId
    ? `${AGENT_CHAT_SESSIONS_API_PATH}/${encodeURIComponent(sessionId)}`
    : AGENT_CHAT_SESSIONS_API_PATH;
}

async function readJsonResponse(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

export function agentChatHistoryMutationWasPersisted(
  value: unknown,
): boolean {
  return (
    isRecord(value) &&
    value.success === true &&
    isRecord(value.data) &&
    isRecord(value.data.storage) &&
    value.data.storage.persisted === true
  );
}

export async function loadStoredAgentChatSessions(input: {
  cursor?: string | null;
  groupId?: string | null;
  limit?: number;
  q?: string;
} = {}): Promise<AiSessionSummaryPageContract | null> {
  try {
    const query = new URLSearchParams({ limit: String(input.limit ?? 50) });
    if (input.cursor) query.set("cursor", input.cursor);
    if (input.groupId) query.set("groupId", input.groupId);
    if (input.q?.trim()) query.set("q", input.q.trim());
    const response = await fetch(`${agentChatSessionsApiPath()}?${query}`, {
      headers: { accept: "application/json" },
      method: "GET",
    });
    const payload = await readJsonResponse(response);
    if (!response.ok || !isRecord(payload) || payload.success !== true || !isRecord(payload.data)) return null;
    const parsed = aiSessionSummaryPageSchema.safeParse(payload.data);
    return parsed.success ? parsed.data as AiSessionSummaryPageContract : null;
  } catch {
    return null;
  }
}

async function loadStoredAgentChatSession(
  sessionId: string,
  cursor?: string | null,
): Promise<AgentStoredChatSession | null> {
  try {
    const path = agentChatSessionsApiPath(sessionId);
    const response = await fetch(cursor ? `${path}?${new URLSearchParams({ cursor }).toString()}` : path, {
      headers: { accept: "application/json" },
      method: "GET",
    });
    const payload = await readJsonResponse(response);

    return response.ok && isRecord(payload) && payload.success === true
      ? parseAgentChatSessionData(payload.data)
      : null;
  } catch {
    return null;
  }
}

async function persistStoredAgentChatSession(
  session: AgentStoredChatSession,
): Promise<boolean> {
  try {
    const response = await fetch(agentChatSessionsApiPath(), {
      body: JSON.stringify({ session }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });
    const payload = await readJsonResponse(response);

    return response.ok && agentChatHistoryMutationWasPersisted(payload);
  } catch {
    return false;
  }
}

export interface AgentSessionUndoReceipt { undoToken: string; undoUntil: string }

async function deleteStoredAgentChatSession(
  sessionId: string,
  expectedRevision: number,
): Promise<AgentSessionUndoReceipt | null> {
  try {
    const response = await fetch(agentChatSessionsApiPath(sessionId), {
      body: JSON.stringify({ expectedRevision }),
      headers: { "content-type": "application/json" },
      method: "DELETE",
    });
    const payload = await readJsonResponse(response);

    if (!response.ok || !agentChatHistoryMutationWasPersisted(payload) || !isRecord(payload) || !isRecord(payload.data)) return null;
    const { undoToken, undoUntil } = payload.data;
    return typeof undoToken === "string" && typeof undoUntil === "string" && Number.isFinite(Date.parse(undoUntil))
      ? { undoToken, undoUntil } : null;
  } catch {
    return null;
  }
}

async function restoreStoredAgentChatSession(sessionId: string, undoToken: string): Promise<boolean> {
  try {
    const response = await fetch(`${agentChatSessionsApiPath(sessionId)}/restore`, {
      body: JSON.stringify({ undoToken }), headers: { "content-type": "application/json" }, method: "POST",
    });
    const payload = await readJsonResponse(response);
    return response.ok && isRecord(payload) && payload.success === true && isRecord(payload.data) && payload.data.restored === true;
  } catch { return false; }
}

export async function copyAgentMessageText(text: string): Promise<boolean> {
  const value = text.trim();
  if (!value) {
    return false;
  }

  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // Fall through to the legacy textarea copy path.
  }

  if (typeof document === "undefined") {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "true");
  textarea.style.left = "-9999px";
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    return document.execCommand("copy");
  } finally {
    textarea.remove();
  }
}

/** 旧示例问题按中文原句存；按当前语言换成同一句。未知的原样返回（用户自己写的）。 */
const AGENT_SUGGEST_LABELS: readonly { en: string; ja: string; zh: string }[] = [
  { ja: "金融 AI 分野の人脈を探す", zh: "找金融 AI 方向的人脉", en: "Find AI finance contacts" },
  { ja: "婦人服デザイナーと知り合いたい", zh: "想认识女装设计师", en: "Meet womenswear designers" },
  { ja: "AI・海外展開のイベントを探す", zh: "推荐 AI / 出海活动", en: "Recommend AI / global events" },
  { ja: "フォローすべき人脈を探す", zh: "找值得跟进的人脉", en: "Find contacts worth following up" },
  { ja: "人脈を広げられるイベントを探す", zh: "推荐可拓展活动", en: "Recommend events to grow my network" },
  { ja: "関係の ToDo を整理する", zh: "整理关系待办", en: "Review relationship to-dos" },
];

function agentSuggestLabel(label: string, language: Lang3) {
  const copy = AGENT_SUGGEST_LABELS.find((item) => item.zh === label);
  return copy ? copy[language] : label;
}

// 跟进队列的主体是**人**，不是任务句子：一个人一张卡，起草是对人的动作。
// 卡片默认收起——用户问的是「谁值得跟进」，答案是名单（是谁 · 为什么是现在 ·
// 下一步），任务看板级的细节等展开再给；常见路径（默认勾选 → 起草）不需要展开。
const TODO_LEAD_KINDS = new Set(["new_connection", "event_encounter", "dormant_relationship"]);

// 「你答应过的事」（真实 task 记录）和「系统推导的关系线索」性质不同，靠
// triggerKind 区分；旧 artifact 没有该字段时按承诺处理（宁可多勾不静默丢）。
function isTodoLead(item: OrbitAgentTodoResultView): boolean {
  return TODO_LEAD_KINDS.has(item.triggerKind ?? "");
}

interface AgentTodoGroup {
  contactId?: string;
  contactName: string;
  items: readonly OrbitAgentTodoResultView[];
  key: string;
  organization: string;
}

export function groupTodosByContact(
  items: readonly OrbitAgentTodoResultView[],
): AgentTodoGroup[] {
  const groups = new Map<string, AgentTodoGroup>();

  for (const item of items) {
    const key = item.contactName.trim() || item.id;
    const existing = groups.get(key);

    if (existing) {
      groups.set(key, {
        ...existing,
        contactId: existing.contactId || item.contactId,
        items: [...existing.items, item],
        organization: existing.organization || item.organization,
      });
      continue;
    }

    groups.set(key, {
      contactId: item.contactId,
      contactName: item.contactName.trim(),
      items: [item],
      key,
      organization: item.organization,
    });
  }

  // 同一人名下文案一字不差的重复线索（例如两场活动各生成一条「跟进这次双方都已
  // 确认的活动连接」）对用户是一件事：合并成一条，证据说明拼在一起。
  return [...groups.values()].map((group) => {
    const merged = new Map<string, OrbitAgentTodoResultView>();
    for (const item of group.items) {
      const mergeKey = `${isTodoLead(item) ? "lead" : "task"}|${item.title.trim()}`;
      const kept = merged.get(mergeKey);
      if (!kept) {
        merged.set(mergeKey, item);
        continue;
      }
      merged.set(mergeKey, {
        ...kept,
        dueAt: [kept.dueAt, item.dueAt].filter(Boolean).sort()[0],
        reason: [kept.reason, item.reason].filter(Boolean).join(" "),
        task: kept.task || item.task,
      });
    }
    return { ...group, items: [...merged.values()] };
  });
}

export function earliestTodoDueAt(
  items: readonly OrbitAgentTodoResultView[],
): string | undefined {
  return items
    .map((item) => item.dueAt)
    .filter((value): value is string => Boolean(value) && Number.isFinite(new Date(value as string).getTime()))
    .sort()[0];
}

// 到期展示在客户端按真实时钟算。artifact 里那套「今天/N 天后」的参照系是
// 「最新记录的 updatedAt」而不是当前时间（见 orbit-followup-queue-clock-bug），
// 这里有原始 dueAt 就不再信它。
function todoDueLabel(dueAt: string, language: Lang3): { label: string; soon: boolean } | null {
  const due = new Date(dueAt);
  if (!Number.isFinite(due.getTime())) return null;

  const days = Math.ceil((due.getTime() - Date.now()) / 86_400_000);
  const date = new Intl.DateTimeFormat(pick3(language, { ja: "ja-JP", zh: "zh-CN", en: "en-US" }), {
    day: "numeric",
    month: language === "en" ? "short" : "long",
    timeZone: "Asia/Tokyo",
  }).format(due);
  const relative =
    days < 0
      ? pick3(language, { ja: `${-days} 日超過`, zh: `已逾期 ${-days} 天`, en: `overdue ${-days}d` })
      : days === 0
        ? pick3(language, { ja: "今日", zh: "今天", en: "today" })
        : days === 1
          ? pick3(language, { ja: "明日", zh: "明天", en: "tomorrow" })
          : pick3(language, { ja: `${days} 日後`, zh: `${days} 天后`, en: `in ${days}d` });

  return { label: `${date} · ${relative}`, soon: days <= 3 };
}

// 勾选的事项序列化成 purpose 传给草稿服务——按钮和列表的因果就在这里：
// 你选什么，信里就写什么。
function draftPurposeFor(
  items: readonly OrbitAgentTodoResultView[],
  language: Lang3,
): string {
  if (items.length === 0) return "";
  const lines = items.map((item, index) => {
    const detail =
      item.task && item.task !== item.title ? `${item.title}：${item.task}` : item.title;
    return `${index + 1}. ${detail}`;
  });
  return pick3(language, {
    ja: `このフォローアップメールでは次の事項に触れてください：\n${lines.join("\n")}`,
    zh: `这封跟进邮件需要覆盖以下事项：\n${lines.join("\n")}`,
    en: `Cover these follow-up items in the email:\n${lines.join("\n")}`,
  });
}

// 真实链路是单次请求（planner → 工具 → artifact → synthesis），没有流式分阶段
// 回调，等待可能好几秒。为了不让用户对着一个静止的点发呆，这里按时间推进一串
// 文案只说明这条管线将核对的维度，不伪装成服务端实时进度；按固定节奏轮换，
// 并明确给出用户可预期的等待范围与副作用边界。
const THINKING_PHASES: readonly Copy[] = [
  { ja: "許可済みの人脈・イベント・フォロー記録を確認しています", en: "Checking your authorized contacts, events, and follow-ups", zh: "正在核对你已授权的人脉、活动与跟进记录" },
  { ja: "関係の深さ・タイミング・目標を照らし合わせています", en: "Comparing relationship strength, timing, and your goal", zh: "正在比较关系强度、时机与你的目标" },
  { ja: "次に手をつけるべきことを並べています", en: "Ranking the most useful next decisions", zh: "正在排列最值得处理的下一步" },
  { ja: "回答と根拠をまとめています", en: "Preparing the answer and its evidence", zh: "正在整理答复与依据" },
];

const THINKING_PHASE_INTERVAL_MS = 2200;
// The live route's default loop has one 20s provider budget plus bounded artifact,
// storage, and run-trace work. Keep a finite browser deadline with enough headroom
// for the observed 26–31s production turns; this is not a server execution deadline.
const AGENT_REQUEST_TIMEOUT_MS = 60_000;

class AgentRequestTimeoutError extends Error {
  constructor() {
    super("Agent request timed out");
    this.name = "AgentRequestTimeoutError";
  }
}

async function fetchAgentConversation(body: string, externalSignal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (externalSignal?.aborted) controller.abort();
  else externalSignal?.addEventListener("abort", abort, { once: true });
  const timer = window.setTimeout(
    () => controller.abort(),
    AGENT_REQUEST_TIMEOUT_MS,
  );

  try {
    return await fetch("/api/ai/conversations", {
      body,
      headers: { "content-type": "application/json" },
      method: "POST",
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted && !externalSignal?.aborted) {
      throw new AgentRequestTimeoutError();
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener("abort", abort);
  }
}

export {
  AGENT_CHAT_ACTIVE_SESSION_STORAGE_KEY,
  AGENT_CHAT_SESSIONS_API_PATH,
  AGENT_REQUEST_TIMEOUT_MS,
  AgentRequestTimeoutError,
  CONTACT_RECOMMENDATION_ITEM_PREFIX,
  MAX_AGENT_CHAT_HISTORY_SESSIONS,
  MAX_AGENT_CHAT_TITLE_LENGTH,
  THINKING_PHASES,
  THINKING_PHASE_INTERVAL_MS,
  TODO_LEAD_KINDS,
  TZ,
  agentChatSessionsApiPath,
  agentEvidenceRefIdentity,
  agentSuggestLabel,
  artifactMetadataValue,
  artifactOfKind,
  cleanAgentTitleText,
  compactTitlePhrase,
  createAgentSessionId,
  currentAgentQuery,
  currentAgentSessionId,
  deleteStoredAgentChatSession,
  restoreStoredAgentChatSession,
  depthFor,
  displayTitleForStoredSession,
  draftPurposeFor,
  eventItemsFromArtifact,
  evidenceRefsFromArtifacts,
  fetchAgentConversation,
  fmtDay,
  fmtMonth,
  historyContentFor,
  isPeopleResult,
  isRecord,
  isStoredAgentMessage,
  isTodoLead,
  isTodoResult,
  loadStoredAgentChatSession,
  panelFromMessages,
  parseAgentChatSessionData,
  parseAgentChatSessionsArray,
  parseAgentChatSessionsData,
  parseDate,
  parseStoredAgentMessage,
  peopleItemsFromArtifact,
  persistStoredAgentChatSession,
  readJsonResponse,
  todoDueLabel,
  todoItemsFromArtifact,
  truncateAgentChatTitle,
  upsertAgentChatSession,
  upsertAgentChatSummary,
  type AgentArtifactRecord,
  type AgentArtifactViewItem,
  type AgentHistoryFeedback,
  type AgentHistoryLanguage,
  type AgentMessage,
  type AgentPanel,
  type AgentReliableRequest,
  type AgentResultItem,
  type AgentTodoGroup,
  type Copy,
  type Translate,
};

/* ══ iOrbit 概览屏（Orbit_0918 设计 46–253）的纯派生 ══════════════════════
   设计稿 `renderVals` 里的 `days` / `selLabel` / `planDoneLabel` / `planPct`
   都是 mock（审阅修订 20），这里给出同形状但取自真实数据的派生。本段同样
   不得 import React。 */

/** 以 Asia/Tokyo 为准的 `YYYY-MM-DD`。日程与月历都按东京日切分。 */
function iorbitDayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Tokyo",
    year: "numeric",
  }).format(date);
}

/**
 * 月历格子（设计 132–139 的 `sc-for days`，32 格 = 前置空格 + 当月天数）。
 * 设计的周首是「日」（`['周日','周一',…][new Date(2026,8,s.sel).getDay()]`），
 * 因此空格数 = 当月 1 号的 `getDay()`。
 */
function iorbitCalendarCells(year: number, month: number): readonly (number | null)[] {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();

  return [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
}

/** 设计 `selLabel`：`9月18日（周五）`。日期取真实选中日，不是设计的 18。 */
function iorbitSelectedDayLabel(
  year: number,
  month: number,
  day: number,
  language: Lang3,
): string {
  const date = new Date(Date.UTC(year, month - 1, day));

  if (language === "ja") {
    return new Intl.DateTimeFormat("ja-JP", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      weekday: "short",
    }).format(date);
  }

  if (language === "en") {
    return new Intl.DateTimeFormat("en-US", {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      weekday: "short",
    }).format(date);
  }

  // 设计口径 `9月18日（周五）`：月日与星期都交给 Intl（zh-CN），只补全角括号。
  const monthDay = new Intl.DateTimeFormat("zh-CN", { day: "numeric", month: "long", timeZone: "UTC" }).format(date);
  const weekday = new Intl.DateTimeFormat("zh-CN", { timeZone: "UTC", weekday: "short" }).format(date);

  return `${monthDay}（${weekday}）`;
}

/* ══ W0038（RH-04 右栏）：月历两色圆点与「下一场活动」的纯派生 ══════════════
   推荐活动只在这里与日程并列计数，**不进** 首页的 `scheduleRows`：今日要事的
   「2 小时内开始」、导语和「N 个日程」都只看日程（约谈、个人日程、已报名活动）。 */

/** 月历一天的标记数：实心点（日程与已报名）与空心圈（推荐活动）。 */
interface IOrbitCalendarMark {
  schedule: number;
  recommended: number;
}

/** 当月最多画几场推荐活动（RH-04）。 */
const IORBIT_CALENDAR_RECOMMENDED_LIMIT = 5;

/**
 * 当月要画空心圈的推荐活动：按**池的顺序**（计划 → 目标 → 近期）取东京日期落在
 * `monthPrefix`（`YYYY-MM`）里的前 `limit` 场；不是按日期取最早的几场。
 */
function iorbitMonthRecommendations<T extends { startsAt: string }>(
  pool: readonly T[],
  monthPrefix: string,
  limit: number = IORBIT_CALENDAR_RECOMMENDED_LIMIT,
): readonly { dayKey: string; item: T }[] {
  const out: { dayKey: string; item: T }[] = [];
  for (const item of pool) {
    if (out.length >= limit) break;
    const startMs = Date.parse(item.startsAt);
    if (!Number.isFinite(startMs)) continue;
    const dayKey = iorbitDayKey(new Date(startMs));
    if (dayKey.startsWith(`${monthPrefix}-`)) out.push({ dayKey, item });
  }
  return out;
}

/** 当月每一天（日号）的标记数；没有标记的日子不在 Map 里。 */
function iorbitCalendarMarks(
  scheduleRows: readonly { dayKey: string }[],
  pool: readonly { startsAt: string }[],
  monthPrefix: string,
  limit: number = IORBIT_CALENDAR_RECOMMENDED_LIMIT,
): Map<number, IOrbitCalendarMark> {
  const marks = new Map<number, IOrbitCalendarMark>();
  const bump = (dayKey: string, field: keyof IOrbitCalendarMark) => {
    const day = Number(dayKey.slice(8, 10));
    const mark = marks.get(day) ?? { recommended: 0, schedule: 0 };
    mark[field] += 1;
    marks.set(day, mark);
  };
  for (const row of scheduleRows) {
    if (row.dayKey.startsWith(`${monthPrefix}-`)) bump(row.dayKey, "schedule");
  }
  for (const entry of iorbitMonthRecommendations(pool, monthPrefix, limit)) bump(entry.dayKey, "recommended");
  return marks;
}

/**
 * 日期按钮的 `aria-label`：`10月3日（周六），2 项日程，1 场推荐活动`；计数为 0 的项省略。
 * 圆点本身是 `aria-hidden` 的装饰，数量只在这里读出。
 */
function iorbitCalendarDayLabel(
  year: number,
  month: number,
  day: number,
  mark: IOrbitCalendarMark | undefined,
  language: Lang3,
): string {
  const parts = [iorbitSelectedDayLabel(year, month, day, language)];
  if (mark && mark.schedule > 0) {
    parts.push(pick3(language, { ja: `予定 ${mark.schedule} 件`, zh: `${mark.schedule} 项日程`, en: `${mark.schedule} scheduled` }));
  }
  if (mark && mark.recommended > 0) {
    parts.push(
      pick3(language, {
        ja: `おすすめイベント ${mark.recommended} 件`,
        zh: `${mark.recommended} 场推荐活动`,
        en: `${mark.recommended} recommended event${mark.recommended === 1 ? "" : "s"}`,
      }),
    );
  }
  return parts.join(pick3(language, { ja: "、", zh: "，", en: ", " }));
}

type IOrbitNextEvent<R, P> = { kind: "registered"; event: R } | { kind: "recommended"; item: P };

/**
 * W38-3「下一场活动」：已报名里最早一场未开始的；没有就取活动池里 `startsAt` 最早的一场
 * （池按计划、目标、近期排序，第一场不一定最早）。`pool` 为 `null` 表示池未就绪，只看已报名。
 */
function iorbitNextEvent<R extends { startsAt: string }, P extends { startsAt: string }>(
  registered: readonly R[],
  pool: readonly P[] | null,
  nowMs: number,
): IOrbitNextEvent<R, P> | null {
  const earliest = <T extends { startsAt: string }>(items: readonly T[]): T | null => {
    let best: T | null = null;
    let bestMs = Number.POSITIVE_INFINITY;
    for (const item of items) {
      const startMs = Date.parse(item.startsAt);
      if (Number.isFinite(startMs) && startMs > nowMs && startMs < bestMs) {
        best = item;
        bestMs = startMs;
      }
    }
    return best;
  };
  const event = earliest(registered);
  if (event) return { event, kind: "registered" };
  const item = pool ? earliest(pool) : null;
  return item ? { item, kind: "recommended" } : null;
}

/** 设计 237–251 的「上次对话 · 2 天前」，真实会话时间派生。 */
function iorbitRelativeDayLabel(
  iso: string,
  now: Date,
  language: Lang3,
): string | null {
  const then = Date.parse(iso);

  if (!Number.isFinite(then)) return null;

  const days = Math.max(
    0,
    Math.round((Date.parse(`${iorbitDayKey(now)}T00:00:00Z`) -
      Date.parse(`${iorbitDayKey(new Date(then))}T00:00:00Z`)) / 86_400_000),
  );

  if (days <= 0) return pick3(language, { ja: "今日", zh: "今天", en: "today" });
  if (days === 1) return pick3(language, { ja: "昨日", zh: "昨天", en: "yesterday" });
  if (days < 7) return pick3(language, { ja: `${days} 日前`, zh: `${days} 天前`, en: `${days} days ago` });

  const weeks = Math.floor(days / 7);

  return pick3(language, { ja: `${weeks} 週間前`, zh: `${weeks} 周前`, en: `${weeks} week${weeks > 1 ? "s" : ""} ago` });
}

/**
 * 设计 228–231 的「进度 {{ planDoneLabel }} / {{ planPct }}」。
 * 设计用的是 mock `done:[true,false,false]`（审阅修订 20）；这里用账本条目的
 * 真实状态：completed 为已完成，approved / executing 为进行中。没有条目 → null，
 * 由调用方走空态而不是显示 0%。
 */
function iorbitLedgerProgress(
  entries: readonly { status: string }[],
): { done: number; percent: number; total: number } | null {
  let done = 0;
  let total = 0;

  for (const entry of entries) {
    if (entry.status === "completed") {
      done += 1;
      total += 1;
    } else if (entry.status === "approved" || entry.status === "executing") {
      total += 1;
    }
  }

  if (total === 0) return null;

  return { done, percent: Math.round((done / total) * 100), total };
}

/**
 * 设计 797 的历史行日期（`2026年9月18日`）。`OrbitAgentHistoryView.when` 放的是
 * 分组名而不是日期（审阅修订 12），所以抽屉另取会话的真实时间戳。无法解析 → null，
 * 由调用方省略那一行，不编日期。
 */
function iorbitHistoryDateLabel(iso: string, language: AgentHistoryLanguage): string | null {
  const at = Date.parse(iso);

  if (!Number.isFinite(at)) return null;

  return new Intl.DateTimeFormat(pick3(language, { ja: "ja-JP", zh: "zh-CN", en: "en-US" }), {
    day: "numeric",
    month: "long",
    timeZone: "Asia/Tokyo",
    year: "numeric",
  }).format(new Date(at));
}

/** 设计 340 的活动 chip 后缀 `（9/18）`：东京日的「月/日」，与语言无关。 */
function iorbitEventChipDate(iso: string): string | null {
  const at = Date.parse(iso);

  if (!Number.isFinite(at)) return null;

  const key = iorbitDayKey(new Date(at));

  return `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;
}

/**
 * 「已报名活动」的排序口径（设计 152/161 与 341 用的是同一组活动）：未开始的按
 * 时间正序排前，已结束的按时间倒序排后。概览屏与对话屏右栏共用这一份。
 */
function iorbitRegisteredEvents<
  T extends { startsAt: string; stats: { youRsvped: boolean }; youRsvped: boolean },
>(events: readonly T[], nowMs: number): readonly T[] {
  return events
    .filter((event) => event.youRsvped || event.stats.youRsvped)
    .map((event) => ({ at: Date.parse(event.startsAt), event }))
    .sort((a, b) => {
      const aPast = a.at < nowMs;
      const bPast = b.at < nowMs;
      if (aPast !== bPast) return aPast ? 1 : -1;
      return aPast ? b.at - a.at : a.at - b.at;
    })
    .map((entry) => entry.event);
}

/**
 * 设计 459–476 的「4 周推进节奏」手风琴表头：第 N 周 + 日期区间。
 *
 * 只产生**真实日历区间**（从本周一起算的四个自然周），不产生设计 `weekData`
 * 里的主题文案与人名（田中圭子 / 山本健一 / 佐藤直树 —— 「审阅修订」20 的黑名单）。
 * 每周的目标 / 关键联系人 / 关键产出需要 W4 策略生成能力，没有接口，由调用方
 * 在展开区渲染「等 W4」说明。
 */
function iorbitPlanWeeks(
  now: Date,
  timeZone: string = IORBIT_TZ,
): readonly { no: number; range: string }[] {
  // 合并前终审 3：原来用运行时本地的 `setHours` / `getDay` / `getDate` 起算，而这个
  // 表头是从（R25 已删除的）`agent/plan/page.tsx` 服务端渲染出去的——UTC 服务端 + UTC+8 用户在周一
  // 02:00 会先收到上一周的四个表头，hydration 之后又换成另一周。本文件其余日期派生
  // （`iorbitDayKey` 等）与 `plan-route-view-model.ts` 的 `PLAN_TZ` 一律钉东京日，
  // 这里跟上：先把 `now` 折算成目标时区的日历日，再全程用 UTC 字段做整天加减，
  // 运行时时区不再参与。
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  })
    .format(now)
    .split("-")
    .map(Number) as [number, number, number];

  const monday = new Date(Date.UTC(year, month - 1, day));
  // getUTCDay(): 周日 = 0；本周一 = 今天 -((day + 6) % 7) 天。
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

  const out: { no: number; range: string }[] = [];
  for (let index = 0; index < 4; index += 1) {
    const start = new Date(monday.getTime());
    start.setUTCDate(start.getUTCDate() + index * 7);
    const end = new Date(start.getTime());
    end.setUTCDate(end.getUTCDate() + 6);
    // M/D 在中英文下是同一种写法，不按语言分支（修订轮 1：原来的两支是死代码）。
    const label = (date: Date) => `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
    out.push({ no: index + 1, range: `${label(start)} – ${label(end)}` });
  }
  return out;
}

/**
 * 设计 contacts 屏 = 旧的策略页 contacts 视图（「审阅修订」3；R25 已删除）。
 * 解析口径放在这个**不含 React**的模块里：`strategy/page.tsx` 是服务端组件，
 * 从 `"use client"` 模块里调用普通函数会抛
 * 「Attempted to call … from the server but … is on the client」。
 */
type IOrbitStrategyView = "strategy" | "contacts";

function iorbitStrategyView(
  value: string | readonly string[] | undefined,
): IOrbitStrategyView {
  const first = Array.isArray(value) ? value[0] : (value as string | undefined);
  return first === "contacts" ? "contacts" : "strategy";
}

export type { IOrbitCalendarMark, IOrbitNextEvent, IOrbitStrategyView };

export {
  iorbitCalendarCells,
  iorbitCalendarDayLabel,
  iorbitCalendarMarks,
  iorbitDayKey,
  iorbitEventChipDate,
  iorbitHistoryDateLabel,
  iorbitLedgerProgress,
  iorbitMonthRecommendations,
  iorbitNextEvent,
  iorbitPlanWeeks,
  iorbitRegisteredEvents,
  iorbitRelativeDayLabel,
  iorbitSelectedDayLabel,
  iorbitStrategyView,
};
