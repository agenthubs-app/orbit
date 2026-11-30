/**
 * R11a：`/app/contacts/<id>` 打开新人脈页并直接展开联系人抽屉（web.html #7 / b8 #13 / #14）。
 * 仍走旧详情（`legacy-detail-page.tsx`）的只有活动线的两个入口——
 * 面谈メモ（`?capture=meeting-memo`）和日程协商（`?appointmentId=&eventId=`，R27 的文件挂在旧详情上）。
 */
import { notFound, redirect } from "next/navigation";

import { auth } from "../../../../../auth";
import { resolveAuthenticatedApiActorFromSession } from "../../../../api/_shared/authenticated-actor";
import { isDemoContactId } from "../../_demo/demo-network";
import { getOrbitServerLanguage } from "../../orbit-language-server";
import { NetworkScreen } from "../../orbit-2026/network/NetworkScreen";
import { LegacyContactDetailPage } from "./legacy-detail-page";
import { NsContactScreen } from "../../orbit-ns/contact/NsContactScreen";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../../orbit-ns/ns-routes";
import { CX } from "../../orbit-ns/contact/contact-copy";
import { NS_CONTACT_DESIGN_ID } from "../../orbit-ns/ns-fixture-keys";

export const dynamic = "force-dynamic";

export default async function AppContactDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  let contactId = id;
  try { contactId = decodeURIComponent(id); } catch { /* keep the raw id */ }
  // 引导期示例人物已不再出现（2026-10-30），旧的 `demo:` 链接一律 404。
  if (isDemoContactId(contactId)) notFound();
  if (query.capture !== undefined || query.appointmentId !== undefined) {
    return LegacyContactDetailPage({ params: Promise.resolve({ id }), searchParams: Promise.resolve(query) });
  }
  const session = await auth();
  if (!session?.user?.id) redirect(`/app/account/login?next=${encodeURIComponent(`/app/contacts/${id}`)}`);
  const actor = await resolveAuthenticatedApiActorFromSession({ email: session.user.email, name: session.user.name, userId: session.user.id });
  if (!actor) throw new Error("Authenticated Orbit account membership is unavailable.");
  // 2026-11-30 新风格 P7（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 contact 时走新人物ページ（整页，不再开抽屉）。
  // 本机门禁：非生产且 ORBIT_REDESIGN_MOCK 含 ns-contact 时，只有 /app/contacts/ns-design 用设计稿示例数据（?nsfx= 选画板），其余 id 照常读接口。
  if (nsEnabledPages().includes("contact") && !nsKeepsOld("contact", query)) {
    if (contactId === NS_CONTACT_DESIGN_ID && nsDesignFixtureOn("contact")) {
      const { NS_CONTACT_VARIANTS, nsContactDesignFixture } = await import("../../../../../shared/mock/ns-design/contact");
      const { NS_CONTACT_OVERLAYS, nsContactOverlayFixture } = await import("../../../../../shared/mock/ns-design/network-overlays");
      const raw = query.nsfx;
      const nsfx = Array.isArray(raw) ? raw[0] : raw;
      // NSW4-A 浮层画板（network-detail 稿）：底页 = 默认人物，打开即在那个浮层。
      const overlay = NS_CONTACT_OVERLAYS.find((v) => v === nsfx);
      if (overlay) {
        const fx = nsContactOverlayFixture(overlay, query.nsy === "2025" ? 2025 : 2026);
        return <NsContactScreen contactId={contactId} fixtureMode fixture={nsContactDesignFixture("default")} overlayFixture={fx.overlay} actionsFixture={fx.actions} />;
      }
      const variant = NS_CONTACT_VARIANTS.find((v) => v === (Array.isArray(raw) ? raw[0] : raw)) ?? "default";
      return <NsContactScreen contactId={contactId} fixtureMode fixture={nsContactDesignFixture(variant)} initialSheet={variant === "menu" ? "menu" : null} initialToast={variant === "copied" ? { t: CX.copied, p: { name: CX.lineName } } : null} />;
    }
    return <NsContactScreen contactId={contactId} />;
  }
  return <NetworkScreen language={await getOrbitServerLanguage()} nowIso={new Date().toISOString()} initialContactId={contactId} />;
}
