import { BlurView } from "expo-blur";
import { useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsCapTiles, NsContextNav, NsHello } from "../../iorbit-components";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsStackScreen } from "../../NsStackScreen";
import { NsTabBar } from "../../NsTabBar";
import { NsShellBar, NS_HEADER_HEIGHT, type NsShellProps } from "../../NsTabScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsFont, nsSize, nsTabBarBottom } from "../../tokens";
import { iorbitStatesCopy } from "./iorbit-states-copy";
import type { NsConvGroup } from "./NsIOrbitViews";

export function NsIOrbitStateFrame({ shell, title, subtitle, onList, onNew, remaining, children, dock, offset = 0 }: {
  shell: NsShellProps;
  title: string;
  subtitle: string;
  onList: () => void;
  onNew: () => void;
  remaining?: number;
  children: ReactNode;
  dock: ReactNode;
  offset?: number;
}) {
  const { t, language } = useOrbitLocale();
  const { s, dark } = useStyles();
  const { top, bottom } = useSafeAreaInsets();
  const ready = useNsFontsReady();
  const [scrolled, setScrolled] = useState(offset > 0);
  const headerBottom = top + NS_HEADER_HEIGHT;

  if (!ready) return <View style={s.root} />;
  return <View style={s.root}>
    <ScrollView
      onScroll={event => setScrolled(event.nativeEvent.contentOffset.y > 0)}
      scrollEventThrottle={16}
      {...(offset > 0 ? { contentOffset: { x: 0, y: offset } } : {})}
      contentContainerStyle={[s.frameBody, {
        paddingTop: headerBottom + nsSize.gap,
        paddingBottom: nsSize.bottom + 58 + Math.max(0, bottom - 14 + nsSize.tabAboveSafeArea),
      }]}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
      <NsContextNav title={title} sub={subtitle} actions={[
        { key: "list", icon: "list", label: t("ai.ns.list"), onPress: onList },
        { key: "new", icon: "plus", label: t("ai.ns.newChat"), onPress: onNew },
      ]} />
      {children}
    </ScrollView>
    <View pointerEvents="box-none" style={[s.frameHeader, { height: headerBottom, paddingTop: top + nsSize.top }]}>
      {scrolled ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {Platform.OS !== "web" ? <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} /> : null}
        <View style={[StyleSheet.absoluteFill, s.frameGlass]} />
      </View> : null}
      <NsShellBar {...shell} />
      <View style={s.frameTop}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.listTitle}>{t("ai.ns.title")}</NsText></View>
    </View>
    <NsTabBar active="iorbit" alignIconTracks />
    {remaining !== undefined ? <View style={[s.usage, { top: top + 68 }]}><View style={s.usageDot} /><NsText style={s.accent}>{iorbitStatesCopy[language]["iorbitStatesNs.monthRemaining"].replace("{n}", String(remaining))}</NsText></View> : null}
    <View pointerEvents="box-none" style={[s.dock, { bottom: nsTabBarBottom(bottom) + nsSize.tabHeight + 6 }]}>{dock}</View>
  </View>;
}

export function NsIOrbitStateInput({ value, onChange, onAdd, onSend, onMic, preview }: {
  value: string;
  onChange: (text: string) => void;
  onAdd: () => void;
  onSend: () => void;
  onMic?: () => void;
  preview?: boolean;
}) {
  const { t, language } = useOrbitLocale();
  const { s, c, dark } = useStyles();
  const cp = iorbitStatesCopy[language];
  const inputLabel = t("ai.ns.placeholderMore");
  return <View style={s.composer}>
    <Pressable style={s.tool} accessibilityRole="button" accessibilityLabel={cp["iorbitStatesNs.picker"]} onPress={onAdd}>
      <Icon name="plus" color={c.ink2} size={16} />
    </Pressable>
    <View style={s.inputWrap}>
      {!value || preview ? <View pointerEvents="none" style={s.staticInput}>
        <NsText numberOfLines={1} style={value ? s.inputLabel : s.placeholder}>{value || inputLabel}</NsText>
        {value && preview ? <View style={s.caret} /> : null}
      </View> : null}
      {!preview ? <TextInput accessibilityLabel={inputLabel} onChangeText={onChange} value={value} onSubmitEditing={() => { if (value.trim()) onSend(); }}
        returnKeyType="send" style={s.input} /> : null}
    </View>
    {onMic ? <Pressable style={s.tool} accessibilityRole="button" accessibilityLabel={t("ai.ns.ask")} onPress={onMic}>
      <Icon name="mic" color={c.ink2} size={16} />
    </Pressable> : null}
    <Pressable style={s.send} accessibilityRole="button" accessibilityLabel={t("ai.ns.ask")} onPress={onSend} disabled={!value.trim() && !preview}>
      <Icon name="send" size={15 as IconSize} color={dark ? c.pg : "#FFFFFF"} />
    </Pressable>
  </View>;
}

export function NsIOrbitPrefillContext({ enabled, label, initials, onToggle }: {
  enabled: boolean; label: string; initials: readonly string[]; onToggle: () => void;
}) {
  const { language } = useOrbitLocale();
  const { s, c } = useStyles();
  const cp = iorbitStatesCopy[language];
  return <View style={s.context}>
    <View style={s.contextIcon}><Icon name="users" color={c.acc} size={14 as IconSize} /></View>
    <NsText style={s.contextText} numberOfLines={1}>
      {[<NsText key="label" style={s.contextBold}>{cp["iorbitStatesNs.addPageContext"]}</NsText>, ` · ${label}`]}
    </NsText>
    <View style={s.avatars}>{initials.map((initial, index) => {
      const [i, b] = nsAvatarPick(initial, undefined);
      return <View key={index} style={s.initial}><NsHuman i={i} b={b} size={24} /></View>;
    })}</View>
    <Pressable accessibilityRole="switch" accessibilityLabel={cp["iorbitStatesNs.addPageContext"]} accessibilityState={{ checked: enabled }} onPress={onToggle}
      style={[s.switchTrack, enabled && s.switchActive]}><View style={s.knob} /></Pressable>
  </View>;
}

const tiles = ["home", "network", "events", "plan"] as const;
const tileIcons: readonly IconName[] = ["home", "users", "ticket", "flag"];
const tileKeys = [
  ["ai.ns.canHome", "ai.ns.canHomeLine"],
  ["ai.ns.canNetwork", "ai.ns.canNetworkLine"],
  ["ai.ns.canEvents", "ai.ns.canEventsLine"],
  ["ai.ns.canPlan", "ai.ns.canPlanLine"],
] as const;

export function NsIOrbitPrefillIntroduction({ name }: { name: string | null }) {
  const { t } = useOrbitLocale();
  const { s } = useStyles();
  return <>
    <View style={s.hello}><NsHello title={name ? t("ai.ns.helloName", { name }) : t("ai.ns.hello")} line={t("ai.ns.helloLine")} /></View>
    <NsCard style={s.introCard}><NsCapTiles items={tiles.map((key, index) => ({
      key, icon: tileIcons[index]!, title: t(tileKeys[index]![0]), line: t(tileKeys[index]![1]),
    }))} /></NsCard>
  </>;
}

export function NsIOrbitActionList({ groups, selectedId, query, onQuery, onOpen, onActions, onBack, onNew, more }: {
  groups: readonly NsConvGroup[];
  selectedId?: string;
  query: string;
  onQuery: (value: string) => void;
  onOpen: (id: string) => void;
  onActions: (id: string) => void;
  onBack: () => void;
  onNew: () => void;
  more?: { count: string; label: string; onPress: () => void };
}) {
  const { t } = useOrbitLocale();
  const { s, c } = useStyles();
  return <View style={s.root}>
    <NsStackScreen nav={{ backLabel: t("ai.ns.back"), onBack, actions: [{ key: "new", icon: "plus", label: t("ai.ns.newChat"), onPress: onNew }] }}>
      <View style={s.listHeader}><NsText accessibilityRole="header" style={s.listTitle}>{t("ai.ns.list")}</NsText></View>
      <View style={s.listSearch}><Icon name="search" size={14 as IconSize} color={c.ink2} />
        <View style={s.inputWrap}>
          {!query ? <View pointerEvents="none" style={s.staticInput}><NsText style={s.placeholder}>{t("ai.ns.search")}</NsText></View> : null}
          <TextInput accessibilityLabel={t("ai.ns.search")} value={query} onChangeText={onQuery} style={s.input} />
        </View>
      </View>
      <NsCard style={s.list}>
        {groups.map((group, index) => <View key={group.key}>
          <View style={[s.listGroup, index > 0 && s.laterGroup]}><NsText style={s.groupLabel}>{group.label}</NsText></View>
          {group.items.map(item => <Pressable accessibilityRole="button" key={item.id} onPress={() => onOpen(item.id)}
            onLongPress={() => onActions(item.id)} style={[s.listRow, item.id === selectedId && s.listSelected]}>
            <NsText numberOfLines={1} style={s.listRowTitle}>{item.title}</NsText>
            <NsText style={s.detail}>{item.when}</NsText>
          </Pressable>)}
        </View>)}
        {more ? <View style={s.more}><NsText style={s.detail}>{more.count}</NsText>
          <Pressable accessibilityRole="button" onPress={more.onPress}><NsText style={s.detail}>{more.label}</NsText></Pressable>
        </View> : null}
      </NsCard>
    </NsStackScreen>
    <NsTabBar active="iorbit" />
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  frameBody: { paddingHorizontal: nsSize.gutter, gap: nsSize.gap },
  frameHeader: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: nsSize.gutter },
  frameGlass: { backgroundColor: c.topBarBg, boxShadow: `0 1px 0 0 ${c.line}` },
  frameTop: { height: 44, alignItems: "flex-start", justifyContent: "center", paddingHorizontal: nsSize.textInset },
  dock: { position: "absolute", left: 14, right: 14, gap: 6 },
  usage: { position: "absolute", right: 28, backgroundColor: dark ? "transparent" : c.card, borderRadius: 6, paddingHorizontal: 10, height: 24, flexDirection: "row", alignItems: "center", gap: 5, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
  usageDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.acc },
  accent: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: "600" },
  hello: { paddingHorizontal: 12 },
  introCard: { paddingHorizontal: 14, paddingVertical: 12 },
  composer: { height: 44, backgroundColor: dark ? c.ctlBg : c.card, borderRadius: 22, boxShadow: dark ? "inset 0 0 0 1px rgba(255, 255, 255, 0.12)" : `inset 0 0 0 1px ${c.chipRing}, 0 12px 30px -14px rgba(29, 20, 49, 0.35)`, paddingLeft: 12, paddingRight: 6,
    flexDirection: "row", gap: 4, alignItems: "center" },
  tool: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  inputWrap: { flex: 1, minWidth: 0, justifyContent: "center", alignSelf: "stretch" },
  inputLabel: { fontSize: 14, lineHeight: 20, color: c.ink, flexShrink: 1 },
  placeholder: { fontSize: 14, lineHeight: 20, color: dark ? c.ink3 : c.ink2, flexShrink: 1 },
  staticInput: { flexDirection: "row", alignItems: "center", gap: 1 },
  input: { fontFamily: nsFont.regular, fontSize: 14, color: c.ink, padding: 0, position: "absolute", top: 0, bottom: 0, left: 0, right: 0, transform: [{ translateY: -4 / 3 }] },
  caret: { width: 1.5, height: 18, backgroundColor: c.acc },
  send: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
  context: { flexDirection: "row", alignItems: "center", gap: 8, height: 28 },
  contextIcon: { marginRight: -2 },
  contextText: { flex: 1, fontSize: 12, lineHeight: 20, color: c.ink2 },
  contextBold: { fontWeight: "600", color: c.ink },
  avatars: { flexDirection: "row", paddingLeft: 6 },
  initial: { marginLeft: -6, borderRadius: 12, boxShadow: `0 0 0 2px ${c.card}` },
  switchTrack: { width: 32, height: 18, borderRadius: 9, backgroundColor: c.well, justifyContent: "center", paddingHorizontal: 2 },
  switchActive: { backgroundColor: c.acc, alignItems: "flex-end" },
  knob: { width: 14, height: 14, borderRadius: 7, backgroundColor: "#FFFFFF" },
  listHeader: { height: 44, justifyContent: "center", paddingHorizontal: 14 },
  listTitle: { fontSize: 22, lineHeight: 28, color: c.ink, fontWeight: "600" },
  listSearch: { height: 32, flexDirection: "row", gap: 6, alignItems: "center", borderRadius: 16, boxShadow: c.liftSm,
    backgroundColor: c.ctlBg, paddingHorizontal: 12 },
  list: { paddingHorizontal: 14, paddingVertical: 12 },
  listGroup: { height: 20, justifyContent: "flex-end" },
  laterGroup: { height: 30 },
  groupLabel: { color: c.ink2, fontWeight: "600", fontSize: 12, lineHeight: 18, marginBottom: 2 },
  listRow: { height: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  listRowTitle: { color: c.ink, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  listSelected: { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.accSoft },
  detail: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  more: { height: 36, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
}));
