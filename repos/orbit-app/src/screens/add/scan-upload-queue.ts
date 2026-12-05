// R12 review m7: the photos of a new card batch upload outside the page. Leaving the camera
// page (back, another tab) no longer stops the upload: the job lives here, keyed by account +
// batch, uploads what is still waiting, then starts reading (finalize). Online jobs keep their
// original in-memory lifecycle. The offline queue below owns a separate durable copy.
import type { BatchImageNative, PreparedBatchImage } from "../../api/batch-images";
import type { IngestBatchDetailContract } from "../../api/contract/business-card-batch";
import type { createServerReachability } from "../../api/server-reachability";
import { startOutboxUploadTriggers } from "../../data/sync/outbox-upload-triggers";
import type { IngestCardImage } from "../../view-models/business-card-ingest";
import type { AddApi } from "./add-api";

export interface ScanUploadState {
  batchId: string;
  done: number;
  total: number;
  busy: boolean;
  /** Some photos did not go up (or reading could not start): the person can retry. */
  problem: "upload" | null;
  /** Uploaded and finalized: the server is reading. */
  finished: boolean;
}

type UploadApi = Pick<AddApi, "uploadPending" | "finalize">;

interface Job {
  key: string;
  api: UploadApi;
  native: BatchImageNative | undefined;
  detail: IngestBatchDetailContract;
  files: Map<string, PreparedBatchImage>;
  state: ScanUploadState;
  listeners: Set<(state: ScanUploadState) => void>;
  running: Promise<ScanUploadState> | null;
}

const jobs = new Map<string, Job>();

/** One job per account and batch (another account on the same device never sees it). */
export function scanUploadKey(ownerId: string | null, batchId: string): string {
  return JSON.stringify([ownerId ?? "", batchId]);
}

function uploadedCount(detail: IngestBatchDetailContract): number {
  return detail.items.filter((item) => item.status !== "awaiting_upload").length;
}

function publish(job: Job, patch: Partial<ScanUploadState>) {
  job.state = { ...job.state, ...patch };
  for (const listener of job.listeners) listener(job.state);
}

async function pass(job: Job): Promise<ScanUploadState> {
  publish(job, { busy: true, problem: null });
  const result = await job.api.uploadPending(job.detail, job.files, new AbortController().signal, job.native);
  const uploaded = new Map(result.uploaded.map((item) => [item.id, item]));
  job.detail = { ...job.detail, items: job.detail.items.map((item) => uploaded.get(item.id) ?? item) };
  const done = uploadedCount(job.detail);
  if (result.failed.length || job.detail.items.some((item) => item.status === "awaiting_upload")) {
    publish(job, { busy: false, done, problem: "upload" });
    return job.state;
  }
  publish(job, { done });
  const finalized = await job.api.finalize(job.detail.batch.id);
  if (!finalized.ok) {
    publish(job, { busy: false, problem: "upload" });
    return job.state;
  }
  // Reading has started on the server: the photos are no longer needed here.
  job.files.clear();
  publish(job, { busy: false, finished: true });
  return job.state;
}

/** Runs (or re-runs after a problem) the upload of a batch; one run at a time. */
export function runScanUpload(ownerId: string | null, batchId: string): Promise<ScanUploadState> | null {
  const job = jobs.get(scanUploadKey(ownerId, batchId));
  if (!job) return null;
  if (job.state.finished) return Promise.resolve(job.state);
  job.running ??= pass(job)
    .catch(() => {
      publish(job, { busy: false, problem: "upload" });
      return job.state;
    })
    .finally(() => { job.running = null; });
  return job.running;
}

/** Registers the batch just created on the camera page and starts uploading it. */
export function startScanUpload(input: {
  api: UploadApi;
  ownerId: string | null;
  detail: IngestBatchDetailContract;
  files: ReadonlyMap<string, PreparedBatchImage>;
  native?: BatchImageNative | undefined;
}): Promise<ScanUploadState> {
  const batchId = input.detail.batch.id;
  const key = scanUploadKey(input.ownerId, batchId);
  const job: Job = {
    api: input.api,
    detail: input.detail,
    files: new Map(input.files),
    key,
    listeners: jobs.get(key)?.listeners ?? new Set(),
    native: input.native,
    running: null,
    state: { batchId, busy: true, done: uploadedCount(input.detail), finished: false, problem: null, total: input.detail.items.length },
  };
  jobs.set(key, job);
  return runScanUpload(input.ownerId, batchId)!;
}

export function scanUploadState(ownerId: string | null, batchId: string): ScanUploadState | null {
  return jobs.get(scanUploadKey(ownerId, batchId))?.state ?? null;
}

/** Watches a batch's upload; returns the unsubscribe. Leaving the page only stops watching. */
export function subscribeScanUpload(ownerId: string | null, batchId: string, listener: (state: ScanUploadState) => void): () => void {
  const job = jobs.get(scanUploadKey(ownerId, batchId));
  if (!job) return () => undefined;
  job.listeners.add(listener);
  return () => { job.listeners.delete(listener); };
}

/** Forgets a finished job (the batch page calls it once the server is reading). */
export function forgetScanUpload(ownerId: string | null, batchId: string): void {
  const key = scanUploadKey(ownerId, batchId);
  if (jobs.get(key)?.state.finished) jobs.delete(key);
}

/** Tests only. */
export function resetScanUploadsForTests(): void {
  jobs.clear();
}

export type OfflineScanFailure = "upload" | "image" | "busy" | "quota" | "review" | "missing";
type OfflineImage = Omit<IngestCardImage, "uri"> & { key: string };

export interface StoredOfflineScan {
  id: string;
  batchId: string;
  sequence: number;
  capturedAt: number;
  status: "waiting" | "uploading" | "failed";
  reason: OfflineScanFailure | null;
  images: readonly OfflineImage[];
  draft?: boolean | undefined;
  attemptId?: string | undefined;
  failedSide?: "front" | "back" | undefined;
  remoteId?: string | undefined;
  retryReading?: boolean | undefined;
}

export type OfflineScanCard = Omit<StoredOfflineScan, "images"> & { images: readonly IngestCardImage[] };

export interface OfflineScanStorage {
  load(): Promise<StoredOfflineScan[]>;
  save(entries: readonly StoredOfflineScan[]): Promise<void>;
  copy(source: string, key: string): Promise<void>;
  uri(key: string): string;
  remove(key: string): Promise<void>;
}

export type OfflineScanRecognition = (
  card: OfflineScanCard,
  checkpoint: (remoteId: string) => Promise<void>,
) => Promise<{ state: "done" | "pending" } | { state: "failed"; reason: OfflineScanFailure; side?: "front" | "back" | undefined }>;

/** One queue per account and server. A front/back pair is processed as one card. */
export function createOfflineScanQueue(storage: OfflineScanStorage) {
  let entries: readonly StoredOfflineScan[] = [];
  let view: readonly OfflineScanCard[] = [];
  let loaded = false;
  let operations = Promise.resolve();
  let running: Promise<void> | undefined;
  const listeners = new Set<() => void>();

  const toCard = ({ images, ...row }: StoredOfflineScan): OfflineScanCard => ({
    ...row,
    images: images.map(({ key, ...image }) => ({ ...image, uri: storage.uri(key) })),
  });
  function publish(next: readonly StoredOfflineScan[]) {
    entries = next;
    view = entries.filter((entry) => !entry.draft).map(toCard);
    for (const listener of listeners) listener();
  }
  async function commit(next: readonly StoredOfflineScan[]) {
    await storage.save(next);
    publish(next);
  }
  function serialize<T>(work: () => Promise<T>): Promise<T> {
    const next = operations.then(async () => {
      if (!loaded) {
        const saved = await storage.load();
        if (saved.some((entry) => entry.draft)) {
          await commit(saved.map((entry) => entry.draft ? { ...entry, draft: false } : entry));
        } else publish(saved);
        loaded = true;
      }
      return work();
    });
    operations = next.then(() => undefined, () => undefined);
    return next;
  }
  function update(id: string, patch: Partial<StoredOfflineScan>) {
    return serialize(() => commit(entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry)));
  }
  async function discard(row: StoredOfflineScan) {
    await commit(entries.filter((entry) => entry.id !== row.id));
    // Keep the photo available if the manifest write fails. Loading the queue cleans up an interrupted unlink.
    for (const image of row.images) await storage.remove(image.key);
  }
  function saveBatch(
    batchId: string,
    images: readonly IngestCardImage[],
    timeOf: (image: IngestCardImage) => number,
    draft: boolean,
  ) {
    return serialize(async () => {
      const previous = entries.filter((entry) => entry.batchId === batchId);
      if (previous.some((entry) => !entry.draft)) return;
      const groups = new Map<string | number, IngestCardImage[]>();
      images.forEach((image, index) => {
        const key = image.cardId ?? index;
        const group = groups.get(key) ?? [];
        group.push(image);
        groups.set(key, group);
      });
      const oldKeys = new Set(previous.flatMap((entry) => entry.images.map((image) => image.key)));
      const nextKeys = new Set<string>();
      const added: StoredOfflineScan[] = [];
      const copied: string[] = [];
      try {
        for (const photos of groups.values()) {
          const sequence = added.length + 1;
          const id = `${batchId}:${sequence}`;
          const stored: OfflineImage[] = [];
          for (const [index, { uri, ...image }] of photos.entries()) {
            const key = encodeURIComponent(`${batchId}:${image.clientDigest}:${sequence}:${index}`);
            nextKeys.add(key);
            if (!oldKeys.has(key)) {
              copied.push(key);
              await storage.copy(uri, key);
            }
            stored.push({ ...image, key });
          }
          added.push({ id, batchId, sequence, capturedAt: timeOf(photos[0]!), images: stored, status: "waiting", reason: null, draft });
        }
        await commit([...entries.filter((entry) => entry.batchId !== batchId), ...added]);
      } catch (error) {
        await Promise.allSettled(copied.map((key) => storage.remove(key)));
        throw error;
      }
      for (const key of oldKeys) {
        if (!nextKeys.has(key)) await storage.remove(key);
      }
    });
  }

  return {
    snapshot: () => view,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    load: () => serialize(async () => undefined),
    saveCapture(batchId: string, images: readonly IngestCardImage[], timeOf: (image: IngestCardImage) => number) {
      return saveBatch(batchId, images, timeOf, true);
    },
    finishCapture(batchId: string, images: readonly IngestCardImage[], timeOf: (image: IngestCardImage) => number) {
      return saveBatch(batchId, images, timeOf, false);
    },
    replaceFailed(id: string, attemptId: string, image: IngestCardImage, capturedAt: number) {
      return serialize(async () => {
        const row = entries.find((entry) => entry.id === id && entry.status === "failed");
        if (!row) return;
        const side = row.failedSide ?? "front";
        const replaced = row.images.find((photo) => (photo.side ?? "front") === side);
        if (!replaced) throw new Error("Missing side in offline scan");
        const { uri, ...photo } = image;
        const key = encodeURIComponent(attemptId);
        try {
          await storage.copy(uri, key);
          await commit(entries.map((entry) => entry === row ? {
            ...row, attemptId, capturedAt, status: "waiting", reason: null, failedSide: undefined, remoteId: undefined,
            images: row.images.map((previous) => previous === replaced ? { ...photo, ...(replaced.cardId ? { cardId: replaced.cardId } : {}), side, key } : previous),
          } : entry));
        } catch (error) {
          await storage.remove(key);
          throw error;
        }
        await storage.remove(replaced.key);
      });
    },
    retry(id: string) {
      return serialize(async () => {
        await commit(entries.map((entry) => entry.id === id && entry.status === "failed"
          ? { ...entry, status: "waiting", reason: null, retryReading: entry.retryReading || entry.reason === "busy" }
          : entry));
      });
    },
    remove(id: string) {
      return serialize(async () => {
        const row = entries.find((entry) => entry.id === id);
        if (row && row.status !== "uploading") await discard(row);
      });
    },
    drain(isOnline: () => boolean, recognize: OfflineScanRecognition) {
      running ??= (async () => {
        const ids = await serialize(async () => entries
          .filter((entry) => !entry.draft && (entry.status !== "failed" || entry.reason === "review"))
          .sort((a, b) => a.capturedAt - b.capturedAt)
          .map((entry) => entry.id));
        for (const id of ids) {
          if (!isOnline()) break;
          const row = await serialize(async () => {
            const current = entries.find((entry) => entry.id === id);
            if (!current || (current.status === "failed" && current.reason !== "review")) return null;
            if (current.status === "waiting")
              await commit(entries.map((entry) => entry.id === id ? { ...entry, status: "uploading" } : entry));
            return current;
          });
          if (!row) continue;
          const result = await recognize(toCard(row), (remoteId) => update(id, { remoteId, retryReading: false }))
            .catch((): Awaited<ReturnType<OfflineScanRecognition>> => isOnline()
              ? { state: "failed", reason: "upload" }
              : { state: "pending" });
          if (result.state === "done") {
            await serialize(async () => {
              const current = entries.find((entry) => entry.id === id);
              if (current) await discard(current);
            });
          } else if (result.state === "failed") {
            await update(id, { status: "failed", reason: result.reason, failedSide: result.side, retryReading: false });
          }
        }
      })().finally(() => { running = undefined; });
      return running;
    },
  };
}

type OfflineScanConnection = Pick<Parameters<typeof startOutboxUploadTriggers>[0], "baseUrl" | "appState" | "timers"> & {
  queue: ReturnType<typeof createOfflineScanQueue>;
  reachability: Pick<ReturnType<typeof createServerReachability>, "state" | "subscribe">;
  watchReconnect?: (signal: AbortSignal) => () => void;
  recognize: (signal: AbortSignal, online: () => boolean, onAdded: () => void) => OfflineScanRecognition;
  onAdded?: () => void;
  onError: (error: unknown) => void;
};

const offlineScanConnections = new WeakMap<OfflineScanConnection["queue"], {
  listeners: Set<() => void>;
  stop: () => void;
}>();

/** The root coordinator and pages share an account queue's worker until the last one unmounts. */
export function connectOfflineScanQueue(input: OfflineScanConnection): () => void {
  const { queue } = input;
  let connection = offlineScanConnections.get(queue);
  if (!connection) {
    const listeners = new Set<() => void>();
    const stop = startOfflineScanWorker(input, () => {
      for (const listener of listeners) listener();
    });
    connection = { listeners, stop };
    offlineScanConnections.set(queue, connection);
  }
  const listener = () => input.onAdded?.();
  connection.listeners.add(listener);
  return () => {
    if (!connection.listeners.delete(listener) || connection.listeners.size > 0) return;
    offlineScanConnections.delete(queue);
    connection.stop();
  };
}

function startOfflineScanWorker(input: OfflineScanConnection, onAdded: () => void): () => void {
  const { queue, reachability, baseUrl } = input;
  const controller = new AbortController();
  const online = () => !controller.signal.aborted && reachability.state(baseUrl) !== "unreachable";
  const recognize = input.recognize(controller.signal, online, () => {
    if (!controller.signal.aborted) onAdded();
  });
  let waiting = "";
  let running = false;
  let again = false;
  const sync = () => {
    if (!online()) return;
    if (running) { again = true; return; }
    running = true;
    void queue.drain(online, recognize).catch(input.onError).finally(() => {
      running = false;
      if (again) {
        again = false;
        sync();
      }
    });
  };
  const stopChanges = queue.subscribe(() => {
    const next = JSON.stringify(queue.snapshot().filter((card) => card.status === "waiting").map((card) => card.id));
    const changed = waiting !== next;
    waiting = next;
    if (changed && next !== "[]") sync();
  });
  const stopTriggers = startOutboxUploadTriggers({
    syncOutbox: sync, appState: input.appState, reachability, baseUrl, ...(input.timers ? { timers: input.timers } : {}),
  });
  const stopProbe = input.watchReconnect?.(controller.signal);
  return () => {
    controller.abort();
    stopChanges();
    stopTriggers();
    stopProbe?.();
  };
}
