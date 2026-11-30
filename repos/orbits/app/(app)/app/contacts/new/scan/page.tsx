import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { resolveBusinessCardCaptureAvailability } from "../../../../../../features/acquisition/business-card-capture-availability";
import { appendWebGuideReturnTo, webGuideReturnTo } from "../../../../../../features/guide/return-to";
import { ScanUploadClient } from "../_add/scan-upload-client";
import { NsScanUploadClient } from "../_add/ns-scan-client";
import { NsScanUploadDesign } from "../_add/ns-design-clients";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

// R12 名刺をスキャン（DESIGN §2.2 Web）：拖放 + はじめての方へ。批次建好后进入 /app/contacts/new/scan/[batchId]。
// 同一路径 App 也有（`app/contacts/new/scan.tsx`，DESIGN §7）。只读配置可用性，不触发 OCR。
export default async function AppContactsScanPage({ searchParams }: { searchParams?: Promise<{ returnTo?: string | string[]; nsfx?: string | string[] }> } = {}) {
  const params = await searchParams;
  const returnTo = webGuideReturnTo(params?.returnTo);
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?next=${encodeURIComponent(appendWebGuideReturnTo("/app/contacts/new/scan", returnTo))}`);
  // 新风格 NSW4-C：ORBIT_NS 含 scan 时走新页面；本机门禁 ns-scan：设计稿示例（?nsfx=tray = まとめて追加）。
  if (nsEnabledPages().includes("scan")) {
    if (nsDesignFixtureOn("scan")) {
      const { nsScanUploadFixture } = await import("../../../../../../shared/mock/ns-design/add");
      return <NsScanUploadDesign fixture={nsScanUploadFixture(params?.nsfx === "tray")} />;
    }
    return <NsScanUploadClient available={resolveBusinessCardCaptureAvailability().available} returnTo={returnTo} />;
  }
  return <ScanUploadClient available={resolveBusinessCardCaptureAvailability().available} returnTo={returnTo} />;
}
