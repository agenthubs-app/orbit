// 画板 2「カメラの許可（事前説明）」：先出自家说明面板，「続ける」才弹系统对话框，「あとで」不弹；
// 被拒后再进来 → 同一面板换成「設定でカメラを許可してください」+「設定を開く」（另给「写真から選ぶ」）。
import { NsButton, NsSheet } from "../../controls";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { AdBigMeishi, AdFootGap, AdP, AdStack } from "./app-diff-parts";
import { adCopy } from "./ns-app-diff-model";

export function NsCameraPermissionSheet({ state, onLater, onContinue, onOpenSettings, onPickPhotos }: {
  state: "explain" | "denied";
  onLater: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onPickPhotos: () => void;
}) {
  const { language } = useOrbitLocale();
  const cp = (key: Parameters<typeof adCopy>[1]) => adCopy(language, key);
  const denied = state === "denied";
  return (
    <NsSheet visible testID={denied ? "ns-camera-denied" : "ns-camera-explain"} onClose={onLater} title={cp("permTitle")} closeLabel={cp("close")}
      footer={denied ? (
        <>
          <NsButton testID="ns-camera-pick" label={cp("deniedPick")} onPress={onPickPhotos} />
          <NsButton testID="ns-camera-settings" primary label={cp("deniedSettings")} onPress={onOpenSettings} />
        </>
      ) : (
        <>
          <NsButton testID="ns-camera-later" label={cp("permLater")} onPress={onLater} />
          <NsButton testID="ns-camera-continue" primary label={cp("permContinue")} onPress={onContinue} />
        </>
      )}>
      <AdStack>
        <AdBigMeishi />
        <AdP>{cp(denied ? "deniedLead" : "permLead")}</AdP>
        <AdP small>{cp(denied ? "deniedNote" : "permNote")}</AdP>
      </AdStack>
      <AdFootGap />
    </NsSheet>
  );
}
