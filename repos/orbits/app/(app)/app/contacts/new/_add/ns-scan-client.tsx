/**
 * 新风格 NSW4-C 的客户端适配层（同 scan-upload-client / scan-batch-client，只换界面）：
 *   NsScanUploadClient：建批次（start-scan-batch）+ 本机进行中批次的提示；
 *   NsScanBatchClient：共用名片状态机 useCardBatch → buildScanBatchView → NsScanBatchScreen，动作全部走现有 v2 接口。
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { INGEST_V2_MAX_ITEMS, INGEST_V2_MAX_RAW_BYTES } from "../../../../../../features/acquisition/business-card-ingest-v2/contract";
import type { WebGuideReturnTo } from "../../../../../../features/guide/return-to";
import type { ScanBatchActions } from "../../../orbit-2026/add/scan-types";
import { NsScanBatchScreen } from "../../../orbit-ns/add/NsScanBatchScreen";
import { NsScanUploadScreen } from "../../../orbit-ns/add/NsScanUploadScreen";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { useSharedReadAccount } from "../../../orbit-shared-read-account";
import { listActiveBatches } from "../../card-batch-0918/card-batch-store";
import { useCardBatch } from "../../card-batch-0918/use-card-batch";
import { rememberBatchReturnTo } from "../../card-batch-return";
import { replaceItemContent } from "../../ingest-v2/ingest-v2-client";
import { buildScanBatchView } from "./scan-batch-view";
import { startScanBatch } from "./start-scan-batch";

export function NsScanUploadClient({ available, returnTo }: { available: boolean; returnTo?: WebGuideReturnTo | null }) {
  const { account, ready } = useSharedReadAccount();
  const { language } = useOrbitLanguage();
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => { if (ready) setActive(listActiveBatches().at(-1) ?? null); }, [account, ready]);
  return <NsScanUploadScreen available={available} maxPhotos={INGEST_V2_MAX_ITEMS} maxBytes={INGEST_V2_MAX_RAW_BYTES} onStart={(cards) => startScanBatch(cards, undefined, language)} activeBatchId={active} returnTo={returnTo} />;
}

export function NsScanBatchClient({ batchId, returnTo }: { batchId: string; returnTo?: WebGuideReturnTo | null }) {
  const { t } = useOrbitLanguage();
  const batch = useCardBatch(batchId, t);
  const view = buildScanBatchView(batch);
  const { autoRunning, markNotified, notified, reviewing } = batch;
  useEffect(() => { if (reviewing && !autoRunning && !notified) markNotified(); }, [autoRunning, markNotified, notified, reviewing]);
  useEffect(() => { rememberBatchReturnTo(batchId, returnTo ?? null); }, [batchId, returnTo]);
  const latest = useRef(batch);
  latest.current = batch;
  const actions = useMemo<ScanBatchActions>(() => ({
    setDraft: (cardId, draft) => latest.current.setDrafts((current) => ({ ...current, [cardId]: draft })),
    settle: (cardId, kind) => latest.current.settleCard(cardId, kind),
    refresh: () => latest.current.refresh(),
    retryRecognition: async (cardId) => { const card = latest.current.cards.find((c) => c.cardId === cardId); if (card) await latest.current.retryRecognition(card); },
    replace: async (cardId, file) => {
      const card = latest.current.cards.find((c) => c.cardId === cardId);
      const item = card?.items.find((i) => i.status === "terminal_failed") ?? card?.front ?? null;
      if (!card || !item) return false;
      const result = await replaceItemContent({ batchId, expectedVersion: item.version, file, itemId: item.id });
      await latest.current.refresh();
      return result.ok;
    },
    chooseEvent: (eventId) => { for (const [cardId, candidate] of Object.entries(latest.current.attribution.cards)) if (candidate) latest.current.setAttributionDecision(cardId, candidate === eventId); },
    retryUpload: () => void latest.current.pumpUploads(),
    reattach: (files) => void latest.current.reattach(files),
  }), [batchId]);
  return <NsScanBatchScreen view={view} actions={actions} returnTo={returnTo} />;
}
