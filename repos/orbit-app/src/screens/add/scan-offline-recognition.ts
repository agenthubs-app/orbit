import type { IngestBatchDetailContract } from "../../api/contract/business-card-batch";
import { reconcileBusinessCardReviewCard } from "../../view-models/business-card-batch";
import { creationAttempt, ingestCards } from "../../view-models/business-card-ingest";
import type { AddApi, AddFailure, AddResult } from "./add-api";
import { autoEligible, cardMatchFields, confirmBlock, confirmBody, confirmTarget, failureFor, initialEnrichment, retryTarget } from "./scan-batch-model";
import type { OfflineScanCard, OfflineScanFailure, OfflineScanRecognition } from "./scan-upload-queue";

type Outcome = Awaited<ReturnType<OfflineScanRecognition>>;
const pending: Outcome = { state: "pending" };
const done: Outcome = { state: "done" };
const failed = (reason: OfflineScanFailure): Outcome => ({ state: "failed", reason });

interface RecognitionOptions {
  api: Pick<AddApi, "createBatch" | "getBatch" | "uploadPending" | "finalize" | "retryItem" | "attribution" | "duplicates" | "confirmCard">;
  ownerId: string;
  signal: AbortSignal;
  online: () => boolean;
  onAdded?: () => void;
}

/** Uses one existing server batch per card, so a rejected upload never holds up the next card. */
export async function recognizeOfflineScan(
  options: RecognitionOptions,
  row: OfflineScanCard,
  checkpoint: Parameters<OfflineScanRecognition>[1],
): Promise<Outcome> {
  const { api, ownerId, signal, online } = options;
  const active = () => !signal.aborted && online();
  const problem = (failure: AddFailure) => !active() || failure.kind === "network"
    ? pending : failed(failure.kind === "quota" ? "quota" : "upload");
  if (!active()) return pending;

  let response: AddResult<IngestBatchDetailContract>;
  if (row.remoteId) {
    response = await api.getBatch(row.remoteId, ownerId);
  } else {
    response = await api.createBatch(creationAttempt(row.images, null, () => row.attemptId ?? row.id));
  }
  if (!response.ok) return row.reason === "review" ? pending : problem(response.failure);
  const detail = response.data;
  const batchId = detail.batch.id;
  if (!row.remoteId) await checkpoint(batchId);
  if (!active()) return pending;

  if (row.reason === "review") {
    return detail.items.length && detail.items.every((item) => item.status === "confirmed" || item.status === "skipped") ? done : pending;
  }
  if (detail.batch.status === "collecting") {
    const files = new Map(detail.items.flatMap((item) => {
      const image = row.images[item.seq - 1];
      return image ? [[item.id, image] as const] : [];
    }));
    const result = await api.uploadPending(detail, files, signal);
    if (!active()) return pending;
    if (result.failed.length || result.gone || result.recovery) return failed("upload");
    const finalized = await api.finalize(batchId);
    return finalized.ok ? pending : problem(finalized.failure);
  }
  if (detail.batch.status === "processing") return pending;
  const card = ingestCards(detail)[0];
  if (!card) return failed("upload");
  if (card.items.every((item) => item.status === "confirmed")) return done;
  const failure = failureFor(card);
  if (failure) {
    const target = row.retryReading ? retryTarget(card) : null;
    if (!target) return { state: "failed", reason: failure, side: card.items.find((item) => item.status === "terminal_failed")?.side };
    const result = await api.retryItem(batchId, target.id);
    if (!result.ok) return problem(result.failure);
    await checkpoint(batchId);
    return pending;
  }
  if (detail.batch.status !== "ready_for_review") return failed("upload");
  const draft = reconcileBusinessCardReviewCard(card.items);
  const enrichment = initialEnrichment(card.items);
  if (confirmBlock(draft, enrichment)) return failed("review");
  const attribution = await api.attribution(batchId);
  if (!attribution.ok) return active() ? failed("review") : pending;
  if (!active()) return pending;
  const matches = await api.duplicates(batchId, [{ cardId: card.cardId, fields: cardMatchFields(draft) }]);
  if (!matches.ok) return active() ? failed("review") : pending;
  if (!active()) return pending;
  const [eligible] = autoEligible({
    detail, attribution: attribution.data, matches: { [card.cardId]: matches.data[card.cardId] ?? null },
    matchesReady: true, drafts: { [card.cardId]: draft }, enrichment: { [card.cardId]: enrichment },
    autoAttempted: new Set(), autoRunning: false, ledger: { auto: [], merged: [], user: [] },
    loadFailed: false, selectedEventId: null, now: Date.now(),
  });
  if (!eligible) return failed("review");
  const target = confirmTarget(card);
  const result = await api.confirmCard(batchId, target.itemId, target.manual,
    confirmBody(card, draft, enrichment, `${row.attemptId ?? row.id}:confirm`, { mergeInto: eligible.mergeInto }));
  if (!result.ok) return problem(result.failure);
  if (result.data.kind === "duplicate") return failed("review");
  options.onAdded?.();
  return done;
}
