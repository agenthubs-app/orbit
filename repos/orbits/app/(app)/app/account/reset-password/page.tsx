import type { Metadata } from "next";
import { LandingPage } from "../../orbit-2026/auth-public/LandingPage";
import { OrbitVisualFreezeRuntime } from "../../orbit-visual-freeze-runtime";
import { enabledOAuthProviders } from "../../../../../features/auth/oauth-providers";
import { AuthModal } from "../../orbit-2026/auth-public/auth-modal";
import { getOrbitServerLanguage, makeOrbitServerT } from "../../orbit-language-server";
import { readLandingEvents } from "../../../../../features/events/journey/landing-events";
import { nsLandingEventCards } from "../../orbit-ns/auth/auth-vm";
import { NsAuthModal } from "../../orbit-ns/auth/NsAuthModal";
import type { NsPageKey } from "../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

// 2026-11-30 新风格 NSW4-auth：ORBIT_NS 含 authReset 时走新认证弹窗的「新しいパスワード」视图（同一 usePasswordReset）；
// 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-authReset，非生产），?nsfx=resetDone / invalid。
const NS_KEY: NsPageKey = "authReset";

export async function generateMetadata(): Promise<Metadata> {
  const t = makeOrbitServerT(await getOrbitServerLanguage());
  return { title: `${t({ ja: "パスワードを再設定", zh: "重置密码", en: "Reset password" })} · Orbit`, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

// 认证弹窗 任务 3（审阅修订 5）：邮件链接页——不加 auth()（已登录用户也可用重置链接）、无 route model；
// 落地页在下（`authenticated={false}`：顶栏真实态由 SessionProvider 决定）、新密码弹窗在上（设计 422–463）；
// 补 `OrbitVisualFreezeRuntime`（像素冻结需要）。
export default async function PasswordResetPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> } = {}) {
  if (nsEnabledPages().includes(NS_KEY)) {
    if (nsDesignFixtureOn(NS_KEY)) {
      const raw = (await searchParams)?.nsfx;
      const { nsAuthDesignFixture } = await import("../../../../../shared/mock/ns-design/auth");
      const fixture = nsAuthDesignFixture("reset", Array.isArray(raw) ? raw[0] : raw);
      return <NsAuthModal view="reset" events={fixture.events} fixture={fixture} />;
    }
    return <NsAuthModal view="reset" oauthProviders={enabledOAuthProviders()} events={nsLandingEventCards(await readLandingEvents())} />;
  }
  return (
    <>
      <div data-orbit-route="app-account-reset-route">
        <LandingPage googleEnabled={enabledOAuthProviders().includes("google")} />
        <AuthModal view="reset" />
      </div>
      <OrbitVisualFreezeRuntime />
    </>
  );
}
