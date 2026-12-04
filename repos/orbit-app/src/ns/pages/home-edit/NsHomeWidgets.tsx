// G2b · ホーム · 追加ウィジェット 4 种（overlays-settings-mobile 画板 86–89）：首页一列，追加的卡排在最后（人脈を増やす 之后）。只负责画。
// 判断待ち = タスク 手机「あなたの判断待ち」（区标题 + 件数 + すべて ›，卡内最多 2 行，右 = 主动作 XS）；
// 今週の予定 / 最近のメモ = 首页「今日やること」同一张列表卡（左 32 圆图标列）；次の一手 = タスク「次の一手」提醒卡短版（卡头 すべて ›）；
// 空 = タスク 同款矮卡「✓ ありません」（不放按钮）；读取中 = 区标题 / 卡头照常、件数与 すべて 等数据到再出，骨架行数 2 / 4 / 3 / 1。
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import type { OrbitLanguage } from '../../../api/contract/language';
import { NsCard, NsTag } from '../../components';
import { NsListCard, NsSection } from '../../home-components';
import { NsText } from '../../NsText';
import { NsDecisionCard, NsLineCard, NsMoveCard, type NsDecisionRowData, type NsMoveButton, type NsTaskIconName } from '../../task-components';
import { createNsStyles } from '../../theme';
import { heCopy, heText, type HeMemoRow, type HeWeekRow, type NsHomeOptionalKey } from './ns-home-edit-model';

const px = (n: number) => n as IconSize;

export type HeState<T> = { kind: 'loading' } | { kind: 'failed'; onRetry: () => void } | { kind: 'ready'; value: T };
export interface HeMoveView { headline: string; paragraph?: string | null | undefined; line?: { icon: NsTaskIconName; text: string } | null | undefined; buttons: readonly NsMoveButton[] }
export interface NsHomeWidgetData {
  pending: HeState<{ total: number; rows: readonly NsDecisionRowData[] }>;
  week: HeState<{ total: number; rows: readonly HeWeekRow[] }>;
  memo: HeState<{ total: number; rows: readonly HeMemoRow[] }>;
  nextAction: HeState<{ total: number; move: HeMoveView | null }>;
}
export interface NsHomeWidgetActions { onAll: (key: NsHomeOptionalKey) => void; onOpen: (href: string) => void }

function Bone({ w, h = 12, style }: { w: number | `${number}%`; h?: number; style?: object }) {
  const { s } = useStyles();
  return <View style={[s.bone, { width: w, height: h }, style]} />;
}

/** .mw-row：左 32 圆图标 · 标题 / 一行 · 右列（日 + 时间两行，或一行日期）。 */
function Row({ icon, title, sub, right, onPress, testID }: { icon: 'users' | 'calendar' | 'ticket' | 'note'; title: string; sub: ReactNode; right: ReactNode; onPress?: (() => void) | undefined; testID?: string }) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={title} disabled={!onPress} onPress={onPress ?? (() => undefined)} style={s.row}>
      <View style={s.ic}><Icon name={icon} size={px(15)} color={c.ink2} /></View>
      <View style={s.main}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.rowTitle}>{title}</NsText>
        <View style={s.line20}>{sub}</View>
      </View>
      {right}
    </UiPressable>
  );
}

/** 骨架行（与真行同一结构）：dec = 主色圆 + 右 XS 主按钮位；否则 = 灰圆 + 右侧日期两行。 */
function SkRow({ w, dec }: { w: number; dec: boolean }) {
  const { s } = useStyles();
  return (
    <View style={s.row}>
      <View style={[s.ic, dec && s.icAcc]}><Bone w={16} h={16} /></View>
      <View style={s.main}>
        <View style={s.line20}><Bone w={`${w}%`} style={s.boneB} /></View>
        <View style={s.line20}><Bone w={96} style={s.boneS} /></View>
      </View>
      {dec ? <View style={[s.xsBtn, s.xsPrimary]}><Bone w={60} /></View>
        : <View style={[s.right, s.skRight]}><View style={s.line20}><Bone w={32} style={s.boneR} /></View><View style={s.line20}><Bone w={32} style={s.boneRS} /></View></View>}
    </View>
  );
}
const SK = [64, 52, 50, 60];

export function NsPendingWidget({ language, state, onAll }: { language: OrbitLanguage; state: NsHomeWidgetData['pending']; onAll: () => void }) {
  const cp = heCopy(language);
  const { s } = useStyles();
  if (state.kind === 'loading') return <><NsSection title={cp.pending} /><NsCard style={s.list}>{SK.slice(0, 2).map((w) => <SkRow key={w} w={w} dec />)}</NsCard></>;
  if (state.kind === 'failed') return <Failed title={cp.pending} language={language} onRetry={state.onRetry} />;
  if (!state.value.rows.length) return <NsLineCard testID="ns-home-pending" title={cp.pending} none={cp.none} icon="check" />;
  return <><NsSection testID="ns-home-pending" title={cp.pending} note={heText(cp.count, { n: state.value.total })} allLabel={cp.all} onAll={onAll} /><NsDecisionCard rows={state.value.rows.slice(0, 2)} /></>;
}

export function NsWeekWidget({ language, state, onAll, onOpen }: { language: OrbitLanguage; state: NsHomeWidgetData['week']; onAll: () => void; onOpen: (href: string) => void }) {
  const cp = heCopy(language);
  const { s } = useStyles();
  if (state.kind === 'loading') return <NsListCard title={cp.week}>{SK.map((w) => <SkRow key={w} w={w} dec={false} />)}</NsListCard>;
  if (state.kind === 'failed') return <Failed title={cp.week} language={language} onRetry={state.onRetry} />;
  if (!state.value.rows.length) return <NsLineCard testID="ns-home-week" title={cp.week} none={cp.none} icon="calendar" />;
  return (
    <NsListCard testID="ns-home-week" title={cp.week} count={state.value.total} allLabel={cp.all} onAll={onAll}>
      {state.value.rows.map((r) => (
        <Row key={r.key} testID={`ns-home-week-${r.key}`} icon={r.icon} title={r.title} onPress={r.href ? () => onOpen(r.href!) : undefined}
          sub={<NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small2, s.shrink]}>{r.sub}</NsText>}
          right={<View style={s.right}><NsText maxFontSizeMultiplier={1} style={s.rightDay}>{r.day}</NsText><NsText maxFontSizeMultiplier={1} style={s.small2}>{r.time}</NsText></View>} />
      ))}
    </NsListCard>
  );
}

export function NsMemoWidget({ language, state, onAll, onOpen }: { language: OrbitLanguage; state: NsHomeWidgetData['memo']; onAll: () => void; onOpen: (href: string) => void }) {
  const cp = heCopy(language);
  const { s } = useStyles();
  if (state.kind === 'loading') return <NsListCard title={cp.memo}>{SK.slice(0, 3).map((w) => <SkRow key={w} w={w} dec={false} />)}</NsListCard>;
  if (state.kind === 'failed') return <Failed title={cp.memo} language={language} onRetry={state.onRetry} />;
  if (!state.value.rows.length) return <NsLineCard testID="ns-home-memo" title={cp.memo} none={cp.none} icon="note" />;
  return (
    <NsListCard testID="ns-home-memo" title={cp.memo} count={state.value.total} allLabel={cp.all} onAll={onAll}>
      {state.value.rows.map((r) => (
        <Row key={r.key} testID={`ns-home-memo-${r.key}`} icon={r.icon} title={r.title} onPress={() => onOpen(r.href)}
          sub={<View style={s.memoSub}>{r.plan ? <NsTag label={cp.plan} tone="goal" /> : null}<NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.small2, s.shrink]}>{r.excerpt}</NsText></View>}
          right={<NsText maxFontSizeMultiplier={1} style={s.date}>{r.date}</NsText>} />
      ))}
    </NsListCard>
  );
}

export function NsNextWidget({ language, state, onAll }: { language: OrbitLanguage; state: NsHomeWidgetData['nextAction']; onAll: () => void }) {
  const cp = heCopy(language);
  const { s } = useStyles();
  if (state.kind === 'loading') {
    return (
      <NsCard style={s.move}>
        <View style={s.ch}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} style={s.chTitle}>{cp.nextAction}</NsText></View>
        <View style={s.h4}><Bone w="90%" h={18} style={s.boneH1} /><Bone w="60%" h={18} style={s.boneH2} /></View>
        <View style={s.p}><Bone w="90%" style={s.boneP} /></View>
        <View style={s.ft}><View style={s.grow} /><View style={s.xsBtn}><Bone w={40} /></View><View style={s.xsBtn}><Bone w={32} /></View><View style={[s.xsBtn, s.xsPrimary]}><Bone w={96} /></View></View>
      </NsCard>
    );
  }
  if (state.kind === 'failed') return <Failed title={cp.nextAction} language={language} onRetry={state.onRetry} />;
  const move = state.value.move;
  if (!move) return <NsLineCard testID="ns-home-next" title={cp.nextAction} none={cp.none} icon="flag" />;
  // AI 的一手（total > 0）才有「すべて ›」（去 タスク 看全部）；退回项只有这一条。
  return <NsMoveCard testID="ns-home-next" title={cp.nextAction} headline={move.headline} paragraph={move.paragraph} line={move.line} buttons={move.buttons}
    {...(state.value.total > 0 ? { allLabel: cp.all, onAll } : {})} />;
}

function Failed({ title, language, onRetry }: { title: string; language: OrbitLanguage; onRetry: () => void }) {
  const cp = heCopy(language);
  const { s, c } = useStyles();
  return (
    <NsCard style={s.lineCard}>
      <NsText maxFontSizeMultiplier={1} style={s.rowTitle}>{title}</NsText>
      <View style={s.grow} />
      <NsText maxFontSizeMultiplier={1} style={s.small2}>{cp.failed}</NsText>
      <UiPressable accessibilityRole="button" accessibilityLabel={cp.retry} onPress={onRetry} hitSlop={8} style={s.retry}>
        <Icon name="refresh" size={px(13)} color={c.ink2} /><NsText maxFontSizeMultiplier={1} style={s.small2}>{cp.retry}</NsText>
      </UiPressable>
    </NsCard>
  );
}

/** 首页最后的追加卡（按布局顺序画；没追加的不画）。 */
export function NsHomeWidget({ k, language, data, actions }: { k: NsHomeOptionalKey; language: OrbitLanguage; data: NsHomeWidgetData; actions: NsHomeWidgetActions }) {
  switch (k) {
    case 'pending': return <NsPendingWidget language={language} state={data.pending} onAll={() => actions.onAll('pending')} />;
    case 'week': return <NsWeekWidget language={language} state={data.week} onAll={() => actions.onAll('week')} onOpen={actions.onOpen} />;
    case 'memo': return <NsMemoWidget language={language} state={data.memo} onAll={() => actions.onAll('memo')} onOpen={actions.onOpen} />;
    default: return <NsNextWidget language={language} state={data.nextAction} onAll={() => actions.onAll('nextAction')} />;
  }
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  list: { paddingVertical: 12, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, minHeight: 60 },
  ic: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.well },
  icAcc: { backgroundColor: c.accSoft },
  main: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  line20: { height: 20, flexDirection: 'row', alignItems: 'center' },
  small2: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  memoSub: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, height: 20 },
  right: { alignItems: 'flex-end', gap: 1, flexShrink: 0 },
  skRight: { width: 32 },
  rightDay: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  // .mw-row 60 高居中放 15 高（line-height: normal）的日期，Chrome 落在 .5pt 上、字形比 iOS 低 2 设备像素（3x 实测）：下移 2/3pt 对齐。
  date: { color: c.ink2, fontSize: 12, lineHeight: 15, flexShrink: 0, transform: [{ translateY: 2 / 3 }] },
  bone: { borderRadius: 6, backgroundColor: c.well },
  // 骨架条在行内 vertical-align: middle：14 的标题行里落在 5.2、12 的行里 4.7（3x 取整）。
  boneB: { position: 'absolute', top: 16 / 3 },
  boneS: { position: 'absolute', top: 14 / 3 },
  boneR: { position: 'absolute', right: 0, top: 16 / 3 },
  boneRS: { position: 'absolute', right: 0, top: 14 / 3 },
  xsBtn: { height: 24, paddingHorizontal: 8, borderRadius: 6, justifyContent: 'center', backgroundColor: c.ctlBg, boxShadow: c.liftSm, flexShrink: 0 },
  xsPrimary: { backgroundColor: c.acc, boxShadow: c.primaryShadow ?? 'none' },
  move: { gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  ch: { flexDirection: 'row', alignItems: 'flex-start', height: 31, marginBottom: 10 },
  chTitle: { color: dark ? '#FFFFFF' : c.ink, fontSize: 14, lineHeight: 20, fontWeight: '600', marginTop: 6 },
  h4: { height: 52 },
  boneH1: { position: 'absolute', top: 5 },
  boneH2: { position: 'absolute', top: 31 },
  p: { height: 18, marginTop: -4 },
  boneP: { position: 'absolute', top: 11 / 3 },
  ft: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10 },
  lineCard: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 14 },
  retry: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24 },
}));
