import { useState, type ReactNode, type Ref } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextInputProps, type TextProps } from "react-native";
import Svg, { Path } from "../components/ui/svg";

import { NsText } from "./NsText";
import { NsBrandMark } from "./human";
import { createNsStyles } from "./theme";

const GOOGLE_PATHS = [
  {
    "fill": "#4285F4",
    "d": "M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
  },
  {
    "fill": "#34A853",
    "d": "M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
  },
  {
    "fill": "#FBBC05",
    "d": "M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z"
  },
  {
    "fill": "#EA4335",
    "d": "M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
  }
];

export function AuthText({ style, ...props }: TextProps) {
  const { s } = useStyles();
  return <NsText maxFontSizeMultiplier={1.35} {...props} style={[s.text, style]} />;
}

export function AuthBrand({ children, label }: { children?: ReactNode; label: string }) {
  const { s, c } = useStyles();
  return <View style={s.brand}>
    <NsBrandMark bg={c.logoBg} ring={c.logoRing} />
    <AuthText style={s.strong}>{label}</AuthText>
    <View style={s.spacer} />
    {children}
  </View>;
}

export function AuthButton({
  label, primary = false, google = false, size = "normal", onPress, disabled = false, width, accessibilityLabel = label,
}: {
  label: string; primary?: boolean; google?: boolean; size?: "small" | "normal" | "footer";
  onPress?: (() => void) | undefined; disabled?: boolean | undefined; width?: number; accessibilityLabel?: string;
}) {
  const { s } = useStyles();
  const small = size === "small";
  const style = [
    s.button,
    primary ? s.buttonPrimary : s.buttonSecondary,
    small && (primary ? s.smallPrimary : s.small),
    size === "footer" && s.footerButton,
    width !== undefined && { width },
  ];
  const text = <>
    {google ? <Svg width={16} height={16} viewBox="0 0 18 18">{GOOGLE_PATHS.map(({ fill, d }) => <Path key={fill} fill={fill} d={d} />)}</Svg> : null}
    <AuthText numberOfLines={1} style={[s.strong, small && s.buttonSmallText, primary && s.white]}>{label}</AuthText>
  </>;
  if (!onPress) return <View style={style}>{text}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [...style, (pressed || disabled) && s.dim]}>
    {text}
  </Pressable>;
}

interface AuthFieldProps extends TextInputProps {
  label: string;
  inputRef?: Ref<TextInput> | undefined;
  placeholderText?: string;
  toggleLabels?: { show: string; hide: string };
  hint?: string | undefined;
  error?: string | undefined;
  invalid?: boolean;
  fixtureFocus?: boolean | undefined;
  headerAction?: ReactNode;
}

export function AuthField({
  label, inputRef, placeholderText, toggleLabels, hint, error, invalid, fixtureFocus, headerAction,
  value, onFocus, onBlur, ...input
}: AuthFieldProps) {
  const { s } = useStyles();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const secure = toggleLabels ? !shown : input.secureTextEntry;
  return <View style={s.field}>
    <View style={s.labelRow}>
      <AuthText style={s.smallText}>{label}</AuthText>
      {headerAction}
    </View>
    <View style={[s.inputBox, (focused || fixtureFocus) && s.inputFocus, (invalid || error) && s.inputError]}>
      <View style={s.inputWrap}>
        {input.onChangeText ? <TextInput {...input} ref={inputRef} value={value} accessibilityLabel={input.accessibilityLabel ?? label}
          style={[s.text, s.nativeInput]} maxFontSizeMultiplier={1.35}
          autoCapitalize="none" autoCorrect={false} secureTextEntry={secure === true}
          onFocus={event => { setFocused(true); onFocus?.(event); }}
          onBlur={event => { setFocused(false); onBlur?.(event); }}
        /> : value ? <AuthText>{secure ? "•".repeat(value.length) : value}</AuthText> : null}
        {!value && placeholderText ? <View pointerEvents="none" style={s.placeholder}><AuthText style={s.muted}>{placeholderText}</AuthText></View> : null}
      </View>
      {toggleLabels ? <AuthButton label={shown ? toggleLabels.hide : toggleLabels.show} size="small" onPress={() => setShown(!shown)} /> : null}
    </View>
    {hint ? <AuthText style={s.smallText}>{hint}</AuthText> : null}
    {error ? <AuthText accessibilityRole="alert" style={[s.smallText, s.error]}>{error}</AuthText> : null}
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  text: { color: c.ink, fontSize: 14, lineHeight: 20 },
  strong: { fontWeight: "600" },
  muted: { color: c.ink2 },
  white: { color: "#FFFFFF" },
  brand: { flexDirection: "row", alignItems: "center", height: 44, gap: 8 },
  spacer: { flex: 1 },
  // Keep the invisible NsButtonRow measurement labels behind the actual controls.
  button: { zIndex: 1, height: 40, borderRadius: 10, paddingHorizontal: 12, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" },
  buttonPrimary: { backgroundColor: c.acc, paddingHorizontal: 14 },
  buttonSecondary: { backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255, 255, 255, 0.18)" : c.line}` },
  small: { height: 24, borderRadius: 6, paddingHorizontal: 8, backgroundColor: c.ctlBg, boxShadow: c.liftSm, gap: 4 },
  smallPrimary: { height: 24, borderRadius: 6, paddingHorizontal: 8, boxShadow: c.primaryShadow, gap: 4 },
  buttonSmallText: { fontSize: 12, lineHeight: 20 },
  smallText: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  footerButton: { height: 36 },
  dim: { opacity: 0.65 },
  field: { gap: 6 },
  labelRow: { minHeight: 20, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 },
  inputBox: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well, flexDirection: "row", alignItems: "center", gap: 8 },
  inputFocus: { backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  inputError: { boxShadow: `inset 0 0 0 1.5px ${dark ? "#FF7A80" : "#D1303B"}` },
  inputWrap: { flex: 1, minHeight: 44, justifyContent: "center" },
  nativeInput: { minHeight: 44, paddingHorizontal: 0, paddingVertical: 0, transform: [{ translateY: -4 / 3 }] },
  placeholder: { ...StyleSheet.absoluteFill, justifyContent: "center" },
  error: { color: dark ? "#FF7A80" : "#D1303B" },
}));
