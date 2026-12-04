import type { ReactNode } from "react";
import { Image, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import type { IconName } from "../../../components/ui/Icon";
import { NsText } from "../../NsText";
import { HostBone, HostIcon, HostSkeletonRow } from "../../host-components";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsCard } from "../../components";
import type { OperationsCopy } from "./operations-copy";
import { createNsStyles } from "../../theme";

type Kind = "title" | "body" | "strong" | "paragraph" | "small" | "meta" | "accent";
export function OpsText({ children, kind = "body", style, lines }: {
  children: ReactNode; kind?: Kind; style?: StyleProp<TextStyle>; lines?: number;
}) {
  const { s } = useStyles();
  return <NsText maxFontSizeMultiplier={1} numberOfLines={lines} style={[s[kind], style]}>{children}</NsText>;
}

export function OpsCard({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <NsCard style={[{ paddingHorizontal: 14, paddingVertical: 12 }, style]} {...(testID ? { testID } : {})}>{children}</NsCard>;
}

export function OpsSection({ title, detail, right, attached = false, children, style }: {
  title: string; detail?: string | undefined; right?: ReactNode; attached?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { s } = useStyles();
  return <View style={s.section}>
    <View style={[s.sectionHeader, attached ? s.sectionAttached : detail || right ? s.sectionWithDetail : null]}>
      <OpsText kind="strong" style={attached ? undefined : s.grow}>{title}</OpsText>
      {detail ? <OpsText kind="meta">{detail}</OpsText> : right}
    </View>
    <OpsCard style={style}>{children}</OpsCard>
  </View>;
}

export function OpsButton({ label, primary, disabled, action, size = 24, icon, testID, style, width }: {
  label: string; primary?: boolean | undefined; disabled?: boolean | undefined; action?: (() => void) | undefined;
  size?: 24 | 40; icon?: IconName; testID?: string; style?: StyleProp<ViewStyle>; width?: number;
}) {
  const { s, c } = useStyles();
  return <UiPressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled}
    accessibilityState={{ disabled: Boolean(disabled) }} onPress={action} testID={testID}
    style={[s.button, size === 40 && s.buttonLarge, primary ? s.primary : s.secondary, disabled && s.disabled, { width }, style]}>
    {icon ? <HostIcon name={icon} color={primary ? "#ffffff" : c.ink} size={size === 40 ? 15 : 13} /> : null}
    <OpsText kind={size === 40 ? "strong" : "small"} style={primary ? s.white : s.buttonText}>{label}</OpsText>
  </UiPressable>;
}

export function OpsIcon({ name, accent }: { name: IconName; accent?: boolean | undefined }) {
  const { s, c, dark } = useStyles();
  return <View style={[s.icon, accent && s.iconAccent]}>
    <HostIcon name={name} size={15} color={accent ? (dark ? c.acc : c.accInk) : c.ink2} />
  </View>;
}

export function OpsAvatarStack({ initials, outline }: { initials: readonly string[]; outline: string }) {
  return <View style={{ flexDirection: "row" }} accessibilityElementsHidden>
    {initials.map((initial, index) => {
      const [i, b] = nsAvatarPick(initial, undefined);
      return <View key={initial} style={{ marginLeft: index === 0 ? 0 : -6, borderRadius: 12, boxShadow: `0 0 0 2px ${outline}` }}>
        <NsHuman i={i} b={b} size={24} />
      </View>;
    })}
  </View>;
}

export function OpsCover({ uri, status }: { uri: string | null; status: string }) {
  const { s, c } = useStyles();
  return <View style={[s.cover, !uri && s.coverEmpty]}>
    {uri ? <Image source={{ uri }} resizeMode="cover" style={StyleSheet.absoluteFill} /> : <HostIcon name="image" size={14} color={c.acc} />}
    <View style={s.status}><OpsText kind="meta" style={s.white}>{status}</OpsText></View>
  </View>;
}

export function OpsBand({ label, title, detail, children, titleStyle }: {
  label: string; title: ReactNode; detail?: string | undefined; children?: ReactNode; titleStyle?: StyleProp<TextStyle>;
}) {
  return <OpsCard style={{ gap: 4 }}>
    <OpsText kind="accent">{label}</OpsText>
    <OpsText kind="paragraph" style={titleStyle}>{title}</OpsText>
    {detail ? <OpsText kind="small">{detail}</OpsText> : null}
    {children ? <View style={{ marginTop: 10 }}>{children}</View> : null}
  </OpsCard>;
}

export function OpsLoading({ copy, matching = false }: { copy: OperationsCopy; matching?: boolean }) {
  const { s } = useStyles();
  const rows = (count: number) => Array.from({ length: count }, (_, index) => <HostSkeletonRow key={index} trailing />);
  return <>
    {matching ? <View style={{ paddingHorizontal: 14, minHeight: 66, gap: 4 }}>
      <OpsText kind="title">{copy("hostNs.matching.matching")}</OpsText><HostBone width={224} />
    </View> : <OpsCard style={{ paddingVertical: 0, paddingHorizontal: 0, overflow: "hidden" }}>
      <View style={[s.bone, { height: 140, borderRadius: 0 }]} />
      <View style={s.boneHead}><HostBone width="75%" height={24} /><HostBone width="66%" />
        <View style={s.boneMetrics}>{[0, 1, 2, 3].map((i) => <View key={i} style={[s.bone, { flex: 1, height: 30 }]} />)}</View>
      </View>
    </OpsCard>}
    <OpsCard style={{ gap: 8, minHeight: matching ? 130 : 132 }}>
      <HostBone width="40%" /><HostBone width="90%" height={20} /><HostBone width="76%" />
      {matching ? <HostBone width={168} height={48} /> : <View style={s.boneMetrics}>
        {[0, 1, 2, 3, 4].map((i) => <View key={i} style={[s.bone, { height: 4, flex: 1 }]} />)}
      </View>}
    </OpsCard>
    {matching ? <>
      <OpsCard style={{ gap: 14 }}>{[0, 1, 2].map((i) => <View key={i} style={{ gap: 4 }}>
        <HostBone width="34%" height={18} />{rows(3)}
      </View>)}</OpsCard>
      <OpsSection title={copy("hostNs.matching.conditions")}>{rows(3)}</OpsSection>
    </> : <>
      <OpsSection title={copy("hostNs.console.todo")}>{rows(2)}</OpsSection>
      <OpsSection title={copy("hostNs.console.trend")} style={{ gap: 10 }}>
        <HostBone width={80} height={24} />
        <View style={s.boneMetrics}>{Array.from({ length: 14 }, (_, i) => <View key={i} style={[s.bone, { flex: 1, height: 24 }]} />)}</View>
        <HostBone width={130} />
      </OpsSection>
      <OpsSection title={copy("hostNs.console.composition")} style={{ gap: 10 }}>
        <HostBone width="50%" /><HostBone width="100%" /><HostBone width="70%" />
      </OpsSection>
      <OpsSection title={copy("hostNs.console.link")}><HostBone width="100%" height={44} /></OpsSection>
      <OpsSection title={copy("hostNs.console.operating")}>{rows(5)}</OpsSection>
    </>}
  </>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  title: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600" },
  body: { color: c.ink, fontSize: 14, lineHeight: 20 },
  strong: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  paragraph: { color: c.ink, fontSize: 14, lineHeight: 22 },
  small: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  meta: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  accent: { color: dark ? c.acc : c.accInk, fontSize: 12, lineHeight: 16, fontWeight: "600" },
  grow: { flex: 1 },
  section: { gap: 6, marginTop: 4 },
  sectionHeader: { flexDirection: "row", alignItems: "baseline", gap: 8, paddingHorizontal: 14, minHeight: 20 },
  sectionWithDetail: { minHeight: 21 },
  sectionAttached: { minHeight: 21.5 },
  button: { minHeight: 24, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 8, gap: 4, borderRadius: 6 },
  buttonLarge: { minHeight: 40, paddingHorizontal: 14, borderRadius: 10, gap: 6 },
  primary: { backgroundColor: c.acc, boxShadow: c.primaryShadow },
  secondary: { backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  disabled: { opacity: 0.45 },
  buttonText: { color: c.ink, fontWeight: "600" },
  white: { color: "#ffffff", fontWeight: "600" },
  icon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  iconAccent: { backgroundColor: c.accSoft },
  cover: { height: 140, backgroundColor: c.well, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden" },
  coverEmpty: { height: 64, alignItems: "center", justifyContent: "center" },
  status: { position: "absolute", top: 12, right: 12, paddingHorizontal: 8, height: 22, borderRadius: 6, justifyContent: "center", backgroundColor: "rgba(20,18,24,0.66)" },
  bone: { backgroundColor: c.well, height: 12, borderRadius: 6 },
  boneHead: { gap: 10, padding: 14 },
  boneMetrics: { flexDirection: "row", gap: 12, marginTop: 8 },
}));
