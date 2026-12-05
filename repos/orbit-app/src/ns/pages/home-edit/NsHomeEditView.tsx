// G2b · ホーム · 編集モード（overlays-settings-mobile 画板 41 / 90）与 ウィジェットを追加（画板 42）。只负责画；数据与保存在 NsHomeScreen。
// 编辑态 = 首页同一个 NsTabScreen（顶栏 / 标签栏不变），页名换「ホームを編集」+ 一句；工具行 = ウィジェットを追加 / 完了；KPI 固定（实线卡、只画数字）；
// 其余块收成「标题 + 缩略」的虚线小卡（把手 + ×），长按拖动 = 主色实线 + 浮起 + 微倾，落点 = 主色浅底「ここに移動」；列末一个空位。
// 数值 = Chrome 对画板逐元素 getComputedStyle（kit/ns-mobile-ext-mwg.css .mwg-ed / .mwg-wth / .mwg-cvs，ns-mobile.css .mw-slot / .mw-note / .mw-st）。
import { useRef, useState, type ReactNode } from 'react';
import { Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { Icon, type IconName, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import Svg, { Path } from '../../../components/ui/svg';
import type { OrbitLanguage } from '../../../api/contract/language';
import { NsListCard, NsMiniStats, NsPageSub, type NsMiniStat } from '../../home-components';
import { NsText } from '../../NsText';
import { NsDashedBorder } from '../../NsDashedBorder';
import { NsTabScreen, type NsShellProps } from '../../NsTabScreen';
import { SettingsButton, SettingsFrame, SettingsStatus } from '../../settings-components';
import { createNsStyles } from '../../theme';
import { heCopy, isNsOptional, type NsHomeKey, type NsHomeOptionalKey } from './ns-home-edit-model';

const px = (n: number) => n as IconSize;
const GAP = 10;
const SLOT_H = 50;

/** kit 图标「grip」（6 个点；App 图标集里没有）。 */
function Grip({ color }: { color: string }) {
  return <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round"><Path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" /></Svg>;
}

/** .mwg-wth：小卡缩略（白纸 + 一点主色）；cover = 真实封面。 */
export function HeThumb({ icon, cover }: { icon?: IconName | undefined; cover?: string | null | undefined }) {
  const { s, c } = useStyles();
  if (cover) return <View style={[s.wth, s.wthCover]}><Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMode="cover" /></View>;
  return (
    <View style={s.wth}>
      {icon ? <Icon name={icon} size={px(10)} color={c.acc} /> : null}
      <View style={[s.wthLine, { width: 25.6 }]} /><View style={[s.wthLine, { width: 19.2 }]} /><View style={[s.wthLine, { width: 19.2 }]} />
    </View>
  );
}

const ICON: Record<NsHomeOptionalKey, IconName> = { pending: 'sparkle', week: 'calendar', memo: 'note', nextAction: 'flag' };
const LIB_ICON: Record<NsHomeKey, IconName> = { today: 'task', pastEvents: 'ticket', askOrbit: 'sparkle', intro: 'user', growNetwork: 'users', ...ICON };

/** 编辑小卡的缩略（.pv）：用真实封面 / 名片小插图，其余是骨架条。 */
function Preview({ k, covers }: { k: NsHomeKey; covers: readonly string[] }) {
  const { s, c } = useStyles();
  const bone = (key: string | number, style?: object) => <View key={key} style={[s.bone, style]} />;
  switch (k) {
    case 'today': return <View style={s.pv}><View style={s.ck} />{bone(1)}{bone(2)}</View>;
    case 'pastEvents': return (
      <View style={s.cvs}>{[0, 1, 2].map((i) => covers[i] ? <Image key={i} source={{ uri: covers[i] }} style={s.cv} resizeMode="cover" /> : <View key={i} style={[s.cv, { backgroundColor: c.well }]} />)}</View>
    );
    case 'intro': return <View style={s.pv}><HeThumb />{bone(1)}</View>;
    case 'growNetwork': return <View style={s.pv}>{bone(1, s.bone28)}{bone(2, s.bone28)}{bone(3, s.bone28)}</View>;
    case 'askOrbit': return <View style={s.pv}><Icon name="sparkle" size={px(16)} color={c.ink} />{bone(1)}</View>;
    case 'week': return <View style={s.pv}><Icon name="calendar" size={px(16)} color={c.ink} />{bone(1)}{bone(2)}</View>;
    default: return <View style={s.pv}><Icon name={ICON[k]} size={px(16)} color={c.ink} />{bone(1)}</View>;
  }
}

/** .mwg-ed：编辑小卡（把手 + 标题 + ×ホームから外す，下面一行缩略）。drag = 拖动中（主色实线 + 浮起 + 微倾）。 */
function EdCard({ k, title, covers, drag, onRemove, removeLabel, onLayout, gesture, lift }: {
  k: NsHomeKey; title: string; covers: readonly string[]; drag: boolean; onRemove: () => void; removeLabel: string;
  onLayout?: (e: LayoutChangeEvent) => void; gesture?: ReturnType<typeof Gesture.Pan> | undefined; lift?: object | undefined;
}) {
  const { s, c, dark } = useStyles();
  const body = (
    <Animated.View testID={`ns-home-edit-${k}`} onLayout={onLayout} style={[s.ed, !dark && { boxShadow: c.lift }, drag && s.edDrag, drag && !dark && s.edDragLight, drag && dark && { backgroundColor: c.well }, lift]}>
      {drag ? null : <NsDashedBorder radius={16} color={c.line2} />}
      <View style={s.h}>
        <Grip color={c.ink3} />
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.title}>{title}</NsText>
        <UiPressable testID={`ns-home-edit-remove-${k}`} accessibilityRole="button" accessibilityLabel={`${title} ${removeLabel}`} hitSlop={6} onPress={onRemove} style={s.x}>
          <Icon name="x" size={px(13)} color={c.ink2} />
        </UiPressable>
      </View>
      <Preview k={k} covers={covers} />
    </Animated.View>
  );
  return gesture ? <GestureDetector gesture={gesture}>{body}</GestureDetector> : body;
}

/** .mw-slot：拖放目标（tgt = 「ここに移動」主色浅底）/ 列末空位。 */
function Slot({ target, title, sub }: { target: boolean; title: string; sub?: string }) {
  const { s, c } = useStyles();
  return (
    <View style={[s.slot, target && s.slotTarget]}>
      <NsDashedBorder radius={14} color={target ? c.acc : c.line2} />
      <NsText maxFontSizeMultiplier={1} style={s.slotTitle}>{title}</NsText>
      {sub ? <NsText maxFontSizeMultiplier={1} style={s.slotSub}>{sub}</NsText> : null}
    </View>
  );
}

export interface NsHomeEditBodyProps {
  language: OrbitLanguage;
  /** 可见块（顺序）。 */
  keys: readonly NsHomeKey[];
  kpis: readonly NsMiniStat[];
  /** 過去のイベント 缩略用的真实封面（最多 3 张）。 */
  covers: readonly string[];
  onLibrary: () => void;
  onDone: () => void;
  onRemove: (key: NsHomeKey) => void;
  onMove: (key: NsHomeKey, to: number) => void;
  saving?: boolean;
  /** 门禁：静态画「拖动中」（key 浮起，落点 = 可见顺序第 at 位）。 */
  designDrag?: { key: NsHomeKey; at: number } | null;
  /** 门禁画板 90：只画编辑小卡（页面滑到最下方，不画页名下的说明 / 工具行 / KPI）。 */
  tailOnly?: boolean;
}

/** 编辑态的页面内容（放在首页的 NsTabScreen 里）。 */
export function NsHomeEditBody(p: NsHomeEditBodyProps) {
  const { s } = useStyles();
  const cp = heCopy(p.language);
  const tops = useRef(new Map<NsHomeKey, { y: number; h: number }>());
  const [drag, setDrag] = useState<{ key: NsHomeKey; at: number } | null>(null);
  const dy = useSharedValue(0);
  const active = drag ?? p.designDrag ?? null;
  const from = active ? p.keys.indexOf(active.key) : -1;
  // 落点在拖动的卡上方（含原位）时，卡在流里被「ここに移動」推下 60：位移扣回来，手指下的卡不跳。
  const slotAbove = active ? active.at <= from : false;
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: dy.value - (slotAbove && drag ? SLOT_H + GAP : 0) }, { rotate: '-1.2deg' }] }), [slotAbove, drag]);
  const targetFor = (key: NsHomeKey, offset: number) => {
    const me = tops.current.get(key); if (!me) return p.keys.indexOf(key);
    const centre = me.y + me.h / 2 + offset;
    return p.keys.filter((k) => k !== key).filter((k) => { const box = tops.current.get(k); return box ? box.y + box.h / 2 < centre : false; }).length;
  };
  const begin = (key: NsHomeKey) => setDrag({ key, at: p.keys.indexOf(key) });
  const update = (key: NsHomeKey, offset: number) => setDrag((cur) => { const at = targetFor(key, offset); return cur && cur.at === at ? cur : { key, at }; });
  const finish = (key: NsHomeKey, offset: number) => { const at = targetFor(key, offset); setDrag(null); dy.value = 0; if (at !== p.keys.indexOf(key)) p.onMove(key, at); };
  const pan = (key: NsHomeKey) => Gesture.Pan().activateAfterLongPress(300).enabled(!p.saving && !p.designDrag)
    .onStart(() => { dy.value = 0; runOnJS(begin)(key); })
    .onUpdate((e) => { dy.value = e.translationY; runOnJS(update)(key, e.translationY); })
    .onEnd((e) => { runOnJS(finish)(key, e.translationY); })
    .onFinalize(() => { dy.value = 0; });

  const cards: ReactNode[] = [];
  p.keys.forEach((k, i) => {
    const isDrag = active?.key === k;
    if (active && active.at === i && active.at <= from) cards.push(<Slot key="__slot" target title={cp.moveHere} />);
    cards.push(<EdCard key={k} k={k} title={cp[k]} covers={p.covers} drag={isDrag} removeLabel={cp.remove} onRemove={() => p.onRemove(k)}
      onLayout={(e) => tops.current.set(k, { y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}
      gesture={pan(k)} lift={isDrag ? (drag ? lift : s.tilt) : undefined} />);
    if (active && active.at === i && active.at > from) cards.push(<Slot key="__slot" target title={cp.moveHere} />);
  });
  return (
    <>
      {p.tailOnly ? null : <>
        <NsPageSub text={cp.sub} />
        <View style={s.line}>
          <SettingsButton testID="ns-home-edit-library" small={false} icon="plus" label={cp.addWidget} onPress={p.onLibrary} />
          <View style={s.grow} />
          <SettingsButton testID="ns-home-edit-done" small={false} primary label={cp.done} onPress={p.onDone} disabled={p.saving ?? false} />
        </View>
        {p.kpis.length ? <NsMiniStats compact items={p.kpis} /> : null}
      </>}
      {cards}
      <Slot target={false} title={cp.slotTitle} sub={cp.slotSub} />
    </>
  );
}

export interface NsHomeEditScreenViewProps extends NsHomeEditBodyProps { shell: NsShellProps; ownTabBar?: boolean; initialOffset?: number; overlay?: ReactNode }
/** 編集モード整页（showcase 与真实首页共用）：首页同一个 NsTabScreen，页名「ホームを編集」。 */
export function NsHomeEditView(p: NsHomeEditScreenViewProps) {
  const cp = heCopy(p.language);
  return (
    <>
      <NsTabScreen testID="ns-home-edit" tab="home" title={cp.title} shell={p.shell} ownTabBar={p.ownTabBar ?? false} {...(p.initialOffset ? { initialOffset: p.initialOffset } : {})}>
        <NsHomeEditBody {...p} />
      </NsTabScreen>
      {p.overlay}
    </>
  );
}

/** 画板 42 · ウィジェットを追加（整页，‹ ホームを編集）：追加できるもの = 隐藏中的可追加项 · XS 追加；ホームにあるもの = 追加済み。 */
export function NsWidgetLibraryView({ language, hidden, shown, cover, onBack, onAdd, y = 0 }: {
  language: OrbitLanguage; hidden: readonly NsHomeKey[]; shown: readonly NsHomeKey[]; cover?: string | null | undefined; onBack: () => void; onAdd: (key: NsHomeKey) => void; y?: number;
}) {
  const { s, c } = useStyles();
  const cp = heCopy(language);
  const desc = (k: NsHomeKey) => (isNsOptional(k) ? cp[`${k}Desc` as const] : null);
  return (
    <SettingsFrame testID="ns-home-library" title={cp.libraryTitle} sub={cp.librarySub} backLabel={cp.title} onBack={onBack} y={y}>
      <NsListCard testID="ns-home-library-addable" title={cp.addable}>
        {hidden.length ? hidden.map((k) => (
          <View key={k} style={s.libRow}>
            <HeThumb icon={LIB_ICON[k]} />
            <View style={s.libMain}>
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.libTitle}>{cp[k]}</NsText>
              {desc(k) ? <View style={s.line20}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.small2}>{desc(k)}</NsText></View> : null}
            </View>
            <NsSmallButtonTint testID={`ns-home-library-add-${k}`} label={cp.add} onPress={() => onAdd(k)} />
          </View>
        )) : <View style={s.libNone}><NsText maxFontSizeMultiplier={1} style={s.small2}>{cp.noneLeft}</NsText></View>}
      </NsListCard>
      {shown.length ? (
        <NsListCard testID="ns-home-library-shown" title={cp.onHome}>
          {shown.map((k) => (
            <View key={k} style={s.libRowShort}>
              <HeThumb icon={LIB_ICON[k]} cover={k === 'pastEvents' ? cover : null} />
              <View style={s.libMain}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.libTitle}>{cp[k]}</NsText></View>
              <SettingsStatus tone="acc" label={cp.added} />
            </View>
          ))}
        </NsListCard>
      ) : null}
      <View style={s.note}>
        <View style={s.noteIcon}><Icon name="refresh" size={px(13)} color={c.ink2} /></View>
        <NsText maxFontSizeMultiplier={1} style={s.noteText}>{cp.restoreNote}</NsText>
      </View>
    </SettingsFrame>
  );
}

/** .btn3.xs 浅主色（.mw-dec 里的主动作同款）。 */
function NsSmallButtonTint({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={s.tint}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.tintText}>{label}</NsText>
    </UiPressable>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 32 },
  ed: { gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: 'transparent', backgroundColor: c.card },
  edDrag: { borderStyle: 'solid', borderColor: c.acc },
  edDragLight: { boxShadow: '0 18px 34px -14px rgba(30, 20, 50, 0.4)' },
  tilt: { transform: [{ rotate: '-1.2deg' }] },
  h: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  title: { flex: 1, color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  x: { width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  pv: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ck: { width: 14, height: 14, borderRadius: 7, boxShadow: `inset 0 0 0 1.5px ${c.ink4}` },
  bone: { flex: 1, height: 12, borderRadius: 6, backgroundColor: c.well },
  bone28: { height: 28 },
  cvs: { flexDirection: 'row', gap: 4 },
  cv: { flex: 1, height: 34, borderRadius: 6, overflow: 'hidden' },
  wth: { width: 44, height: 36, borderRadius: 6, backgroundColor: '#FDFCFE', boxShadow: '0 2px 6px -2px rgba(30, 20, 50, 0.3), 0 0 0 1px rgba(30, 20, 50, 0.06)', paddingVertical: 5, paddingHorizontal: 6, gap: 3 },
  wthCover: { padding: 0, overflow: 'hidden' },
  wthLine: { height: 2, borderRadius: 1, backgroundColor: '#CFCAD6' },
  slot: { alignItems: 'center', gap: 2, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: 'transparent' },
  slotTarget: { minHeight: SLOT_H, backgroundColor: dark ? 'rgba(79, 91, 213, 0.16)' : c.accSoft },
  slotTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  slotSub: { color: c.ink2, fontSize: 12, lineHeight: 20, textAlign: 'center' },
  line20: { height: 20, flexDirection: 'row', alignItems: 'center' },
  small2: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  libRow: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 60 },
  libRowShort: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54 },
  libMain: { flex: 1, minWidth: 0, gap: 2 },
  libTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  libNone: { height: 44, justifyContent: 'center' },
  tint: { height: 24, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, borderRadius: 6, flexShrink: 0,
    backgroundColor: dark ? c.ctlBg : '#E4E9FB', ...(dark ? { boxShadow: c.liftSm } : {}) },
  tintText: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 20, fontWeight: '600' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingHorizontal: 14 },
  noteIcon: { marginTop: 2 },
  noteText: { flex: 1, color: c.ink2, fontSize: 12, lineHeight: 18 },
}));
