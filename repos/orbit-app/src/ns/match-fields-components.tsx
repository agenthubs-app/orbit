// マッチング情報 · 新风格编辑件（overlays-settings-mobile.html 画板 82–85 的 .mwg-* 类；Web = orbit-ns/global/NsMatchFieldsConfirm +
// NsMatchFieldEditor）。确认面板（不能跳过：无抓手、无 ×、点背景不关）与行内编辑；G2 资料编辑复用 MfRow / MfEditor。
// 数值照 ns-dump 抽出的计算样式（kit/ns-mobile-ext-mwg.css）。
import { type ReactNode } from "react";
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPortal } from "../components/ui/Portal";
import { UiPressable } from "../components/ui/Pressable";
import { NsText, useNsFontsReady } from "./NsText";
import { NsTag } from "./components";
import { NsHuman, nsAvatarPick, type NsAvatarChoice } from "./human";
import { chromeColonBracket, ObChip, ObText } from "./onboarding-components";
import { createNsStyles } from "./theme";

const px = (n: number) => n as IconSize;
const RED = { light: "#D1303B", dark: "#FF7A80" } as const;

/** .mw-ovl + .mw-sheet（不能关：没有抓手和 ×，点背景无反应）。内容超出屏高时面板内滚动。 */
export function MfSheet({ label, children, testID }: { label: string; children: ReactNode; testID?: string }) {
  const { s } = useStyles();
  const ready = useNsFontsReady();
  const { height } = useWindowDimensions();
  if (!ready) return null;
  return (
    <UiPortal>
      <View accessibilityViewIsModal style={StyleSheet.absoluteFill} testID={testID}>
        <View style={[StyleSheet.absoluteFill, s.overlay]} />
        <View pointerEvents="box-none" style={s.anchor}>
          <View accessibilityRole="none" accessibilityLabel={label} style={[s.sheet, { maxHeight: height - 47 - 24 }]}>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={s.scroll} contentContainerStyle={s.body}>{children}</ScrollView>
          </View>
        </View>
      </View>
    </UiPortal>
  );
}

/** .sh > .t：标题 18/24 600 + 12/18 灰。 */
export function MfHead({ title, sub }: { title: string; sub: string }) {
  const { s } = useStyles();
  return <View style={s.head}><ObText size={18} line={24} strong accessibilityRole="header">{title}</ObText><ObText size={12} line={18} tone="ink2">{sub}</ObText></View>;
}

/** .mw-obj：本人（36 人像带主色细圈 + 名 600 + 12/16 灰）。 */
export function MfObj({ initial, seed, name, sub, choice = null }: { initial: string; seed: string | null; name: string; sub: string; choice?: NsAvatarChoice | null }) {
  const { s, c } = useStyles();
  const [i, b] = nsAvatarPick(initial || "·", seed, true, choice);
  return (
    <View style={s.obj}>
      <View style={s.av}><NsHuman i={i} b={b} size={36} /><View pointerEvents="none" style={[StyleSheet.absoluteFill, s.avRing, { boxShadow: `inset 0 0 0 1.5px ${c.acc}` }]} /></View>
      <View style={s.objText}><ObText strong numberOfLines={1}>{name}</ObText><ObText size={12} line={16} tone="ink2" numberOfLines={1}>{sub}</ObText></View>
    </View>
  );
}

/** .mwg-mfr：一项（标签 + 推定 / 值或未入力 / 根拠 / 红字）+ 右侧 › 或 ⌄。 */
export function MfRow({ label, tag, value, placeholder, basis, error, err = false, open = false, onPress, disabled = false, testID }: {
  label: string; tag?: string | null; value: string | null; placeholder: string; basis?: string | null; error?: string | null; err?: boolean; open?: boolean;
  onPress?: () => void; disabled?: boolean; testID?: string;
}) {
  const { s, c, dark } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}: ${value ?? placeholder}`} accessibilityState={{ expanded: open, disabled }} disabled={disabled || !onPress} onPress={onPress} pressedScale={1} style={s.row}>
      <View style={s.rowText}>
        <View style={s.rowLabel}>
          <ObText size={12} tone={err ? "red" : "ink2"}>{label}</ObText>
          {tag ? <NsTag label={tag} tone="goal" /> : null}
        </View>
        {value ? <ObText strong>{value}</ObText> : <ObText tone="ink3" style={s.ph}>{placeholder}</ObText>}
        {basis ? <ObText size={12} line={18} tone="ink2">{chromeColonBracket(basis)}</ObText> : null}
        {error ? <ObText size={12} line={18} style={{ color: RED[dark ? "dark" : "light"] }} accessibilityRole="alert">{error}</ObText> : null}
      </View>
      <Icon name={open ? "down" : "right"} size={px(16)} color={c.ink2} />
    </UiPressable>
  );
}

export interface MfResultVm { id: string; label: string; hit?: string | undefined; sub?: string | undefined; icon: "plus" | "check"; disabled?: boolean }

/** .mwg-mfe：行内编辑。choices = 立場 / 誰に売るか / 投資ステージ（单选点了即收起由调用方决定）；业界类 = 已选（×）+ 搜索 + 结果。 */
export function MfEditor({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.editor}>{children}</View>;
}

export function MfChoices({ label, items, radio = false, disabled = false }: { label: string; items: { id: string; label: string; on: boolean; onPress: () => void }[]; radio?: boolean; disabled?: boolean }) {
  const { s } = useStyles();
  return (
    <View accessibilityRole={radio ? "radiogroup" : undefined} accessibilityLabel={label} style={s.choice}>
      {items.map((x) => <ObChip key={x.id} label={x.label} on={x.on} role={radio ? "radio" : "checkbox"} disabled={disabled} onPress={x.onPress} />)}
    </View>
  );
}

/** 已选（主色 chip + ×）。 */
export function MfPicked({ items, removeLabel, onRemove, disabled = false }: { items: { id: string; label: string }[]; removeLabel: (label: string) => string; onRemove: (id: string) => void; disabled?: boolean }) {
  const { s } = useStyles();
  if (!items.length) return null;
  return <View style={s.choice}>{items.map((x) => <ObChip key={x.id} label={x.label} on remove role="button" disabled={disabled} accessibilityLabel={removeLabel(x.label)} onPress={() => onRemove(x.id)} />)}</View>;
}

/** .inp.ns-srch（focus = 白底 + 主色 1.5 圈）。 */
export function MfSearch({ value, placeholder, label, onChangeText, focus, onFocus, onBlur, disabled = false, testID }: {
  value: string; placeholder: string; label: string; onChangeText?: ((v: string) => void) | undefined; focus: boolean; onFocus?: () => void; onBlur?: () => void; disabled?: boolean; testID?: string;
}) {
  const { s, c } = useStyles();
  return (
    <View style={[s.search, focus ? [s.searchFocus, { boxShadow: `inset 0 0 0 1.5px ${c.acc}` }] : null]}>
      <Icon name="search" size={px(14)} color={c.ink2} />
      <View style={s.searchField}>
        <ObText numberOfLines={1} tone={value ? "ink" : "ink3"}>{value || placeholder}</ObText>
        {onChangeText ? <TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} editable={!disabled} autoCorrect={false} autoCapitalize="none"
          onFocus={onFocus} onBlur={onBlur} selectionColor={c.acc} style={[StyleSheet.absoluteFill, s.searchInput]} /> : null}
      </View>
    </View>
  );
}

/** .mwg-mfres：结果框（件数 + 行；行 = 名（命中字主色）+ 12 灰 + 右侧 ＋ / ✓；浏览行 = 图标 + 名 + 数 + ›）。 */
export function MfResults({ cap, rows, browse, onPick, label }: {
  cap?: string | null; rows: MfResultVm[]; browse?: { icon: IconName; label: string; n?: number | undefined; chevron?: boolean; onPress: () => void }[]; onPick: (id: string) => void; label: string;
}) {
  const { s, c, dark } = useStyles();
  if (!cap && !rows.length && !browse?.length) return null;
  return (
    <View accessibilityLabel={label} style={s.res}>
      {cap ? <ObText size={12} line={18} tone="ink2" style={s.cap}>{cap}</ObText> : null}
      {rows.map((r) => (
        <UiPressable key={r.id} accessibilityRole="button" accessibilityLabel={r.label} disabled={r.disabled} onPress={() => onPick(r.id)} pressedScale={1} style={s.resRow}>
          <View style={s.resText}>
            <ObText strong>{r.hit ? highlight(r.label, r.hit, dark ? c.acc : c.accInk) : r.label}</ObText>
            {r.sub ? <ObText size={12} line={18} tone="ink2">{r.sub}</ObText> : null}
          </View>
          <Icon name={r.icon} size={px(15)} color={c.ink2} />
        </UiPressable>
      ))}
      {browse?.map((b) => (
        <UiPressable key={b.label} accessibilityRole="button" accessibilityLabel={b.label} onPress={b.onPress} pressedScale={1} style={s.resRow}>
          <Icon name={b.icon} size={px(15)} color={c.ink2} />
          <View style={s.resText}><ObText strong>{b.label}</ObText></View>
          {b.n !== undefined ? <ObText size={12} line={15} tone="ink2">{String(b.n)}</ObText> : null}
          {b.chevron === false ? null : <Icon name="right" size={px(15)} color={c.ink2} />}
        </UiPressable>
      ))}
    </View>
  );
}

function highlight(label: string, hit: string, color: string): ReactNode {
  const at = label.toLocaleLowerCase("en-US").indexOf(hit.toLocaleLowerCase("en-US"));
  if (at < 0 || !hit) return label;
  // .r em：命中字主色、字重与行内其余字相同（em 继承 b 的 600，不斜体）。
  return [label.slice(0, at), <NsText key="hit" style={{ color, fontSize: 14, lineHeight: 20, fontWeight: "600" }}>{label.slice(at, at + hit.length)}</NsText>, label.slice(at + hit.length)];
}

/** .mwg-mfnt：面板脚上方一句（err = 红字 400：缺项；否则墨色 600：保存失败——不是表单错误不用红）。 */
export function MfNotice({ text, err }: { text: string; err: boolean }) {
  const { s, c, dark } = useStyles();
  const color = err ? RED[dark ? "dark" : "light"] : c.ink;
  return (
    <View accessibilityRole="alert" style={s.notice}>
      <Icon name="flag" size={px(13)} color={color} />
      <ObText size={12} line={18} strong={!err} style={[s.shrink, { color }]}>{text}</ObText>
    </View>
  );
}

/** .mw-btns.w > .btnP：撑满的主按钮（40 高）。 */
export function MfConfirm({ label, onPress, busy = false, testID }: { label: string; onPress: () => void; busy?: boolean; testID?: string }) {
  const { s } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy }} onPress={onPress} pressedScale={1} style={s.btn}>
      <ObText strong tone="white">{label}</ObText>
    </UiPressable>
  );
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  overlay: { backgroundColor: "rgba(20, 16, 28, 0.38)" },
  anchor: { flex: 1, justifyContent: "flex-end" },
  sheet: { backgroundColor: c.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" },
  scroll: { flexGrow: 0 },
  body: { paddingTop: 8, paddingHorizontal: 24, paddingBottom: 28, gap: 12 },
  head: { gap: 2 },
  obj: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: dark ? "#2A2A2F" : c.well },
  av: { width: 36, height: 36, borderRadius: 18, overflow: "hidden" },
  avRing: { borderRadius: 18 },
  objText: { flex: 1, minWidth: 0, gap: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingVertical: 8 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  ph: { marginBottom: 14 },
  editor: { gap: 8, paddingBottom: 10 },
  choice: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  search: { height: 44, borderRadius: 12, backgroundColor: c.well, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 },
  searchFocus: { backgroundColor: dark ? c.card : "#FFFFFF" },
  searchField: { flex: 1, minWidth: 0, justifyContent: "center" },
  searchInput: { color: "transparent", fontSize: 14, padding: 0, margin: 0 },
  res: { borderRadius: 12, backgroundColor: dark ? "#2A2A2F" : c.well, paddingVertical: 4, paddingHorizontal: 12 },
  cap: { paddingTop: 6 },
  resRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  resText: { flex: 1, minWidth: 0 },
  notice: { flexDirection: "row", alignItems: "center", gap: 6 },
  shrink: { flexShrink: 1 },
  btn: { height: 40, borderRadius: 10, backgroundColor: c.acc, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, marginTop: 12 },
}));
