import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SessionProvider } from "next-auth/react";

import { LandingMore } from "./(app)/app/orbit-2026/auth-public/LandingMore";
import { LandingPage } from "./(app)/app/orbit-2026/auth-public/LandingPage";
import { nsLandingEventCards } from "./(app)/app/orbit-ns/auth/auth-vm";
import { NsLanding } from "./(app)/app/orbit-ns/auth/NsLanding";
import type { NsPageKey } from "./(app)/app/orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "./(app)/app/orbit-ns/ns-routes";
import { OrbitLanguageProvider } from "./(app)/app/orbit-language-context";
import { resolveRequestOrbitLanguage } from "./(app)/app/orbit-language-core";
import { enabledOAuthProviders } from "../features/auth/oauth-providers";
import { readLandingEvents } from "../features/events/journey/landing-events";
import { auth } from "../auth";

// 匿名访客在 `/` 与 `/app` 看到同一落地页；已登录用户进入个人首页。
// 旧 starfield 首页组件保留在仓库中（其隔离测试仍有效），但不再由路由渲染。
// 2026-11-30 新风格 NSW4-auth（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 authLanding 时走新落地页（イベント两卡同一 readLandingEvents()）；
// 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-authLanding，非生产）。
const NS_KEY: NsPageKey = "authLanding";

export default async function Page() {
  const [session, requestHeaders, cookieStore] = await Promise.all([
    auth(),
    headers(),
    cookies(),
  ]);
  if (session?.user?.id) {
    redirect("/app/home");
  }
  const ns = nsEnabledPages().includes(NS_KEY);
  const fixtureEvents = ns && nsDesignFixtureOn(NS_KEY) ? (await import("../shared/mock/ns-design/auth")).nsAuthDesignEvents : null;
  const events = fixtureEvents ? null : await readLandingEvents();
  const language = resolveRequestOrbitLanguage({
    header: requestHeaders.get("x-orbit-lang"),
    cookie: cookieStore.get("orbit-lang")?.value,
    acceptLanguage: requestHeaders.get("accept-language"),
  });

  return (
    <>
      <SessionProvider refetchOnWindowFocus={false} session={session}>
        <OrbitLanguageProvider initialLanguage={language}>
          {ns ? <NsLanding events={fixtureEvents ?? nsLandingEventCards(events)} googleEnabled={fixtureEvents ? true : enabledOAuthProviders().includes("google")} /> : <>
            <LandingPage googleEnabled={enabledOAuthProviders().includes("google")} />
            <LandingMore events={events} />
          </>}
        </OrbitLanguageProvider>
      </SessionProvider>
    </>
  );
}
