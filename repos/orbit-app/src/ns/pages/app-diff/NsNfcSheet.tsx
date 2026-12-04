// 画板 6 / 7「NFC で名刺交換」（模型 A：碰即加 + 推送告知 + 可撤）。App 现在没有 NFC 能力（要新原生依赖与 entitlement，
// 且 iPhone 之间第三方 App 的 NFC 互传受限）——这里只画，不挂任何入口；能力与入口由用户决定（见 F 报告）。
import { StyleSheet, View } from "react-native";

import { Icon, type IconSize } from "../../../components/ui/Icon";
import { NsTag } from "../../components";
import { NsButton, NsSheet } from "../../controls";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsText } from "../../NsText";
import { NsField, NsFieldInput, NsForm } from "../../task-components";
import { createNsStyles } from "../../theme";
import Svg, { Circle } from "../../../components/ui/svg";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { AdFootGap, AdP, AdStack } from "./app-diff-parts";
import { adCopy } from "./ns-app-diff-model";

export type NsNfcSheetProps =
  | { state: "waiting"; onClose: () => void; onQr: () => void }
  | { state: "done"; person: { initial: string; seed?: string | undefined; name: string; sub: string }; place: string; onPlace: (text: string) => void; onClose: () => void; onNote: () => void };

export function NsNfcSheet(p: NsNfcSheetProps) {
  const { language } = useOrbitLocale();
  const cp = (key: Parameters<typeof adCopy>[1]) => adCopy(language, key);
  if (p.state === "waiting")
    return (
      <NsSheet visible testID="ns-nfc-waiting" onClose={p.onClose} title={cp("nfcTitle")} closeLabel={cp("close")}
        footer={<NsButton testID="ns-nfc-qr" label={cp("nfcQr")} onPress={p.onQr} />}>
        <AdStack>
          <NfcRings />
          <AdP strong>{cp("nfcLead")}</AdP>
          <AdP small>{cp("nfcNote")}</AdP>
        </AdStack>
        <AdFootGap />
      </NsSheet>
    );
  return (
    <NsSheet visible testID="ns-nfc-done" onClose={p.onClose} title={cp("nfcDoneTitle")} closeLabel={cp("close")}
      footer={<>
        <NsButton label={cp("nfcClose")} onPress={p.onClose} />
        <NsButton primary label={cp("nfcNote2")} onPress={p.onNote} />
      </>}>
      <NfcPerson {...p.person} tag={cp("nfcAdded")} />
      <NsForm>
        <NsField label={cp("nfcWhere")}>
          <NsFieldInput value={p.place} onChangeText={p.onPlace} placeholder={cp("nfcWhere")} />
        </NsField>
      </NsForm>
    </NsSheet>
  );
}

/** .ad-nfc：120 圆，主色浅调三层（实心 34% · 环 52–56% 55% · 第三环被圆角裁掉）+ 30 主色 send 图标。 */
function NfcRings() {
  const { s, c } = useStyles();
  // radial-gradient(circle) 默认 farthest-corner：半径 = 60√2；色带中点处画边。
  const R = 60 * Math.SQRT2;
  return (
    <View style={s.nfc}>
      <Svg width={120} height={120} style={StyleSheet.absoluteFill}>
        <Circle cx={60} cy={60} r={R * 0.345} fill={c.acc2} />
        <Circle cx={60} cy={60} r={R * 0.545} stroke={c.acc2} strokeOpacity={0.55} strokeWidth={R * 0.04} fill="none" />
      </Svg>
      <Icon name="send" size={30 as IconSize} color={c.acc} />
    </View>
  );
}

/** .mw-obj：浅灰块 · 36 人像 · 名字 14/600 + 一行 12/16 灰 · 右 .ptag。 */
function NfcPerson({ initial, seed, name, sub, tag }: { initial: string; seed?: string | undefined; name: string; sub: string; tag: string }) {
  const { s } = useStyles();
  const [i, b] = nsAvatarPick(initial, seed, false);
  return (
    <View style={s.obj}>
      <View style={s.av}><View style={[StyleSheet.absoluteFill, s.ring]} /><NsHuman i={i} b={b} size={36} /></View>
      <View style={s.main}>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.name}>{name}</NsText>
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.sub}>{sub}</NsText>
      </View>
      <NsTag label={tag} />
    </View>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  nfc: { width: 120, height: 120, borderRadius: 60, marginTop: 6, marginBottom: 4, alignSelf: "center", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  obj: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: c.well },
  av: { width: 36, height: 36, borderRadius: 18, overflow: "hidden" },
  ring: { borderRadius: 18, boxShadow: `inset 0 0 0 1px ${c.chipRing}`, zIndex: 1 },
  main: { flex: 1, minWidth: 0, gap: 1 },
  name: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  sub: { color: c.ink2, fontSize: 12, lineHeight: 16 },
}));
