// F · app-diff-mobile.html 画板 1 / 2（事前説明 + 被拒 ?denied=1）/ 3 / 6 / 7 / 8 的像素门禁页（开发包，示例数据）。
// 画板 1 模拟器没有相机：相机画面用纯色占位 + 画板上的示例名片代替，只比壳层 / 取景框 / 底栏。
import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { nsAppDiffCameraFixture, nsAppDiffNetRows, nsAppDiffNfcDoneFixture, nsAppDiffPendingFixture } from "../../../fixtures/ns-app-diff-mobile";
import { nsNetworkFixture } from "../../../fixtures/ns-network-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsCameraPermissionSheet } from "../../../src/ns/pages/app-diff/NsCameraPermissionSheet";
import { NsCameraScanView } from "../../../src/ns/pages/app-diff/NsCameraScanView";
import { NsNfcSheet } from "../../../src/ns/pages/app-diff/NsNfcSheet";
import { NsPushPermissionSheet } from "../../../src/ns/pages/app-diff/NsPushPermissionSheet";
import { adCopy } from "../../../src/ns/pages/app-diff/ns-app-diff-model";
import { NsNetworkView } from "../../../src/ns/pages/network/NsNetworkView";

const noop = () => undefined;

export default function NsAppDiffShowcaseRoute() {
  const { board, denied } = useLocalSearchParams<{ board?: string; denied?: string }>();
  const { language, t } = useOrbitLocale();
  const [place, setPlace] = useState(nsAppDiffNfcDoneFixture.place);
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board) || 1;
  const cp = (key: Parameters<typeof adCopy>[1], p?: Record<string, string | number>) => adCopy(language, key, p);
  if (n === 1) {
    const photos = nsAppDiffCameraFixture.photos;
    return (
      <NsCameraScanView title={cp("cameraTitle")} countLabel={cp("cameraCount", { n: photos })} hint={cp("cameraHint")} photos={photos} thumbUri={null}
        doneLabel={cp("cameraDone")} closeLabel={cp("cameraClose")} shutterLabel={cp("cameraShutter")} pickLabel={cp("cameraPick")} trayLabel={cp("cameraShots", { n: photos })}
        shutterDisabled={false} doneDisabled={false} onClose={noop} onShutter={noop} onDone={noop} onPick={noop} onTray={noop} sample />
    );
  }
  const base = nsNetworkFixture(1);
  const background = (
    <NsNetworkView {...base} rows={nsAppDiffNetRows} loadingMore={false} ownTabBar
      shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: base.meInitial, onMe: noop }}
      onAdd={noop} query="" onQuery={noop} onFilter={noop} onOpen={noop}
      {...(n === 8 ? { pendingScan: { title: cp("offlineScanTitle", { n: nsAppDiffPendingFixture.cards }), sub: cp("offlineScanSub") } } : {})} />
  );
  return (
    <>
      {background}
      {n === 2 ? <NsCameraPermissionSheet state={denied ? "denied" : "explain"} onLater={noop} onContinue={noop} onOpenSettings={noop} onPickPhotos={noop} /> : null}
      {n === 3 ? <NsPushPermissionSheet visible onNotNow={noop} onTurnOn={noop} /> : null}
      {n === 6 ? <NsNfcSheet state="waiting" onClose={noop} onQr={noop} /> : null}
      {n === 7 ? <NsNfcSheet state="done" person={nsAppDiffNfcDoneFixture.person} place={place} onPlace={setPlace} onClose={noop} onNote={noop} /> : null}
    </>
  );
}
