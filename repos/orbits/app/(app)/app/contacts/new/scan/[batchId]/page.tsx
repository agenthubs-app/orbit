import { redirect } from "next/navigation";

import { auth } from "../../../../../../../auth";
import { appendWebGuideReturnTo, webGuideReturnTo } from "../../../../../../../features/guide/return-to";
import { ScanBatchClient } from "../../_add/scan-batch-client";
import { isScanDesignFixture, scanDesignFixturesEnabled } from "../../_add/scan-design-fixture-gate";
import { ScanDesignFixtureClient } from "../../_add/scan-design-fixtures";
import { NsScanBatchClient } from "../../_add/ns-scan-client";
import { NsScanBatchDesign } from "../../_add/ns-design-clients";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../../orbit-ns/ns-routes";
import { NS_DESIGN_ID } from "../../../../orbit-ns/ns-fixture-keys";

export const dynamic = "force-dynamic";

// R12 名刺 · 読み取り / まとめて確認 / 完成（DESIGN §2.2 第 4–7 步 Web）。批次数据由客户端按需拉取（useCardBatch）。
export default async function AppContactsScanBatchPage({ params, searchParams }: { params: Promise<{ batchId: string }>; searchParams?: Promise<{ returnTo?: string | string[]; nsfx?: string | string[] }> }) {
  const { batchId: rawBatchId } = await params;
  // 路由参数保留了编码（`bcb2%3A…`）；照片暂存与轮询都按原样的 `bcb2:…` 记，不解码会全部对不上、卡在上传。
  let batchId = rawBatchId;
  try { batchId = decodeURIComponent(rawBatchId); } catch { /* keep the raw id */ }
  const query = await searchParams;
  const returnTo = webGuideReturnTo(query?.returnTo);
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: appendWebGuideReturnTo(`/app/contacts/new/scan/${encodeURIComponent(batchId)}`, returnTo) })}`);
  // 本机像素门禁的只读演示（scan-design-fixtures）；生产环境永远走真实批次。
  if (scanDesignFixturesEnabled() && isScanDesignFixture(batchId)) return <ScanDesignFixtureClient name={batchId} />;
  // 新风格 NSW4-C：ORBIT_NS 含 scanBatch 时走新页面；本机门禁 ns-scanBatch + 地址 ns-design：设计稿示例（?nsfx=reading|review|done|expired）。
  if (nsEnabledPages().includes("scanBatch")) {
    if (nsDesignFixtureOn("scanBatch") && batchId === NS_DESIGN_ID) {
      const { NS_SCAN_BATCH_VARIANTS, nsScanBatchFixture } = await import("../../../../../../../shared/mock/ns-design/add");
      const variant = NS_SCAN_BATCH_VARIANTS.find((v) => v === query?.nsfx) ?? "reading";
      const fx = nsScanBatchFixture(variant);
      return <NsScanBatchDesign view={fx.view} fixture={fx.fixture} />;
    }
    return <NsScanBatchClient batchId={batchId} returnTo={returnTo} />;
  }
  return <ScanBatchClient batchId={batchId} returnTo={returnTo} />;
}
