// 画板 8「オフライン · スキャンは続けられる」：人脈名单最上面一行 = .mw-ic 32（scan 15）· 「名刺 n 枚 · 読み取り待ち」+ 一行灰字。
import { Pressable, StyleSheet, View } from "react-native";

import { Icon, type IconSize } from "../../../components/ui/Icon";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";

export function NsOfflineScanRow({ title, sub, testID, onPress }: {
  title: string; sub: string; testID?: string; onPress?: (() => void) | undefined;
}) {
  const { s, c } = useStyles();
  const Wrapper = onPress ? Pressable : View;
  return (
    <Wrapper testID={testID} accessible accessibilityLabel={`${title} ${sub}`} style={s.row}
      {...(onPress ? { accessibilityRole: "button" as const, onPress } : {})}>
      <View style={s.ic}><Icon name="scan" size={15 as IconSize} color={c.ink2} /></View>
      <View style={s.main}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.title}>{title}</NsText>
        <View style={s.subRow}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.sub}>{sub}</NsText></View>
      </View>
    </Wrapper>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 },
  ic: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  main: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  subRow: { height: 20, flexDirection: "row", alignItems: "center" },
  sub: { color: c.ink2, fontSize: 12, lineHeight: 20 },
}));
