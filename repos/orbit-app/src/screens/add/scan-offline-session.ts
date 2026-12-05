import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";

import { ORBIT_API_ENDPOINTS } from "../../api/endpoints";
import { serverReachability } from "../../api/server-reachability";
import { useOrbitApiClient } from "../../hooks/useOrbitApiClient";
import { useServerUnreachable } from "../../hooks/useServerUnreachable";
import { createAddApi } from "./add-api";
import { newAddKey } from "./manual-model";
import { trayImages, type ShotTray } from "./scan-capture-model";
import { recognizeOfflineScan } from "./scan-offline-recognition";
import { connectOfflineScanQueue, createOfflineScanQueue, type OfflineScanCard, type OfflineScanStorage, type StoredOfflineScan } from "./scan-upload-queue";

type Queue = ReturnType<typeof createOfflineScanQueue>;
const queues = new Map<string, Queue>();
const noCards: readonly OfflineScanCard[] = [];
const empty = () => noCards;
const noSubscription = () => () => undefined;

function offlineScanStorage(scope: string): OfflineScanStorage {
  let directory: import("expo-file-system").Directory;
  let File: typeof import("expo-file-system").File;
  const storageKey = `orbit:offline-card-scan:v1:${scope}`;
  const nativeStorage = () => import("@react-native-async-storage/async-storage").then((module) => module.default);
  return {
    async load() {
      const fs = await import("expo-file-system");
      const { digestStringAsync, CryptoDigestAlgorithm } = await import("expo-crypto");
      File = fs.File;
      directory = new fs.Directory(fs.Paths.document, "offline-card-scan", await digestStringAsync(CryptoDigestAlgorithm.SHA256, scope));
      const json = await (await nativeStorage()).getItem(storageKey);
      const entries: unknown = json ? JSON.parse(json) : [];
      if (!Array.isArray(entries)) throw new Error("Invalid offline scan manifest");
      const rows = entries as StoredOfflineScan[];
      // A crash between copying a new photo and publishing its manifest can leave an orphan.
      if (directory.exists) {
        const referenced = new Set(rows.flatMap((entry) => entry.images.map((image) => new File(directory, image.key).uri)));
        for (const file of directory.list()) {
          if (file instanceof fs.File && !referenced.has(file.uri)) file.delete();
        }
      }
      return rows;
    },
    async save(rows) {
      await (await nativeStorage()).setItem(storageKey, JSON.stringify(rows));
    },
    async copy(source, key) {
      directory.create({ idempotent: true, intermediates: true });
      new File(source).copy(new File(directory, key));
    },
    uri: (key) => new File(directory, key).uri,
    async remove(key) {
      const file = new File(directory, key);
      if (file.exists) file.delete();
    },
  };
}

function accountQueue(baseUrl: string, actorId: string | null): Queue | null {
  if (Platform.OS === "web" || !actorId || !baseUrl) return null;
  const scope = encodeURIComponent(JSON.stringify([baseUrl.trim().replace(/\/+$/u, ""), actorId]));
  const previous = queues.get(scope);
  if (previous) return previous;
  const queue = createOfflineScanQueue(offlineScanStorage(scope));
  queues.set(scope, queue);
  return queue;
}

export function useOfflineScanQueue(baseUrl: string, actorId: string | null) {
  const queue = useMemo(() => accountQueue(baseUrl, actorId), [baseUrl, actorId]);
  const cards = useSyncExternalStore(queue?.subscribe ?? noSubscription, queue?.snapshot ?? empty, empty);
  const offline = useServerUnreachable(baseUrl);
  useEffect(() => {
    if (queue) void queue.load().catch(reportStorageProblem);
  }, [queue]);
  return { queue, cards, offline };
}

/** Give an offline tray a recoverable copy before returning from each capture. */
export function useOfflineScanCapture(baseUrl: string, actorId: string | null, retake?: string) {
  const { queue, offline } = useOfflineScanQueue(baseUrl, actorId);
  const [batchId] = useState(() => newAddKey("offline-scan"));
  const captured = useRef(new Map<string, number>());
  const saved = useRef(false);
  const timeOf = (image: { clientDigest: string }) => captured.current.get(image.clientDigest) ?? Date.now();
  return {
    offline,
    async stage(tray: ShotTray, at = Date.now()) {
      const images = trayImages(tray);
      for (const image of images) {
        if (!captured.current.has(image.clientDigest)) captured.current.set(image.clientDigest, at);
      }
      if (!queue || retake || (!offline && !saved.current && serverReachability.state(baseUrl) === "reachable")) return;
      await queue.saveCapture(batchId, images, timeOf);
      saved.current = true;
    },
    wantsLocal: () => Boolean(queue && (retake || saved.current || serverReachability.state(baseUrl) === "unreachable")),
    async finish(tray: ShotTray) {
      if (!queue) throw new Error("Offline scan account unavailable");
      const images = trayImages(tray);
      if (retake && images[0]) await queue.replaceFailed(retake, batchId, images[0], timeOf(images[0]));
      else await queue.finishCapture(batchId, images, timeOf);
      saved.current = false;
    },
  };
}

function reportStorageProblem() {
  console.warn("Offline scan queue storage operation failed");
}

export function useOfflineScanSync(baseUrl: string, actorId: string | null, onAdded?: () => void) {
  const client = useOrbitApiClient();
  useEffect(() => {
    const queue = accountQueue(baseUrl, actorId);
    if (!queue || !actorId) return;
    return connectOfflineScanQueue({
      queue, baseUrl, appState: AppState, reachability: serverReachability,
      watchReconnect: (signal) => serverReachability.watchReconnect(baseUrl, () => client.get(ORBIT_API_ENDPOINTS.health, { signal })),
      recognize: (signal, online, notifyAdded) => {
        // Uploads already take the worker's signal; reads and writes must also
        // stop so an old session's response cannot affect the current account.
        const { get, post } = client;
        const api = createAddApi({
          ...client,
          get: (path, options) => get(path, { ...options, signal }),
          post: (path, options) => post(path, { ...options, signal }),
        });
        return (card, checkpoint) => recognizeOfflineScan({ api, ownerId: actorId, signal, online, onAdded: notifyAdded }, card, checkpoint);
      },
      ...(onAdded ? { onAdded } : {}),
      onError: reportStorageProblem,
    });
  }, [actorId, baseUrl, client, onAdded]);
}
