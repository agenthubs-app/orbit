// 12-06 · 会場の記録 参加者 页签多选批量加人脈（events-detail 手机稿 #42「選択」/ #58 多选模式）与 横幅 #56。
// 行为同 Web NsVenueRecord：「選択」或长按一行进入（长按 = 轻震动 + 勾上这一行）；已在人脈 = 灰勾、不能勾；
// 底部条 選択中 N 人 + N人を人脈に追加（逐个调 POST /api/contact-drafts/event-attendees/import，由 Screen 注入）；
// 全部成功 = 退出选择 + 提示；部分失败 = 失败的人留在勾选里再试。不提供一键全加。
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsAvatar, NsCard, NsTag } from "../../components";
import { NsButton } from "../../controls";
import { NsAddEllipsisText } from "../../network-add-components";
import { useEventDetailStyles } from "../../event-detail-components";
import { VenueSmallButton, VenueStatus, VenueText } from "../../events-venue-components";
import { NsAddCheck, NsAddHeading } from "../events-after/NsAfterAdd";

/** #58 多选一行（.mw-row.pk / .pk.off）：勾 · 头像 · 名字 会社 / 标签 + 席 · 已在人脈 = 人脈にいます。 */
export function RecordPickRow(p: {
  id: string; a: string; seed: string | null; name: string; org: string;
  tag: { k: "goal" | "plain"; l: string } | null; note: string;
  known: boolean; on: boolean; inNetwork: string; onToggle: () => void;
}) {
  const { s } = useEventDetailStyles();
  return (
    <UiPressable
      accessibilityRole="checkbox"
      accessibilityLabel={p.name}
      accessibilityState={{ checked: p.on, disabled: p.known }}
      disabled={p.known}
      onPress={p.onToggle}
      style={{ minHeight: 61, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 10 }}
    >
      <NsAddCheck on={p.on} known={p.known} onPress={p.onToggle} label={p.name} />
      <NsAvatar text={p.a} seed={p.seed} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <NsAddHeading name={p.name} sub={p.org} muted={p.known} />
        <View style={{ height: 20, flexDirection: "row", alignItems: "center", gap: 6 }}>
          {p.tag ? <NsTag label={p.tag.l} tone={p.tag.k} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <NsAddEllipsisText style={s.small20}>{p.note}</NsAddEllipsisText>
          </View>
        </View>
      </View>
      {p.known ? <VenueStatus label={p.inNetwork} /> : null}
    </UiPressable>
  );
}

/** #42 / #58 工具条右端的 選択 / キャンセル（.btn3：40 高 · 圆角 8 · 左右 12 · 14/600）。 */
export function RecordSelectButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useEventDetailStyles();
  return (
    <UiPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={{ height: 40, paddingHorizontal: 12, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm }}
    >
      <VenueText bold>{label}</VenueText>
    </UiPressable>
  );
}

/** #58 底部条（.mw-actbar：選択中 N 人 + 主按钮）。 */
export function RecordSelectBar({ selected, unit, n, add, disabled, onAdd }: { selected: string; unit: string; n: number; add: string; disabled: boolean; onAdd: () => void }) {
  const { c } = useEventDetailStyles();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="ns-record-select-bar"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingTop: 10, paddingBottom: Math.max(26, insets.bottom + 8), gap: 8, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` }}
    >
      <View style={{ height: 18, flexDirection: "row", alignItems: "center", gap: 6 }}>
        <VenueText small style={{ lineHeight: 18 }}>{selected}</VenueText>
        <VenueText small bold style={{ lineHeight: 18, color: c.ink }}>{String(n)}</VenueText>
        {unit ? <VenueText small style={{ lineHeight: 18 }}>{unit}</VenueText> : null}
      </View>
      <NsButton primary label={add} disabled={disabled} onPress={onAdd} />
    </View>
  );
}

/** #56 横幅（.card.mwe7-bn：圆 32 主色图标 · 一句 · XS 選ぶ）。 */
export function RecordAddBanner({ text, choose, onChoose }: { text: string; choose: string; onChoose: () => void }): ReactNode {
  const { c, dark } = useEventDetailStyles();
  return (
    <NsCard testID="ns-record-add-banner" style={{ height: 56, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c.accSoft, alignItems: "center", justifyContent: "center" }}>
        <Icon name="users" size={15 as IconSize} color={dark ? c.acc : c.accInk} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <VenueText lines={1}>{text}</VenueText>
      </View>
      <VenueSmallButton label={choose} onPress={onChoose} />
    </NsCard>
  );
}
