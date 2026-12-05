import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, type Href } from "expo-router";

import { useOrbitApiBaseUrl } from "../../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { useOfflineScanQueue, useOfflineScanSync } from "../../../screens/add/scan-offline-session";
import type { OfflineScanCard, OfflineScanFailure } from "../../../screens/add/scan-upload-queue";
import { adCopy, type AppDiffCopyKey } from "../app-diff/ns-app-diff-model";
import { NsOfflineScanFailureRow, NsOfflineScanSheet, type NsOfflineScanDetail } from "../app-diff/NsOfflineScanSheet";
import { NsOfflineScanBanner } from "../app-diff/NsOfflineScanBanner";
import { useToast } from "../../../components/ui";

const reasonCopy: Record<OfflineScanFailure, AppDiffCopyKey> = {
  image: "offlineQueueImage", busy: "offlineQueueBusy", upload: "offlineQueueUpload",
  quota: "offlineQueueQuota", review: "offlineQueueReview", missing: "offlineQueueMissing",
};

export function useNsNetworkScanQueue(refresh: () => void) {
  const { language } = useOrbitLocale();
  const cp = (key: AppDiffCopyKey, params?: Record<string, number | string>) => adCopy(language, key, params);
  const router = useRouter();
  const toast = useToast();
  const { baseUrl, ready: baseReady } = useOrbitApiBaseUrl();
  const auth = useOrbitAuthSession();
  const owner = auth.signedIn && baseReady ? auth.actorId ?? null : null;
  const { queue, cards, offline } = useOfflineScanQueue(baseUrl, owner);
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const onAdded = useCallback(() => refreshRef.current(), []);
  useOfflineScanSync(baseUrl, owner, onAdded);

  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [queue]);
  const waiting = cards.filter((card) => card.status !== "failed");
  const failed = cards.filter((card) => card.status === "failed");
  const describe = (card: OfflineScanCard): NsOfflineScanDetail => {
    const time = new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(card.capturedAt);
    const image = card.images.find((photo) => (photo.side ?? "front") === (card.failedSide ?? "front"));
    const actionError = () => toast.error(cp("offlineSaveFailed"));
    const row = {
      id: card.id, uri: image?.uri, title: cp("offlineQueueCard", { n: card.sequence }),
      sub: cp(card.images.length > 1 ? "offlineQueueTimeBack" : "offlineQueueTime", { time }),
      ...(card.status === "uploading" ? {} : {
        remove: { label: cp("offlineQueueDelete"), onPress: () => { void queue?.remove(card.id).catch(actionError); } },
      }),
    };
    if (card.status !== "failed") {
      return { ...row, status: cp(card.status === "uploading" ? "offlineQueueReading" : "offlineQueueWaiting") };
    }
    const reason = card.reason ?? "upload";
    const failureRow = { ...row, title: cp("offlineQueueFailed", { n: 1 }), sub: cp(reasonCopy[reason]) };
    if (reason === "review" && card.remoteId) {
      return { ...failureRow, action: { label: cp("offlineQueueOpenReview"), onPress: () => {
        router.push(`/contacts/new/scan/${encodeURIComponent(card.remoteId!)}` as Href);
      } } };
    }
    if (reason === "image" || reason === "missing") {
      return { ...failureRow, action: { label: cp("offlineQueueRetake"), onPress: () => {
        router.push(`/contacts/new/scan?retake=${encodeURIComponent(card.id)}` as Href);
      } } };
    }
    return { ...failureRow, action: { label: cp("offlineQueueRetry"), onPress: () => { void queue?.retry(card.id).catch(actionError); } } };
  };

  return {
    pendingScan: waiting.length ? {
      title: cp("offlineScanTitle", { n: waiting.length }),
      sub: cp(offline ? "offlineScanSub" : "offlineQueueReading"),
      onPress: () => setOpen(true),
    } : undefined,
    scanFailures: failed.length ? failed.map((card) => <NsOfflineScanFailureRow key={card.id} row={describe(card)} />) : undefined,
    banner: <NsOfflineScanBanner offline={offline} pending={waiting.length} blocked={failed.length > 0} />,
    sheet: <NsOfflineScanSheet language={language} visible={open && waiting.length > 0} rows={[...waiting].reverse().map(describe)} onClose={() => setOpen(false)} />,
    hasCards: cards.length > 0,
  };
}
