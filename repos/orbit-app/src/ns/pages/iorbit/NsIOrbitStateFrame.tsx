import type { ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAvatar, NsCard } from "../../components";
import { NsCapTiles, NsContextNav, NsHello } from "../../iorbit-components";
import { NsStackScreen } from "../../NsStackScreen";
import { NsTabBar } from "../../NsTabBar";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsFont, nsSize } from "../../tokens";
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
  const { t } = useOrbitLocale();
  const { s } = useStyles();
  const { top, bottom } = useSafeAreaInsets();
  const ready = useNsFontsReady();

  return <View style={s.root}>
    <NsTabScreen tab="iorbit" title={t("ai.ns.title")} shell={shell} ownTabBar initialOffset={offset} bottomExtra={58}>
      <NsContextNav title={title} sub={subtitle} actions={[
        { key: "list", icon: "list", label: t("ai.ns.list"), onPress: onList },
        { key: "new", icon: "plus", label: t("ai.ns.newChat"), onPress: onNew },
      ]} />
      {children}
    </NsTabScreen>
    {ready ? <>
      {remaining !== undefined ? <View style={[s.usage, { top: top + 68 }]}><NsText style={s.accent}>{t("ai.ns.left", { n: remaining })}</NsText></View> : null}
      <View pointerEvents="box-none" style={[s.dock, { bottom: bottom + nsSize.tabAboveSafeArea + nsSize.tabHeight + 6 }]}>{dock}</View>
    </> : null}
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
  const { s, c } = useStyles();
  const cp = iorbitStatesCopy[language];
  const inputLabel = t("ai.ns.placeholderMore");
  return <View style={[s.composer, value.length > 0 && s.composerTyped]}>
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
      <Icon name="send" size={16} color="#FFFFFF" />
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
    <Icon name="users" color={c.ink2} size={16} />
    <NsText style={s.contextText} numberOfLines={1}>
      {[<NsText key="label" style={s.contextBold}>{cp["iorbitStatesNs.addPageContext"]}</NsText>, ` · ${label}`]}
    </NsText>
    <View style={s.avatars}>{initials.map((initial, index) => <View key={index} style={s.initial}><NsAvatar text={initial} size={26} outline={c.card} /></View>)}</View>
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
  return <>
    <NsHello title={name ? t("ai.ns.helloName", { name }) : t("ai.ns.hello")} line={t("ai.ns.helloLine")} />
    <NsCard><NsCapTiles items={tiles.map((key, index) => ({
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
          <View style={[s.listGroup, index > 0 && s.laterGroup]}><NsText style={s.detail}>{group.label}</NsText></View>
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
  dock: { position: "absolute", left: 14, right: 14, gap: 6 },
  usage: { position: "absolute", right: 28, backgroundColor: c.card, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
  accent: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 18 },
  composer: { height: 44, backgroundColor: c.card, borderRadius: 22, boxShadow: c.liftSm, paddingHorizontal: 6,
    flexDirection: "row", gap: 4, alignItems: "center" },
  composerTyped: { boxShadow: `inset 0 0 0 1px ${c.acc}, ${c.liftSm}` },
  tool: { width: 36, height: 32, alignItems: "center", justifyContent: "center" },
  inputWrap: { flex: 1, minWidth: 0, justifyContent: "center", alignSelf: "stretch" },
  inputLabel: { fontSize: 14, lineHeight: 20, color: c.ink, flexShrink: 1 },
  placeholder: { fontSize: 14, lineHeight: 20, color: c.ink3, flexShrink: 1 },
  staticInput: { flexDirection: "row", alignItems: "center", gap: 3 },
  input: { fontFamily: nsFont.regular, fontSize: 14, color: c.ink, padding: 0, position: "absolute", top: 0, bottom: 0, left: 0, right: 0, transform: [{ translateY: -4 / 3 }] },
  caret: { width: 1.5, height: 18, backgroundColor: c.acc },
  send: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
  context: { flexDirection: "row", alignItems: "center", gap: 4, height: 28 },
  contextText: { flex: 1, fontSize: 12, lineHeight: 20, color: c.ink2 },
  contextBold: { fontWeight: "600" },
  avatars: { flexDirection: "row", paddingLeft: 6 },
  initial: { marginLeft: -6 },
  switchTrack: { width: 32, height: 18, borderRadius: 9, backgroundColor: c.well, justifyContent: "center", paddingHorizontal: 2 },
  switchActive: { backgroundColor: c.acc, alignItems: "flex-end" },
  knob: { width: 14, height: 14, borderRadius: 7, backgroundColor: "#FFFFFF" },
  listHeader: { height: 44, justifyContent: "center", paddingHorizontal: 14 },
  listTitle: { fontSize: 22, lineHeight: 28, color: c.ink, fontWeight: "600" },
  listSearch: { height: 32, flexDirection: "row", gap: 6, alignItems: "center", borderRadius: 12, boxShadow: c.liftSm,
    backgroundColor: c.ctlBg, paddingHorizontal: 12 },
  list: { paddingHorizontal: 14, paddingVertical: 12 },
  listGroup: { height: 20, justifyContent: "flex-end" },
  laterGroup: { height: 30 },
  listRow: { height: 38, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  listRowTitle: { color: c.ink, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  listSelected: { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.accSoft },
  detail: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  more: { height: 36, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
}));
