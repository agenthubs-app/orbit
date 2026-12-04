import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import {
  readNsActiveBatch,
  writeNsActiveBatch,
} from "./ns-network-add-storage";
import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import type { PreparedBatchImage } from "../../../api/batch-images";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import {
  creationAttempt,
  type CreationAttempt,
} from "../../../view-models/business-card-ingest";
import {
  appGuideReturnTo,
  appendAppGuideReturnTo,
} from "../../../view-models/guide-return-to";
import { useAddApi } from "../../../screens/add/add-api";
import {
  SCAN_MAX_PHOTOS,
  addFronts,
  cardCount,
  EMPTY_TRAY,
  remainingShots,
  trayImages,
  type ShotTray,
} from "../../../screens/add/scan-capture-model";
import { newAddKey } from "../../../screens/add/manual-model";
import { pickCardImages, uploadNative } from "../../../screens/add/scan-media";
import {
  startScanUpload,
  runScanUpload,
  subscribeScanUpload,
  type ScanUploadState,
} from "../../../screens/add/scan-upload-queue";
import { ScanCaptureScreen } from "../../../screens/add/ScanCaptureScreen";

import { aiLimitParams, type AiLimitDetail } from "../../../api/ai-limit";
import { NsCard } from "../../components";
import { NsButton } from "../../controls";
import { NsText } from "../../NsText";
import { NsScanView } from "./NsScanView";
import { addCopy, nsPairPrevious, nsUnpairCard } from "./ns-network-add-model";
import { NsCameraScanScreen } from "../app-diff/NsCameraScanScreen";
import { nsScanEntry } from "../app-diff/ns-app-diff-model";
// F：默认 = 原生相机页（app-diff 画板 1 / 2）；`?mode=photos` = A3 选照片页；`from=legacy` 仍是旧页。
export function NsScanScreen() {
  const params = useLocalSearchParams<{ from?: string | string[]; mode?: string | string[] }>();
  const entry = nsScanEntry(params);
  return entry === "legacy" ? <ScanCaptureScreen /> : entry === "photos" ? <NsPhotoScanScreen /> : <NsCameraScanScreen />;
}
function NsPhotoScanScreen() {
  const router = useRouter();
  const api = useAddApi();
  const { t, language } = useOrbitLocale();
  const ownerId = useOrbitAuthSession().actorId ?? null;
  const base = useOrbitApiBaseUrl();
  const params = useLocalSearchParams<{
    from?: string | string[];
    returnTo?: string | string[];
  }>();
  const returnTo = appGuideReturnTo(params.returnTo);
  const [tray, setTray] = useState<ShotTray>(EMPTY_TRAY);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ScanUploadState | null>(null);
  const [previous, setPrevious] = useState<string | null>(null);
  const picking = useRef(false);
  const starting = useRef(false);
  const attempt = useRef<CreationAttempt | null>(null);
  const batchId = useRef<string | null>(null);
  const mounted = useRef(true);
  const unwatch = useRef<(() => void) | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      unwatch.current?.();
    };
  }, []);
  useEffect(() => {
    let active = true;
    setPrevious(null);
    if (ownerId)
      void readNsActiveBatch(base.baseUrl, ownerId).then(async (id) => {
        if (!id || !active) return;
        const result = await api.getBatch(id, ownerId);
        if (active && result.ok) {
          if (
            ["collecting", "processing", "ready_for_review"].includes(
              result.data.batch.status,
            )
          )
            setPrevious(id);
          else void writeNsActiveBatch(base.baseUrl, ownerId, null);
        }
      });
    return () => {
      active = false;
    };
  }, [api, base.baseUrl, ownerId]);
  const cp = (
    key: Parameters<typeof addCopy>[1],
    p?: Record<string, string | number>,
  ) => addCopy(language, key, p);
  const open = (id: string) =>
    router.replace(
      appendAppGuideReturnTo(
        `/contacts/new/scan/${encodeURIComponent(id)}`,
        returnTo,
      ) as Href,
    );
  const back = () =>
    !busy && tray.shots.length
      ? (setTray(EMPTY_TRAY), setError(null))
      : router.canGoBack()
        ? router.back()
        : router.replace("/contacts" as Href);
  async function pick() {
    if (busy || picking.current) return;
    picking.current = true;
    try {
      const images = await pickCardImages(remainingShots(tray));
      if (!images || !mounted.current) return;
      const next = addFronts(
        tray,
        images.map((image) => ({ id: newAddKey("photo"), image })),
      );
      setTray(next.tray);
      setError(
        next.leftOut
          ? t("add.scan.limitReached", { max: SCAN_MAX_PHOTOS })
          : null,
      );
    } catch {
      if (mounted.current) setError(t("add.scan.pickFailed"));
    } finally {
      picking.current = false;
    }
  }
  async function start() {
    if (starting.current || busy || !tray.shots.length) return;
    starting.current = true;
    setBusy(true);
    setError(null);
    let intent: CreationAttempt;
    try {
      intent = creationAttempt(trayImages(tray), attempt.current, () =>
        newAddKey("batch"),
      );
    } catch {
      setBusy(false);
      setError(t("add.scan.startFailed"));
      starting.current = false;
      return;
    }
    attempt.current = intent;
    const result = await api.createBatch(intent);
    if (!result.ok) {
      if (mounted.current) {
        setBusy(false);
        setError(
          result.failure.kind === "quota"
            ? t(
                result.failure.detail.upgradeLimit
                  ? "businessCard.quotaUpgrade"
                  : "businessCard.quotaPro",
                aiLimitParams(result.failure.detail, language),
              )
            : t(
                result.failure.kind === "notImplemented"
                  ? "add.scan.unavailable"
                  : "add.scan.startFailed",
              ),
        );
      }
      starting.current = false;
      return;
    }
    if (result.quota && mounted.current)
      setError(
        t("businessCard.quotaNotAccepted", { count: result.quota.notAccepted }),
      );
    const images = trayImages(tray),
      files = new Map<string, PreparedBatchImage>();
    for (const item of result.data.items) {
      const image = images[item.seq - 1];
      if (image) files.set(item.id, image);
    }
    batchId.current = result.data.batch.id;
    if (ownerId)
      void writeNsActiveBatch(base.baseUrl, ownerId, result.data.batch.id);
    const running = startScanUpload({
      api,
      detail: result.data,
      files,
      native: uploadNative,
      ownerId,
    });
    unwatch.current?.();
    unwatch.current = subscribeScanUpload(
      ownerId,
      result.data.batch.id,
      (state) => {
        if (mounted.current) setProgress(state);
      },
    );
    const state = await running;
    starting.current = false;
    if (!mounted.current) return;
    setBusy(false);
    setProgress(state);
    if (state.finished) open(state.batchId);
    else setError(t("add.scan.uploadFailed"));
  }
  async function retry() {
    const running = batchId.current
      ? runScanUpload(ownerId, batchId.current)
      : null;
    if (!running) {
      void start();
      return;
    }
    setBusy(true);
    const state = await running;
    if (mounted.current) {
      setBusy(false);
      setProgress(state);
      if (state.finished) open(state.batchId);
    }
  }
  const fronts = tray.shots.filter((s) => s.side === "front");
  return (
    <NsScanView
      maxPhotos={SCAN_MAX_PHOTOS}
      cards={fronts.map((f, i) => ({
        id: f.id,
        number: String(i + 1).padStart(2, "0"),
        paired: tray.shots.some(
          (s) => s.cardId === f.cardId && s.side === "back",
        ),
      }))}
      pairs={fronts.map((f) =>
        tray.shots.some((s) => s.cardId === f.cardId && s.side === "back"),
      )}
      photos={tray.shots.length}
      onBack={back}
      onPick={() => void pick()}
      onStart={() => void start()}
      onPair={(id) => setTray((v) => nsPairPrevious(v, id))}
      onUnpair={(id) => setTray((v) => nsUnpairCard(v, id))}
      busy={busy}
      showAll={showAll}
      onShowAll={() => setShowAll(true)}
      onOther={(kind) =>
        router.push(
          appendAppGuideReturnTo(
            kind === "manual"
              ? "/contacts/new/manual"
              : kind === "events"
                ? "/events?tab=going"
                : `/contacts/new/import?kind=${kind === "linkedin" ? "linkedin" : kind === "csv" ? "csv" : "contacts"}`,
            returnTo,
          ) as Href,
        )
      }
      {...(previous ? { previous: { onOpen: () => open(previous) } } : {})}
      notice={
        error || progress ? (
          <NsCard style={{ padding: 14 }}>
            {error ? <NsText accessibilityRole="alert">{error}</NsText> : null}
            {progress ? (
              <NsText>
                {t("add.scan.uploadingTitle", {
                  done: progress.done,
                  n: progress.total,
                })}
              </NsText>
            ) : null}
            {error && batchId.current ? (
              <NsButton
                label={cp("retryUpload")}
                onPress={() => void retry()}
              />
            ) : null}
          </NsCard>
        ) : undefined
      }
    />
  );
}
