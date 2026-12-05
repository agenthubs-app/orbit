import { Redirect, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { globalStatesHomeFixture, globalStatesNetworkFixture, globalStatesPerson, globalStatesThreadFixture, globalStatesToastBackdrop, globalStatesToastFixture } from "../../../fixtures/ns-global-states-mobile";
import { nsInboxFixture } from "../../../fixtures/ns-inbox-mobile";
import { nsIOrbitChatCopy } from "../../../fixtures/ns-iorbit-mobile";
import { statePickerAnswerParts } from "../../../fixtures/ns-iorbit-states-mobile";
import { UiRouteContext } from "../../../src/components/ui/Portal";
import { Icon } from "../../../src/components/ui/Icon";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { nsGlobalOverlay } from "../../../src/design/tokens";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { PageText } from "../../../src/ns/global-page-components";
import { NsCard, NsTag } from "../../../src/ns/components";
import { NsHuman, nsAvatarPick } from "../../../src/ns/human";
import { NsSmallButton } from "../../../src/ns/home-components";
import { NsBubble, NsDayDivider, NsMessages, NsReplyBar, NsThreadFrame } from "../../../src/ns/inbox-components";
import { NsConclusion, NsRefs, NsTinyIcon } from "../../../src/ns/iorbit-components";
import type { NsShellProps } from "../../../src/ns/NsTabScreen";
import { NsAvatarMenu } from "../../../src/ns/pages/global-states/NsAvatarMenu";
import { useGlobalStatesCopy } from "../../../src/ns/pages/global-states/copy";
import { NsFailureCard } from "../../../src/ns/pages/global-states/NsFailureCard";
import { NsNetworkLoadingState } from "../../../src/ns/pages/global-states/NsLoadingStates";
import { NsRouteFailureView } from "../../../src/ns/pages/global-states/NsRouteFailureView";
import { NsOfflineStateBar, NsSampleStateBar, NsVersionStateBar } from "../../../src/ns/pages/global-states/NsStatusBar";
import { NsToastStack } from "../../../src/ns/pages/global-states/NsToastStack";
import { NsHomeView } from "../../../src/ns/pages/home/NsHomeView";
import { NsInboxView } from "../../../src/ns/pages/inbox/NsInboxView";
import { NsIOrbitStateFrame, NsIOrbitStateInput } from "../../../src/ns/pages/iorbit/NsIOrbitStateFrame";
import { NsNetworkView } from "../../../src/ns/pages/network/NsNetworkView";
import { nsSize, nsTabBarBottom } from "../../../src/ns/tokens";
import { useNsTheme } from "../../../src/ns/theme";
import { NsGlobalIcon } from "../../../src/ns/pages/global-states/NsGlobalIcon";

const noop = () => undefined;

export default function NsGlobalStatesShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  const { bottom } = useSafeAreaInsets();
  const [menuClosed, setMenuClosed] = useState(false);
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const number = Number(board);
  const offset = Number(y) || 0;
  const shell: NsShellProps = {
    searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true,
    onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: globalStatesPerson.initial, onMe: () => setMenuClosed(false),
  };
  const aboveTab = nsTabBarBottom(bottom) + nsSize.tabHeight + 14;
  if (number === 31) return <ToastBoard shell={shell} bottom={aboveTab + 60} offset={offset} />;
  if (number === 32) return <OfflineBoard />;
  if (number === 34) return (
    <View style={styles.fill}>
      <NsNetworkView {...globalStatesNetworkFixture} listInset={12} alignTabIcons alignScanIllustration bottomExtra={offset ? 4 : 0}
        shell={shell} ownTabBar initialOffset={offset} onAdd={noop} query="" onQuery={noop} onFilter={noop} onOpen={noop} />
      <Dock bottom={aboveTab}><NsVersionStateBar onReload={noop} /></Dock>
    </View>
  );
  if (number === 36) return (
    <NsNetworkLoadingState shell={shell} ownTabBar initialOffset={offset} previewSlow firstMonth={12} lastMonth={11}
      query="" onQuery={noop} onFilter={noop} onAdd={noop} onRetry={noop} />
  );
  if (number === 37) return (
    <NsInboxView shell={{ ...shell, inboxOnDot: true }} data={nsInboxFixture(3)} tab="notif" alignTabIcons onTab={noop} search="" onSearch={noop}
      kindLabel="" onKind={noop} onMarkAll={noop} onOpenThread={noop} onOpenNotif={noop} onReview={noop} onSkip={noop} onScan={noop} onNetwork={noop}
      noMatch={false} notificationTools={null} notificationBody={<NsFailureCard kind="retry" onRetry={noop} />} />
  );
  if (number === 38 || number === 39) return (
    <NsRouteFailureView kind={number === 38 ? "notFound" : "error"} shell={shell} tab={number === 39 ? "task" : null}
      onHome={noop} onRetry={number === 39 ? noop : undefined} />
  );
  const home = globalStatesHomeFixture;
  return (
    <View style={styles.fill}>
      <NsHomeView {...home} shell={shell} ownTabBar initialOffset={offset} order={["today", "pastEvents"]} showEventsCount={false}
        kpis={number === 35 ? [] : home.kpis} kpiCharts={false} kpiLoadingLabels={home.kpis.map(item => item.label)}
        todoLoading={number === 35} eventsLoading={number === 35}
        onVenue={noop} onGuide={noop} onCloseGuide={noop} onTodo={noop} onTodoAll={noop} onScan={noop}
        onEvent={noop} onEventsAll={noop} onNudgeOther={noop} onNudgePrimary={noop} onCardEdit={noop} onCardMissing={noop} onAdd={noop} />
      {number === 33 ? <Dock bottom={aboveTab}><NsSampleStateBar onGuide={noop} /></Dock> : null}
      <UiRouteContext.Provider value={null}>
        <NsAvatarMenu visible={number === 40 && !menuClosed} person={globalStatesPerson} onClose={() => setMenuClosed(true)}
          onProfile={noop} onHomeEdit={noop} onSettings={noop} onSignOut={noop} />
      </UiRouteContext.Provider>
    </View>
  );
}

function Dock({ bottom, children }: { bottom: number; children: ReactNode }) {
  return <View pointerEvents="box-none" style={[styles.dock, { bottom }]}>{children}</View>;
}

function ToastBoard({ shell, bottom, offset }: { shell: NsShellProps; bottom: number; offset: number }) {
  const [closed, setClosed] = useState<readonly number[]>([]);
  const close = (id: number) => setClosed(values => [...values, id]);
  const chat = globalStatesToastBackdrop;
  const copy = nsIOrbitChatCopy;
  const { c, dark } = useNsTheme();
  return (
    <View style={styles.fill}>
      <NsIOrbitStateFrame shell={shell} title={chat.title} subtitle={chat.sub} remaining={82} onList={noop} onNew={noop} offset={offset}
        dock={<NsIOrbitStateInput preview value="" onChange={noop} onAdd={noop} onSend={noop} onMic={noop} />}>
        <View style={styles.question}><PageText line={22} style={[styles.questionBubble, { backgroundColor: dark ? nsGlobalOverlay.darkQuestion : c.accSoft }]}>{chat.question}</PageText></View>
        <NsConclusion parts={statePickerAnswerParts} />
        <NsCard style={styles.att}>
          <View style={[styles.attHead, { borderBottomColor: c.line }]}>
            <Icon name="task" size={15} color={c.ink2} />
            <PageText strong style={styles.attHeadText}>{copy.tasksTitle}</PageText>
            <PageText tone="ink2" size={12} style={styles.attHeadText}>{copy.tasksCount}</PageText>
            <View style={styles.fill} /><View style={styles.attHeadTag}><NsTag label={copy.waiting} /></View>
          </View>
          <View style={styles.attBody}>
            {chat.tasks.map((task, index) => {
              const [avatar, color] = nsAvatarPick(task.initial, undefined);
              return <View key={task.title} style={[styles.attRow, index > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}>
                <NsHuman i={avatar} b={color} size={34} />
                <View style={styles.fill}>
                  <PageText strong numberOfLines={1}>{task.title}</PageText>
                  <PageText size={12} tone="ink2">{task.meta}</PageText>
                </View>
                <NsSmallButton label={copy.add} onPress={noop} /><NsTinyIcon icon="x" label={copy.close} onPress={noop} />
              </View>;
            })}
          </View>
          <View style={[styles.attFoot, { backgroundColor: c.well, borderTopColor: c.line }]}>
            <NsSmallButton label={copy.keep} onPress={noop} /><NsSmallButton primary label={copy.confirm} onPress={noop} />
          </View>
        </NsCard>
        <NsRefs text={chat.refs} action={<NsTinyIcon icon="copy" label={copy.layers} onPress={noop} />} />
        {offset ? <View style={{ height: offset + 12 }} /> : null}
      </NsIOrbitStateFrame>
      <NsToastStack toasts={globalStatesToastFixture.filter(toast => !closed.includes(toast.id))} bottom={bottom} preview onClose={close}
        onAction={(id, action) => { close(id); action(); }} />
    </View>
  );
}

function OfflineBoard() {
  const f = globalStatesThreadFixture;
  const copy = useGlobalStatesCopy();
  const { t } = useOrbitLocale();
  const { c } = useNsTheme();
  return (
    <NsThreadFrame backLabel={t("inbox.ns.back")} iconBack onBack={noop} who={f.who} bell={{ label: t("inbox.ns.bellOn"), muted: false, onPress: noop }}
      actbar={<NsReplyBar inline value="" onChangeText={noop} placeholder={f.placeholder} editable saveLabel={t("inbox.ns.saveDraft")} onSave={noop} saveDisabled={false}
        sendLabel={t("inbox.ns.send")} onSend={noop} sendDisabled={false} status={<NsOfflineStateBar offline pending={2} />} />}>
      <View style={styles.threadIntro}>
        <NsTag {...f.tags[0]!} /><View style={styles.fill} />
        <PageText size={12} tone="ink2">{t("inbox.ns.profile")}</PageText>
        <Icon name="right" size={12} color={c.ink2} />
      </View>
      <NsMessages>
        {f.days.flatMap(day => [
          <NsDayDivider key={day.key} label={day.label} />,
          ...day.items.map(message => <NsBubble key={message.id} {...message} />),
        ])}
        <NsBubble {...f.failed} tail={
          <View style={styles.failed}>
            <NsGlobalIcon name="alert" color={c.ink2} size={13} />
            <PageText strong style={styles.failedText} size={12} line={18}>{copy["globalStatesNs.offlineMessage"]}</PageText>
          </View>
        } />
      </NsMessages>
    </NsThreadFrame>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dock: { position: "absolute", left: 14, right: 14 },
  question: { paddingTop: 4, paddingBottom: 12, alignItems: "flex-end" },
  questionBubble: { width: "82%", paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12 },
  att: { borderRadius: 12 },
  attHead: { height: 40, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6, borderBottomWidth: 1 },
  attHeadText: { transform: [{ translateY: 2 / 3 }] },
  attHeadTag: { transform: [{ translateY: 1 / 3 }] },
  attBody: { paddingHorizontal: 12 },
  attRow: { height: 52, flexDirection: "row", alignItems: "center", gap: 8 },
  attFoot: { height: 47, borderTopWidth: 1, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, paddingHorizontal: 12, paddingTop: 14, flexDirection: "row", justifyContent: "flex-end", alignItems: "flex-start", gap: 6 },
  threadIntro: { flexDirection: "row", alignItems: "center", gap: 2, height: 28 },
  failed: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  failedText: { flex: 1, textAlign: "right" },
});
