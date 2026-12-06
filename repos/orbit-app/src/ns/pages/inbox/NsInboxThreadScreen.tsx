// 受信箱 · 対話（NS 整页，inbox-iorbit-mobile 画板 2）：接原来的数据——旧 RelationshipInboxThreadScreen / ThreadDetail / ReplyComposer 的读写原样搬来：
//   会话与历史 = 本机镜像（useLocalRelationshipThread，旧页同）或网络（每 15 秒）；打开即标记已读（离线时不标）；
//   回复 = 真发（contact-reach U1，同一请求 ID 重试不重发）；离线或前面还有排队的 → 进本机发件箱（Sprint 0135）；
//   下書き = 服务器上的自己草稿（Sprint 0104 / 0122：读一次、保存回执核对）；iOrbit「この版を使う」回来时填进回复框（QA-C4）；
//   铃铛 = 这条会话的通知开关（/api/inbox/delivery/preferences muteConversation）。
// 画板里的 对方会社 · 役職 / 人物ページ 来自自己人脈里的那张卡（本机镜像）；要点标签 / 求めていること / 出会い 没有接口 → 不画（同 Web）。
import { randomUUID } from "expo-crypto";
import { type Href, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { buildRelationshipMessageDeliveryRequest, decodeRelationshipReplyDraft, relationshipDeliveryReceiptMatches } from "../../../api/contact-communication";
import type { InboxDeliveryPreferencesDTO } from "../../../api/contract/notification-delivery-policy";
import { relationshipCommunicationConversationPath, relationshipCommunicationReadPath, relationshipReplyDraftPath } from "../../../api/endpoints";
import { emitMessageStateInvalidation, MESSAGE_STATE_FOREGROUND_REFRESH_MS, relationshipReadReceiptMatches, subscribeMessageStateInvalidation } from "../../../api/message-state";
import { inboxDeliveryPreferencesSchema } from "../../../api/schema/notification-delivery-policy";
import { copyMessageText } from "../../../components/RelationshipOutboxViews";
import { UiPressable } from "../../../components/ui/Pressable";
import { useNsToastSurface } from "../global-states/toast-surface";
import { useLocalRelationshipThread } from "../../../hooks/useLocalRelationshipMessages";
import { useRelationshipMessageOutbox, type RelationshipMessageOutbox } from "../../../hooks/useRelationshipMessageOutbox";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { takeReplyPolish } from "../../../data/reply-polish-handoff";
import { firstParam, localResourceState, useInboxIdentity, useInboxRequests, useInboxResource, type ClientGet, type ClientPost, type ClientPut } from "../../../screens/inbox/inbox-requests";
import { conversationOutboxMessages } from "../../../view-models/relationship-outbox";
import { localConversationSummaryPage, localRelationshipMessagePage } from "../../../view-models/relationship-local";
import { decodeConversationSummaryPage, decodeRelationshipMessagePage } from "../../../view-models/relationship-pages";
import { NsText } from "../../NsText";
import { usePullRefresh } from "../../pull-refresh";
import { NsToast } from "../../task-components";
import { useNsTheme } from "../../theme";
import { NsNotificationThreadSheet } from "./NsNotificationViews";
import { NsAppointmentCard } from "./NsAppointmentCard";
import { useNsConversationContacts } from "./NsInboxScreen";
import { NsInboxThreadView, type NsThreadDay } from "./NsInboxThreadView";
import { NsOfflineLine, NsReplyBar } from "../../inbox-components";
import { NsOfflineStateBar } from "../global-states/NsStatusBar";
import { useGlobalStatesCopy } from "../global-states/copy";
import { nsBubbleTime, nsDayKey, nsDayLabel, nsInitial } from "./ns-inbox-model";

export function NsInboxThreadScreen() {
  const params = useLocalSearchParams<{ id?: string | string[]; appointmentId?: string | string[] }>();
  const conversationId = firstParam(params.id);
  const appointmentId = firstParam(params.appointmentId);
  const { actorId, ready, scopeKey } = useInboxIdentity(conversationId);
  const router = useRouter();
  const { t } = useOrbitLocale();
  const back = () => (router.canGoBack() ? router.back() : router.replace("/inbox?tab=messages" as Href));
  if (!ready || !conversationId) {
    return <NsInboxThreadView backLabel={t("inbox.ns.back")} onBack={back} who={null} bell={null} tags={[]} facts={[]} profile={null} days={[]}
      before={!conversationId ? <Line text={t("inbox.missingConversation")} /> : null}
      reply={null} />;
  }
  return <ScopedNsThread key={scopeKey} actorId={actorId} conversationId={conversationId} scopeKey={scopeKey} appointmentId={appointmentId} onBack={back} />;
}

function Line({ text, alert = false }: { text: string; alert?: boolean }) {
  const { c } = useNsTheme();
  return <NsText accessibilityRole={alert ? "alert" : undefined} maxFontSizeMultiplier={1} style={{ color: c.ink2, fontSize: 12, lineHeight: 18, textAlign: "center" }}>{text}</NsText>;
}

/** 这条会话的通知开关（旧 NotificationDeliverySettings 的 mute 一行，搬成顶栏铃铛）。 */
function useConversationMute(actorId: string, conversationId: string, clientGet: ClientGet, clientPost: ClientPost, isCurrent: () => boolean, enabled: boolean) {
  const [prefs, setPrefs] = useState<InboxDeliveryPreferencesDTO | null>(null);
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const read = useCallback((raw: unknown) => { const p = inboxDeliveryPreferencesSchema.safeParse(raw); return p.success && p.data.actorId === actorId ? p.data : null; }, [actorId]);
  useEffect(() => {
    // 离线（本机副本）不读——同旧页：通知开关只在联网时画。
    if (!enabled) return;
    const abort = new AbortController();
    void clientGet("/api/inbox/delivery/preferences", { signal: abort.signal }).then((r) => { if (!abort.signal.aborted && isCurrent()) setPrefs(r.success ? read(r.data) : null); }).catch(() => {});
    return () => abort.abort();
  }, [clientGet, isCurrent, read, attempt, enabled]);
  const muted = prefs ? prefs.mutedConversationIds.includes(conversationId) : false;
  const toggle = async () => {
    if (!prefs || lock.current || !isCurrent()) return;
    lock.current = true;
    setBusy(true);
    try {
      const r = await clientPost("/api/inbox/delivery/preferences", { muteConversation: { conversationId, muted: !muted }, expectedRevision: prefs.revision });
      const next = r.success ? read(r.data) : null;
      if (next && isCurrent()) setPrefs(next); else setAttempt((v) => v + 1);
    } catch { setAttempt((v) => v + 1); } finally { lock.current = false; if (isCurrent()) setBusy(false); }
  };
  return { ready: enabled && Boolean(prefs), muted, toggle, busy };
}

function ScopedNsThread({ actorId, conversationId, scopeKey, appointmentId, onBack }: { actorId: string; conversationId: string; scopeKey: string; appointmentId: string; onBack: () => void }) {
  const { t, language } = useOrbitLocale();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { clientGet, clientPost, clientPut, isCurrent } = useInboxRequests(scopeKey);
  const [historyCursor, setHistoryCursor] = useState<string | null>(null);
  const localThread = useLocalRelationshipThread(conversationId, historyCursor);
  const fromDevice = localThread.available && localThread.freshness.readable;
  const offline = fromDevice && localThread.freshness.offline;
  const localConversation = fromDevice ? localThread.conversations.find((row) => row.conversationId === conversationId) ?? null : null;
  const localAsOf = localThread.freshness.lastSyncedAt ?? new Date(0).toISOString();
  const localSummaryPage = useMemo(() => (localConversation ? localConversationSummaryPage([localConversation], actorId, localAsOf) : null), [localConversation, actorId, localAsOf]);
  const localMessagePage = useMemo(() => (localConversation ? localRelationshipMessagePage([localConversation], localThread.messages, actorId, conversationId, { cursor: historyCursor, asOf: localAsOf }) : null),
    [localConversation, localThread.messages, actorId, conversationId, historyCursor, localAsOf]);
  const localGone = fromDevice && !localConversation && !localThread.freshness.refreshing;
  const outbox = useRelationshipMessageOutbox(localThread);
  const queuedHere = useMemo(() => conversationOutboxMessages(outbox.messages, conversationId), [outbox.messages, conversationId]);
  const networkSummaryState = useInboxResource(`/api/relationship-communication/conversation-summaries?conversationId=${encodeURIComponent(conversationId)}&limit=1`, () => false,
    clientGet, isCurrent, { isValid: (data) => {
      const page = decodeConversationSummaryPage(data, actorId);
      return !!page && page.items.length === 1 && page.items[0]?.conversationId === conversationId;
    }, refreshIntervalMs: MESSAGE_STATE_FOREGROUND_REFRESH_MS, enabled: !localThread.available });
  const summaryState = localThread.available ? localResourceState(localThread, localSummaryPage, false, t("inbox.requestFailed")) : networkSummaryState;
  const networkMessageState = useInboxResource(
    `${relationshipCommunicationConversationPath(conversationId)}/messages?limit=30&direction=older${historyCursor ? `&cursor=${encodeURIComponent(historyCursor)}` : ""}`,
    (data) => decodeRelationshipMessagePage(data, actorId, conversationId)?.items.length === 0,
    clientGet, isCurrent, { isValid: (data) => decodeRelationshipMessagePage(data, actorId, conversationId)?.direction === "older", refreshIntervalMs: MESSAGE_STATE_FOREGROUND_REFRESH_MS, enabled: !localThread.available },
  );
  const messageState = localThread.available ? localResourceState(localThread, localMessagePage, !localMessagePage?.items.length, t("inbox.requestFailed")) : networkMessageState;
  const localThreadRefresh = localThread.refresh;
  useEffect(() => {
    if (!localThread.available || !isCurrent()) return;
    const timer = setInterval(() => { void localThreadRefresh(); }, MESSAGE_STATE_FOREGROUND_REFRESH_MS);
    return () => clearInterval(timer);
  }, [localThread.available, localThreadRefresh, isCurrent]);
  const refresh = useCallback(() => { setHistoryCursor(null); if (localThread.available) void localThreadRefresh(); else { summaryState.refresh(); messageState.refresh(); } },
    [localThread.available, localThreadRefresh, summaryState.refresh, messageState.refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  const pull = usePullRefresh(Boolean(summaryState.refreshing || messageState.refreshing), refresh);
  const summary = decodeConversationSummaryPage(summaryState.kind === "success" ? summaryState.data : null, actorId)?.items[0];
  const failing = summaryState.kind === "failure" || summaryState.kind === "offline" ? summaryState : messageState.kind === "failure" || messageState.kind === "offline" ? messageState : null;
  const stateData = messageState.kind === "success" || messageState.kind === "empty" ? messageState.data : null;
  const page = decodeRelationshipMessagePage(stateData, actorId, conversationId);
  const valid = Boolean(page && summary && page.conversation.qualificationVersion === summary.qualificationVersion);
  useEffect(() => subscribeMessageStateInvalidation(refresh), [refresh]);

  // 打开即已读（离线时会话在服务器和本机都保持未读，下次联网打开再标）。
  const readAttempt = useRef<{ data: unknown; key: string } | null>(null);
  const [readError, setReadError] = useState("");
  useEffect(() => {
    if (!stateData || !valid || !isCurrent()) return;
    const last = page?.items.at(-1);
    const target = !historyCursor && summary && summary.unreadCount > 0 && last ? { conversationId, lastReadMessageId: last.messageId } : null;
    if (!target) { setReadError(""); return; }
    if (offline) { setReadError(`${t("inbox.markRead")} · ${t("sync.needsNetwork")}`); return; }
    const key = `${target.conversationId}\u001f${target.lastReadMessageId}`;
    const previous = readAttempt.current;
    if (previous && previous.data === stateData && previous.key === key) return;
    readAttempt.current = { data: stateData, key };
    setReadError("");
    void clientPost(relationshipCommunicationReadPath(target.conversationId), { lastReadMessageId: target.lastReadMessageId }).then((result) => {
      if (!isCurrent() || readAttempt.current?.data !== stateData) return;
      if (!result.success || result.status === undefined || result.status < 200 || result.status >= 300 || !relationshipReadReceiptMatches(result.data, target)) { setReadError(t("inbox.readUnconfirmed")); return; }
      setReadError(""); emitMessageStateInvalidation();
    }).catch(() => { if (isCurrent() && readAttempt.current?.data === stateData) setReadError(t("inbox.readUnconfirmed")); });
  }, [actorId, clientPost, isCurrent, stateData, valid, historyCursor, summary?.unreadCount, offline]); // eslint-disable-line react-hooks/exhaustive-deps

  // 对方（自己人脈里的卡）
  const contacts = useNsConversationContacts();
  const contactId = page?.conversation.contactId ?? summary?.contactId ?? "";
  const known = contactId ? contacts(contactId) : undefined;
  const remote = page ? page.conversation.participantAccountIds.find((id) => id !== actorId) : undefined;
  const name = known?.name || (page && remote ? page.conversation.participantDisplayNames[remote] ?? "" : "");
  const [muteOpen, setMuteOpen] = useState(false);
  const mute = useConversationMute(actorId, conversationId, clientGet, clientPost, isCurrent, !offline);

  // 回复（ReplyComposer 的读写原样）
  const delivery = valid && page ? { actorId, qualificationVersion: page.conversation.qualificationVersion } : undefined;
  const retainedDelivery = useRef<{ actorId: string; qualificationVersion: string } | null>(null);
  if (delivery && (retainedDelivery.current?.qualificationVersion !== delivery.qualificationVersion || retainedDelivery.current.actorId !== delivery.actorId)) retainedDelivery.current = delivery;
  const queueReply = delivery && fromDevice && outbox.enabled && (offline || queuedHere.length > 0) ? outbox : undefined;

  // 消息按天分组；带日程提案的消息后面跟一张 .apt 卡；通知指向的那张（?appointmentId）没在已读的消息里时画在最上面。
  const days: NsThreadDay[] = [];
  if (valid && page) {
    for (const m of page.items) {
      const key = nsDayKey(m.sentAt);
      let day = days[days.length - 1];
      if (!day || day.key !== key) { day = { key, label: nsDayLabel(m.sentAt, t), items: [] }; days.push(day); }
      const me = m.senderAccountId === actorId;
      (day.items as NsThreadDay["items"][number][]).push({ id: m.messageId, me, text: m.body, time: nsBubbleTime(m.sentAt),
        label: `${me ? t("inbox.me") : name}, ${nsBubbleTime(m.sentAt)}: ${m.body}`,
        ...(m.appointmentId ? { after: <NsAppointmentCard appointmentId={m.appointmentId} offline={offline} /> } : {}) });
    }
  }
  const pinned = valid && appointmentId && !page?.items.some((m) => m.appointmentId === appointmentId) ? appointmentId : "";
  const queued = historyCursor ? [] : queuedHere;
  const placeholder = name ? t("inbox.ns.replyTo", { name }) : t("inbox.messagePlaceholder");
  return (
    <>
    <NsInboxThreadView
      backLabel={t("inbox.ns.back")} onBack={onBack}
      who={name ? { initial: nsInitial(name), seed: contactId || conversationId, name, sub: known?.sub || null } : null}
      bell={valid && !offline && mute.ready ? { label: t(mute.muted ? "inbox.ns.bellOff" : "inbox.ns.bellOn"), muted: mute.muted, onPress: () => setMuteOpen(true) } : null}
      tags={[]} facts={[]} profile={known && contactId ? { label: t("inbox.ns.profile"), onPress: () => router.push(`/contacts/${encodeURIComponent(contactId)}` as Href) } : null}
      refreshControl={<RefreshControl onRefresh={pull.onRefresh} refreshing={pull.refreshing} />}
      before={<>
        {pinned ? <NsAppointmentCard appointmentId={pinned} offline={offline} /> : null}
        {localGone ? <Line alert text={t("inbox.conversationGone")} /> : null}
        {failing ? <Line alert text={failing.kind === "failure" || failing.kind === "offline" ? failing.error.message : ""} /> : null}
        {page && summary && !valid ? <Line alert text={t("inbox.invalidMessageState")} /> : null}
        {readError ? <Line alert text={readError} /> : null}
        {/* 离线：本机副本「截至 …」的说明（旧页同一组件；设计稿没画离线态）。 */}
        {offline && !retainedDelivery.current ? <NsOfflineLine lastSyncedAt={localThread.freshness.lastSyncedAt} queued={outbox.enabled} t={t as never} language={language} /> : null}
        {historyCursor ? <DayLink label={t("inbox.ns.latest")} onPress={refresh} /> : valid && page?.nextCursor ? <DayLink label={t("inbox.ns.earlier")} onPress={() => setHistoryCursor(page.nextCursor)} /> : null}
      </>}
      days={days}
      after={<>
        {queued.map((m) => (
          <QueuedBubble key={m.mutationId} text={m.body} status={m.status} me={t("inbox.me")} pendingLabel={t("inbox.messagePending")} unsentLabel={t("inbox.messageUnsent")}
            retryLabel={t("common.retry")} copyLabel={t("inbox.copyMessage")} discardLabel={t("inbox.discardUnsent")}
            onRetry={() => { void outbox.retry(m.mutationId).catch(() => undefined); }} onCopy={() => copyMessageText(m.body)} onDiscard={() => { void outbox.discard([m.mutationId]).catch(() => undefined); }} />
        ))}
        {valid && messageState.kind === "empty" && !queued.length ? <Line text={t("inbox.emptyMessagesBody")} /> : null}
      </>}
      // 读不准的会话（空正文 / 资格版本对不上）不给回复框（fail closed，同旧页）。
      reply={null}
      // 读过一次就留着回复条（同旧页 retainedDetail）：回前台重读、刷新、一时读不到时，没发出的字不丢；读到对不上的内容时藏起来、不可发。
      actbar={retainedDelivery.current ? <View style={valid ? null : { display: "none" }}><ThreadReply key={conversationId} conversationId={conversationId} clientGet={clientGet} clientPost={clientPost} clientPut={clientPut} isCurrent={isCurrent}
        delivery={retainedDelivery.current} offline={offline} queueReply={valid ? queueReply : undefined} placeholder={placeholder} toastBottom={insets.bottom + 150}
        status={<NsOfflineStateBar offline={offline} pending={queuedHere.filter(message => message.status === "pending").length}
          syncBlocked={queuedHere.some(message => message.status === "failed")} />} /></View> : null}
    />
    <NsNotificationThreadSheet visible={muteOpen && valid && !offline && mute.ready} onClose={() => setMuteOpen(false)} who={name ? { initial: nsInitial(name), seed: contactId || conversationId, name, sub: known?.sub || null } : null} muted={mute.muted} busy={mute.busy} onToggle={() => void mute.toggle()} />
    </>
  );
}

function DayLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useNsTheme();
  return (
    <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={{ alignSelf: "center" }}>
      <NsText maxFontSizeMultiplier={1} style={{ color: c.ink2, fontSize: 12, lineHeight: 15 }}>{label}</NsText>
    </UiPressable>
  );
}

/** 发件箱里排队 / 没发出去的一条：自己的气泡 + 下一行状态（送信待ち，或 未送信 · 再試行 · コピー · 破棄）。 */
function QueuedBubble({ text, status, me, pendingLabel, unsentLabel, retryLabel, copyLabel, discardLabel, onRetry, onCopy, onDiscard }: {
  text: string; status: "pending" | "failed"; me: string; pendingLabel: string; unsentLabel: string; retryLabel: string; copyLabel: string; discardLabel: string;
  onRetry: () => void; onCopy: () => void; onDiscard: () => void;
}) {
  const { c } = useNsTheme();
  const small = { color: c.ink2, fontSize: 12, lineHeight: 18 } as const;
  const link = (label: string, onPress: () => void) => <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}><NsText maxFontSizeMultiplier={1} style={[small, { color: c.ink, fontWeight: "600" }]}>{label}</NsText></UiPressable>;
  return (
    <View accessibilityLabel={`${me} · ${status === "pending" ? pendingLabel : unsentLabel}`} style={{ alignSelf: "flex-end", maxWidth: "82%", marginBottom: 8, opacity: status === "pending" ? 0.7 : 1 }}>
      <View style={{ paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.accSoft }}><NsText selectable maxFontSizeMultiplier={1} style={{ color: c.ink, fontSize: 14, lineHeight: 22 }}>{text}</NsText></View>
      <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8, marginTop: 3 }}>
        <NsText maxFontSizeMultiplier={1} style={small}>{status === "pending" ? pendingLabel : unsentLabel}</NsText>
        {status === "failed" ? <>{link(retryLabel, onRetry)}{link(copyLabel, onCopy)}{link(discardLabel, onDiscard)}</> : null}
      </View>
    </View>
  );
}

/** 旧 ReplyComposer 的状态机（真发 / 进发件箱 / 服务器草稿 / iOrbit 选版回填），去掉旧界面。 */
/** 底部回复条（旧 ReplyComposer 的状态机：真发 / 进发件箱 / 服务器草稿 / iOrbit 选版回填）+ 保存 / 发送结果的 Toast。 */
function ThreadReply({ conversationId, clientGet, clientPost, clientPut, isCurrent, delivery, offline, queueReply, placeholder, toastBottom, status }: {
  conversationId: string; clientGet: ClientGet; clientPost: ClientPost; clientPut: ClientPut; isCurrent: () => boolean;
  delivery: { actorId: string; qualificationVersion: string }; offline: boolean; queueReply: RelationshipMessageOutbox | undefined; placeholder: string; toastBottom: number;
  status?: React.ReactNode;
}) {
  const { t } = useOrbitLocale();
  const [body, setBodyState] = useState("");
  const draftEdited = useRef(false);
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [draftSaveInFlight, setDraftSaveInFlight] = useState(false);
  const draftSaveRequest = useRef<object | null>(null);
  const currentBody = useRef(body);
  currentBody.current = body;
  const attempt = useRef<{ body: string; requestId: string; qualificationVersion: string } | null>(null);
  const sendRequest = useRef<object | null>(null);
  const knownDraftUpdatedAt = useRef<string | null>(null);
  useEffect(() => { sendRequest.current = null; setSending(false); }, [isCurrent]);
  useEffect(() => { draftSaveRequest.current = null; setDraftSaveInFlight(false); setDraftStatus((s) => (s === "saving" ? "idle" : s)); }, [isCurrent]);
  const setBody = (value: string) => { draftEdited.current = true; setDraftStatus("idle"); setBodyState(value); };

  async function queueOfflineReply() {
    if (!queueReply || !isCurrent() || sendRequest.current || attempt.current || !body.trim()) return;
    const request = {}; sendRequest.current = request; setSending(true); setSendFailed(false);
    try {
      await queueReply.enqueue({ conversationId, body: body.trim(), qualificationVersion: delivery.qualificationVersion, retireDraftThrough: knownDraftUpdatedAt.current });
      if (!isCurrent() || sendRequest.current !== request) return;
      draftEdited.current = true; setBodyState(""); setDraftStatus("idle");
    } catch { if (isCurrent() && sendRequest.current === request) setSendFailed(true); } finally { if (sendRequest.current === request) { sendRequest.current = null; setSending(false); } }
  }
  async function send() {
    if (queueReply && !attempt.current) { await queueOfflineReply(); return; }
    if (!delivery || offline || !isCurrent() || sendRequest.current || (!body.trim() && !attempt.current)) return;
    // 同一段文字重试沿用同一请求 ID，服务器回第一次的投递，不会发第二条。
    const currentAttempt = attempt.current ?? { body: body.trim(), requestId: randomUUID(), qualificationVersion: delivery.qualificationVersion };
    const built = buildRelationshipMessageDeliveryRequest({ ...currentAttempt, conversationId });
    if (!built.success) { setSendFailed(true); return; }
    attempt.current = currentAttempt;
    const request = {}; sendRequest.current = request; setSending(true); setSendFailed(false);
    try {
      const result = await clientPost(built.request.endpoint, { ...built.request.body, requestId: currentAttempt.requestId });
      if (!isCurrent() || sendRequest.current !== request) return;
      if (!result.success || result.status < 200 || result.status >= 300 || !relationshipDeliveryReceiptMatches(result.data, { ...currentAttempt, conversationId, senderAccountId: delivery.actorId })) { setSendFailed(true); return; }
      attempt.current = null; draftEdited.current = true; setBodyState(""); setDraftStatus("idle"); emitMessageStateInvalidation();
    } catch { if (isCurrent() && sendRequest.current === request) setSendFailed(true); } finally { if (sendRequest.current === request) { sendRequest.current = null; setSending(false); } }
  }
  useEffect(() => {
    if (!delivery || offline || !isCurrent()) return;
    let current = true;
    void clientGet(relationshipReplyDraftPath(conversationId)).then((result) => {
      if (!current || !isCurrent() || draftEdited.current || !result.success) return;
      const draft = decodeRelationshipReplyDraft(result.data, conversationId);
      if (draft) knownDraftUpdatedAt.current = draft.updatedAt;
      if (draft?.body) setBodyState(draft.body);
    }).catch(() => {});
    return () => { current = false; };
  }, [delivery?.actorId, conversationId, isCurrent, offline]); // eslint-disable-line react-hooks/exhaustive-deps
  async function saveDraft() {
    if (!delivery || offline || !isCurrent() || draftSaveRequest.current) return;
    const saving = body;
    const request = {};
    draftSaveRequest.current = request; setDraftSaveInFlight(true); setDraftStatus("saving");
    let outcome: "saved" | "failed" = "failed";
    try {
      const result = await clientPut(relationshipReplyDraftPath(conversationId), { body: saving });
      const saved = result.success ? decodeRelationshipReplyDraft(result.data, conversationId) : null;
      outcome = saved && saved.body === saving ? "saved" : "failed";
      if (saved && outcome === "saved") knownDraftUpdatedAt.current = saved.updatedAt;
    } catch { outcome = "failed"; }
    if (draftSaveRequest.current !== request || !isCurrent()) return;
    draftSaveRequest.current = null; setDraftSaveInFlight(false);
    if (currentBody.current !== saving) return;
    setDraftStatus(outcome);
  }
  // QA-C4：iOrbit 里「この版を使う」选的版本，回到这里时放进回复框。
  const focused = useIsFocused();
  useNsToastSurface(focused, toastBottom);
  useEffect(() => {
    if (!focused) return;
    const chosen = takeReplyPolish(conversationId);
    if (!chosen) return;
    draftEdited.current = true; setDraftStatus("idle"); setBodyState(chosen);
  }, [focused, conversationId]);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((text: string) => { if (toastTimer.current) clearTimeout(toastTimer.current); setToast(text); toastTimer.current = setTimeout(() => setToast(null), 5000); }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);
  useEffect(() => { if (draftStatus === "saved") showToast(t("inbox.ns.draftSaved")); else if (draftStatus === "failed") showToast(t("inbox.ns.draftFailed")); }, [draftStatus, showToast, t]);
  useEffect(() => {
    const failText = t(offline ? "inbox.ns.offlineSend" : "inbox.ns.sendFailed");
    if (sendFailed) showToast(failText);
    // 重试发出去了：失败的提示随之收起。
    else setToast((current) => (current === failText ? null : current));
  }, [sendFailed, offline, showToast, t]);
  const busy = sending || Boolean(attempt.current);
  const globalCopy = useGlobalStatesCopy();
  return (
    <>
      <NsReplyBar inline value={body} onChangeText={setBody} placeholder={placeholder} editable={!busy}
        status={status} note={offline && !queueReply && body.trim() ? globalCopy["globalStatesNs.offlineMessage"] : null}
        saveLabel={offline ? `${t("inbox.ns.saveDraft")} · ${t("sync.needsNetwork")}` : t(draftSaveInFlight ? "inbox.ns.saving" : "inbox.ns.saveDraft")} onSave={() => void saveDraft()}
        saveDisabled={offline || busy || draftSaveInFlight}
        sendLabel={t(sending ? "inbox.ns.sending" : sendFailed && !offline ? "inbox.ns.retrySend" : "inbox.ns.send")} onSend={() => void send()}
        sendDisabled={(offline && !queueReply) || sending || (!body.trim() && !attempt.current)} />
      {toast ? <NsToast testID="ns-thread-toast" text={toast} bottom={toastBottom} /> : null}
    </>
  );
}
