import { redirect } from "next/navigation";

import { auth } from "../../../../../../../auth";
import { appendWebGuideReturnTo, webGuideReturnTo } from "../../../../../../../features/guide/return-to";
import { ImportBatchClient } from "../../../../orbit-2026/add/import/ImportScreens";
import { importDesignFixturesEnabled, isImportDesignFixture } from "../../_add/import-design-gate";
import { ImportDesignFixtureClient } from "../../_add/import-design-demo";
import { NsImportBatchClient, NsImportBatchScreen } from "../../../../orbit-ns/add/NsImportScreens";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../../orbit-ns/ns-routes";
import { NS_DESIGN_ID } from "../../../../orbit-ns/ns-fixture-keys";

export const dynamic = "force-dynamic";

// R16 取り込み批次：列の対応（CSV）→ まとめて確認（`?step=review`）→ 完成。批次数据由客户端拉取。
export default async function AppContactsImportBatchPage({ params, searchParams }: { params: Promise<{ importId: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { importId } = await params;
  const query = (await searchParams) ?? {};
  const returnTo = webGuideReturnTo(query.returnTo);
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: appendWebGuideReturnTo(`/app/contacts/new/import/${encodeURIComponent(importId)}`, returnTo) })}`);
  // 本机像素门禁的只读演示（import-design-demo）；生产环境永远走真实批次。
  if (importDesignFixturesEnabled() && isImportDesignFixture(importId)) return <ImportDesignFixtureClient name={importId} />;
  // 新风格 NSW4-C：ORBIT_NS 含 importBatch 时走新页面；本机门禁 ns-importBatch + 地址 ns-design：设计稿示例（默认 2 / 4，?step=review = 3 / 4）。
  if (nsEnabledPages().includes("importBatch")) {
    if (nsDesignFixtureOn("importBatch") && importId === NS_DESIGN_ID) {
      const { nsImportMapFixture, nsImportReviewFixture } = await import("../../../../../../../shared/mock/ns-design/add");
      const data = query.step === "review" ? { phase: "review" as const, batchId: NS_DESIGN_ID, mappingBack: true, vm: nsImportReviewFixture() } : { phase: "mapping" as const, batchId: NS_DESIGN_ID, vm: nsImportMapFixture() };
      return <NsImportBatchScreen data={data} fixture />;
    }
    return <NsImportBatchClient batchId={importId} step={query.step === "review" ? "review" : "mapping"} returnTo={returnTo} />;
  }
  return <ImportBatchClient batchId={importId} step={query.step === "review" ? "review" : "mapping"} returnTo={returnTo} />;
}
