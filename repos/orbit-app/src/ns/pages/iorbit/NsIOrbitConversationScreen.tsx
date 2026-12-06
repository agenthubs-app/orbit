// NS board 7: shared conversation controller, native NS reading surface.
import type { IconSize } from "../../../components/ui/Icon";
import { BlurView } from "expo-blur";
import { NsText as Text, useNsFontsReady } from "../../NsText";
import { NsAnswerCard, NsQuestionBubble, NsAnswer } from "../../iorbit-components";
import { NsIOrbitFsHeader, nsIofDockBottom, useNsIofKeyboard } from "../../iorbit-fullscreen";
import { createNsStyles } from "../../theme";
import { usePullRefresh } from "../../pull-refresh";
import { nsSize, type NsPalette } from "../../tokens";
import { colors as legacyLightColors, darkColors as legacyDarkColors } from "../../../design/tokens";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { AiScreen } from "../../../screens/ai/AiScreen";
import { useNsChatUsage } from "./ns-iorbit-usage";
import { closeIOrbitLayer, rememberIOrbitResume } from "./iorbit-layer";
import { fsFill, iorbitFsCopy } from "./iorbit-fs-copy";
import { useNsToastSurface } from "../global-states/toast-surface";

import { Fragment, useEffect, useRef, useState } from "react";
import { Keyboard, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEmailNoticeSpace } from "../../../email-verification/EmailNotice";

import { Button as UiButton, Card as UiCard, Icon as UiIcon, UiText } from "../../../components/ui";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";

import { AiEntityDraftCard } from "../../../screens/ai/cards/AiEntityDraftCard";
import { aiEntityDraftCardView, type AiEntityDraft } from "../../../view-models/ai-entity-draft";

import { layout, radius, spacing, typography } from "../../../design/tokens";
import { createControlStyles } from "../../../design/controls";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { iorbitR21Copy } from "../../../i18n/iorbitR21";

import type { AiSessionReferenceContract } from "../../../api/contract/ai-sessions";

import { atPickerQuery, referenceKey, useGoneReferences } from "../../../screens/ai/ContactMentionPicker";
import { ContactReferenceChip, MarkedDraft, ReferenceChip } from "../../../screens/ai/ContactReferenceChip";
import { bindingHolds, sameNamedKeys, type ReferenceBinding } from "../../../api/compute/agent-references";
import type { AgentReferenceCandidateContract } from "../../../api/contract/agent-v1";
import { AiEntityCardList } from "../../../screens/ai/cards/AiEntityCard";

import { conversationRecordKindLabel, conversationRecordLinks, conversationTaskDetailHref, markdownBlocksFor, type ChatMessageView, type ConversationThreadView, type MarkdownBlockView, type MarkdownInlineView, type TaskInteractionView } from "../../../view-models/conversations";

import { chooseReplyPolish, replyPolishTarget } from "../../../data/reply-polish-handoff";

import { useAiConversationController, type EarlierMessagesView } from "../../../screens/ai/AiConversationScreen";
import { NsIOrbitGeneration, NsIOrbitEvidence } from "./NsIOrbitAnswerStates";
import { NsIOrbitPrefillIntroduction } from "./NsIOrbitStateFrame";
import { NsIOrbitReferencePicker } from "./NsIOrbitReferencePicker";
import { renderNsAgentProgress } from "./NsIOrbitAgentProgress";
import { renderNsAgentEvidence } from "./NsIOrbitAgentEvidence";
import { iorbitStatesCopy } from "./iorbit-states-copy";
export type { AiConversationJournal } from "../../../screens/ai/AiConversationScreen";

const RECORD_KIND_ICONS = {
  人脉: "user",
  待办: "task",
  行动: "sparkle",
  活动: "calendar",
  日历活动: "calendar"
} as const satisfies Record<ReturnType<typeof conversationRecordLinks>[number]["kind"], string>;

export function NsIOrbitConversationScreen(props: NonNullable<Parameters<typeof useAiConversationController>[0]> = {}) {
  const controller = useAiConversationController({ ...props, renderAgentEvidence: renderNsAgentEvidence, renderAgentProgress: renderNsAgentProgress });
  const searchQuery = props.sessionOrigin?.template?.id === "search.ask_iorbit" ? props.initialDraft : undefined;
  return controller.thread ? <ConversationThread {...controller.thread} searchQuery={searchQuery} /> : controller.fallback;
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
  searchQuery,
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
  searchQuery?: string | undefined;
  /** AG07: a protocol-3 turn, shown from its result document instead of the message bubble. */
  v1Turn?: ((messageId: string) => React.ReactNode | null) | undefined;
}) {
  const locale = useOrbitLocale();
  const { colors, styles } = useStyles();
  const [routesOpen, setRoutesOpen] = useState(false);
  // Opening from @ replaces the typed query with the chosen references.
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
  // 12-05 用户（对标 Claude / ChatGPT App）：输入条静止在安全区底 + 8，键盘弹出贴键盘顶 + 8，跟着键盘一起动；列表底部留白同步变。
  const keyboard = useNsIofKeyboard();
  const dockBottom = nsIofDockBottom(safeInsets.bottom, keyboard);
  useNsToastSurface(Boolean(scopeKey), dockBottom + 44 + 8 + composerExtra);
  const historyScroll = useRef<ScrollView>(null);
  const noticeSpace = useEmailNoticeSpace();
  const followNewMessages = useRef(false);
  // 键盘弹出时，原本在看最后一条的人继续看到最后一条（不被输入条 / 键盘挡住）。
  useEffect(() => {
    if (keyboard > 0 && followNewMessages.current) requestAnimationFrame(() => historyScroll.current?.scrollToEnd({ animated: true }));
  }, [keyboard]);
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
  const fs = iorbitFsCopy[locale.language];
  const auth = useOrbitAuthSession();
  const { s: ns, c: nc } = useNsConversationStyles();
  const fontsReady = useNsFontsReady();
  // 12-05 全屏临时界面（画板 23 / 24）：顶栏 = 会話の履歴（左抽屉）· 会话名 · 额度圈 · ×；没有壳层行和底栏。
  const routeId = useLocalSearchParams<{ id?: string }>().id;
  const sessionId = typeof routeId === "string" ? routeId : null;
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyMounted, setHistoryMounted] = useState(false);
  const usage = useNsChatUsage(JSON.stringify([auth.actorId, baseUrl, scopeKey ?? ""]), String(thread.messages.length));
  // 生成中或有未发文字时关掉 → 下次打开回到这里（每次打开 = 新会话的例外）。
  useEffect(() => { rememberIOrbitResume({ session: sessionId, generating: sending, draft: draftMessage }); }, [sessionId, sending, draftMessage]);
  const messageGroups: ChatMessageView[][] = [];
  for (const message of thread.messages) {
    if (message.role === "user" || !messageGroups.length) messageGroups.push([message]);
    else messageGroups[messageGroups.length - 1]!.push(message);
  }
  const pull = usePullRefresh(refreshing, onRefresh);
  if (!fontsReady) return <View testID="ns-iorbit-chat" style={ns.root} />;
  return (
    <View testID="ns-iorbit-chat" style={ns.root}>
      <View style={{ paddingTop: safeInsets.top }}>
        <NsIOrbitFsHeader title={thread.title || fs.newChat} historyLabel={fs.history} onHistory={() => { Keyboard.dismiss(); setHistoryMounted(true); setHistoryOpen(true); }}
          closeLabel={fs.close} onClose={() => { Keyboard.dismiss(); closeIOrbitLayer(router); }}
          ring={usage ? { left: Math.max(0, usage.limit - usage.used), total: usage.limit, label: fsFill(fs.leftMonth, { n: Math.max(0, usage.limit - usage.used) }), onPress: () => onOpenHref("/settings/plan") } : null} />
      </View>
      <ScrollView ref={historyScroll} testID="conversation-history" style={ns.fill} contentContainerStyle={[ns.content, { paddingTop: nsSize.gap, paddingBottom: 96 + Math.max(0, dockBottom - 24) + composerExtra }]}
        keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled" scrollEventThrottle={100}
        refreshControl={<RefreshControl onRefresh={pull.onRefresh} refreshing={pull.refreshing} tintColor={colors.accentText} />}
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
        {searchQuery ? <Text style={ns.notice}>{iorbitStatesCopy[locale.language]["iorbitStatesNs.searchOrigin"].replace("{q}", () => searchQuery)}</Text> : null}
        {searchQuery && !thread.messages.length ? <NsIOrbitPrefillIntroduction name={auth.user?.name?.trim() || null} /> : null}
        {offline ? <Text accessibilityRole="alert" style={ns.notice}>{copy.offline} · {offlineAt && !Number.isNaN(new Date(offlineAt).getTime()) ? `${new Intl.DateTimeFormat(locale.language, { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(offlineAt))} ${copy.conversationAt}` : copy.savedConversation}</Text> : null}
        {earlier && (earlier.hasMore || earlier.status === "error") ? earlier.status === "loading"
          ? <UiText accessibilityLiveRegion="polite" style={styles.r21Muted}>{locale.t("aiConversation.loadingEarlier")}</UiText>
          : earlier.status === "error"
            ? <View style={styles.earlierFailure}><UiText accessibilityRole="alert" style={styles.r21Error}>{locale.t("aiConversation.loadEarlierFailed")}</UiText><UiButton label={locale.t("aiConversation.retryEarlier")} variant="ghost" onPress={requestEarlier} /></View>
            : <UiButton label={locale.t("aiConversation.loadEarlier")} variant="ghost" onPress={requestEarlier} />
          : earlier?.allLoaded ? <UiText style={styles.r21Muted}>{locale.t("aiConversation.allMessagesLoaded")}</UiText> : null}
        {messageGroups.map((group) => <NsAnswerCard key={group[0]!.id}>
          {group.map((message) => <Fragment key={message.id}>
            {message.role === "user"
              ? <View accessibilityLabel={locale.t("aiConversation.myMessage")}><NsQuestionBubble text={message.content} /><MessageBubble baseUrl={baseUrl} message={message} onOpenHref={onOpenHref} onlyLinks /></View>
              : <NsAnswer>{v1Turn?.(message.id) ?? <MessageBubble baseUrl={baseUrl} message={message} onOpenHref={onOpenHref} onUseVersion={useVersion} />}</NsAnswer>}
            {turnCards.get(message.id)?.length ? <AiEntityCardList onOpenHref={onOpenHref} views={turnCards.get(message.id)!} /> : null}
            {message === thread.messages[inlinePanelAnchorIndex] && thread.entityCards?.cards.length ? <AiEntityCardList onOpenHref={onOpenHref} views={thread.entityCards.cards} /> : null}
          </Fragment>)}
        </NsAnswerCard>)}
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
        {sending ? <NsIOrbitGeneration onStop={onStopResponse} /> : null}
        {saving ? <UiText accessibilityLiveRegion="polite" style={styles.r21Muted}>{locale.t("aiConversation.saving")}</UiText> : null}
        {saveNotice ? <UiText accessibilityRole="alert" style={styles.r21Error}>{saveNotice}</UiText> : null}
      </ScrollView>
      <View style={[ns.dock, { bottom: dockBottom }]}><View testID="conversation-composer" onLayout={(event) => { const extra = Math.max(0, Math.round(event.nativeEvent.layout.height - 44)); setComposerExtra((current) => (current === extra ? current : extra)); }} style={ns.composer}>
        {sendLabelSuffix ? <UiText style={styles.r21Muted}>{locale.t("aiConversation.sendMessage") + " · " + sendLabelSuffix}</UiText> : null}
        {pendingNoteChanges ? <UiText style={styles.r21Muted}>{locale.t("aiConversation.pendingChanges", { items: pendingNoteChanges })}</UiText> : null}
        {picker ? <NsIOrbitReferencePicker scopeKey={scopeKey} mode={picker.kind} query={pickerQuery} setQuery={setPlusQuery}
          offline={!referencesOnline} pickedKeys={new Set([...shownBindings.map(referenceKey), ...selectedReferences.map(referenceKey)])}
          onClose={() => { setPicker(null); setPlusQuery(""); }}
          onDone={(candidates) => {
            const from = picker.kind === "at" ? picker.start : picker.caret;
            const to = picker.kind === "at" ? Math.max(selection.current, from + 1) : from;
            selection.current = onPickReferences(candidates, from, to);
            setPicker(null);
            setPlusQuery("");
          }} /> : null}
        {selectedReferences.length || shownBindings.length ? <View style={styles.referenceRow}>
          {selectedReferences.map((reference) => <ContactReferenceChip key={reference.type + ":" + reference.id} id={reference.id} scopeKey={scopeKey} onRemove={() => onRemoveReference(reference)} style={styles.referenceChip} textStyle={styles.referenceChipText} />)}
          {shownBindings.map((binding) => <ReferenceChip key={`${referenceKey(binding)}@${binding.start}`} binding={binding} showHint={sameNamed.has(`${binding.type}:${binding.name}`)} onRemove={() => onRemoveBinding(binding)} />)}
        </View> : null}
        {shownBindings.some((binding) => binding.gone) ? <UiText style={styles.r21Muted}>{locale.t("aiMention.goneHint")}</UiText> : null}
        <View style={ns.composerLine}><Pressable accessibilityRole="button" accessibilityLabel={locale.t("aiMention.add")} hitSlop={6} style={({ pressed }) => [ns.cib, pressed && ns.pressed]} onPress={() => { if (picker) { setPicker(null); return; } setPlusQuery(""); setPicker({ caret: selection.current, kind: "plus" }); }} ><UiIcon name="plus" size={16} color={nc.ink2} /></Pressable><TextInput accessibilityLabel={locale.t("ai.message")} multiline onChangeText={typeDraft} onSelectionChange={(event) => { selection.current = event.nativeEvent.selection.start; }} placeholder={fs.placeholderMore} placeholderTextColor={nc.ink3} style={ns.input} {...(tintMarks ? {} : { value: draftMessage })}>{tintMarks ? <MarkedDraft text={draftMessage} bindings={shownBindings} /> : null}</TextInput><Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel={locale.t("aiConversation.sendMessage")} onPress={() => { followNewMessages.current = true; setPicker(null); onSend(); }} disabled={sending || writingBlocked || !draftMessage.trim()} accessibilityState={{ disabled: sending || writingBlocked || !draftMessage.trim() }} style={({ pressed }) => [ns.send, pressed && ns.pressed, (sending || writingBlocked || !draftMessage.trim()) && ns.disabled]}><UiIcon name="send" size={16} color={"#FFFFFF"} /></Pressable></View>
      </View>
      </View>
      {historyMounted ? <AiScreen {...(scopeKey ? { scopeKey } : {})} drawerHost={{ visible: historyOpen, onClose: () => setHistoryOpen(false), currentId: sessionId }} /> : null}
    </View>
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
          <UiIcon
            color={failed ? colors.coralText : completed ? colors.okText : colors.accentText}
            name={failed ? "alert" : completed ? "check" : "sparkle"}
            size={18 as IconSize}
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
          <Text style={styles.recordLinkText}>{locale.t("aiConversation.viewSourceNote")}</Text><UiIcon color={colors.accentText} name="right" size={18 as IconSize} />
        </Pressable>
      ) : null}
      {completed && conversationTaskDetailHref(interaction.taskId) ? (
        <Pressable accessibilityRole="button" accessibilityLabel={locale.t("aiConversation.openTaskNamed", { title: interaction.title })} onPress={() => onOpenHref(conversationTaskDetailHref(interaction.taskId)!)} style={styles.recordLink}>
          <Text style={styles.recordLinkText}>{locale.t("aiConversation.viewTask")}</Text><UiIcon color={colors.accentText} name="right" size={18 as IconSize} />
        </Pressable>
      ) : null}
    </View>
  );
}

function MessageBubble({ baseUrl, message, onOpenHref, onUseVersion, onlyLinks = false }: { baseUrl: string; message: ChatMessageView; onOpenHref: (href: string) => void; onUseVersion?: ((text: string) => void) | undefined; onlyLinks?: boolean }) {
  const locale = useOrbitLocale();
  const { colors, styles } = useStyles();
  const isUser = message.role === "user";
  const links = conversationRecordLinks(message.content, baseUrl);
  const [linkError, setLinkError] = useState<string | null>(null);
  const openRecord = (href: string) => {
    Keyboard.dismiss();
    setLinkError(null);
    if (links.some(link => link.href === href && link.external)) {
      void Linking.openURL(href).catch(() => setLinkError(locale.t("aiConversation.linkFailed")));
    } else onOpenHref(href);
  };

  return (
    <View accessibilityLabel={onlyLinks ? undefined : locale.t(isUser ? "aiConversation.myMessage" : "aiConversation.aiReply")} style={[styles.messageBubble, isUser ? styles.userBubble : null]}>
      {onlyLinks ? null : isUser ? <Text selectable style={[styles.messageText, styles.messageTextUser]}>{message.content}</Text> : <MarkdownContent content={message.content} isUser={false} onUseVersion={onUseVersion} />}
      {!isUser && links.length ? <NsIOrbitEvidence rows={links.map(link => ({
        id: link.href, href: link.href, icon: RECORD_KIND_ICONS[link.kind],
        title: locale.t("aiConversation.recordDetail", { kind: conversationRecordKindLabel(link.kind, locale.t), id: link.id, web: link.external ? locale.t("aiConversation.web") : "" }),
      }))} onOpen={openRecord} /> : null}
      {isUser ? links.map((link) => (
        <Pressable
          accessibilityLabel={locale.t("aiConversation.openRecordNamed", { kind: conversationRecordKindLabel(link.kind, locale.t), id: link.id })}
          accessibilityRole="link"
          key={link.href}
          onPress={() => openRecord(link.href)}
          style={styles.recordLink}
        >
          <UiIcon color={colors.accentText} name={RECORD_KIND_ICONS[link.kind]} size={20} />
          <Text style={styles.recordLinkText}>{locale.t("aiConversation.recordDetail", { kind: conversationRecordKindLabel(link.kind, locale.t), id: link.id, web: link.external ? locale.t("aiConversation.web") : "" })}</Text>
          <UiIcon color={colors.accentText} name="right" size={18 as IconSize} />
        </Pressable>
      )) : null}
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

const useNsBodyStyles = createNsStyles((c, dark) => {
  const colors = nsBodyColors(c, dark);
  return StyleSheet.create({
    r21Assistant: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" },
    r21Message: { flex: 1, minWidth: 0 },
    r21Stack: { gap: spacing.sm },
    r21Muted: { color: colors.ink2, fontSize: 12, lineHeight: 18 },
    r21Error: { color: colors.coralText, fontSize: 12, fontWeight: "600" },
    r21Actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
    numberedRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
    numberedMarker: { color: colors.accentText, fontSize: 14, fontWeight: "600", lineHeight: 22, minWidth: 14 },
    numberedCopy: { flex: 1, minWidth: 0, gap: 4 },
    numberedDetail: { color: colors.ink2, fontSize: 14, lineHeight: 22 },
    earlierFailure: { flexDirection: "row", gap: spacing.sm },
    referenceRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs, paddingTop: spacing.xs },
    referenceChip: { backgroundColor: colors.surface2, borderRadius: radius.pill, minHeight: 36, justifyContent: "center", paddingHorizontal: spacing.sm },
    referenceChipText: { color: colors.ink, fontSize: 14, fontWeight: "600" },
    recordLink: { flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: spacing.sm },
    recordLinkText: { flex: 1, color: colors.accentText, fontSize: 12, fontWeight: "600", lineHeight: 18 },
    linkBoundary: { color: colors.ink2, fontSize: 12, lineHeight: 18 },
    errorText: {
        color: colors.coralText,
        fontSize: 12,
        lineHeight: 18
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
        fontWeight: "600"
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
        fontWeight: "600",
        lineHeight: 22
    },
    listBullet: {
        color: colors.ink,
        fontSize: 12,
        lineHeight: 18,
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
        fontWeight: "600"
    },
    messageBubble: {
        alignSelf: "stretch",
        gap: spacing.sm
    },
    messageText: {
        color: colors.ink,
        fontSize: 14,
        lineHeight: 22,
        fontWeight: "400"
    },
    messageTextUser: {
        color: colors.ink,
        fontSize: 18,
        fontWeight: "600",
        lineHeight: 22
    },
    pressed: {
        opacity: 0.78,
        transform: [{ translateY: 0.5 }]
    },
    userBubble: {
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
        paddingBottom: 16
    }
});
});

function nsBodyColors(c: NsPalette, dark: boolean) {
  return { ...(dark ? legacyDarkColors : legacyLightColors), ink: c.ink, ink2: c.ink2, ink3Text: c.ink2, line: c.line,
    surface: c.card, surface2: c.well, surface3: c.well, accentText: c.accInk, accentSoft: c.accSoft };
}
function useStyles() {
  const { s, c, dark } = useNsBodyStyles();
  return { styles: s, colors: nsBodyColors(c, dark) };
}

// The nav bar grows rather than clipping, so a conversation titled by its whole first message is shortened here.
function shortTitle(title: string): string {
  const chars = Array.from(title.trim());
  return chars.length > 22 ? `${chars.slice(0, 21).join("")}…` : chars.join("");
}

const useNsConversationStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  fill: { flex: 1 },
  content: { paddingHorizontal: nsSize.gutter, gap: nsSize.gap },
  header: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: nsSize.gutter },
  top: { height: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: nsSize.textInset },
  title: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600" },
  notice: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  dock: { position: "absolute", left: nsSize.gutter, right: nsSize.gutter },
  composer: { paddingVertical: 4, paddingLeft: 12, paddingRight: 6, minHeight: 44, borderRadius: 22, backgroundColor: dark ? c.well : c.card,
    boxShadow: dark ? `inset 0 0 0 1px ${c.line2}` : `inset 0 0 0 1px ${c.line2}, 0 12px 30px -14px rgba(29, 20, 49, 0.35)` },
  // 多行（对标 Claude）：输入框 1 行起长高，最多 6 行（132）后框内滚动；+ / 发送贴最后一行。32 高的件下留 2，单行时与 36 发送钮同中线（与改前 center 相同）。
  composerLine: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  cib: { width: 32, height: 32, minHeight: 32, marginBottom: 2, borderRadius: 10, boxShadow: "none", backgroundColor: "transparent" },
  input: { flex: 1, minWidth: 0, minHeight: 32, maxHeight: 132, marginBottom: 2, paddingVertical: 6, paddingHorizontal: 0, color: c.ink, fontSize: 14, lineHeight: 20, fontFamily: "NotoSansJP-Regular" },
  // 12-05 晚：发送 = 36 正圆只图标（输入条胶囊圆角 22、内边距 4，同心）。
  send: { width: 36, height: 36, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: c.acc, ...(c.primaryShadow ? { boxShadow: c.primaryShadow } : {}) },
  sendText: { color: "#FFFFFF", fontSize: 14, lineHeight: 20, fontWeight: "600" },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.85 },
}));
