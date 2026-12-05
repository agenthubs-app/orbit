// 画板 1 / 2 的数据接入：`/contacts/new/scan` 默认进这里（原生相机）。逻辑照搬旧 ScanCaptureScreen：
//   权限 = useCameraAccess（先自家说明、「続ける」才弹系统框；被拒 →「設定を開く」，从设定回来自动重查并打开相机）；
//   拍照 = CardCamera + prepareCameraShot，托盘 = scan-capture-model（表裏配对、连续上限 100、删一张），
//   完了 = creationAttempt → api.createBatch → startScanUpload（上传在模块级队列里，离页不停）→ 批次页（読み取り中 → 確認）。
//   「写真から選ぶ」/ 权限被拒 → A3 选照片页（?mode=photos，带 returnTo）。不做自动拍（§9 #6）。
import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { StyleSheet, View } from "react-native";

import { aiLimitParams } from "../../../api/ai-limit";
import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { PreparedBatchImage } from "../../../api/batch-images";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { creationAttempt, type CreationAttempt } from "../../../view-models/business-card-ingest";
import { appendAppGuideReturnTo, appGuideReturnTo } from "../../../view-models/guide-return-to";
import { useAddApi } from "../../../screens/add/add-api";
import { newAddKey } from "../../../screens/add/manual-model";
import { addShot, cardCount, EMPTY_TRAY, remainingShots, removeShot, SCAN_MAX_PHOTOS, trayImages, type ShotTray } from "../../../screens/add/scan-capture-model";
import { CardCamera, openAppSettings, prepareCameraShot, uploadNative, useCameraAccess, type CardCameraHandle } from "../../../screens/add/scan-media";
import { useOfflineScanCapture } from "../../../screens/add/scan-offline-session";
import { runScanUpload, startScanUpload, subscribeScanUpload, type ScanUploadState } from "../../../screens/add/scan-upload-queue";
import { NsButton, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { writeNsActiveBatch } from "../network-add/ns-network-add-storage";
import { nsPairPrevious, nsUnpairCard } from "../network-add/ns-network-add-model";
import { NsCameraPermissionSheet } from "./NsCameraPermissionSheet";
import { NsCameraScanView } from "./NsCameraScanView";
import { NsOfflineStateBar } from "../global-states/NsStatusBar";
import { adCopy, nsCameraPanel, nsPhotosHref } from "./ns-app-diff-model";

export function NsCameraScanScreen() {
  const router = useRouter();
  const api = useAddApi();
  const { t, language } = useOrbitLocale();
  const cp = (key: Parameters<typeof adCopy>[1], p?: Record<string, string | number>) => adCopy(language, key, p);
  const ownerId = useOrbitAuthSession().actorId ?? null;
  const base = useOrbitApiBaseUrl();
  const params = useLocalSearchParams<{ returnTo?: string | string[]; retake?: string }>();
  const returnTo = appGuideReturnTo(params.returnTo);
  const retake = typeof params.retake === "string" ? params.retake : undefined;
  const local = useOfflineScanCapture(base.baseUrl, ownerId, retake);
  const { access, request } = useCameraAccess();
  const panel = nsCameraPanel(access);
  const camera = useRef<CardCameraHandle>(null);
  const [tray, setTray] = useState<ShotTray>(EMPTY_TRAY);
  const [shooting, setShooting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ScanUploadState | null>(null);
  const [sheet, setSheet] = useState<"tray" | "discard" | null>(null);
  const attempt = useRef<CreationAttempt | null>(null);
  const batchId = useRef<string | null>(null);
  const starting = useRef(false);
  const mounted = useRef(true);
  const unwatch = useRef<(() => void) | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; unwatch.current?.(); };
  }, []);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/contacts" as Href));
  const photos = () => {
    const href = nsPhotosHref(returnTo);
    router.replace((retake ? `${href}&retake=${encodeURIComponent(retake)}` : href) as Href);
  };
  const open = (id: string) => router.replace(appendAppGuideReturnTo(`/contacts/new/scan/${encodeURIComponent(id)}`, returnTo) as Href);
  const full = retake ? tray.shots.length >= 1 : remainingShots(tray) === 0;
  async function updateTray(next: ShotTray, at?: number) {
    await local.stage(next, at);
    if (mounted.current) setTray(next);
  }

  async function saveOffline() {
    try {
      await local.finish(tray);
      if (mounted.current) router.replace("/contacts" as Href);
    } catch {
      if (mounted.current) setNotice(cp("offlineSaveFailed"));
    } finally {
      starting.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function shoot() {
    if (shooting || busy || full) return;
    setShooting(true);
    setNotice(null);
    try {
      const uri = await camera.current?.takePhoto();
      if (!uri) { setNotice(t("add.scan.cameraFailed")); return; }
      const at = Date.now();
      const image = await prepareCameraShot(uri);
      if (!mounted.current) return;
      const next = addShot(tray, image, newAddKey("shot"));
      await updateTray(next, at);
      if (remainingShots(next) === 0 && mounted.current) setNotice(t("add.scan.limitReached", { max: SCAN_MAX_PHOTOS }));
    } catch {
      if (mounted.current) setNotice(t("add.scan.cameraFailed"));
    } finally {
      if (mounted.current) setShooting(false);
    }
  }

  async function start() {
    if (starting.current || busy || !tray.shots.length) return;
    if (batchId.current) { void retry(); return; }
    starting.current = true;
    setBusy(true);
    setNotice(null);
    if (local.wantsLocal()) { await saveOffline(); return; }
    let intent: CreationAttempt;
    try {
      intent = creationAttempt(trayImages(tray), attempt.current, () => newAddKey("batch"));
    } catch {
      setBusy(false);
      setNotice(t("add.scan.startFailed"));
      starting.current = false;
      return;
    }
    attempt.current = intent;
    const result = await api.createBatch(intent);
    if (!result.ok) {
      if (result.failure.kind === "network" && local.wantsLocal()) { await saveOffline(); return; }
      if (mounted.current) {
        setBusy(false);
        setNotice(result.failure.kind === "quota"
          ? t(result.failure.detail.upgradeLimit ? "businessCard.quotaUpgrade" : "businessCard.quotaPro", aiLimitParams(result.failure.detail, language))
          : t(result.failure.kind === "notImplemented" ? "add.scan.unavailable" : "add.scan.startFailed"));
      }
      starting.current = false;
      return;
    }
    if (result.quota && mounted.current) setNotice(t("businessCard.quotaNotAccepted", { count: result.quota.notAccepted }));
    const images = trayImages(tray), files = new Map<string, PreparedBatchImage>();
    for (const item of result.data.items) {
      const image = images[item.seq - 1];
      if (image) files.set(item.id, image);
    }
    batchId.current = result.data.batch.id;
    if (ownerId) void writeNsActiveBatch(base.baseUrl, ownerId, result.data.batch.id);
    // 上传在模块级队列里跑：离开这页也不停（R12 review m7）；先开任务再订阅。
    const running = startScanUpload({ api, detail: result.data, files, native: uploadNative, ownerId });
    unwatch.current?.();
    unwatch.current = subscribeScanUpload(ownerId, result.data.batch.id, (state) => { if (mounted.current) setProgress(state); });
    const state = await running;
    starting.current = false;
    if (!mounted.current) return;
    setBusy(false);
    setProgress(state);
    if (state.finished) open(state.batchId);
    else setNotice(t("add.scan.uploadFailed"));
  }

  async function retry() {
    const running = batchId.current ? runScanUpload(ownerId, batchId.current) : null;
    if (!running) return;
    setBusy(true);
    setNotice(null);
    const state = await running;
    if (!mounted.current) return;
    setBusy(false);
    setProgress(state);
    if (state.finished) open(state.batchId);
    else setNotice(t("add.scan.uploadFailed"));
  }

  const count = tray.shots.length;
  const last = tray.shots[count - 1];
  const hint = busy && progress ? cp("cameraUploading", { done: progress.done, n: progress.total }) : notice ?? cp(local.offline ? "offlineCameraHint" : "cameraHint");
  return (
    <NsCameraScanView
      title={cp("cameraTitle")}
      countLabel={count ? cp("cameraCount", { n: count }) : null}
      hint={hint}
      photos={count}
      thumbUri={last?.image.uri ?? null}
      doneLabel={cp("cameraDone")}
      closeLabel={cp("cameraClose")}
      shutterLabel={cp("cameraShutter")}
      pickLabel={cp("cameraPick")}
      trayLabel={cp("cameraShots", { n: cardCount(tray) })}
      shutterDisabled={panel !== "camera" || shooting || busy || full}
      doneDisabled={!count || busy || shooting}
      onClose={() => (count && !batchId.current ? setSheet("discard") : leave())}
      onShutter={() => void shoot()}
      onDone={() => void start()}
      onPick={photos}
      onTray={() => setSheet("tray")}
      preview={panel === "camera" ? <CardCamera ref={camera} style={StyleSheet.absoluteFill} /> : null}
    >
      {local.offline && panel === "camera" ? <View style={scanStyles.status}><NsOfflineStateBar offline pending={0} /></View> : null}
      {panel === "explain" || panel === "denied" ? (
        <NsCameraPermissionSheet state={panel} onLater={leave} onContinue={() => void request()} onOpenSettings={openAppSettings} onPickPhotos={photos} />
      ) : null}
      <NsSheet visible={sheet === "discard"} testID="ns-camera-discard" onClose={() => setSheet(null)} title={cp("discardTitle", { n: count })} closeLabel={cp("close")}
        footer={<><NsButton label={cp("keepShooting")} onPress={() => setSheet(null)} /><NsButton primary label={cp("discard")} onPress={() => {
          void updateTray(EMPTY_TRAY).then(() => { setSheet(null); leave(); }, () => { setSheet(null); setNotice(cp("offlineSaveFailed")); });
        }} /></>}>
        <View />
      </NsSheet>
      <TraySheet visible={sheet === "tray"} tray={tray} onTray={(next) => { void updateTray(next).catch(() => setNotice(cp("offlineSaveFailed"))); }} onClose={() => setSheet(null)} language={language} />
    </NsCameraScanView>
  );
}

const scanStyles = StyleSheet.create({ status: { position: "absolute", bottom: 126, left: 14, right: 14 } });

/** 托盘（点缩略叠）：每张名片一行 = 序号 · 表面 / 裏面あり；「前の名刺の裏面にする」「裏面をはずす」「削除」（同旧页托盘 + A3 配对）。 */
function TraySheet({ visible, tray, onTray, onClose, language }: { visible: boolean; tray: ShotTray; onTray: (tray: ShotTray) => void; onClose: () => void; language: "ja" | "zh" | "en" }) {
  const { s } = useStyles();
  const cp = (key: Parameters<typeof adCopy>[1], p?: Record<string, string | number>) => adCopy(language, key, p);
  const fronts = tray.shots.filter((shot) => shot.side === "front");
  return (
    <NsSheet visible={visible && fronts.length > 0} testID="ns-camera-tray-sheet" onClose={onClose} title={cp("trayTitle")} closeLabel={cp("close")}>
      {fronts.map((front, index) => {
        const paired = tray.shots.some((shot) => shot.cardId === front.cardId && shot.side === "back");
        const n = String(index + 1).padStart(2, "0");
        return (
          <View key={front.id} style={s.trayRow}>
            <NsText maxFontSizeMultiplier={1} style={s.trayText}>{cp(paired ? "trayBack" : "trayFront", { n })}</NsText>
            <View style={s.trayButtons}>
              {paired ? <NsButton label={cp("trayUnpair")} onPress={() => onTray(nsUnpairCard(tray, front.id))} />
                : index > 0 ? <NsButton label={cp("trayPair")} onPress={() => onTray(nsPairPrevious(tray, front.id))} /> : null}
              <NsButton label={cp("trayRemove")} onPress={() => onTray(removeShot(tray, front.id))} />
            </View>
          </View>
        );
      })}
    </NsSheet>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  trayRow: { gap: 8 },
  trayText: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  trayButtons: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
}));
