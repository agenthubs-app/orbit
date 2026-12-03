import { Image, Pressable, StyleSheet, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { NsHuman, nsAvatarPick } from "./human";
import { PageText } from "./global-page-components";
import { createNsStyles } from "./theme";
import type { PublicEventCard } from "./pages/public/ns-public-model";

export function PublicPortrait({ name, seed, size }: { name: string; seed?: string | undefined; size: number }) {
  const [i, b] = nsAvatarPick([...name.trim()][0] ?? "·", seed);
  return <NsHuman i={i} b={b} size={size} />;
}

export function PublicCover({ event, small }: { event: PublicEventCard; small?: boolean }) {
  const { s, dark } = useStyles();
  return <View style={[s.cover, small && s.small]}>
    {event.cover ? <Image source={{ uri: event.cover }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : null}
    {event.month && event.day ? <View style={[s.date, small && s.smallDate]}>
      <PageText strong size={12} line={14} tone={dark && !small ? "acc" : "accInk"} style={s.center}>{event.month}</PageText>
      <PageText size={18} line={22} strong style={s.center}>{event.day}</PageText>
    </View> : null}
  </View>;
}

export function PublicEventMeta({ icon, label }: { icon: IconName; label: string }) {
  const { s, c } = useStyles();
  return <View style={s.meta}>
    <Icon name={icon} size={13} color={c.ink2} />
    <PageText size={12} line={18} tone="ink2">{label}</PageText>
  </View>;
}

export function PublicSheetHeader({ title, close, showBell, onClose }: { title: string; close: string; showBell: boolean; onClose: () => void }) {
  const { s, c, dark } = useStyles();
  return <View style={s.heading}>
    {showBell ? <View style={s.bell}><Icon name="bell" size={15} color={dark ? c.acc : c.accInk} /></View> : null}
    <PageText strong size={18} accessibilityRole="header" style={s.grow}>{title}</PageText>
    <Pressable accessibilityRole="button" accessibilityLabel={close} onPress={onClose} hitSlop={8} style={s.close}>
      <Icon name="x" size={13 as IconSize} color={c.ink2} />
    </Pressable>
  </View>;
}

const useStyles = createNsStyles((c, dark) => ({
  cover: { height: 140, overflow: "hidden" as const, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: c.well },
  small: { height: 100, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  date: { position: "absolute" as const, top: 12, left: 12, minWidth: 40, paddingTop: 3, paddingBottom: 4, paddingHorizontal: 6, backgroundColor: c.card, borderRadius: 8 },
  smallDate: { top: 10, left: 10, minWidth: 38 },
  center: { textAlign: "center" as const },
  meta: { flexDirection: "row" as const, alignItems: "center" as const, gap: 4 },
  heading: { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 },
  grow: { flex: 1 },
  bell: { width: 32, height: 32, borderRadius: 16, alignItems: "center" as const, justifyContent: "center" as const, backgroundColor: c.accSoft },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center" as const, justifyContent: "center" as const, backgroundColor: dark ? c.well : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }) },
}));
