import { redirect } from "next/navigation";

import { auth } from "../../../../../../auth";
import { appendWebGuideReturnTo, webGuideReturnTo } from "../../../../../../features/guide/return-to";
import { ImportStartScreen } from "../../../orbit-2026/add/import/ImportScreens";
import type { ImportMethod } from "../../../orbit-2026/add/import/ImportViews";
import { NsImportStartScreen } from "../../../orbit-ns/add/NsImportScreens";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const METHODS: readonly ImportMethod[] = ["linkedin", "contacts", "csv", "event"];

// R16 人脈を追加 › その他（W-R16-10 选门；`?method=linkedin|contacts|csv|event` 各自的第一步）。只做鉴权与地址解析，加载不写库。
export default async function AppContactsImportPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> } = {}) {
  const params = (await searchParams) ?? {};
  const returnTo = webGuideReturnTo(params.returnTo);
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?${new URLSearchParams({ next: appendWebGuideReturnTo("/app/contacts/new/import", returnTo) })}`);
  const raw = typeof params.method === "string" ? params.method : "";
  const method = METHODS.find((entry) => entry === raw) ?? null;
  // 新风格 NSW4-C：ORBIT_NS 含 import 时 LinkedIn / 連絡先 / CSV 走新页面（D9 同一版式）；イベントから 仍是旧页面；
  // 没有选方法的入口页不再单独存在（network-detail 稿 D1：别的方法都在 名刺をスキャン 页右列）→ 名刺をスキャン。
  if (nsEnabledPages().includes("import") && !nsKeepsOld("import", params)) {
    if (!method) redirect("/app/contacts/new/scan");
    if (method !== "event") return <NsImportStartScreen method={method} returnTo={returnTo} fixture={nsDesignFixtureOn("import")} />;
  }
  return <ImportStartScreen method={method} returnTo={returnTo} />;
}
