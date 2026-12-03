import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "../components/ui/svg";

import { Icon, type IconSize } from "../components/ui/Icon";
import { NsHuman, nsAvatarPick } from "./human";
import { PageText } from "./global-page-components";
import { createNsStyles } from "./theme";

export function StartPortrait({ text, size }: { text: string; size: number }) {
  const [i, b] = nsAvatarPick([...text.trim()][0] ?? "·", undefined);
  return <NsHuman i={i} b={b} size={size} />;
}

export function StartIllustration({ plan, done }: { plan: boolean; done: boolean }) {
  const { s, c } = useStyles();
  return <View style={s.box}>
    {plan ? <View style={s.plan}>
      {[0, 1, 2].map((index) => <View key={index} style={s.planLine}>
        <View style={[s.planSquare, { backgroundColor: index === 0 ? c.acc : "#c9c6cf" }]} />
        <View style={s.planRule} />
      </View>)}
    </View> : <>
      <View style={s.card}>
        <View style={{ width: 11, height: 2.5, backgroundColor: "#3a3640" }} />
        <View style={{ width: 15, height: 1.5, backgroundColor: "#b4b0ba" }} />
        <View style={{ position: "absolute", width: 5, height: 5, right: 3.2, top: 3.2, backgroundColor: c.acc }} />
        <View style={s.behind} />
      </View>
    </>}
    {done ? <View style={s.done}><Svg width={11.2} height={11.2} viewBox="0 0 14 14"><Path d="M4 7.2 6 9l4-4.4" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" /></Svg></View> : null}
  </View>;
}

export function StartPlaceholder({ label }: { label: string }) {
  const { s, c } = useStyles();
  return <View style={s.placeholder}>
    <View style={s.circle}><Icon name="plus" size={14 as IconSize} color={c.ink2} /></View>
    <PageText strong tone="ink2">{label}</PageText>
  </View>;
}

const useStyles = createNsStyles((c, dark) => ({
  box: { width: 32, height: 32, justifyContent: "center" as const },
  plan: { marginLeft: 5.6, width: 20.8, height: 24, borderRadius: 1.6, paddingLeft: 3.2, paddingTop: 4.8, gap: 2.4, backgroundColor: c.paper, transform: [{ rotate: "-3deg" }], boxShadow: "0 1.6px 4px -0.8px #1d163247" },
  planLine: { flexDirection: "row" as const, gap: 2.4, alignItems: "center" as const },
  planSquare: { width: 3.2, height: 3.2 },
  planRule: { width: 8.8, height: 1.2, backgroundColor: "#9a96a0" },
  card: { width: 24, height: 15.2, borderRadius: 1.6, paddingHorizontal: 3.2, paddingTop: 4, gap: 3.6, backgroundColor: c.paper, marginLeft: 2.5, marginTop: 5.5, transform: [{ rotate: "-9deg" }], boxShadow: "0 2px 5px -1px #1d163247" },
  behind: { position: "absolute" as const, width: 24, height: 15.2, top: -5, left: 5.8, borderRadius: 1.6, backgroundColor: "#f3f1f5", transform: [{ rotate: "14deg" }], boxShadow: "0 2px 4px -1px #20143440" },
  done: { position: "absolute" as const, bottom: 0.8, right: 0, borderRadius: 6, width: 11.2, height: 11.2, boxShadow: `0 0 0 1.6px ${c.card}`, backgroundColor: c.acc, alignItems: "center" as const, justifyContent: "center" as const },
  placeholder: { minHeight: 56, borderRadius: 12, flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingHorizontal: 12, boxShadow: `inset 0 0 0 1px ${dark ? "#ffffff1f" : c.line2}` },
  circle: { width: 36, height: 36, borderRadius: 18, borderColor: c.ink4, borderStyle: "dashed" as const, borderWidth: 1, alignItems: "center" as const, justifyContent: "center" as const },
}));

export function StartKindIcon({ name, color }: { name: keyof typeof goalIcons | "user" | "chart" | "brief"; color: string }) {
  if (name === "user" || name === "chart" || name === "brief") return <Icon name={name} size={18 as IconSize} color={color} />;
  return <Svg width={18} height={18} viewBox="0 0 24 24" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none">
    <Path d={goalIcons[name]} />
    {name === "wallet" ? <><Rect x={4} y={8.5} width={16.5} height={11} rx={2.5} /><Circle cx={16} cy={14} r={1.2} fill={color} /></> : null}
  </Svg>;
}

const goalIcons = {
  wallet: "M4 7.5a2 2 0 0 1 2-2h11v3",
  building: "M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h7A1.5 1.5 0 0 1 15 5v15.5M15 9.5h3.5A1.5 1.5 0 0 1 20 11v9.5M3.5 20.5h17M8.5 7.5h3M8.5 11h3M8.5 14.5h3",
  hand: "M8 12.5V6a1.5 1.5 0 0 1 3 0v5M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v7.5a6.5 6.5 0 0 1-6.5 6.5h-.3a6 6 0 0 1-4.9-2.6L3.7 14a1.5 1.5 0 0 1 2.4-1.8L8 14.5",
};
