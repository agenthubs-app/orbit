// app-diff 面板共用的几块（数值 = ns-dump 对 app-diff-mobile.html 画板 2 / 3 / 6 / 7 取的计算样式）：
//   .mw-stack.s（居中一列，间距 6）· .mw-p 14/22 · .mw-p.s 12/18 灰 · .ill.l（56 画布，卡片原大）·
//   .mw-ul.s（16 图标列 + 8 间距 + 12/18 灰，左右缩进 12）· 面板脚上方补 8（.mw-btns 上边距 12 + 面板间距 12 = 24，NsSheet 给 16）。
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { NsIll } from "../../components";
import { NsText } from "../../NsText";
import { PlanIcon } from "../../task-plan-components";
import { createNsStyles } from "../../theme";

export function AdStack({ children }: { children: ReactNode }) {
  const { s } = useStyles();
  return <View style={s.stack}>{children}</View>;
}

export function AdP({ children, small = false, strong = false }: { children: ReactNode; small?: boolean; strong?: boolean }) {
  const { s } = useStyles();
  return <NsText maxFontSizeMultiplier={1} style={[small ? s.ps : s.p, strong && s.strong]}>{children}</NsText>;
}

/** .ill.l.meishi：56 的名刺插图（margin 4 0 6）。画板实测卡片外框 34.2×23.8 = NsIll m 的 32×20 转 -7° 原大，不再放大。 */
export function AdBigMeishi() {
  const { s } = useStyles();
  return (
    <View style={s.illL}>
      <NsIll kind="meishi" size="m" />
    </View>
  );
}

/** .mw-ul.s：一行 = 14 主色图标（16 列）+ 12/18 灰字。 */
export function AdList({ items }: { items: readonly { icon: "clock" | "msg" | "sparkle"; text: string }[] }) {
  const { s, c } = useStyles();
  return (
    <View style={s.ul}>
      {items.map((it) => (
        <View key={it.text} style={s.li}>
          <View style={s.liIcon}><PlanIcon name={it.icon} size={14} color={c.acc} /></View>
          <NsText maxFontSizeMultiplier={1} style={s.liText}>{it.text}</NsText>
        </View>
      ))}
    </View>
  );
}

/** 面板脚离正文 24（同设计）：NsSheet 正文间距 12 + 脚上边距 16 = 28，这里收回 4。 */
export function AdFootGap() {
  return <View style={{ height: 0, marginTop: -4 }} />;
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  stack: { gap: 6, alignItems: "stretch" },
  p: { color: c.ink, fontSize: 14, lineHeight: 22, textAlign: "center" },
  ps: { color: c.ink2, fontSize: 12, lineHeight: 18, textAlign: "center" },
  strong: { fontWeight: "600" },
  illL: { width: 56, height: 56, marginTop: 4, marginBottom: 6, alignSelf: "center", alignItems: "center", justifyContent: "center" },
  ul: { gap: 8 },
  li: { flexDirection: "row", gap: 8, paddingHorizontal: 12 },
  liIcon: { width: 16, height: 18, justifyContent: "center" },
  liText: { flex: 1, color: c.ink2, fontSize: 12, lineHeight: 18 },
}));
