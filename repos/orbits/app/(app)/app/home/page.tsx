/**
 * R07: /app/home is the home page again (no longer a redirect to /app/agent). The
 * widget home is R10; the skeleton shows a placeholder, the 編集 button (says it
 * is coming soon, like the App — RD-21) and the default right rail. The old hub
 * component and its route view model stay where they are (`/app/home/events` and
 * the agent page still use them).
 *
 * 2026-11-30 新风格 P2（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 home 时走新页面；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-home，非生产），`?nsfx=fresh|noplan|pre|in|after` 选画板。
 */
import { redirect } from "next/navigation";
import { auth } from "../../../../auth";
import { HomePlaceholder } from "../orbit-2026/home/HomePlaceholder";
import { NsHomeScreen } from "../orbit-ns/home/NsHomeScreen";
import type { NsHomeFixtureVariant } from "../orbit-ns/home/home-vm";
import { nsDesignFixtureOn, nsEnabledPages } from "../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const VARIANTS: readonly NsHomeFixtureVariant[] = ["default", "fresh", "noplan", "pre", "in", "after"];

export default async function AppPersonalHomePage({ searchParams }: { searchParams?: Promise<{ nsfx?: string | string[] }> } = {}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/app/account/login?next=%2Fapp%2Fhome");
  if (nsEnabledPages().includes("home")) {
    if (!nsDesignFixtureOn("home")) return <NsHomeScreen />;
    const raw = (await searchParams)?.nsfx;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const variant = VARIANTS.find((v) => v === value) ?? "default";
    const { nsHomeDesignFixture } = await import("../../../../shared/mock/ns-design/home");
    return <NsHomeScreen fixture={nsHomeDesignFixture(variant)} />;
  }
  return <HomePlaceholder />;
}
