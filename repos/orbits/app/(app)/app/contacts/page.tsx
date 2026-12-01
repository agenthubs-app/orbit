/**
 * R11a 人脈（Web 一级页）：新 `NetworkScreen`（orbit-2026/network）——ShellPage + 右栏今日の 1問、
 * つながり / 情報の濃さ / 出どころ、页签（すべて / 目標に関係 / 要フォロー）、絞り込み、表格、联系人抽屉（?contact=）。
 * 数据都由客户端经 /api/contacts/page|summary、goal-related-ids 读（服务端 SQL 计数与筛选，读预算闸门照旧）。
 *
 * 2026-10-30：引导期也显示本人的真实人脈（不再用 W0005 的旧示例页盖住刚导入的名片）；引导进度由 Task 横条与 /app/start 负责。
 */
import { redirect } from "next/navigation";

import { auth } from "../../../../auth";
import { resolveAuthenticatedApiActorFromSession } from "../../../api/_shared/authenticated-actor";
import { getOrbitServerLanguage } from "../orbit-language-server";
import { NetworkScreen } from "../orbit-2026/network/NetworkScreen";
import { NsNetworkScreen } from "../orbit-ns/network/NsNetworkScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

export default async function AppContactsPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/app/account/login?next=%2Fapp%2Fcontacts");
  const actor = await resolveAuthenticatedApiActorFromSession({ email: session.user.email, name: session.user.name, userId: session.user.id });
  if (!actor) throw new Error("Authenticated Orbit account membership is unavailable.");
  // 新风格试点（sprints/NS-new-style/WEB-1TO1-PLAN.md NSW1）：开关打开时走新页面；本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-network），否则读现有接口。
  if (nsEnabledPages().includes("network")) {
    if (nsDesignFixtureOn("network")) {
      const { nsNetworkDesignFixture, nsNetworkLargeFixture } = await import("../../../../shared/mock/ns-design/network");
      const { NS_NETWORK_OVERLAYS, nsNetworkOverlayFixture } = await import("../../../../shared/mock/ns-design/network-overlays");
      // NSW4-A 浮层画板（network-detail 稿）：?nsfx= 打开即在那个浮层（底页 = 示例人脈）。
      const raw = (await (searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>))).nsfx;
      const overlay = NS_NETWORK_OVERLAYS.find((v) => v === (Array.isArray(raw) ? raw[0] : raw));
      // NSW4-B：network-detail 稿 A7「人脈 · 読み込み中（骨架）」。
      // NSW5 手机三语：network-mobile 稿「人脈 · 大量（286 人）」。
      if ((Array.isArray(raw) ? raw[0] : raw) === "large") return <NsNetworkScreen fixture={nsNetworkLargeFixture()} nowIso={new Date().toISOString()} />;
      if ((Array.isArray(raw) ? raw[0] : raw) === "loading") return <NsNetworkScreen fixture={nsNetworkDesignFixture()} loading nowIso={new Date().toISOString()} />;
      if (overlay) { const fx = nsNetworkOverlayFixture(overlay); return <NsNetworkScreen fixture={fx.vm ?? nsNetworkDesignFixture()} overlays={fx.actions} nowIso={new Date().toISOString()} />; }
      return <NsNetworkScreen fixture={nsNetworkDesignFixture()} nowIso={new Date().toISOString()} />;
    }
    return <NsNetworkScreen nowIso={new Date().toISOString()} />;
  }
  return <NetworkScreen language={await getOrbitServerLanguage()} nowIso={new Date().toISOString()} />;
}
