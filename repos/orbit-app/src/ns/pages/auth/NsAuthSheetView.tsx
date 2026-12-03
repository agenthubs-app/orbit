import { useMemo, useRef, type ReactNode, type Ref } from "react";
import { KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View, type TextInput } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { shouldDismissSheet } from "../../../components/ui/sheet-logic";
import { useBackHandler } from "../../../components/ui/useBackHandler";
import type { OrbitTranslator } from "../../../i18n/messages";
import { AuthButton, AuthField, AuthText } from "../../auth-components";
import { NsButtonRow } from "../../controls";
import { useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsAuthCopy, nsSheetCanClose, type NsAuthCopyKey, type NsAuthLanguage, type NsAuthSheetState } from "./ns-auth-model";

const HEADINGS = {
  login: ["login", "loginS"],
  signup: ["registerT", "registerS"],
  "signup-sent": ["mailSentT", "mailSentS"],
  forgot: ["forgotT", "forgotS"],
  "forgot-sent": ["acceptedT", "acceptedS"],
  reset: ["newPwT", "newPwS"],
  "reset-done": ["doneT", "doneS"],
  "reset-invalid": ["badT", "badS"],
  "reset-paste": ["newPwT", "newPwS"],
} as const;
const ICONS: Partial<Record<NsAuthSheetState, IconName>> = {
  "signup-sent": "mail", "forgot-sent": "mail", "reset-done": "check", "reset-invalid": "link",
};
type Field = "email" | "password" | "confirmation" | "link";
type Copy = (key: NsAuthCopyKey) => string;

export interface NsAuthSheetProps {
  state: NsAuthSheetState;
  language: NsAuthLanguage;
  t: OrbitTranslator;
  googleEnabled?: boolean;
  email?: string;
  password?: string;
  confirmation?: string;
  pasteLink?: string;
  mailLink?: string | undefined;
  error?: string | null;
  emailError?: string | undefined;
  passwordError?: string | undefined;
  confirmationError?: string;
  notice?: string | null;
  deviceNotice?: string | null;
  agreed?: boolean;
  consentMissing?: boolean;
  signupRefused?: boolean;
  focus?: "email" | "password";
  pending?: boolean;
  submittingLabel?: string;
  disabled?: boolean;
  emailRef?: Ref<TextInput>;
  passwordRef?: Ref<TextInput>;
  onChange?: (name: Field, value: string) => void;
  onConsent?: (value: boolean) => void;
  onLogin: () => void;
  onSignup: () => void;
  onForgot: () => void;
  onClose: () => void;
  onSubmit: () => void;
  onGoogle?: () => void;
  onTerms: () => void;
  onPrivacy: () => void;
}

export function NsAuthSheetView(props: NsAuthSheetProps) {
  const {
    state, language, t, googleEnabled, email, password, confirmation, pasteLink, mailLink, error,
    emailError, passwordError, confirmationError, notice, deviceNotice, agreed, consentMissing,
    signupRefused, focus, pending, submittingLabel, disabled, emailRef, passwordRef, onChange,
    onConsent, onLogin, onSignup, onForgot, onClose, onSubmit, onGoogle, onTerms, onPrivacy,
  } = props;
  const { s, c, dark } = useStyles();
  const ready = useNsFontsReady();
  const insets = useSafeAreaInsets();
  const sheetHeight = useRef(0);
  const canClose = nsSheetCanClose(state);
  const close = () => { if (canClose) onClose(); };
  useBackHandler(true, close);
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => canClose && gesture.dy > 5,
    onPanResponderRelease: (_, gesture) => {
      if (canClose && shouldDismissSheet(gesture.dy, gesture.vy * 1000, sheetHeight.current)) onClose();
    },
  }), [canClose, onClose]);
  const copy: Copy = key => nsAuthCopy(language, key);
  const [titleKey, subtitleKey] = HEADINGS[state];
  const title = state === "reset-paste" ? t("reset.title") : copy(titleKey);
  const subtitle = state === "reset-paste" ? t("auth.resetPasteDescription") : copy(subtitleKey);
  const titleIcon = ICONS[state];
  const login = state === "login";
  const signup = state === "signup";
  const forgot = state === "forgot";
  const credentials = login || signup;
  const changing = state === "reset";
  const mail = state === "signup-sent" || state === "forgot-sent";
  const actionLabel = {
    login: copy("login"), signup: copy("registerSubmit"), "signup-sent": copy("gotIt"),
    forgot: copy("sendReset"), "forgot-sent": copy("backToLogin"), reset: copy("changeAndLogin"),
    "reset-done": copy("loginNew"), "reset-invalid": copy("requestReset"), "reset-paste": t("reset.useLink"),
  }[state];
  const footerAction =
    state === "forgot-sent" || state === "reset-done" ? onLogin :
    state === "reset-invalid" ? onForgot : onSubmit;

  const linkText = (label: string, onPress: () => void) => <AuthText accessibilityRole="link"
    onPress={onPress} suppressHighlighting style={s.link}>{label}</AuthText>;
  const fieldChange = (field: Field) => onChange ? (value: string) => onChange(field, value) : undefined;
  const passwordToggle = { show: copy("show"), hide: copy("hide") };
  if (!ready) return null;
  return <KeyboardAvoidingView
    style={s.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}
    accessibilityViewIsModal onAccessibilityEscape={close}
  >
    {canClose ? <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
      accessibilityLabel={copy("close")} onPress={close} /> : null}
    <View style={[s.sheet, { maxHeight: "100%", marginTop: insets.top + 12 }]}
      onLayout={event => { sheetHeight.current = event.nativeEvent.layout.height; }}>
      <View style={s.grabArea} {...pan.panHandlers}><View style={s.grab} /></View>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive" contentContainerStyle={s.body}>
        {forgot ? <Pressable accessibilityRole="link" onPress={onLogin} style={s.back}>
          <Icon name="left" size={18 as IconSize} color={c.ink2} /><AuthText style={s.muted}>{copy("backToLogin")}</AuthText>
        </Pressable> : null}
        <View style={s.header}>
          {titleIcon ? <View style={[s.titleIcon, state === "reset-invalid" && s.neutralIcon]}>
            <Icon name={titleIcon} size={15 as IconSize} color={state === "reset-invalid" ? c.ink2 : dark ? c.acc : c.accInk} />
          </View> : null}
          <AuthText accessibilityRole="header" style={s.title}>{title}</AuthText>
          {canClose ? <Pressable accessibilityRole="button" accessibilityLabel={copy("close")} hitSlop={8} onPress={close} style={s.close}>
            <Icon name="x" size={13 as IconSize} color={c.ink2} />
          </Pressable> : null}
        </View>
        <AuthText style={[s.note, s.inset]}>{subtitle}</AuthText>
        {deviceNotice ? <AuthText accessibilityRole="alert" style={[s.note, s.inset]}>{deviceNotice}</AuthText> : null}
        {error && !signupRefused && !changing && !confirmationError ? <View style={s.banner}>
          <View style={s.bannerIcon}><Icon name="x" size={14 as IconSize} color={dark ? c.acc : c.accInk} /></View>
          <AuthText accessibilityRole="alert" style={s.bannerMessage}>{error}</AuthText>
        </View> : null}
        {notice ? <AuthText accessibilityLiveRegion="polite" style={[s.note, s.inset]}>{notice}</AuthText> : null}
        {credentials && googleEnabled ? <>
          <AuthButton google label={copy(login ? "googleLogin" : "googleRegister")} disabled={pending} onPress={onGoogle} />
          <AuthText style={[s.note, s.inset]}>
            {t("auth.googleTerms", { terms: "{terms}", privacy: "{privacy}" }).split(/(\{terms\}|\{privacy\})/u).map(part =>
              part === "{terms}" ? <AuthText key={part} accessibilityRole="link" onPress={onTerms} style={s.link}>{t("publicInfo.signupTerms")}</AuthText> :
              part === "{privacy}" ? <AuthText key={part} accessibilityRole="link" onPress={onPrivacy} style={s.link}>{t("publicInfo.signupPrivacy")}</AuthText> : part)}
          </AuthText>
          <View style={s.divider}><View style={s.rule} /><AuthText style={[s.label, s.dividerText]}>{copy("orEmail")}</AuthText><View style={s.rule} /></View>
        </> : null}
        {credentials || forgot ? <AuthField label={copy("email")} inputRef={emailRef} value={email ?? ""}
          keyboardType="email-address" textContentType="emailAddress" editable={!pending}
          placeholderText={copy("emailPlaceholder")} onChangeText={fieldChange("email")}
          fixtureFocus={focus === "email"} error={signupRefused ? error ?? undefined : emailError}
          returnKeyType={forgot ? "go" : "next"} onSubmitEditing={forgot ? onSubmit : () => {
            if (passwordRef && typeof passwordRef !== "function") passwordRef.current?.focus();
          }} /> : null}
        {signup && signupRefused ? <View style={s.recovery}>
          <AuthButton size="small" label={copy("resetPw")} onPress={onForgot} />
          <AuthButton size="small" label={copy("toLogin")} onPress={onLogin} />
        </View> : null}
        {credentials || changing ? <AuthField label={copy(changing ? "newPwT" : "password")} inputRef={passwordRef}
          value={password ?? ""} onChangeText={fieldChange("password")} editable={!pending}
          textContentType={login ? "password" : "newPassword"} toggleLabels={passwordToggle}
          onSubmitEditing={credentials ? onSubmit : undefined} returnKeyType={credentials ? "go" : "next"}
          placeholderText="••••••••" fixtureFocus={focus === "password"} invalid={login && Boolean(error)}
          error={passwordError} hint={changing ? copy("min8") : undefined}
          headerAction={login ? linkText(copy("forgotQ"), onForgot) : undefined} /> : null}
        {changing ? <AuthField label={copy("again")} accessibilityLabel={t("reset.confirmPassword")} value={confirmation ?? ""}
          textContentType="newPassword" editable={!pending} onChangeText={fieldChange("confirmation")}
          onSubmitEditing={onSubmit} returnKeyType="go" toggleLabels={passwordToggle} error={confirmationError} /> : null}
        {changing && error && !confirmationError ? <AuthText accessibilityRole="alert" style={s.error}>{error}</AuthText> : null}
        {signup ? <>
          <View style={s.minimum}>
            {(password?.length ?? 0) >= 8 ? <View style={s.minimumMark}><Icon name="check" color={c.acc} size={13} /></View> : null}
            <AuthText style={s.note}>{copy("min8")}</AuthText>
          </View>
          <View style={s.consent}>
            <Pressable accessibilityRole="checkbox" accessibilityLabel={copy("agreePlain")} accessibilityState={{ checked: !!agreed }}
              disabled={pending} hitSlop={8} onPress={() => onConsent?.(!agreed)} style={[s.checkbox, agreed && s.checkboxOn]}>
              {agreed ? <Icon name="check" color="#FFFFFF" size={11 as IconSize} strokeWidth={3} /> : null}
            </Pressable>
            <AuthText onPress={() => { if (!pending) onConsent?.(!agreed); }} style={s.consentText}>
              {t("auth.consent", { terms: "{terms}", privacy: "{privacy}" }).split(/(\{terms\}|\{privacy\})/u).map(part =>
                part === "{terms}" ? <AuthText key={part} accessibilityRole="link" onPress={onTerms}>{t("publicInfo.signupTerms")}</AuthText> :
                part === "{privacy}" ? <AuthText key={part} accessibilityRole="link" onPress={onPrivacy}>{t("publicInfo.signupPrivacy")}</AuthText> : part)}
            </AuthText>
          </View>
          {consentMissing ? <AuthText accessibilityRole="alert" style={s.error}>{t("auth.err.consentRequired")}</AuthText> : null}
        </> : null}
        {credentials ? <AuthText style={[s.note, s.inset]}>
          {copy(login ? "noAccount" : "haveAccount")}{" "}{linkText(copy(login ? "signup" : "login"), login ? onSignup : onLogin)}
        </AuthText> : null}
        {forgot && googleEnabled ? <View style={s.googleTip}>
          <AuthText style={s.label}>{copy("googleSigned")}</AuthText>
          <AuthButton google size="small" label={copy("googleLogin")} disabled={pending} onPress={onGoogle} />
        </View> : null}
        {state === "reset-paste" ? <AuthField label={t("reset.link")} value={pasteLink ?? ""}
          secureTextEntry editable={!disabled} onChangeText={fieldChange("link")} /> : null}
        {mail ? <MailPreview email={email ?? ""} link={mailLink} verify={state === "signup-sent"} copy={copy} /> : null}
        <View style={s.footer}>
          <NsButtonRow>
            {state === "reset-invalid" || state === "reset-paste" ? <AuthButton size="footer" label={copy("backToLogin")} onPress={onLogin} /> : null}
            <AuthButton size="footer" primary label={pending ? submittingLabel ?? actionLabel : actionLabel}
              accessibilityLabel={actionLabel} onPress={footerAction}
              disabled={disabled || pending} />
          </NsButtonRow>
        </View>
        {state === "reset-paste" ? linkText(copy("requestReset"), onForgot) : null}
      </ScrollView>
    </View>
  </KeyboardAvoidingView>;
}

function MailPreview({ email, link, verify, copy }: { email: string; link: string | undefined; verify: boolean; copy: Copy }) {
  const { s, c } = useStyles();
  return <View style={s.mail}>
    {([[copy("to"), email], [copy("subject"), copy(verify ? "verifySubj" : "resetSubj")]] as const).map(([label, value], index) =>
      <View key={label} style={s.mailRow}>
        <AuthText style={[s.note, s.mailLabel]}>{label}</AuthText>
        <AuthText numberOfLines={1} style={[s.mailValue, index === 1 && s.semibold]}>{value}</AuthText>
      </View>)}
    <View style={s.mailBody}>
      <AuthText lineBreakStrategyIOS="none" style={s.mailBodyText}>{copy(verify ? "verifyLine" : "resetLine")}</AuthText>
      {link ? <View style={s.mailLink}>
        <Icon name="link" color={c.acc} size={14 as IconSize} />
        <AuthText numberOfLines={1} style={[s.note, s.mailAddress]}>{link}</AuthText>
      </View> : null}
      <AuthText lineBreakStrategyIOS="none" style={s.note}>{copy(verify ? "verifyNote" : "resetNote")}</AuthText>
    </View>
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: "flex-end", backgroundColor: "rgba(21,16,29,0.38)" },
  sheet: { flexShrink: 1, backgroundColor: c.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, overflow: "hidden" },
  grabArea: { alignItems: "center", paddingBottom: 16 },
  grab: { width: 36, height: 5, borderRadius: 3, backgroundColor: c.ink4 },
  body: { paddingHorizontal: 24, paddingBottom: 28, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", minHeight: 24, gap: 8 },
  title: { fontSize: 18, lineHeight: 20, fontWeight: "600", flex: 1 },
  titleIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.accSoft, alignItems: "center", justifyContent: "center" },
  neutralIcon: { backgroundColor: c.well },
  close: { width: 24, height: 24, borderRadius: 6, backgroundColor: dark ? c.well : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }), justifyContent: "center", alignItems: "center" },
  note: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  inset: { paddingHorizontal: 12 },
  link: { color: dark ? c.acc : c.accInk, fontSize: 12, fontWeight: "600" },
  label: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  muted: { color: c.ink2 },
  banner: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.well },
  bannerIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? "#2A2A2F" : c.card, alignItems: "center", justifyContent: "center" },
  bannerMessage: { flex: 1 },
  divider: { flexDirection: "row", alignItems: "center", gap: 10 },
  dividerText: { color: c.ink3 },
  rule: { flex: 1, height: 1, backgroundColor: c.line },
  recovery: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  minimum: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 12, gap: 6 },
  minimumMark: { marginTop: 2 },
  error: { color: dark ? "#FF7A80" : "#D1303B", fontSize: 12 },
  consent: { flexDirection: "row", gap: 10, minHeight: 32, alignItems: "center" },
  consentText: { flex: 1 },
  checkbox: { width: 16, height: 16, borderRadius: 4, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}`, alignItems: "center", justifyContent: "center" },
  checkboxOn: { backgroundColor: c.acc, boxShadow: "none" },
  back: { minHeight: 44, marginLeft: -4, flexDirection: "row", alignItems: "center", paddingLeft: 2, gap: 2 },
  googleTip: { minHeight: 28, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  footer: { paddingTop: 4, marginTop: -16 },
  mail: { paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.well },
  mailRow: { minHeight: 28, alignItems: "center", flexDirection: "row", gap: 10 },
  mailLabel: { width: 64 },
  mailValue: { flex: 1, fontSize: 12, lineHeight: 18 },
  semibold: { fontWeight: "600" },
  mailBody: { backgroundColor: dark ? "#2A2A2F" : c.card, borderRadius: 12, padding: 12, gap: 8, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line2}` }) },
  mailBodyText: { fontSize: 12, lineHeight: 18 },
  mailLink: { minHeight: 24, flexDirection: "row", alignItems: "center", gap: 6 },
  mailAddress: { flexShrink: 1 },
}));
