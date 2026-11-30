import { redirect } from "next/navigation";

import { LandingMore } from "./orbit-2026/auth-public/LandingMore";
import { LandingPage } from "./orbit-2026/auth-public/LandingPage";
import { auth } from "../../../auth";
import { enabledOAuthProviders } from "../../../features/auth/oauth-providers";
import { readLandingEvents } from "../../../features/events/journey/landing-events";
import { nsLandingEventCards } from "./orbit-ns/auth/auth-vm";
import { NsLanding } from "./orbit-ns/auth/NsLanding";
import type { NsPageKey } from "./orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "./orbit-ns/ns-routes";

// 2026-11-30 新风格 NSW4-auth：与 `/` 同一开关键 authLanding（同一新落地页）。
const NS_KEY: NsPageKey = "authLanding";

// Orbit_0918 新 UI 落地页（批次 0）：匿名访客看到营销落地页；已登录会员的
// 首页仍是 /app/home 个人控制台。旧 starfield 组件保留但不再由路由渲染。
export default async function AppHomePage() {
  const session = await auth();
  if (session?.user?.id) {
    redirect("/app/home");
  }

  if (nsEnabledPages().includes(NS_KEY)) {
    if (nsDesignFixtureOn(NS_KEY)) {
      const { nsAuthDesignEvents } = await import("../../../shared/mock/ns-design/auth");
      return <NsLanding events={nsAuthDesignEvents} googleEnabled />;
    }
    return <NsLanding events={nsLandingEventCards(await readLandingEvents())} googleEnabled={enabledOAuthProviders().includes("google")} />;
  }

  const events = await readLandingEvents();
  return (
    <>
      <LandingPage googleEnabled={enabledOAuthProviders().includes("google")} />
      <LandingMore events={events} />
    </>
  );
}
