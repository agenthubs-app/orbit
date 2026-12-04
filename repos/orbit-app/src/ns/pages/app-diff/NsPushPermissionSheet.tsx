// 画板 3「通知の許可（事前説明）」：标题说用途 + 三条会通知什么（与 設定 › 通知 三类一致）+ 今はしない / 通知をオンにする。
// 「今はしない」不弹系统框；「通知をオンにする」才弹。触发点见 useNsPushPermissionPrompt。
import { NsButton, NsSheet } from "../../controls";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { AdFootGap, AdList } from "./app-diff-parts";
import { adCopy } from "./ns-app-diff-model";

export function NsPushPermissionSheet({ visible, onNotNow, onTurnOn, busy = false }: { visible: boolean; onNotNow: () => void; onTurnOn: () => void; busy?: boolean }) {
  const { language } = useOrbitLocale();
  const cp = (key: Parameters<typeof adCopy>[1]) => adCopy(language, key);
  return (
    <NsSheet visible={visible} testID="ns-push-primer" onClose={onNotNow} title={cp("pushTitle")} closeLabel={cp("close")}
      footer={<>
        <NsButton testID="ns-push-not-now" label={cp("pushNotNow")} onPress={onNotNow} disabled={busy} />
        <NsButton testID="ns-push-turn-on" primary label={cp("pushTurnOn")} onPress={onTurnOn} disabled={busy} />
      </>}>
      <AdList items={[
        { icon: "clock", text: cp("pushReminder") },
        { icon: "msg", text: cp("pushMessage") },
        { icon: "sparkle", text: cp("pushSuggestion") },
      ]} />
      <AdFootGap />
    </NsSheet>
  );
}
