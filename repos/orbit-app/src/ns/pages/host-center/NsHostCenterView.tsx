import { StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsTabBar } from "../../NsTabBar";
import { NsIconButton, NsRing, NsTag } from "../../components";
import { HostActionRow, HostBone, HostButton, HostCard, HostIcon, type HostIconName, HostPage, HostSection, HostSkeletonRow, HostText, HostThumb, HostTitle } from "../../host-components";
import { createNsStyles } from "../../theme";
import { nsFont, nsSize } from "../../tokens";
import { centerCopy as C, hostMessage, type HostMessage } from "./host-copy";
import type { CenterData, CenterRow } from "./ns-host-center-model";

export interface HostCenterActions {
  back: () => void;
  open: (href: string) => void;
  create: () => void;
  templates: () => void;
  notice: () => void;
  join: () => void;
  query: (value: string) => void;
  filter: () => void;
  retry: () => void;
  more?: () => void;
}

type Translate = (message: HostMessage) => string;

function EventRow({ row, t, open }: { row: CenterRow; t: Translate; open?: HostCenterActions["open"] }) {
  const { s } = useStyles();
  return <UiPressable style={s.eventRow} accessibilityRole={open ? "link" : undefined} onPress={open ? () => open(row.href) : undefined}>
    <HostThumb uri={row.cover} />
    <View style={s.eventCopy}>
      <HostText kind="strong" lines={1}>{row.title}</HostText>
      <View style={s.eventMeta}>
        <NsTag label={t(row.tag.l)} tone={row.tag.k === "offer" ? "plain" : row.tag.k} />
        <HostText kind="meta" lineBreakStrategyIOS="none" lines={1} style={s.when}>{t(row.when)}</HostText>
      </View>
      {row.next ? <HostText kind="meta" lineBreakStrategyIOS="none" lines={1}>{t(row.next)}</HostText> : null}
      {row.checkIn ? <View style={s.start}><HostButton label={t(C.openCheckIn)} primary raised
        onPress={open ? () => open(row.checkInHref) : undefined} /></View> : null}
    </View>
    <View style={s.eventCounts}>
      <HostText kind="strong" style={s.rowNum}>{row.applied}</HostText>
      <HostText kind="meta">{t(row.appliedSub)}</HostText>
    </View>
  </UiPressable>;
}

function Search({ query, filtered, actions, t }: { query: string; filtered: boolean; actions: HostCenterActions; t: Translate }) {
  const { s, c } = useStyles();
  return <View style={s.tool}>
    <View style={s.search}>
      <HostIcon name="search" size={14} color={c.ink2} />
      <View style={s.searchText}>
        {!query ? <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <HostText style={s.searchPlaceholder} lines={1}>{t(C.search)}</HostText>
        </View> : null}
        <TextInput testID="ns-host-search" style={s.input} value={query} onChangeText={actions.query}
          accessibilityLabel={t(C.search)} returnKeyType="search" clearButtonMode="while-editing"
          maxLength={100} maxFontSizeMultiplier={1} autoCorrect={false} />
      </View>
    </View>
    <NsIconButton icon="sliders" size={40} filled label={t(C.filter)} onPress={actions.filter} active={filtered} />
  </View>;
}

function Tiles({ items }: { items: readonly { title: string; subtitle: string; icon: HostIconName; onPress: () => void }[] }) {
  const { s, c, dark } = useStyles();
  return <HostCard><View style={s.tiles}>
    {items.map((item) => <UiPressable key={item.icon} accessibilityRole="button" style={s.tile} onPress={item.onPress}>
      <View style={s.tileIcon}><HostIcon name={item.icon} size={14} color={dark ? c.acc : c.accInk} /></View>
      <HostText kind="compact">{item.title}</HostText>
      <HostText kind="small">{item.subtitle}</HostText>
    </UiPressable>)}
  </View></HostCard>;
}

function NewEvent({ data, t, actions }: { data: CenterData; t: Translate; actions: HostCenterActions }) {
  return <>
    <HostSection title={t(C.newTitle)} />
    <Tiles items={[
      { title: t(C.create), subtitle: t(C.createSub), icon: "plus", onPress: actions.create },
      { title: t(C.orgPage), subtitle: data.org ? t({ t: C.orgSub, p: { name: data.org.name, n: data.org.events } }) : t(C.orgNone),
        icon: "building", onPress: () => actions.open("/events/center/profiles") },
    ]} />
  </>;
}

const sampleRows = [
  { title: "CFO Night Tokyo vol.18", when: { ja: "10月7日（水）19:00 · 渋谷ストリーム", zh: "10/7（周三）19:00 · 涩谷 Stream", en: "10/7 (Wed) 19:00 · Shibuya Stream" }, tag: { k: "goal", l: C.sPublished }, applied: "42 / 60", appliedSub: { t: C.seatsLeft, p: { n: 18 } }, next: C.nMatchingPlain },
  { title: C.sampleManufacturing, when: { ja: "10月21日（水）8:00 · 品川", zh: "10/21（周三）8:00 · 品川", en: "10/21 (Wed) 8:00 · Shinagawa" }, tag: { k: "plain", l: C.sDraft }, applied: "—", appliedSub: { t: C.cap, p: { n: 30 } }, next: C.nPublishForm },
  { title: "CFO Night Tokyo vol.17", when: { ja: "9月9日（水）19:00 · 渋谷ストリーム", zh: "9/9（周三）19:00 · 涩谷 Stream", en: "9/9 (Wed) 19:00 · Shibuya Stream" }, tag: { k: "plain", l: C.sEnded }, applied: "58 / 60", appliedSub: { t: C.checkedIn, p: { n: 51 } }, next: { t: C.nFollowup, p: { r: "48%" } } },
] as const;

function EmptyCenter({ data, t, actions }: { data: CenterData; t: Translate; actions: HostCenterActions }) {
  const { s } = useStyles();
  return <>
    <HostText kind="meta" style={s.subtitle}>{t(C.ctxEmpty)}</HostText>
    <HostCard style={s.guide}>
      <View style={s.band}>
        <HostText kind="compact" style={s.kicker}>{t(C.forHosts)}</HostText>
        <HostText kind="strong" style={s.bandTitle}>{t(C.emptyTitle)}</HostText>
        <HostText kind="sub">{t(C.emptySub)}</HostText>
      </View>
      <View style={s.steps}>
        {([[C.step1, C.step1Sub], [C.step2, C.step2Sub], [C.step3, C.step3Sub]] as const).map(([title, sub], i) =>
          <View key={i} style={s.step}>
            <View style={s.stepCircle}><HostText kind="compact" style={s.kicker}>{i + 1}</HostText></View>
            <View style={s.stepCopy}><HostText kind="strong">{t(title)}</HostText><HostText kind="sub">{t(sub)}</HostText></View>
          </View>)}
      </View>
      <View style={s.guideActions}>
        <HostButton label={t(C.seeTemplates)} bordered onPress={actions.templates} />
        <HostButton label={t(C.create)} icon="plus" primary onPress={actions.create} />
      </View>
    </HostCard>
    <HostSection title={t(C.sampleTitle)}><NsTag label={t(C.sample)} /></HostSection>
    <HostCard>
      <View style={s.sample}>
        {sampleRows.map((row, i) => <EventRow key={i} t={t}
          row={{ ...row, title: t(row.title), id: String(i), cover: data.sampleCovers[i] ?? null, href: "", checkInHref: "", checkIn: false }} />)}
      </View>
    </HostCard>
    <HostSection title={t(C.otherStarts)} />
    <Tiles items={[
      { title: t(C.fromTemplate), subtitle: t(C.fromTemplateSubM), icon: "layers", onPress: actions.templates },
      { title: t(C.fromNotice), subtitle: t(C.fromNoticeSubM), icon: "link", onPress: actions.notice },
      { title: t(C.joinCohostM), subtitle: t(C.joinCohostSubM), icon: "users", onPress: actions.join },
    ]} />
    <HostSection title={t(C.pastImport)} />
    <HostCard><HostText kind="sub">{t(C.pastImportBody)}</HostText></HostCard>
  </>;
}

function RetryCenter({ t, retry }: { t: Translate; retry: () => void }) {
  const { s, c } = useStyles();
  return <HostCard><View style={s.retry}>
    <View style={s.retryIcon}><HostIcon name="refresh" size={24} color={c.ink2} strokeWidth={2.6} /></View>
    <HostText style={s.retryTitle}>{t(C.loadFailed)}</HostText>
    <HostText kind="sub" style={s.retrySub}>{t(C.loadFailedSub)}</HostText>
    <HostButton label={t(C.reload)} size={40} bordered onPress={retry} style={s.retryButton} />
  </View></HostCard>;
}

function List({ data, t, actions, query, filtered, moreFailed }: { data: CenterData; t: Translate; actions: HostCenterActions; query: string; filtered: boolean; moreFailed: boolean }) {
  const { s, c } = useStyles();
  const [summaryBefore, summaryAfter] = t({ t: C.centerSummary, p: { upcoming: "{number}", month: data.appliedMonth ?? 0 } }).split("{number}");
  const { nextM, todo, outreach, ended } = data;
  return <>
    <HostText kind="meta" style={s.subtitle}>{summaryBefore}<HostText kind="compact" style={s.summaryNumber}>{data.upcoming ?? "—"}</HostText>{summaryAfter}</HostText>
    {nextM ? <HostCard>
      <UiPressable style={s.eventRow} onPress={() => actions.open(nextM.href)} accessibilityRole="link">
        <HostThumb uri={nextM.cover} small />
        <View style={s.eventCopy}><HostText kind="strong" lines={1}>{nextM.title}</HostText><HostText kind="meta" lines={1}>{t(nextM.line)}</HostText></View>
        <HostIcon name="right" size={14} color={c.ink2} />
      </UiPressable>
    </HostCard> : null}
    {todo.length ? <>
      <HostSection title={t(C.todoTitle)} detail={t({ t: C.countItems, p: { n: todo.length } })} />
      <HostCard>{todo.map((item) => <HostActionRow key={item.key} icon={item.icon} title={t(item.title)}
        subtitle={t(item.sub)} label={t(item.btn)} accent={!!item.tone} onPress={() => actions.open(item.href)} />)}</HostCard>
    </> : null}
    <Search query={query} filtered={filtered} actions={actions} t={t} />
    <HostCard>
      {data.rows.map((row) => <EventRow key={row.id} row={row} t={t} open={actions.open} />)}
      {!data.rows.length ? <HostText kind="sub">{t(C.noResults)}</HostText> : null}
      {data.more ? moreFailed
        ? <HostButton label={t(C.reload)} onPress={actions.more} style={s.moreRetry} />
        : <HostSkeletonRow first="100%" second="60%" trailing /> : null}
    </HostCard>
    {outreach ? <>
      <HostSection title={t(C.outreach)} detail={outreach.eventTitle} />
      <HostCard><HostActionRow icon="users" title={t(C.importTitle)} subtitle={t(C.importSub)}
        label={t(C.importBtn)} onPress={() => actions.open(outreach.href)} /></HostCard>
    </> : null}
    <NewEvent data={data} t={t} actions={actions} />
    {ended ? <>
      <HostSection title={t(C.endedTitle)} detail={t(ended.note)} />
      <HostCard><View style={s.rings}>
        {([[ended.checkIn, C.rateCheckIn], [ended.follow, C.rateFollow]] as const).map(([value, title], i) =>
          <View key={i} style={s.ringCell}>
            <NsRing percent={value ?? 0} label="" />
            <View style={s.ringCopy}>
              <HostText kind="strong" style={s.ringNumber}>{value ?? "—"}{value != null ? <HostText kind="meta" style={s.ringPercent}>%</HostText> : null}</HostText>
              <HostText kind="meta" style={s.ringLabel}>{t(title)}</HostText>
            </View>
          </View>)}
      </View></HostCard>
    </> : null}
  </>;
}

export function NsHostCenterView({ data, actions, query = "", filtered = false, offset, moreFailed = false }: {
  data: CenterData; actions: HostCenterActions; query?: string; filtered?: boolean; offset?: number | undefined; moreFailed?: boolean;
}) {
  const { language } = useOrbitLocale();
  const { s } = useStyles();
  const { bottom } = useSafeAreaInsets();
  const bottomPadding = nsSize.bottom + Math.max(0, bottom + nsSize.tabAboveSafeArea - 14);
  const t = (message: HostMessage) => hostMessage(message, language);
  return <HostPage nav={{ backLabel: t(C.back), onBack: actions.back }} testID="host-center" bottomPadding={bottomPadding}
    {...(offset !== undefined ? { offset } : {})}
    {...(data.more && !moreFailed && actions.more ? { onEndReached: actions.more } : {})} footer={<NsTabBar active="events" />}>
    <HostTitle title={t(C.title)} />
    {data.state === "empty" ? <EmptyCenter data={data} actions={actions} t={t} /> : null}
    {data.state === "list" ? <List data={data} actions={actions} t={t} query={query} filtered={filtered} moreFailed={moreFailed} /> : null}
    {data.state === "error" ? <><RetryCenter t={t} retry={actions.retry} /><NewEvent data={data} t={t} actions={actions} /></> : null}
    {data.state === "loading" ? <>
      <HostCard style={s.topBones}><HostBone width="30%" /><HostBone width="40%" height={40} />
        <HostSkeletonRow first="70%" second="40%" /></HostCard>
      <Search query={query} filtered={filtered} actions={actions} t={t} />
      <HostCard>{[0, 1, 2, 3, 4].map((i) => <HostSkeletonRow key={i} />)}</HostCard>
    </> : null}
  </HostPage>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  subtitle: { marginTop: -8, paddingHorizontal: 14 },
  summaryNumber: { lineHeight: 20 },
  eventRow: { flexDirection: "row", gap: 10, alignItems: "center", paddingVertical: 9 },
  eventCopy: { flex: 1, gap: 2, minWidth: 0 },
  eventMeta: { gap: 6, flexDirection: "row", alignItems: "center" },
  eventCounts: { alignItems: "flex-end", gap: 1, transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] },
  rowNum: { letterSpacing: -0.28, fontVariant: ["tabular-nums"] },
  start: { alignSelf: "flex-start" },
  when: { flexShrink: 1, marginRight: -1 / 3 },
  tool: { height: 40, flexDirection: "row", alignItems: "center", gap: 8 },
  search: { height: 32, flex: 1, borderRadius: 999, backgroundColor: c.ctlBg, boxShadow: c.liftSm, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  searchText: { flex: 1, height: 20, justifyContent: "center" },
  searchPlaceholder: { color: c.ink2 },
  input: { color: c.ink, fontFamily: nsFont.regular, fontSize: 14, height: 20, padding: 0, transform: [{ translateY: -4 / 3 }] },
  tiles: { flexDirection: "row", gap: 8 },
  tile: { flex: 1, minWidth: 0, padding: 10, borderRadius: 12, gap: 4, backgroundColor: c.well },
  tileIcon: { width: 28, height: 28, borderRadius: 14, marginBottom: 2, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "#2a2a2f" : c.card },
  guide: { gap: 10 },
  band: { gap: 4 },
  bandTitle: { lineHeight: 22 },
  kicker: { color: dark ? c.acc : c.accInk },
  steps: { gap: 8 },
  step: { flexDirection: "row", gap: 10 },
  stepCircle: { width: 24, height: 24, borderRadius: 12, boxShadow: `inset 0 0 0 1.5px ${c.acc}`, alignItems: "center", justifyContent: "center" },
  stepCopy: { flex: 1 },
  guideActions: { flexDirection: "row", gap: 8, justifyContent: "flex-end" },
  sample: { opacity: 0.45 },
  topBones: { gap: 8 },
  retry: { alignItems: "center", gap: 6, paddingTop: 18, paddingHorizontal: 8, paddingBottom: 8 },
  retryIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: c.well, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  retryTitle: { fontSize: 18, lineHeight: 26, fontWeight: "600", textAlign: "center" },
  retrySub: { textAlign: "center" },
  retryButton: { alignSelf: "stretch", marginTop: 12 },
  moreRetry: { alignSelf: "center", marginTop: 8 },
  rings: { flexDirection: "row", gap: 10 },
  ringCell: { flex: 1, gap: 10, flexDirection: "row", alignItems: "center" },
  ringCopy: { gap: 1 },
  ringPercent: { fontWeight: "400" },
  ringNumber: { fontSize: 18, lineHeight: 26, transform: [{ translateY: -2 / 3 }] },
  ringLabel: { transform: [{ translateY: 1 / 3 }] },
}));
