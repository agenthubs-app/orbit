// 新用户引导（auth-host-mobile.html 画板 15–23）的手机组件，App 版。每个组件对应设计稿 kit 的同名类（注释写类名），
// 数值照 ns-dump 抽出的计算样式转写。全部参数可选、默认 = 画板外观；G2（资料编辑）复用 ObField / ObInput / ObSelect / ObChip。
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from "react";
import { ActivityIndicator, Animated, Easing, ScrollView, StyleSheet, TextInput, View, type KeyboardTypeOptions, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { useOrbitLocale } from "../i18n/OrbitLocaleContext";
import { NsText, useNsFontsReady } from "./NsText";
import { NsIll, NsTag, type NsTagTone } from "./components";
import { NsBrandMark, NsHuman, nsAvatarPick } from "./human";
import { StartKindIcon } from "./start-components";
import { createNsStyles } from "./theme";

const px = (n: number) => n as IconSize;
const RED = { light: "#D1303B", dark: "#FF7A80" } as const;

/** 一段字：size / line / 600 / 颜色（ink / ink2 / ink3 / accInk / acc / red / white）。 */
export function ObText({ size = 14, line = 20, strong = false, tone = "ink", style, children, numberOfLines, accessibilityRole }: {
  size?: number; line?: number; strong?: boolean; tone?: "ink" | "ink2" | "ink3" | "accInk" | "acc" | "red" | "white"; style?: StyleProp<TextStyle>;
  children: ReactNode; numberOfLines?: number; accessibilityRole?: "header" | "alert" | "text";
}) {
  const { c, dark } = useStyles();
  const color = tone === "red" ? RED[dark ? "dark" : "light"] : tone === "white" ? "#FFFFFF" : tone === "ink3" ? (dark ? c.ink3 : c.ink2) : c[tone];
  return <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" accessibilityRole={accessibilityRole} numberOfLines={numberOfLines}
    style={[{ fontSize: size, lineHeight: line, color, fontWeight: strong ? "600" : "400" }, style]}>{children}</NsText>;
}

/** .btn3.xs：24 高小按钮（浮起白底；primary = 主色）。strong = 600（ログアウト 是 400）。 */
export function ObXsButton({ label, icon, iconSize = 12, iconTone = "ink", primary = false, strong = true, onPress, disabled = false, testID }: {
  label: string; icon?: IconName | undefined; /** 直接編集 = 15 灰（設計稿）；其余 12 墨色。 */ iconSize?: number; iconTone?: "ink" | "ink2"; primary?: boolean; strong?: boolean;
  onPress?: (() => void) | undefined; disabled?: boolean; testID?: string;
}) {
  const { s, c } = useStyles();
  const color = primary ? "#FFFFFF" : c.ink;
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled || !onPress} onPress={onPress} hitSlop={8}
      style={[s.xs, primary ? s.xsP : s.xsS, disabled && s.dim]}>
      {icon ? <Icon name={icon} size={px(iconSize)} color={primary ? color : iconTone === "ink2" ? c.ink2 : color} /> : null}
      <ObText size={12} strong={strong} tone={primary ? "white" : "ink"} numberOfLines={1}>{label}</ObText>
    </UiPressable>
  );
}

/** .bnr：页顶提醒条（白卡 12 圆角；左 28 圆图标）。warn = .bnr.warn（卡内，井色底无投影）。 */
export function ObBanner({ icon, text, button, tone = "card", testID }: { icon: IconName; text: string; button?: ReactNode; tone?: "card" | "warn"; testID?: string }) {
  const { s, c, dark } = useStyles();
  return (
    <View testID={testID} accessibilityRole={tone === "warn" ? "alert" : "summary"} style={[s.banner, tone === "warn" ? s.bannerWarn : s.bannerCard]}>
      <View style={[s.bannerIcon, tone === "warn" && s.bannerIconWarn]}><Icon name={icon} size={px(14)} color={dark ? c.acc : c.accInk} /></View>
      {/* .bnr 里文字是自然宽度（不撑满），按钮紧跟其后；长了才换行。 */}
      <ObText style={s.shrink}>{text}</ObText>
      {button}
    </View>
  );
}

/** .mw-brand：Orbit 标 + 名 + 右侧 ログアウト。 */
export function ObBrand({ logoutLabel, onLogout, disabled }: { logoutLabel: string; onLogout: () => void; disabled?: boolean }) {
  const { s, c } = useStyles();
  return (
    <View style={s.brand}>
      <NsBrandMark bg={c.logoBg} ring={c.logoRing} />
      <ObText strong>Orbit</ObText>
      <View style={s.grow} />
      <ObXsButton label={logoutLabel} onPress={onLogout} disabled={disabled ?? false} testID="onboarding-logout" />
    </View>
  );
}

/** .mw-stp：当前步骤名 + 「ステップ n / 3 · 約1分」+ 三段进度。 */
export function ObSteps({ title, meta, index, total = 3 }: { title: string; meta: string; index: number; total?: number }) {
  const { s } = useStyles();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`${title} ${meta}`} style={s.steps}>
      <View style={s.stepsRow}>
        <ObText strong>{title}</ObText>
        <View style={s.grow} />
        <ObText size={12} line={17} tone="ink2" style={s.stepsMeta}>{meta}</ObText>
      </View>
      <View style={s.track}>{Array.from({ length: total }, (_, k) => <View key={k} style={[s.trackBar, k <= index && s.trackOn]} />)}</View>
    </View>
  );
}

/** .mw-hello：步骤大标题（18/26）+ 说明（14/22）。 */
export function ObHello({ title, sub }: { title: string; sub?: string | undefined }) {
  const { s } = useStyles();
  return (
    <View style={s.hello}>
      <ObText size={18} line={26} strong accessibilityRole="header">{title}</ObText>
      {sub ? <ObText line={22} tone="ink2">{sub}</ObText> : null}
    </View>
  );
}

/** .mw-chk.i：「次へ進むのに必要な項目」的勾选清单（满足 = 主色圆 + ✓）。 */
export function ObNeedList({ items }: { items: readonly { label: string; ok: boolean }[] }) {
  const { s, dark } = useStyles();
  return (
    <View style={s.need}>
      {items.map((item) => (
        <View key={item.label} style={s.needItem} accessibilityLabel={item.label} accessibilityState={{ checked: item.ok }}>
          <View style={[s.needDot, item.ok && s.needDotOn]}>{item.ok ? <Icon name="check" size={px(9)} strokeWidth={3} color={dark ? "#000000" : "#FFFFFF"} /> : null}</View>
          <ObText size={12} line={18} tone={item.ok ? "ink" : "ink2"}>{item.label}</ObText>
        </View>
      ))}
    </View>
  );
}

/** .mw-p.s：卡内第一行说明（12/18 灰）。 */
export function ObLead({ text }: { text: string }) {
  return <ObText size={12} line={18} tone="ink2">{text}</ObText>;
}

/** .mwh-scan：名刺读取区（插图 40 + 两行 + 右下小按钮）。done = 插图右下角主色 ✓。 */
export function ObScanCard({ done, title, sub, button, busy = false }: { done: boolean; title: string; sub: string; button: ReactNode; busy?: boolean }) {
  const { s, c, dark } = useStyles();
  return (
    <View style={s.scan}>
      <View style={s.scanTop}>
        <View style={s.scanIll}>
          <NsIll kind="meishi" size="m" />
          {done ? <View style={[s.scanDone, { boxShadow: `0 0 0 2px ${dark ? c.card : "#FFFFFF"}` }]}><Icon name="check" size={px(9)} strokeWidth={3} color={dark ? "#000000" : "#FFFFFF"} /></View> : null}
        </View>
        <View style={s.scanText}>
          <View style={s.row}>{busy ? <ActivityIndicator size="small" color={c.acc} style={s.scanSpin} /> : null}<ObText strong style={s.grow}>{title}</ObText></View>
          <ObText size={12} line={18} tone="ink2">{sub}</ObText>
        </View>
      </View>
      <View style={s.scanBtns}>{button}</View>
    </View>
  );
}

export interface ObFieldTag { label: string; tone: NsTagTone }

/** .fld：标签行（12 灰；em 小字与 .ptag 来源标签靠右）+ 控件 + .hint / .emsg。 */
export function ObField({ label, em, tag, hint, error, children, style, testID }: {
  label: string; em?: string | undefined; tag?: ObFieldTag | null | undefined; hint?: string | null | undefined; error?: string | null | undefined;
  children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { s } = useStyles();
  return (
    <View testID={testID} style={[s.field, style]}>
      {label ? <View style={s.fieldLabel}>
        <ObText size={12} tone="ink2">{label}</ObText>
        {em ? <ObText size={12} tone="ink2" style={s.auto}>{em}</ObText> : null}
        {tag ? <View style={s.auto}><NsTag label={tag.label} tone={tag.tone} /></View> : null}
      </View> : null}
      {children}
      {hint ? <ObText size={12} tone="ink2">{chromeColonBracket(hint)}</ObText> : null}
      {error ? <ObText size={12} tone="red" accessibilityRole="alert">{error}</ObText> : null}
    </View>
  );
}

// 「根拠：「代表取締役」」：设计稿（Chrome）这里「：」与「「」之间没有挤压（3x 实测差半个字宽），NsText 的相邻标点挤压会挤掉。
// 拆成两个子段让 NsText 看不到这一对（共享层未改；已记入报告 needs_from_shared）。
export function chromeColonBracket(text: string): ReactNode {
  const at = text.indexOf("\uff1a\u300c");
  return at < 0 ? text : [text.slice(0, at + 1), text.slice(at + 1)];
}

/** .frow：两栏并排（间距 10）。 */
export function ObFieldRow({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.frow}>{children}</View>;
}

/** .inp：44 高井色输入框。静止时字由 NsText 画（Inter / Noto 逐字回退），聚焦时原生输入框显示；占位同样用 NsText 叠。
 *  error = 1.5 红圈；focus = 白底主色圈（.focus）。没有 onChangeText = 只读展示（示例数据）。 */
export function ObInput({ value, placeholder, label, onChangeText, error = false, focus = false, keyboardType, maxLength, disabled = false, inputRef, testID, onFocus }: {
  value: string; placeholder: string; label: string; onChangeText?: ((value: string) => void) | undefined; error?: boolean; focus?: boolean;
  keyboardType?: KeyboardTypeOptions; maxLength?: number; disabled?: boolean; inputRef?: Ref<TextInput> | undefined; testID?: string; onFocus?: () => void;
}) {
  const { s, c } = useStyles();
  const { language } = useOrbitLocale();
  const [focused, setFocused] = useState(false);
  const cjk = /[^\u0000-ɏ]/u.test(value);
  const on = focus || focused;
  return (
    <View style={[s.input, on && s.inputFocus, error && s.inputError]}>
      <ObText numberOfLines={1} tone={value ? "ink" : "ink2"} style={[s.grow, focused && value ? s.hidden : null]}>{value || placeholder}</ObText>
      {onChangeText ? <TextInput ref={inputRef} testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} editable={!disabled}
        keyboardType={keyboardType} maxLength={maxLength} autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"} autoCorrect={false}
        onFocus={() => { setFocused(true); onFocus?.(); }} onBlur={() => setFocused(false)} selectionColor={c.acc}
        style={[s.nativeInput, { fontFamily: cjk ? (language === "zh" ? "NotoSansSC-Regular" : "NotoSansJP-Regular") : "Inter-Regular", color: focused ? c.ink : "transparent" }]} /> : null}
    </View>
  );
}

/** .sel：44 高井色选择框（字 + ▾ 14）。placeholder = 灰字；error 只标红字（.sel.ph.err 无圈，同画板）。 */
export function ObSelect({ text, placeholder = false, label, onPress, disabled = false, error = false, chevron = true, testID }: {
  text: string; placeholder?: boolean; label: string; onPress?: () => void; disabled?: boolean; /** 红圈（生年月日 .inp.err）。 */ error?: boolean; /** false = 生年月日（.inp 样子，无 ▾）。 */ chevron?: boolean; testID?: string;
}) {
  const { s, c } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{ text }} disabled={disabled || !onPress} onPress={onPress} pressedScale={1} style={[s.input, error && s.inputError]}>
      <ObText numberOfLines={1} tone={placeholder ? "ink2" : "ink"} style={s.grow}>{text}</ObText>
      {chevron ? <Icon name="down" size={px(14)} color={c.ink2} /> : null}
    </UiPressable>
  );
}

/** .tarea：多行输入（自己紹介）。静止 = NsText，聚焦 = 原生；focus 显示主色圈。 */
export function ObTextArea({ value, placeholder, label, onChangeText, error = false, focus = false, maxLength, inputRef, testID }: {
  value: string; placeholder: string; label: string; onChangeText?: ((value: string) => void) | undefined; error?: boolean; focus?: boolean; maxLength?: number; inputRef?: Ref<TextInput> | undefined; testID?: string;
}) {
  const { s, c } = useStyles();
  const { language } = useOrbitLocale();
  const [focused, setFocused] = useState(false);
  const cjk = /[^\u0000-ɏ]/u.test(value);
  return (
    <View style={[s.area, (focus || focused) && s.inputFocus, error && s.inputError]}>
      <ObText line={22} tone={value ? "ink" : "ink2"} style={[s.grow, focused && value ? s.hidden : null]}>{value || placeholder}</ObText>
      {onChangeText ? <TextInput ref={inputRef} testID={testID} accessibilityLabel={label} value={value} onChangeText={onChangeText} multiline scrollEnabled={false} maxLength={maxLength}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} selectionColor={c.acc} textAlignVertical="top"
        style={[s.nativeArea, { fontFamily: cjk ? (language === "zh" ? "NotoSansSC-Regular" : "NotoSansJP-Regular") : "Inter-Regular", color: focused ? c.ink : "transparent" }]} /> : null}
    </View>
  );
}

/** .mw-choice：一行可换行的 chip（间距 6）。 */
export function ObChoice({ children, label }: { children: ReactNode; label?: string }) {
  const { s } = useStyles();
  return <View accessibilityLabel={label} style={s.choice}>{children}</View>;
}

/** .mw-chip：32 高选项。on = 主色浅底 + 主色细边 + 600；remove = 末尾 ×；em = 名字后的灰小字（メイン）；
 *  more = 灰字 + 前置图标（検索して選ぶ / 業界を追加 / 追加）；ai = 前置 ✦。 */
export function ObChip({ label, on = false, onPress, em, remove = false, more = false, icon, disabled = false, role = "checkbox", testID, accessibilityLabel }: {
  label: string; on?: boolean; onPress?: (() => void) | undefined; em?: string | undefined; remove?: boolean; more?: boolean; icon?: IconName | undefined;
  disabled?: boolean; role?: "checkbox" | "radio" | "button"; testID?: string; accessibilityLabel?: string;
}) {
  const { s, c, dark } = useStyles();
  const ink = on ? (dark ? c.acc : c.accInk) : more ? c.ink2 : c.ink;
  return (
    <UiPressable testID={testID} accessibilityRole={role} accessibilityLabel={accessibilityLabel ?? label} accessibilityState={role === "button" ? { disabled } : { checked: on, disabled }}
      disabled={disabled || !onPress} onPress={onPress} pressedScale={1} style={[s.chip, on && s.chipOn, disabled && s.dim]}>
      {icon ? <Icon name={icon} size={px(14)} color={ink} /> : null}
      <ObText size={12} strong={on} style={{ color: ink }}>{label}</ObText>
      {em ? <ObText size={12} line={17} tone="ink2" style={s.chipEm}>{em}</ObText> : null}
      {remove ? <Icon name="x" size={px(14)} color={ink} /> : null}
    </UiPressable>
  );
}

/** .mw-grp：卡内分组小标题（12/18 600 灰 + em 400 + 右侧 AI 标签）。first = 组前不留 10 上距。 */
export function ObGroupHead({ title, em, tag, first = false }: { title: string; em?: string; tag?: ObFieldTag | null; first?: boolean }) {
  const { s } = useStyles();
  return (
    <View style={[s.grp, first && s.grpFirst]}>
      <ObText size={12} line={18} strong tone="ink2">{title}</ObText>
      {em ? <ObText size={12} line={17} tone="ink2" style={s.grpEm}>{em}</ObText> : null}
      {tag ? <><View style={s.grow} /><NsTag label={tag.label} tone={tag.tone} /></> : null}
    </View>
  );
}

/** 「相手から見えるあなた」里的那个人（.mw-pvc > .hd）：自己的人像 36 + 名字 + 公司 · 职位。 */
export function ObPersonHead({ initial, seed, name, sub }: { initial: string; seed: string | null; name: string; sub: string }) {
  const { s, c, dark } = useStyles();
  const [i, b] = nsAvatarPick(initial || "·", seed, true);
  return (
    <View style={s.pvHead}>
      <View style={s.pvAvatar}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: 18, boxShadow: dark ? "inset 0 0 0 1px rgba(255, 255, 255, 0.16)" : `inset 0 0 0 1.5px ${c.acc}` }]} />
        <NsHuman i={i} b={b} size={36} />
      </View>
      <View style={s.grow}>
        <ObText strong numberOfLines={1}>{name}</ObText>
        <ObText size={12} line={16} tone="ink2" numberOfLines={1}>{sub}</ObText>
      </View>
    </View>
  );
}

/** .mw-pvc：预览框（浅 = 白底细边；深 = #2a2a2f）。 */
export function ObPreviewBox({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.pvc}>{children}</View>;
}

/** .mw-pvc > .tg：一行标签。 */
export function ObTags({ items, tone = "plain" }: { items: readonly string[]; tone?: NsTagTone }) {
  const { s } = useStyles();
  return <View style={s.tags}>{items.map((x) => <NsTag key={x} label={x} tone={tone} />)}</View>;
}

/** .hid：还没有的内容（28 高井色条 + 灰字）。 */
export function ObHidden({ text }: { text: string }) {
  const { s } = useStyles();
  return <View style={s.hid}><ObText size={12} tone="ink3" numberOfLines={1}>{text}</ObText></View>;
}

/** .mw-kv.st：不公开的项（名 600 + 🔒 说明 12/18）。 */
export function ObVisRows({ rows }: { rows: readonly { label: string; value: string }[] }) {
  const { s, c } = useStyles();
  return (
    <View>
      {rows.map((row) => (
        <View key={row.label} style={s.kv}>
          <ObText strong>{row.label}</ObText>
          <View style={s.kvValue}><Icon name="lock" size={px(14)} color={c.ink2} /><ObText size={12} line={18}>{row.value}</ObText></View>
        </View>
      ))}
    </View>
  );
}

/** .mw-src：「使われる場所」的来源小标题（图标 12 + 12 灰）。 */
export function ObSource({ icon, text }: { icon: IconName; text: string }) {
  const { s, c } = useStyles();
  return <View style={s.src}><Icon name={icon} size={px(12)} color={c.ink2} /><ObText size={12} tone="ink2">{text}</ObText></View>;
}

/** .bone：骨架条（12 高；tall = .bone.t 18；block = .bone.b 圆角 10）。 */
export function ObBone({ width = "100%", height = 12, radius = 6, circle = false }: { width?: number | `${number}%`; height?: number; radius?: number; circle?: boolean }) {
  const { c } = useStyles();
  return <View style={{ width, height, borderRadius: circle ? height / 2 : radius, backgroundColor: c.well }} />;
}

/** .seg3.xs：两段切换（24 高）。 */
export function ObSegXs<K extends string>({ items, value, onChange, label, disabled = false }: { items: readonly { key: K; label: string }[]; value: K; onChange: (key: K) => void; label: string; disabled?: boolean }) {
  const { s } = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.seg}>
      {items.map((item) => (
        <UiPressable key={item.key} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ checked: item.key === value, disabled }} disabled={disabled} onPress={() => onChange(item.key)} pressedScale={1}
          style={[s.segItem, item.key === value && s.segOn]}>
          <ObText size={12} strong tone={item.key === value ? "ink" : "ink2"}>{item.label}</ObText>
        </UiPressable>
      ))}
    </View>
  );
}

/** .att：AI 草稿框（.ah 头 / .ab 正文 / .af 脚）。 */
export function ObAttachment({ head, body, foot }: { head: ReactNode; body: ReactNode; foot: ReactNode }) {
  const { s } = useStyles();
  return (
    <View style={s.att}>
      {/* 框线 = inset 阴影，画在子元素下面（.af 的底色盖住框线，同 CSS）。 */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.attRing]} />
      <View style={s.attHead}>{head}</View>
      {body}
      <View style={s.attFoot}>{foot}</View>
    </View>
  );
}

/** .spin.s：12 的转圈（上主色、下 line2）。 */
/** .spin.s：12 圆环（2px line2，顶边主色），转动；still = 设计稿示例（静止）。 */
export function ObSpin({ still = false }: { still?: boolean }) {
  const { c } = useStyles();
  const turn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return undefined;
    const loop = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [still, turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return <Animated.View accessibilityElementsHidden style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.line2, borderTopColor: c.acc, transform: [{ rotate }] }} />;
}

/** .mw-sheet .mw-ml > .mw-mi：面板里的菜单行（48 高；图标 36 × 18 灰 + 字 + 右侧 em）。 */
export function ObMenuRow({ icon, label, em, onPress, testID, on = false }: { icon?: IconName | undefined; label: string; em?: string | undefined; onPress: () => void; testID?: string; on?: boolean }) {
  const { s, c, dark } = useStyles();
  return (
    <UiPressable testID={testID} accessibilityRole="menuitem" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} pressedScale={1} style={s.mi}>
      {icon ? <View style={s.miIcon}><Icon name={icon} size={px(18)} color={on ? (dark ? c.acc : c.accInk) : c.ink2} /></View> : null}
      <ObText numberOfLines={1} strong={on} style={[s.grow, on && { color: dark ? c.acc : c.accInk }]}>{label}</ObText>
      {/* em 12px、line-height normal：字形比 17 高的盒子居中时低 5 设备像素（同 ObGroupHead）。 */}
      {em ? <ObText size={12} line={17} tone="ink2" style={s.grpEm}>{em}</ObText> : null}
    </UiPressable>
  );
}

/** .ocard：目标卡（图标 18 + 名 600 + 12 灰说明；on = 主色浅底 1.5 圈 + 右上序号圆 20）。 */
export function ObGoalCard({ icon, title, sub, n, disabled = false, onPress, testID }: { icon: string; title: string; sub: string; n: number; disabled?: boolean; onPress: () => void; testID?: string }) {
  const { s, c } = useStyles();
  const glyph = icon === "wallet" || icon === "building" || icon === "hand" ? <StartKindIcon name={icon} color={c.ink2} /> : <Icon name={icon as IconName} size={px(18)} color={c.ink2} />;
  return (
    <UiPressable testID={testID} accessibilityRole="checkbox" accessibilityLabel={title} accessibilityState={{ checked: n > 0, disabled }} disabled={disabled} onPress={onPress} pressedScale={1}
      style={[s.goal, n > 0 && s.goalOn]}>
      <View style={s.goalIcon}>{glyph}</View>
      <View style={s.goalText}>
        <ObText strong>{title}</ObText>
        <ObText size={12} tone="ink2" style={s.goalSub}>{sub}</ObText>
      </View>
      {n ? <View style={s.goalNo}><ObText size={12} strong tone="white">{String(n)}</ObText></View> : null}
    </UiPressable>
  );
}

/** .mw-actbar：底部固定操作条（说明一行 + 按钮行）。按钮宽 = CSS flex: 1 1 0（内边距 12 / 14 之外平分）。 */
export function ObActionBar({ note, back, next, bottom = 26, testID }: {
  note?: ReactNode; back?: { label: string; onPress: () => void; disabled?: boolean } | null;
  next: { label: string; onPress: () => void; arrow?: boolean; off?: boolean; busy?: boolean; testID?: string }; bottom?: number; testID?: string;
}) {
  const { s, c } = useStyles();
  const [width, setWidth] = useState(0);
  const share = back ? (width - 8 - 24 - 28) / 2 : 0;
  return (
    <View testID={testID} style={[s.bar, { paddingBottom: bottom }]}>
      {note ? <View style={s.barNote}>{note}</View> : null}
      <View style={s.barRow} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {back ? (
          <UiPressable accessibilityRole="button" accessibilityLabel={back.label} disabled={back.disabled} onPress={back.onPress} pressedScale={1}
            style={[s.btn, s.btnS, width ? { width: 24 + share } : s.grow]}>
            <Icon name="left" size={px(15)} color={c.ink} /><ObText strong>{back.label}</ObText>
          </UiPressable>
        ) : null}
        <UiPressable testID={next.testID} accessibilityRole="button" accessibilityLabel={next.label} accessibilityState={{ busy: next.busy === true, disabled: next.off === true }} onPress={next.onPress} pressedScale={1}
          style={[s.btn, s.btnP, back && width ? { width: 28 + share } : s.grow, next.off && s.off]}>
          <ObText strong tone="white">{next.label}</ObText>
          {next.arrow ? <Icon name="right" size={px(15)} color="#FFFFFF" /> : null}
        </UiPressable>
      </View>
    </View>
  );
}

/** 操作条说明行：图标 13（✓ 自动保存 / 旗 缺项）+ 12/18 灰；strong = 中间粗体数字（あと **4** 項目）。 */
export function ObBarNote({ icon, text, strong }: { icon?: IconName | undefined; text: string; strong?: { before: string; value: string; after: string } }) {
  const { s, c } = useStyles();
  return (
    <View style={s.note}>
      {icon ? <Icon name={icon} size={px(13)} color={c.ink2} /> : null}
      {/* .nt 是 flex（gap 6）：「あと」「4」「項目」各是一项，空格不占位。 */}
      {strong ? <>
        {strong.before.trim() ? <ObText size={12} line={18} tone="ink2">{strong.before.trim()}</ObText> : null}
        <NsText style={[s.noteStrong, { color: c.ink }]}>{strong.value}</NsText>
        {strong.after.trim() ? <ObText size={12} line={18} tone="ink2">{strong.after.trim()}</ObText> : null}
      </>
        : <ObText size={12} line={18} tone="ink2">{text}</ObText>}
    </View>
  );
}

const AnchorContext = createContext<{ content: RefObject<View | null>; report?: ((field: string, y: number) => void) | undefined } | null>(null);

/** 页面骨架：.mw-v（上 8 / 左右 14 / 间距 10 / 下留操作条 150）+ 底部操作条。字体就绪前不画（同 PageFrame）。
 *  onFieldLayout：缺项定位用——ObAnchor 包住的栏位报告它在滚动内容里的 y。 */
export function ObFrame({ children, footer, y = 0, bottom = 150, testID, scrollRef, onFieldLayout }: {
  children: ReactNode; footer?: ReactNode; y?: number; bottom?: number; testID?: string; scrollRef?: Ref<ScrollView> | undefined; onFieldLayout?: ((field: string, y: number) => void) | undefined;
}) {
  const { s } = useStyles();
  const { top } = useSafeAreaInsets();
  const ready = useNsFontsReady();
  const content = useRef<View | null>(null);
  return (
    <View testID={testID} style={s.root}>
      {ready ? <AnchorContext.Provider value={{ content, report: onFieldLayout }}>
        <ScrollView ref={scrollRef} contentInsetAdjustmentBehavior="never" {...(y ? { contentOffset: { x: 0, y } } : {})} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          <View ref={content} style={{ paddingTop: top + 8, paddingHorizontal: 14, paddingBottom: bottom, gap: 10 }}>{children}</View>
        </ScrollView>
        {footer}
      </AnchorContext.Provider> : null}
    </View>
  );
}

/** 包住一个（或几个）栏位：布局后把它在滚动内容里的 y 报给 ObFrame 的 onFieldLayout。 */
export function ObAnchor({ fields, children, style }: { fields: readonly string[]; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ctx = useContext(AnchorContext);
  const ref = useRef<View | null>(null);
  const report = () => {
    const content = ctx?.content.current;
    if (!ctx?.report || !content || !ref.current) return;
    ref.current.measureLayout(content, (_x, y) => fields.forEach((field) => ctx.report?.(field, y)), () => undefined);
  };
  return <View ref={ref} style={style} onLayout={ctx?.report ? report : undefined}>{children}</View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  grow: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1, minWidth: 0 },
  row: { flexDirection: "row", alignItems: "center" },
  auto: { marginLeft: "auto" },
  hidden: { opacity: 0 },
  dim: { opacity: 0.55 },
  off: { opacity: 0.45 },
  xs: { height: 24, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, borderRadius: 6, flexShrink: 0 },
  xsS: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  xsP: { backgroundColor: c.acc, ...(c.primaryShadow ? { boxShadow: c.primaryShadow } : {}) },
  banner: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12 },
  bannerCard: { backgroundColor: c.card, boxShadow: c.lift },
  bannerWarn: { backgroundColor: c.well },
  bannerIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? "#2A2A2F" : c.accSoft, alignItems: "center", justifyContent: "center" },
  bannerIconWarn: {},
  brand: { height: 44, flexDirection: "row", alignItems: "center", gap: 8 },
  steps: { gap: 6 },
  stepsRow: { flexDirection: "row", alignItems: "flex-start", height: 20 },
  stepsMeta: { marginTop: 2 },
  track: { flexDirection: "row", gap: 4 },
  trackBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: c.line2 },
  trackOn: { backgroundColor: c.acc },
  hello: { gap: 4, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 4 },
  need: { flexDirection: "row", flexWrap: "wrap", rowGap: 4, columnGap: 12 },
  needItem: { flexDirection: "row", alignItems: "center", gap: 4, height: 20 },
  needDot: { width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", boxShadow: `inset 0 0 0 1.5px ${c.ink4}` },
  needDotOn: { backgroundColor: c.acc, boxShadow: "none" },
  scan: { padding: 12, borderRadius: 12, marginBottom: 12, gap: 4, ...(dark ? { boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.12)" } : { backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` }) },
  scanTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  scanIll: { width: 40, height: 40, marginRight: 4 },
  scanDone: { position: "absolute", left: 26, top: 25, width: 14, height: 14, borderRadius: 7, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
  scanText: { flex: 1, minWidth: 0, gap: 2 },
  scanSpin: { marginRight: 6 },
  scanBtns: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 8, marginTop: 8 },
  field: { gap: 6 },
  fieldLabel: { height: 20, flexDirection: "row", alignItems: "center", gap: 6 },
  frow: { flexDirection: "row", gap: 10 },
  input: { height: 44, borderRadius: 12, backgroundColor: c.well, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14 },
  inputFocus: { backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  inputError: { boxShadow: `inset 0 0 0 1.5px ${RED[dark ? "dark" : "light"]}` },
  nativeInput: { position: "absolute", left: 14, right: 14, top: 0, bottom: 0, fontSize: 14, padding: 0, transform: [{ translateY: -4 / 3 }] },
  area: { minHeight: 96, borderRadius: 12, backgroundColor: c.well, paddingVertical: 12, paddingHorizontal: 14, flexDirection: "row", alignItems: "flex-start" },
  nativeArea: { position: "absolute", left: 14, right: 14, top: 12, bottom: 12, fontSize: 14, lineHeight: 22, padding: 0, transform: [{ translateY: -4 / 3 }] },
  choice: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  chip: { height: 32, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, borderRadius: 8, ...(dark ? { boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.14)" } : { backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` }) },
  chipOn: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
  chipEm: { marginLeft: 2 },
  grp: { flexDirection: "row", alignItems: "center", gap: 6, paddingTop: 10, paddingBottom: 2 },
  grpFirst: { paddingTop: 0 },
  // em（line-height normal）的字在设计稿里比居中的 17 行框低 5 设备像素（3x 实测）。
  grpEm: { transform: [{ translateY: 5 / 3 }] },
  pvc: { gap: 8, padding: 12, borderRadius: 12, ...(dark ? { backgroundColor: "#2A2A2F" } : { backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` }) },
  pvHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  pvAvatar: { width: 36, height: 36, borderRadius: 18 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  hid: { height: 28, borderRadius: 8, paddingHorizontal: 10, backgroundColor: c.well, flexDirection: "row", alignItems: "center", gap: 4 },
  kv: { paddingVertical: 7, gap: 2 },
  kvValue: { flexDirection: "row", alignItems: "center", gap: 4 },
  src: { height: 20, flexDirection: "row", alignItems: "center", gap: 4 },
  seg: { height: 24, flexDirection: "row", alignItems: "center", paddingVertical: 3, paddingHorizontal: 3 - 1 / 3, /* RN 两段文字宽各向上取整，整体比 CSS 宽 2 物理像素；两侧各收 1 物理像素对齐画板 */ borderRadius: 7, backgroundColor: dark ? "#000000" : "#E9E5DD", boxShadow: dark ? "0 0 0 1px rgba(255, 255, 255, 0.08)" : "inset 0 1px 2px 0 rgba(59, 39, 20, 0.1)" },
  segItem: { height: 20, paddingHorizontal: 8, borderRadius: 5, flexDirection: "row", alignItems: "center", gap: 6 },
  segOn: { backgroundColor: dark ? "#2A2A2F" : c.ctlBg, boxShadow: c.liftSm },
  att: { borderRadius: 12, overflow: "hidden", ...(dark ? {} : { backgroundColor: c.card }) },
  attRing: { borderRadius: 12, boxShadow: dark ? "inset 0 0 0 1px rgba(255, 255, 255, 0.12)" : `inset 0 0 0 1px ${c.line2}` },
  attHead: { minHeight: 40, flexDirection: "row", flexWrap: "wrap", alignItems: "center", alignContent: "stretch", gap: 6, paddingTop: 6 + 1 / 3, paddingBottom: 6 - 1 / 3, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: c.line },
  attFoot: { minHeight: 44, flexDirection: "row", flexWrap: "wrap", alignItems: "center", alignContent: "stretch", gap: 6, paddingVertical: 8, paddingHorizontal: 12, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: c.well },
  mi: { height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12 },
  miIcon: { width: 36, height: 18, alignItems: "center", justifyContent: "center" },
  goal: { width: "48.8%", minHeight: 64, flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.14)" : c.line2}` },
  goalOn: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  goalIcon: { width: 18, height: 18, marginTop: 1 },
  goalText: { flex: 1, minWidth: 0 },
  goalSub: { marginTop: 2 },
  goalNo: { position: "absolute", top: 8, right: 8, width: 20, height: 20, borderRadius: 10, backgroundColor: c.acc, alignItems: "center", justifyContent: "center" },
  bar: { position: "absolute", left: 0, right: 0, bottom: 0, paddingTop: 10, paddingHorizontal: 14, gap: 8, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${dark ? "rgba(255, 255, 255, 0.08)" : c.line}` },
  barNote: {},
  barRow: { flexDirection: "row", gap: 8 },
  btn: { height: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10 },
  btnS: { paddingHorizontal: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  btnP: { paddingHorizontal: 14, backgroundColor: c.acc },
  note: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 18 },
  noteStrong: { fontSize: 12, lineHeight: 18, fontWeight: "600" },
}));
