/**
 * R12「人脈を追加」（DESIGN §2.1 Web、§7；D20 / b12 W-R12-01）：「人脈」页上的 5 门弹窗，
 * 手入力抽屉（`?add=manual`，b11 A3 Web）与招待コード弹窗（`?add=invite`，R15）同样压在「人脈」页上。
 * 旧链接：`?job=<v2 id>` → `/app/contacts/new/scan/<id>`；`?method=scan` → `/app/contacts/new/scan`；
 * `?method=csv|contacts|event` → `/app/contacts/new/import?method=…`，`?import=<id>` → `/app/contacts/new/import/<id>`（R16）。
 * 只做鉴权与地址解析；加载页面不触发 OCR、导入、合并或任何写入。
 */
import { redirect } from "next/navigation";

import { auth } from "../../../../../auth";
import { AddContactScreen } from "../../orbit-2026/add/AddContactScreen";
import AppContactsPage from "../page";
import { resolveAddContactRoute, type AddContactSearchParams } from "./_add/add-route";
import { NsNetworkScreen } from "../../orbit-ns/network/NsNetworkScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

export default async function AppContactsAddPage({ searchParams }: { searchParams?: Promise<AddContactSearchParams> } = {}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/app/account/login?next=%2Fapp%2Fcontacts%2Fnew");
  const params = (await searchParams) ?? {};
  const route = resolveAddContactRoute(params);
  if (route.kind === "redirect") redirect(route.href);
  // 新风格 NSW4-C（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：没有单独的入口页（network-detail 稿 D1：别的方法都在 名刺をスキャン 页右列）；
  // ?add=manual = 人脈 + 手入力（抽屉 / 手机整页），?add=invite = 人脈 + 招待コード。本机门禁 ns-add：设计稿示例（?nsfx=merge = 統合 弹窗）。
  if (nsEnabledPages().includes("add")) {
    if (!route.manual && !route.invite) redirect(params.lang ? `/app/contacts/new/scan?lang=${encodeURIComponent(String(params.lang))}` : "/app/contacts/new/scan");
    const nowIso = new Date().toISOString();
    if (nsDesignFixtureOn("add")) {
      const { nsNetworkDesignFixture } = await import("../../../../../shared/mock/ns-design/network");
      const { nsManualFixture } = await import("../../../../../shared/mock/ns-design/add");
      const { nsNetworkOverlayFixture } = await import("../../../../../shared/mock/ns-design/network-overlays");
      const fx = route.manual ? { manual: nsManualFixture(params.nsfx === "merge") } : nsNetworkOverlayFixture("invite").actions;
      return <NsNetworkScreen fixture={nsNetworkDesignFixture()} overlays={fx} nowIso={nowIso} />;
    }
    return <NsNetworkScreen nowIso={nowIso} startManual={route.manual} startInvite={route.invite} />;
  }
  return (
    <>
      <AppContactsPage />
      <AddContactScreen manualOpen={route.manual} inviteOpen={route.invite} />
    </>
  );
}
