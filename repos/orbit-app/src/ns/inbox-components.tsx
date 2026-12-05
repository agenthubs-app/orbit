// NS 受信箱（inbox-iorbit-mobile.html 画板 1–6）新出现的类，App 版。数值 = 画板逐元素 getComputedStyle（浅 / 深，2026-11-30 抽取）。
// 通用的 .card / .avM / .ptag / .mw-sk 在 ./components.tsx，.mw-sub 在 ./task-components.tsx，.mw-sec / .btn3.xs 在 ./home-components.tsx，
// .mw-sheet 在 ./controls.tsx。这里放：.mw-tabs > .seg3（带数字）· .lsrch（全宽搜索 32）· .mw-tool .btn3（40 浮起按钮）·
// .mw-row（对话行 / 通知行）· .card.mw-nudge（確認待ち）· .mw-smph / .mw-empty.l（新用户）· .mw-ml > .mw-mi（单选面板行）·
// 通知の詳細 面板的 .mw-line / .mw-kv(.t) / .mw-stack.s · 整页对话（.mw-nav .who · 对象小卡 · .dd · .bb · .apt · .mw-actbar）。
import { BlurView } from "expo-blur";
import { useState, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent, type RefreshControlProps } from "react-native";
import type { ReactElement } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { useMobileViewport } from "../platform/use-mobile-viewport";
import { NsAvatar, NsCard, NsTag, type NsTagTone } from "./components";
import type { NsAvatarChoice } from "./human";
import { interHas } from "./inter-coverage";
import { NsText, useNsFontsReady } from "./NsText";
import { createNsStyles } from "./theme";
import { nsSize } from "./tokens";

const px = (n: number) => n as IconSize;
const cjk = (text: string) => [...text].some((ch) => !interHas(ch.codePointAt(0)!));

/** .mw-tabs > .seg3：两段页签（文字 + 数字块）。选中 = 白块浮起（深色 #2A2A2F + 细线），数字块主色白字；未选 = 灰字、数字块淡底。 */
export function NsSegTabs<K extends string>({ items, value, onChange }: { items: readonly { key: K; label: string; count: number }[]; value: K; onChange: (key: K) => void }) {
  const { s } = useStyles();
  return (
    <View style={s.tabs}>
      <View style={s.seg}>
        {items.map((it) => {
          const on = it.key === value;
          return (
            <UiPressable key={it.key} testID={`ns-inbox-tab-${it.key}`} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on} accessibilityLabel={`${it.label} ${it.count}`}
              onPress={() => onChange(it.key)} style={[s.segItem, on && s.segOn]}>
              <NsText maxFontSizeMultiplier={1} style={[s.segText, on && s.segTextOn]}>{it.label}</NsText>
              <View style={[s.segN, on && s.segNOn]}><NsText maxFontSizeMultiplier={1} style={[s.segNText, on && s.segNTextOn]}>{it.count}</NsText></View>
            </UiPressable>
          );
        })}
      </View>
    </View>
  );
}

/** .mw-tool > .lsrch：全宽搜索框（32 胶囊、浮起 --lift-sm）。原生输入框只能一种字体：空着时用 NsText 叠一层占位（同 NsInputButton）。 */
export function NsSearchBox({ value, onChangeText, placeholder, testID = "ns-search" }: { value: string; onChangeText: (text: string) => void; placeholder: string; testID?: string }) {
  const { s, c } = useStyles();
  return (
    <View style={s.tool}>
      <View style={s.search}>
        <Icon name="search" size={px(14)} color={c.ink2} />
        <View style={s.grow}>
          {value ? null : <View pointerEvents="none" style={s.searchPh}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.searchPhText}>{placeholder}</NsText></View>}
          <TextInput testID={testID} value={value} onChangeText={onChangeText} accessibilityLabel={placeholder} returnKeyType="search" clearButtonMode="while-editing" autoCorrect={false}
            maxFontSizeMultiplier={1} style={s.searchInput} />
        </View>
      </View>
    </View>
  );
}

/** .mw-tool .btn3：40 高浮起按钮（14/600 墨色，图标 14，间距 5）。iconAfter = 「種類：すべて ▾」。 */
export function NsToolButton({ label, a11yLabel, icon, iconAfter = false, onPress, disabled = false, testID }: { label: string; /** 读屏名（如「すべて既読 · 要联网」）；默认 = label。 */ a11yLabel?: string | undefined; icon: IconName; iconAfter?: boolean; onPress: () => void; disabled?: boolean; testID?: string }) {
  const { s, c } = useStyles();
  const ic = <Icon name={icon} size={px(14)} color={c.ink} />;
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={a11yLabel ?? label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.tbtn, pressed && s.pressed, disabled && s.dim]}>
      {iconAfter ? null : ic}
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.tbtnText, s.shrink]}>{label}</NsText>
      {iconAfter ? ic : null}
    </UiPressable>
  );
}

export function NsToolRow({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.toolRow}>{children}</View>;
}

/** .mw-row（对话）：头像 · 名字 / 最后一句 · 右：时间（未读 = 14/600 墨色 + .ub 未读数胶囊，否则 12 灰）。 */
export function NsThreadRow({ initial, seed, choice, name, preview, time, unread, onPress, sample = false, testID }: {
  initial: string; seed?: string | undefined; choice?: NsAvatarChoice | null | undefined; name: string; preview: string; time: string; unread: number; onPress?: (() => void) | undefined; sample?: boolean; testID?: string;
}) {
  const { s } = useStyles();
  const body = (
    <>
      <NsAvatar text={initial} seed={seed} choice={choice} well={sample} />
      <View style={s.rowMain}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{name}</NsText>
        <View style={s.rowSub}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small}>{preview}</NsText></View>
      </View>
      {unread ? (
        <View style={s.rowEnd}>
          <NsText maxFontSizeMultiplier={1} style={s.rowWhen}>{time}</NsText>
          <View style={s.ub}><NsText maxFontSizeMultiplier={1} style={s.ubText}>{unread}</NsText></View>
        </View>
      ) : <View style={s.rowEnd}><NsText maxFontSizeMultiplier={1} style={s.small}>{time}</NsText></View>}
    </>
  );
  return onPress
    ? <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={`${name} ${preview} ${time}`} onPress={onPress} style={s.row}>{body}</UiPressable>
    : <View testID={testID} style={s.row}>{body}</View>;
}

/** .mw-row（通知）：.mw-ic 32 圆图标 · 标题 / 种类标签 + 理由 · 右：时间 + 未读点 .ud。 */
export function NsNotifRow({ icon, title, kind, tone, sub, time, unread, unreadLabel, onPress, testID }: {
  icon: IconName; title: string; kind: string; tone: NsTagTone; sub: string; time: string; unread: boolean; unreadLabel?: string; onPress: () => void; testID?: string;
}) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={`${title} ${kind} ${sub} ${time}`} onPress={onPress} style={s.row}>
      <View style={s.ic}><Icon name={icon} size={px(15)} color={c.ink2} /></View>
      <View style={s.rowMain}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{title}</NsText>
        <View style={s.rowSub}>
          <NsTag label={kind} tone={tone} />
          {sub ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small, s.shrink]}>{sub}</NsText> : null}
        </View>
      </View>
      <View style={s.rowEnd}>
        <NsText maxFontSizeMultiplier={1} style={s.small}>{time}</NsText>
        {unread ? <View accessibilityLabel={unreadLabel} style={s.ud} /> : null}
      </View>
    </UiPressable>
  );
}

/** .card.mw-list（标题行没有）：一张卡里的名单。 */
export function NsPlainList({ children, testID }: { children: ReactNode; testID?: string }) {
  const { s } = useStyles();
  return <NsCard {...(testID ? { testID } : {})} style={s.list}>{children}</NsCard>;
}

/** .card.mw-nudge（受信箱「確認待ち」）：18/26 标题 · 12/18 灰字一行（上贴 −4）· 脚 右对齐 XS 按钮（上 10）。 */
export function NsDecisionNudge({ title, sub, buttons, testID }: { title: string; sub: string; buttons: ReactNode; testID?: string }) {
  const { s } = useStyles();
  return (
    <NsCard {...(testID ? { testID } : {})} style={s.nudge}>
      <NsText maxFontSizeMultiplier={1} style={s.h4}>{title}</NsText>
      {sub ? <NsText maxFontSizeMultiplier={1} style={s.p}>{sub}</NsText> : null}
      <View style={s.ft}>{buttons}</View>
    </NsCard>
  );
}

/** .mw-smph：示例行上方的「サンプル」标签（圆点 = ink4）。 */
export function NsSampleHead({ label }: { label: string }) {
  const { s } = useStyles();
  return (
    <View style={s.smph}>
      <View style={s.tag}><View style={[s.tagDot, s.tagDotSample]} /><NsText maxFontSizeMultiplier={1} style={s.tagText}>{label}</NsText></View>
    </View>
  );
}

/** .mw-empty.l：左对齐的空状态（14/600 一句 · 12/18 灰字 · 右对齐 24 高小按钮行，上 10）。 */
export function NsEmptyLeft({ title, line, buttons }: { title: string; line: string; buttons?: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={s.emptyL}>
      {title ? <NsText maxFontSizeMultiplier={1} style={s.rowTitle}>{title}</NsText> : null}
      {line ? <NsText maxFontSizeMultiplier={1} style={[s.p2, s.lineMax]}>{line}</NsText> : null}
      {buttons ? <View style={s.btns}>{buttons}</View> : null}
    </View>
  );
}

/** .mw-empty（居中）：.mw-ic 图标 · 一句粗体 · 一句灰字（该当なし / 没有通知）。 */
export function NsEmptyCenter({ icon, title, line }: { icon?: IconName | undefined; title: string; line?: string | undefined }) {
  const { s, c } = useStyles();
  return (
    <View style={s.emptyC}>
      {icon ? <View style={s.ic}><Icon name={icon} size={px(15)} color={c.ink2} /></View> : null}
      <NsText maxFontSizeMultiplier={1} style={s.rowTitle}>{title}</NsText>
      {line ? <NsText maxFontSizeMultiplier={1} style={s.p2}>{line}</NsText> : null}
    </View>
  );
}

/** .mw-btns 里的 .btnS / .btnP（24 高 · 12/600 · 6 圆角 · 左右 8；btnS = 卡面 + 1px 细线，不浮起）。 */
export function NsTinyButton({ label, icon, primary = false, onPress, testID }: { label: string; icon?: IconName | undefined; primary?: boolean; onPress: () => void; testID?: string }) {
  const { s, c } = useStyles();
  const color = primary ? "#FFFFFF" : c.ink;
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={[s.tiny, primary ? s.tinyP : s.tinyS]}>
      {icon ? <Icon name={icon} size={px(12)} color={color} /> : null}
      <NsText maxFontSizeMultiplier={1} style={[s.tinyText, { color }]}>{label}</NsText>
    </UiPressable>
  );
}

/** .mw-ml > .mw-mi：单选面板行（48 高，选中 = 600 + 右侧主色对勾）。点选即关闭由调用方做。 */
export function NsRadioList<K extends string>({ items, value, onPick }: { items: readonly { key: K; label: string }[]; value: K; onPick: (key: K) => void }) {
  const { s, c, dark } = useStyles();
  return (
    <View style={s.ml}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <UiPressable key={it.key} testID={`ns-radio-${it.key}`} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={it.label} onPress={() => onPick(it.key)} style={s.mi}>
            <NsText maxFontSizeMultiplier={1} style={[s.miText, on && s.miTextOn]}>{it.label}</NsText>
            {on ? <Icon name="check" size={px(16)} color={dark ? c.acc : c.acc} /> : null}
          </UiPressable>
        );
      })}
    </View>
  );
}

/** 通知の詳細 面板：.mw-line（.mw-ic 32 + 14/600 标题）· .mw-kv 三行 · .mw-stack.s 按钮（次要一排两等分，推荐一排撑满，36 高）。 */
export function NsNotifDetailBody({ icon, title, kindLabel, kind, tone, whyLabel, why, sourceLabel, source, secondary, primary }: {
  icon: IconName; title: string; kindLabel: string; kind: string; tone: NsTagTone;
  whyLabel: string; why: string; sourceLabel: string; source: { icon: IconName; text: string } | null;
  secondary: readonly { key: string; label: string; onPress: () => void }[]; primary: readonly { key: string; label: string; onPress: () => void }[];
}) {
  const { s, c } = useStyles();
  return (
    <>
      <View style={s.dline}>
        <View style={s.ic}><Icon name={icon} size={px(15)} color={c.ink2} /></View>
        <NsText maxFontSizeMultiplier={1} style={[s.rowTitle, s.shrink]}>{title}</NsText>
      </View>
      <View>
        <View style={s.kv}><NsText maxFontSizeMultiplier={1} style={s.kvL}>{kindLabel}</NsText><View style={s.kvV}><NsTag label={kind} tone={tone} /></View></View>
        {why ? <View style={[s.kv, s.kvT]}><NsText maxFontSizeMultiplier={1} style={[s.kvL, s.kvLT]}>{whyLabel}</NsText><NsText maxFontSizeMultiplier={1} style={[s.kvV, s.kvText]}>{why}</NsText></View> : null}
        {source ? (
          <View style={[s.kv, s.kvT]}>
            <NsText maxFontSizeMultiplier={1} style={[s.kvL, s.kvLT]}>{sourceLabel}</NsText>
            <View style={s.kvV}>
              {/* 行内 svg 14（墨迹在行顶下 3）+ 文字；两行时第二行从左边起。RN 的行内 View 会把首行撑高，改为：图标绝对定位，
                  文字前垫两个 en space（Inter 0.5em × 2 = 14）。 */}
              <View style={s.srcIcon}><Icon name={source.icon} size={px(14)} color={c.ink2} /></View>
              <NsText maxFontSizeMultiplier={1} style={s.kvText}><NsText style={s.srcPad}>{"\u2002\u2002"}</NsText>{source.text}</NsText>
            </View>
          </View>
        ) : null}
      </View>
      {secondary.length || primary.length ? (
        <View style={s.stack}>
          {secondary.length ? <View style={s.sft}>{secondary.map((b) => <SheetButton key={b.key} label={b.label} onPress={b.onPress} testID={`ns-notif-act-${b.key}`} />)}</View> : null}
          {primary.length ? <View style={s.sft}>{primary.map((b) => <SheetButton key={b.key} label={b.label} onPress={b.onPress} primary testID={`ns-notif-act-${b.key}`} />)}</View> : null}
        </View>
      ) : null}
    </>
  );
}

function SheetButton({ label, onPress, primary = false, testID }: { label: string; onPress: () => void; primary?: boolean; testID?: string }) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[s.sbtn, primary ? s.sbtnP : s.sbtnS]}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.sbtnText, primary && s.white]}>{label}</NsText>
    </UiPressable>
  );
}

/** 离线：本机副本「截至 …」的一行（同旧 OfflineNotice / MessagesOfflineNotice 的文案；设计稿没画离线态，用 .mw-note 口径 12/18 灰字）。
 *  queued = 这页的消息离线时进发件箱（「接続後に送信します」那一句）。 */
export function NsOfflineLine({ lastSyncedAt, queued = false, t, language }: { lastSyncedAt: string | null; queued?: boolean; t: (key: never, values?: Record<string, string>) => string; language: string }) {
  const { s } = useStyles();
  const time = lastSyncedAt && Number.isFinite(Date.parse(lastSyncedAt))
    ? new Date(lastSyncedAt).toLocaleString(language === "en" ? "en-US" : language === "ja" ? "ja-JP" : "zh-CN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;
  const key = queued ? (time ? "inbox.offlineQueuedSnapshot" : "inbox.offlineQueuedNoSnapshot") : (time ? "sync.offlineSnapshot" : "sync.offlineNoSnapshot");
  return <View style={s.offline}><NsText accessibilityRole="alert" maxFontSizeMultiplier={1} style={s.p2}>{t(key as never, time ? { time } : undefined)}</NsText></View>;
}

// ——— 整页对话（画板 2）———

/** 整页对话的骨架：固定 .mw-nav（‹ 受信箱 · 对方头像 / 名字 / 会社 · 铃铛 36），下面一列，底部固定 .mw-actbar（不画标签栏）。
 *  顶栏滚动后同 NsStackScreen（页面底色 88% + 毛玻璃 + 细线）；键盘弹起时操作条贴在键盘上方（app-diff「键盘」一行）。 */
export function NsThreadFrame({ backLabel, iconBack = false, onBack, who, bell, children, actbar, refreshControl, initialOffset = 0, testID }: {
  backLabel: string; onBack: () => void;
  iconBack?: boolean;
  who: { initial: string; seed?: string | undefined; name: string; sub?: string | null | undefined } | null;
  bell: { label: string; muted: boolean; onPress: () => void } | null;
  children: ReactNode; actbar: ReactNode; refreshControl?: ReactElement<RefreshControlProps>; initialOffset?: number; testID?: string;
}) {
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => { const next = event.nativeEvent.contentOffset.y > 0; if (next !== scrolled) setScrolled(next); };
  const headerBottom = insets.top + nsSize.top + 44;
  if (!fontsReady) return <View testID={testID} style={s.root} />;
  return (
    <View testID={testID} style={s.root}>
      <ScrollView onScroll={onScroll} scrollEventThrottle={16} {...(initialOffset > 0 ? { contentOffset: { x: 0, y: initialOffset } } : {})}
        {...(refreshControl ? { refreshControl } : {})} scrollIndicatorInsets={{ top: headerBottom - insets.top }}
        // .mw-v：padding 8 14 150（给底部操作条）、间距 10；nav 下 −2。
        contentContainerStyle={[s.content, { paddingTop: headerBottom - 2 + nsSize.gap, paddingBottom: 150 + Math.max(0, insets.bottom - 26) }]}
        keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View pointerEvents="box-none" style={[s.header, { height: headerBottom, paddingTop: insets.top + nsSize.top }]}>
        {scrolled ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.headerBg]}>
            {Platform.OS === "web" ? null : <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg }]} />
          </View>
        ) : null}
        <View style={s.nav}>
          <UiPressable testID="ns-nav-back" accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} hitSlop={4} style={s.bk}>
            <Icon name="left" size={px(18)} color={c.ink2} />
            {iconBack ? null : <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.bkText}>{backLabel}</NsText>}
          </UiPressable>
          <View style={s.who}>
            {who ? <>
              <NsAvatar text={who.initial} seed={who.seed} />
              <View style={s.whoText}>
                <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{who.name}</NsText>
                {who.sub ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.whoSub}>{who.sub}</NsText> : null}
              </View>
            </> : null}
          </View>
          {bell ? (
            <UiPressable testID="ns-thread-bell" accessibilityRole="switch" accessibilityState={{ checked: !bell.muted }} accessibilityLabel={bell.label} onPress={bell.onPress} hitSlop={4}
              style={({ pressed }) => [s.ib, pressed && s.pressed, bell.muted && s.muted]}>
              <Icon name="bell" size={px(16)} color={c.ink2} />
            </UiPressable>
          ) : null}
        </View>
      </View>
      {actbar}
    </View>
  );
}

/** 对方的对象小卡（.card：.mw-line 要点标签 · .mw-kv 求めていること / 出会い · .mw-line 右「人物ページ ›」）。没有可画的就不画。 */
export function NsThreadObjectCard({ tags, facts, profile }: {
  tags: readonly { label: string; tone: NsTagTone }[]; facts: readonly { label: string; value: string }[]; profile: { label: string; onPress: () => void } | null;
}) {
  const { s, c } = useStyles();
  if (!tags.length && !facts.length && !profile) return null;
  return (
    <NsCard testID="ns-thread-object" style={s.obj}>
      {tags.length ? <View style={s.line}>{tags.map((g) => <NsTag key={g.label} label={g.label} tone={g.tone} />)}</View> : null}
      {facts.map((f) => (
        <View key={f.label} style={s.kv}><NsText maxFontSizeMultiplier={1} style={s.kvL}>{f.label}</NsText><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.kvV, s.kvText]}>{f.value}</NsText></View>
      ))}
      {profile ? (
        <View style={s.line}>
          <View style={s.grow} />
          <UiPressable testID="ns-thread-profile" accessibilityRole="link" accessibilityLabel={profile.label} onPress={profile.onPress} hitSlop={8} style={s.link}>
            <NsText maxFontSizeMultiplier={1} style={s.small}>{profile.label}</NsText>
            <Icon name="right" size={px(12)} color={c.ink2} />
          </UiPressable>
        </View>
      ) : null}
    </NsCard>
  );
}

/** .msgs.mw-msgs：消息列（间距 12，上下 4）。 */
export function NsMessages({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.msgs}>{children}</View>;
}

/** .dd：日期分隔（两侧 1px 细线 + 12 灰字；line-height normal：纯数字 15 高、含日文 17 高）。onPress = 「過去のメッセージ」等可点的一行。 */
export function NsDayDivider({ label, onPress }: { label: string; onPress?: (() => void) | undefined }) {
  const { s } = useStyles();
  const text = <NsText maxFontSizeMultiplier={1} style={[s.ddText, cjk(label) ? s.ddCjk : null]}>{label}</NsText>;
  return (
    <View style={s.dd}>
      <View style={s.ddLine} />
      {onPress ? <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}>{text}</UiPressable> : text}
      <View style={s.ddLine} />
    </View>
  );
}

/** .bb：气泡（宽 82%，对方 = 浅灰底靠左，自己 = 主色浅底靠右、下 8）+ 时间 12 灰（上 3）。tail = 气泡下另起一行的状态（送信待ち 等）。 */
export function NsBubble({ me, text, time, label, tail }: { me: boolean; text: string; time: string; label?: string; tail?: ReactNode }) {
  const { s } = useStyles();
  return (
    <View accessibilityLabel={label} style={[s.bb, me && s.bbMe]}>
      <View style={[s.bt, me && s.btMe]}><NsText selectable maxFontSizeMultiplier={1} style={s.btText}>{text}</NsText></View>
      <NsText maxFontSizeMultiplier={1} style={[s.bm, me && s.bmMe, cjk(time) ? s.ddCjk : null]}>{time}</NsText>
      {tail}
    </View>
  );
}

/** .apt：日程提案卡（卡面 16 圆角 · 内边距 14 · 间距 10）：.ah 图标 + 「日程の提案」+ 一句 · .mw-choice 时间（32 高）· .af 右对齐 XS 按钮。 */
export function NsAppointmentFrame({ title, meta, children, foot, dim = false, testID }: { title: string; meta: string; children?: ReactNode; foot?: ReactNode; dim?: boolean; testID?: string }) {
  const { s, c, dark } = useStyles();
  return (
    <View testID={testID} style={[s.apt, dim && s.dim]}>
      <View style={s.ah}>
        <Icon name="calendar" size={px(14)} color={dark ? c.accInk : c.accInk} />
        <NsText maxFontSizeMultiplier={1} style={s.ahTitle}>{title}</NsText>
        {meta ? <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small, s.shrink]}>{meta}</NsText> : null}
      </View>
      {children}
      {foot ? <View style={s.af}>{foot}</View> : null}
    </View>
  );
}

/** .mw-choice > .mw-chip（日程提案卡里的时间：未选 = 浅灰底无描边；选中 = 主色浅底 + 主色细边 + 600）。 */
export function NsSlotChips({ items, value, onPick, disabled = false }: { items: readonly { key: string; label: string }[]; value: string | null; onPick: (key: string) => void; disabled?: boolean }) {
  const { s } = useStyles();
  return (
    <View style={s.choice}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <UiPressable key={it.key} accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} disabled={disabled} accessibilityLabel={it.label} onPress={() => onPick(it.key)} style={[s.chip, on && s.chipOn]}>
            <NsText maxFontSizeMultiplier={1} style={[s.chipText, on && s.chipTextOn]}>{it.label}</NsText>
          </UiPressable>
        );
      })}
    </View>
  );
}

/** .mw-actbar：底部固定回复条（卡面 · 上 1px 细线 · 内边距 10 14 26）：.mw-cmp 一行输入（随内容长高，最多 6 行）+ 「下書きを保存 / 送信」两等分。 */
export function NsReplyBar({ value, onChangeText, placeholder, editable, saveLabel, onSave, saveDisabled, sendLabel, onSend, sendDisabled, note, status, inline = false }: {
  value: string; onChangeText: (text: string) => void; placeholder: string; editable: boolean;
  saveLabel: string; onSave: () => void; saveDisabled: boolean; sendLabel: string; onSend: () => void; sendDisabled: boolean; note?: string | null | undefined;
  status?: ReactNode;
  inline?: boolean;
}) {
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  const { keyboardVisible } = useMobileViewport();
  const { width } = useWindowDimensions();
  // .bts：两个按钮 flex 1 1 0 + border-box（先各留左右内边距 12 / 14，剩下平分）——同 NsButtonRow 的算法，行宽 = 屏宽 − 28。
  const share = (width - 28 - 8 - 24 - 28) / 2;
  const form = (
    <View testID="ns-reply-bar" style={[s.actbar, !status && s.replyDock, { paddingBottom: keyboardVisible ? 10 : Math.max(26, insets.bottom) }]}>
      {note ? <NsText accessibilityRole="alert" maxFontSizeMultiplier={1} style={inline ? s.inlineNote : s.small}>{note}</NsText> : null}
      <View style={[s.cmp, inline && s.cmpInline]}>
        {value ? null : <View pointerEvents="none" style={s.cmpPh}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.cmpText, { color: c.ink2 }]}>{placeholder}</NsText></View>}
        <TextInput testID="ns-reply-input" value={value} onChangeText={onChangeText} editable={editable} multiline accessibilityLabel={placeholder}
          maxFontSizeMultiplier={1} style={s.cmpInput} />
        {inline ? <>
          <UiPressable testID="ns-reply-save" accessibilityRole="button" accessibilityLabel={saveLabel} disabled={saveDisabled} onPress={onSave}
            hitSlop={6} style={[s.inlineSave, saveDisabled && s.dim]}>
            <NsText maxFontSizeMultiplier={1} style={[s.sbtnText, s.inlineSaveText]}>{saveLabel}</NsText>
          </UiPressable>
          <UiPressable testID="ns-reply-send" accessibilityRole="button" accessibilityLabel={sendLabel} disabled={sendDisabled} onPress={onSend}
            hitSlop={6} style={[s.inlineSend, sendDisabled && s.dimSend]}>
            <Icon name="send" size={px(15)} color={dark ? c.pg : c.logoBg} />
          </UiPressable>
        </> : null}
      </View>
      {inline ? null : <View style={s.bts}>
        <UiPressable testID="ns-reply-save" accessibilityRole="button" accessibilityLabel={saveLabel} accessibilityState={{ disabled: saveDisabled }} disabled={saveDisabled} onPress={onSave}
          style={[s.abtn, s.abtnS, { width: 24 + share }, saveDisabled && s.dim]}>
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.sbtnText}>{saveLabel}</NsText>
        </UiPressable>
        <UiPressable testID="ns-reply-send" accessibilityRole="button" accessibilityLabel={sendLabel} accessibilityState={{ disabled: sendDisabled }} disabled={sendDisabled} onPress={onSend}
          style={[s.abtn, s.sbtnP, { width: 28 + share }, sendDisabled && s.dimSend]}>
          <Icon name="send" size={px(15)} color="#FFFFFF" />
          <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.sbtnText, s.white]}>{sendLabel}</NsText>
        </UiPressable>
      </View>}
    </View>
  );
  return status ? <View style={s.replyDock}>
    <View pointerEvents="none" style={s.replyStatus}>{status}</View>
    {form}
  </View> : form;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1 },
  replyDock: { position: "absolute", left: 0, right: 0, bottom: 0 },
  replyStatus: { paddingHorizontal: 14, marginBottom: 10, zIndex: 1 },
  shrink: { flexShrink: 1 },
  dim: { opacity: 0.5 },
  dimSend: { opacity: 0.85 },
  white: { color: "#FFFFFF" },
  pressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
  muted: { opacity: 0.45 },
  small: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  // .mw-tabs：36 高一行；.seg3 内边距 3、间距 2、圆角 10（浅 = 暖灰槽 + 内凹阴影；深 = 纯黑 + 1px .08）。
  tabs: { height: 36, flexDirection: "row" },
  seg: { flexDirection: "row", alignItems: "center", gap: 2, padding: 3, borderRadius: 10,
    backgroundColor: dark ? "#000000" : "#E9E5DD", boxShadow: dark ? "0 0 0 1px rgba(255, 255, 255, 0.08)" : "inset 0 1px 2px 0 rgba(59, 39, 20, 0.10)" },
  segItem: { height: 28, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, borderRadius: 8 },
  segOn: { backgroundColor: dark ? "#2A2A2F" : "#FFFFFF", boxShadow: dark ? "0 0 0 1px rgba(255, 255, 255, 0.12)" : c.liftSm },
  segText: { color: dark ? "#9A9AA2" : c.ink2, fontSize: 12, lineHeight: 20 },
  segTextOn: { color: dark ? "#F2F2F4" : c.ink, fontWeight: "600" },
  segN: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 4, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "rgba(255, 255, 255, 0.10)" : "rgba(28, 14, 57, 0.07)" },
  segNOn: { backgroundColor: c.acc },
  segNText: { color: dark ? "#C9C9CF" : c.ink, fontSize: 12, lineHeight: 18, fontWeight: "600", textAlign: "center" },
  segNTextOn: { color: "#FFFFFF", fontWeight: "400" },
  tool: { height: 32, flexDirection: "row", alignItems: "center" },
  toolRow: { height: 40, flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "space-between" },
  search: { flex: 1, height: 32, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  searchPh: { position: "absolute", left: 0, right: 0, top: 6, height: 20 },
  searchPhText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
  // 原生输入框按 Noto 的 ascent / descent 垂直居中，设计稿 14/20 的基线按 Inter 支柱：上移 4/3pt（同 NsSearchToolbar）。
  searchInput: { height: 32, padding: 0, color: c.ink, fontSize: 14, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
  tbtn: { height: 40, flexShrink: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, borderRadius: 8, backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  tbtnText: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  list: { paddingVertical: 12, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 60 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  rowSub: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  // .r：grid、间距 1、右对齐（数字胶囊 / 未读点靠右）。
  rowEnd: { alignItems: "flex-end", gap: 1, flexShrink: 0 },
  rowWhen: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  // .ub：18 高胶囊、左右 5、圆角 9；深色画板是黑字。
  ub: { minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: c.acc },
  ubText: { color: dark ? "#000000" : "#FFFFFF", fontSize: 12, lineHeight: 18, fontWeight: "600", textAlign: "center" },
  ud: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.acc },
  ic: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  nudge: { paddingVertical: 12, paddingHorizontal: 14, gap: 10 },
  h4: { color: c.ink, fontSize: 18, lineHeight: 26, fontWeight: "600" },
  p: { color: c.ink2, fontSize: 12, lineHeight: 18, marginTop: -4 },
  p2: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  // .mw-empty.l span：max-width 300。
  lineMax: { maxWidth: 300 },
  ft: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, paddingTop: 10 },
  smph: { flexDirection: "row", alignItems: "center", gap: 8, height: 20, marginVertical: 2 },
  tag: { flexDirection: "row", alignItems: "center", gap: 5, height: 20, paddingHorizontal: 7, borderRadius: 6,
    backgroundColor: dark ? "transparent" : c.chipBg, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.12)" : c.chipRing}` },
  tagDot: { width: 7, height: 7, borderRadius: 3.5 },
  tagDotSample: { backgroundColor: c.ink4 },
  tagText: { color: dark ? "#EEEEF0" : c.ink, fontSize: 12, lineHeight: 20 },
  // .mw-empty.l：padding 8 0 2、间距 4；文字最宽 300。
  emptyL: { paddingTop: 8, paddingBottom: 2, gap: 4 },
  btns: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8, marginTop: 10 },
  emptyC: { alignItems: "center", gap: 4, paddingVertical: 12 },
  tiny: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6 },
  tinyS: { backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  tinyP: { backgroundColor: c.acc },
  tinyText: { fontSize: 12, lineHeight: 20, fontWeight: "600" },
  ml: { marginTop: -4 },
  offline: { paddingHorizontal: 12 },
  mi: { height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12 },
  miText: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20 },
  miTextOn: { fontWeight: "600" },
  dline: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 32 },
  kv: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4, minHeight: 36 },
  kvT: { alignItems: "flex-start" },
  kvL: { width: 84, color: c.ink2, fontSize: 12, lineHeight: 18 },
  kvLT: { paddingTop: 1 },
  kvV: { flex: 1, minWidth: 0, alignItems: "flex-start" },
  kvText: { color: c.ink, fontSize: 14, lineHeight: 20 },
  // 设计稿 svg 14 后文字起点在 +18.67（3x 量墨迹，2026-11-30）：两个 en space（各 7）再各加字距 7/3。
  srcPad: { letterSpacing: 7 / 3 },
  srcIcon: { position: "absolute", left: 0, top: 3, width: 14, height: 14 },
  stack: { gap: 6 },
  sft: { flexDirection: "row", gap: 8, paddingTop: 4 },
  sbtn: { flex: 1, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  sbtnS: { paddingHorizontal: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  sbtnP: { paddingHorizontal: 14, backgroundColor: c.acc },
  sbtnText: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  // 整页对话
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: nsSize.gutter, gap: nsSize.gap },
  header: { position: "absolute", left: 0, right: 0, top: 0, paddingLeft: 10, paddingRight: 8 },
  headerBg: { boxShadow: `0 1px 0 0 ${c.line}` },
  nav: { flexDirection: "row", alignItems: "center", gap: 4, height: 44, paddingLeft: 18, paddingRight: 14 },
  bk: { flexDirection: "row", alignItems: "center", gap: 2, height: 36, paddingLeft: 2, paddingRight: 8 },
  bkText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
  who: { flex: 1, minWidth: 0, height: 36, flexDirection: "row", alignItems: "center", gap: 8 },
  whoText: { flex: 1, minWidth: 0 },
  whoSub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  ib: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  obj: { paddingVertical: 12, paddingHorizontal: 14 },
  line: { flexDirection: "row", alignItems: "center", gap: 8, height: 28 },
  link: { flexDirection: "row", alignItems: "center", gap: 2 },
  msgs: { gap: 12, paddingVertical: 4 },
  dd: { flexDirection: "row", alignItems: "center", gap: 10 },
  ddLine: { flex: 1, height: 1, backgroundColor: c.line },
  // line-height: normal：纯 Inter（11/26、時刻）= 15；含日文（今日）Noto 参与 = 17、基线 14 → 15 行高 + 上补 2（同 .mw-axis）。
  ddText: { color: c.ink2, fontSize: 12, lineHeight: 15 },
  ddCjk: { paddingTop: 2 },
  bb: { maxWidth: "82%", alignSelf: "flex-start" },
  bbMe: { alignSelf: "flex-end", marginBottom: 8 },
  bt: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.well },
  btMe: { backgroundColor: dark ? "rgba(187, 168, 243, 0.16)" : c.accSoft },
  btText: { color: c.ink, fontSize: 14, lineHeight: 22 },
  bm: { marginTop: 3, color: c.ink2, fontSize: 12, lineHeight: 15 },
  bmMe: { textAlign: "right" },
  apt: { gap: 10, padding: 14, borderRadius: 16, backgroundColor: c.card, boxShadow: c.lift },
  ah: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  ahTitle: { color: c.ink, fontSize: 12, lineHeight: 20, fontWeight: "600" },
  choice: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  chip: { height: 32, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, borderRadius: 8, backgroundColor: c.well },
  chipOn: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
  chipText: { color: c.ink, fontSize: 12, lineHeight: 20 },
  chipTextOn: { color: dark ? c.acc : c.accInk, fontWeight: "600" },
  af: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  actbar: { gap: 8, paddingTop: 10, paddingHorizontal: 14, backgroundColor: c.card,
    boxShadow: `0 -1px 0 0 ${dark ? "rgba(255, 255, 255, 0.08)" : c.line}` },
  cmp: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingTop: 4, paddingBottom: 4, paddingLeft: 12, paddingRight: 6, borderRadius: 12,
    backgroundColor: dark ? c.well : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.12)" : c.line2}` },
  cmpInline: { gap: 4 },
  inlineSave: { minHeight: 24, paddingHorizontal: 8, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm, maxWidth: "44%" },
  inlineSaveText: { fontSize: 12 },
  inlineNote: { color: c.ink, fontWeight: "600", fontSize: 12, lineHeight: 18 },
  inlineSend: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.acc },
  cmpPh: { position: "absolute", left: 12, right: 6, top: 12, height: 20 },
  cmpText: { fontSize: 14, lineHeight: 20 },
  cmpInput: { flex: 1, minHeight: 36, maxHeight: 128, paddingTop: 8, paddingBottom: 8, paddingHorizontal: 0, color: c.ink, fontSize: 14, lineHeight: 20, fontFamily: "NotoSansJP-Regular" },
  bts: { flexDirection: "row", gap: 8 },
  abtn: { height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6 },
  abtnS: { paddingHorizontal: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
}));
