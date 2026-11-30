/**
 * 注册账号页 route adapter。
 *
 * 负责选择 signup 版本的账号认证 view model，并读取 account session 边界。
 */
import { StateView } from "../../../../../shared/ui/state-view";
import { redirect } from "next/navigation";
import { auth } from "../../../../../auth";
import { normalizeOrbitAuthReturnPath } from "../../../../../features/auth/app-auth-routing";
import type { OrbitLanguage } from "../../orbit-language-core";
import { getOrbitServerLanguage, localizeOrbitTree } from "../../orbit-language-server";
import { OrbitVisualFreezeRuntime } from "../../orbit-visual-freeze-runtime";
import {
  loadAppAccountAuthRouteViewModel,
  type AppAccountAuthRouteStateViewModel,
  type AppAccountAuthSearchParams,
} from "../compose-app-account-auth-from-previously-approved-mock-first-capabilities/account-auth-route-view-model";
import { enabledOAuthProviders } from "../../../../../features/auth/oauth-providers";
import { LandingPage } from "../../orbit-2026/auth-public/LandingPage";
import { AuthModal } from "../../orbit-2026/auth-public/auth-modal";
import { readLandingEvents } from "../../../../../features/events/journey/landing-events";
import { nsLandingEventCards } from "../../orbit-ns/auth/auth-vm";
import { NsAuthModal } from "../../orbit-ns/auth/NsAuthModal";
import type { NsPageKey } from "../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

// 2026-11-30 新风格 NSW4-auth（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 authSignup 时走新认证弹窗（同一 hook / 接口，落地页在下）；
// 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-authSignup，非生产），?nsfx= 选画板。
const NS_KEY: NsPageKey = "authSignup";

async function getAccountSignupPageLanguage(): Promise<OrbitLanguage> {
  try {
    return await getOrbitServerLanguage();
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("outside a request scope")
    ) {
      return "zh";
    }

    throw error;
  }
}

function AccountSignupRouteStateBoundary({
  routeState,
}: {
  routeState: AppAccountAuthRouteStateViewModel;
}) {
  return (
    <div data-orbit-route="app-account-signup-route-state">
      <StateView
        description={routeState.copy.description}
        emptyState={routeState.copy.emptyState}
        evidence={Array.from(routeState.evidenceIds)}
        eyebrow={routeState.copy.eyebrow}
        guardrail={routeState.copy.guardrail}
        nextStep={routeState.copy.nextStep}
        purpose={routeState.copy.purpose}
        recoveryActions={routeState.recoveryActions.map((action) => ({
          id: action.id,
          label: action.label,
          recoveryCopy: action.recoveryCopy,
          href: action.href,
        }))}
        title={routeState.copy.title}
      />
    </div>
  );
}

export default async function AppAccountSignupPage({
  searchParams,
}: {
  searchParams?: Promise<AppAccountAuthSearchParams>;
} = {}) {
  const resolvedSearchParams = await searchParams;
  const session = await auth();
  if (session?.user?.id) {
    redirect(normalizeOrbitAuthReturnPath(resolvedSearchParams?.next));
  }

  const routeModel = await loadAppAccountAuthRouteViewModel({
    authMode: "signup",
    searchParams: resolvedSearchParams,
  });
  const language =
    routeModel.state === "success" ? await getAccountSignupPageLanguage() : "zh";

  if (routeModel.state === "success" && nsEnabledPages().includes(NS_KEY)) {
    const defaultNext = localizeOrbitTree(routeModel.auth, language).defaultNext;
    if (nsDesignFixtureOn(NS_KEY)) {
      const raw = (resolvedSearchParams as Record<string, string | string[] | undefined> | undefined)?.nsfx;
      const { nsAuthDesignFixture } = await import("../../../../../shared/mock/ns-design/auth");
      const fixture = nsAuthDesignFixture("register", Array.isArray(raw) ? raw[0] : raw);
      return <NsAuthModal view="register" defaultNext={defaultNext} events={fixture.events} fixture={fixture} />;
    }
    return <NsAuthModal view="register" defaultNext={defaultNext} oauthProviders={enabledOAuthProviders()} events={nsLandingEventCards(await readLandingEvents())} />;
  }

  return (
    <>
      {routeModel.state === "success" ? (
        <div data-orbit-route="app-account-signup-route">
          {/* 认证弹窗 任务 2：落地页在下（未登录态）、弹窗在上（设计 342–346）；view model 只取 defaultNext（标题 / 描述 / 按钮文案改由弹窗内 t() 给出设计文案）。 */}
          <LandingPage googleEnabled={enabledOAuthProviders().includes("google")} />
          <AuthModal
            defaultNext={localizeOrbitTree(routeModel.auth, language).defaultNext}
            oauthProviders={enabledOAuthProviders()}
            view="register"
          />
        </div>
      ) : (
        <AccountSignupRouteStateBoundary routeState={routeModel.routeState} />
      )}
      <OrbitVisualFreezeRuntime />
    </>
  );
}
