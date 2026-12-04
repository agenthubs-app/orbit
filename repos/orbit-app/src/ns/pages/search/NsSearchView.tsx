import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { splitByHighlights } from "../../../api/compute/search-highlight";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NsCard } from "../../components";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsFont } from "../../tokens";
import { searchNsCopy, type NsSearchGroup, type NsSearchRow, type NsSearchStatus } from "./ns-search-model";

export type NsSearchViewProps = {
  query: string;
  recent: readonly string[];
  groups: readonly NsSearchGroup[];
  status: NsSearchStatus;
  eventsOffline?: boolean;
  onQuery: (value: string) => void;
  onClear: () => void;
  onOpen: (href: string) => void;
  onAsk: () => void;
  onRetry: () => void;
  onClose: () => void;
  preview?: { askPressed: boolean };
};

function RowIcon({ icon, accent }: { icon: IconName; accent?: boolean }) {
  const { s, c, dark } = useStyles();
  return <View style={[s.circle, accent && s.accentCircle]}>
    <Icon name={icon} size={15 as IconSize} color={accent ? dark ? c.acc : c.accInk : c.ink2} />
  </View>;
}

function SearchHit({ row, onOpen }: { row: NsSearchRow; onOpen: NsSearchViewProps["onOpen"] }) {
  const { s, c } = useStyles();
  const [illustration, background] = nsAvatarPick(row.initial ?? "", row.avatarSeed);
  const title = splitByHighlights(row.title, (row.highlights ?? []).filter(range => range.field === "title"));
  return <Pressable accessibilityRole="button" accessibilityLabel={row.title} onPress={() => onOpen(row.href)} style={s.row}>
    {row.initial ? <View style={s.avatar}><NsHuman i={illustration} b={background} size={34} /></View> : <RowIcon icon={row.icon ?? "sparkle"} />}
    <View style={s.meta}>
      <NsText numberOfLines={1} style={[s.title, row.organization && s.semanticTitle]}>
        {title.map((part, index) => part.marked ? <NsText key={index} style={s.highlight}>{part.text}</NsText> : part.text)}
        {row.organization ? [" ", <NsText key="org" style={s.detail}>{row.organization}</NsText>] : null}
      </NsText>
      <NsText numberOfLines={1} style={s.detail}>{row.detail ?? ""}</NsText>
    </View>
    {row.status ? <NsText style={[s.detail, { color: c.ink2 }]}>{row.status}</NsText> : <View />}
  </Pressable>;
}

export function NsSearchView({ query, status, recent, groups, eventsOffline, onQuery, onClear, onOpen, onAsk, onRetry, onClose, preview }: NsSearchViewProps) {
  const { t, language } = useOrbitLocale();
  const cp = searchNsCopy(language);
  const { s, c } = useStyles();
  const { top, bottom } = useSafeAreaInsets();
  const fontsReady = useNsFontsReady();
  if (!fontsReady) return <View style={s.root} />;
  const trimmed = query.trim();
  const visible = groups.filter(group => group.rows.length > 0);
  const askLabel = cp["searchNs.ask"].replace("{q}", () => trimmed);
  // The design keeps the colon’s full advance before the quoted term.
  const quote = language === "ja" ? askLabel.indexOf("：「") + 1 : 0;
  const askText = quote > 0 ? [askLabel.slice(0, quote), askLabel.slice(quote)] : askLabel;
  const previewInput = preview ? <View style={s.fieldLabel}>
    <NsText numberOfLines={1} style={[s.fieldText, !query && s.placeholder]}>{query || cp["searchNs.placeholder"]}</NsText>
    <View style={s.caret} />
  </View> : <View style={s.inputFrame}>
    {!query ? <View pointerEvents="none" style={s.fieldLabel}><NsText numberOfLines={1} style={[s.fieldText, s.placeholder]}>{cp["searchNs.placeholder"]}</NsText></View> : null}
    <TextInput autoFocus accessibilityLabel={cp["searchNs.placeholder"]} value={query} onChangeText={onQuery}
      autoCorrect={false} autoCapitalize="none" returnKeyType="search" selectionColor={c.acc}
      style={s.input} />
  </View>;
  return <View style={[s.root, { paddingTop: top + 8 }]}>
    <View style={s.queryBar}>
      <View style={[s.field, !query && s.initial]}>
        <Icon name="search" size={16} color={query ? c.ink2 : c.ink3} />
        {previewInput}
      </View>
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
        <NsText style={s.cancel}>{t("search.cancel")}</NsText>
      </Pressable>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive"
      contentContainerStyle={[s.body, { paddingBottom: bottom + 28 }]}>
      {!trimmed && recent.length > 0 ? <NsCard style={s.card}>
        <View style={s.group}><NsText style={s.detail}>{t("search.recent")}</NsText>
          <Pressable accessibilityRole="button" onPress={onClear} hitSlop={6}><NsText style={s.detail}>{t("search.recentClear")}</NsText></Pressable>
        </View>
        {recent.map(item => <Pressable key={item} accessibilityRole="button" onPress={() => onQuery(item)} style={s.row}>
          <RowIcon icon="clock" /><NsText numberOfLines={1} style={[s.meta, s.fieldText]}>{item}</NsText><View />
        </Pressable>)}
      </NsCard> : null}
      {trimmed && eventsOffline ? <NsText accessibilityLiveRegion="polite" style={s.detail}>{t("search.eventsOffline")}</NsText> : null}
      {trimmed && status === "searching" ? <NsCard style={s.card} testID="global-search-skeleton">
        <View accessibilityLabel={t("search.searching")} accessibilityState={{ busy: true }}>
          {([72, 58, 64] as const).map(width => <View key={width} style={s.skeletonRow}>
            <View style={s.circle} />
            <View style={s.skeletonLines}>
              <View style={[s.bone, { width: `${width}%` }]} />
              <View style={[s.bone, { width: `${width - 20}%`, height: 10 }]} />
            </View>
          </View>)}
        </View>
      </NsCard> : null}
      {trimmed && (status === "failed" || status === "rate_limited") ? <NsCard style={s.card}>
        <View style={s.message}>
          <NsText style={s.messageText} accessibilityLiveRegion="polite">{status === "failed" ? cp["searchNs.failed"] : t("search.rateLimited")}</NsText>
          <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={6}><NsText style={s.retry}>{cp["searchNs.retry"]}</NsText></Pressable>
        </View>
      </NsCard> : null}
      {trimmed && (status === "ready" || status === "pending") && visible.length > 0 ? <NsCard style={s.card} testID="global-search-results">
        {visible.map(group => <View key={group.label}>
          <View style={s.group}><NsText style={s.detail}>{group.label}</NsText></View>
          {group.rows.map(row => <SearchHit key={row.id} row={row} onOpen={onOpen} />)}
        </View>)}
      </NsCard> : null}
      {trimmed && status === "ready" && !visible.length ? <NsCard style={s.card} testID="global-search-empty">
        <View style={s.message}><NsText style={s.messageText} accessibilityLiveRegion="polite">{cp["searchNs.empty"].replace("{q}", () => trimmed)}</NsText></View>
      </NsCard> : null}
      {trimmed ? <NsCard style={s.card}>
        <Pressable accessibilityRole="button" accessibilityLabel={askLabel} onPress={onAsk}
          style={({ pressed }) => [s.row, (pressed || preview?.askPressed) && s.pressed]}>
          <RowIcon icon="sparkle" accent /><NsText numberOfLines={1} style={[s.meta, s.title]}>{askText}</NsText><View />
        </Pressable>
      </NsCard> : null}
    </ScrollView>
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  queryBar: { height: 52, flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 14 },
  field: { flex: 1, minWidth: 0, height: 42, borderRadius: 12, paddingHorizontal: 12, gap: 8, flexDirection: "row",
    alignItems: "center", backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  initial: { transform: [{ translateY: -7 }] },
  inputFrame: { flex: 1, minWidth: 0, height: 42, justifyContent: "center" },
  fieldLabel: { flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 1 },
  caret: { width: 1.5, height: 18, backgroundColor: c.acc },
  fieldText: { color: c.ink, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  input: { color: c.ink, fontFamily: nsFont.regular, fontSize: 14, padding: 0, height: 30,
    position: "absolute", left: 0, right: 0, top: 6, transform: [{ translateY: -4 / 3 }] },
  placeholder: { color: c.ink3 },
  cancel: { color: dark ? c.acc : c.accInk, fontSize: 14, lineHeight: 20 },
  body: { paddingTop: 10, paddingHorizontal: 14, gap: 10 },
  card: { paddingVertical: 12, paddingHorizontal: 14 },
  group: { height: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 },
  circle: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  accentCircle: { backgroundColor: c.accSoft },
  avatar: { borderRadius: 17, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  semanticTitle: { lineHeight: 21, transform: [{ translateY: -1 }] },
  detail: { color: c.ink2, fontSize: 12, lineHeight: 20, fontWeight: "400" },
  highlight: { color: dark ? c.acc : c.accInk, fontWeight: "600" },
  skeletonRow: { height: 52, gap: 10, flexDirection: "row", alignItems: "center", paddingRight: 58 },
  skeletonLines: { flex: 1, gap: 6 },
  bone: { height: 12, borderRadius: 6, backgroundColor: c.well },
  message: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 12 },
  messageText: { color: c.ink2, fontSize: 14, lineHeight: 20, flexShrink: 1 },
  retry: { color: dark ? c.acc : c.accInk, fontSize: 14, lineHeight: 20 },
  pressed: { marginHorizontal: -8, paddingHorizontal: 8, borderRadius: 10, backgroundColor: dark ? "rgba(105, 122, 222, 0.18)" : c.accSoft },
}));
