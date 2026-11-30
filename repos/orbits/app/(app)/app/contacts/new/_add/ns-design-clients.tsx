/** 本机门禁 / 预览（NSW4-C）：设计稿示例数据的客户端外壳（不读接口、不写库）。生产永远走真实页面。 */
"use client";

import type { ScanBatchActions, ScanBatchView } from "../../../orbit-2026/add/scan-types";
import { NsScanBatchScreen, type NsScanBatchFixture } from "../../../orbit-ns/add/NsScanBatchScreen";
import { NsScanUploadScreen, type NsScanFixture } from "../../../orbit-ns/add/NsScanUploadScreen";

const none = async () => undefined;
const ACTIONS: ScanBatchActions = { setDraft: () => undefined, settle: async () => "failed", refresh: none, retryRecognition: none, replace: async () => false, chooseEvent: () => undefined, retryUpload: () => undefined, reattach: () => undefined };

export function NsScanUploadDesign({ fixture }: { fixture: NsScanFixture }) {
  return <NsScanUploadScreen available maxPhotos={100} maxBytes={1} onStart={async () => ({ ok: false })} fixture={fixture} />;
}
export function NsScanBatchDesign({ view, fixture }: { view: ScanBatchView; fixture: NsScanBatchFixture }) {
  return <NsScanBatchScreen view={view} actions={ACTIONS} fixture={fixture} />;
}
