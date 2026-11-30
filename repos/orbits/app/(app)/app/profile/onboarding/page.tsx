/**
 * 新用户引导 route adapter（b1 A3 Web #16–#20：无壳的五屏资料）。
 * 首次登录 / 资料门禁未通过时，proxy 与 /app/profile/continue 把用户带到这里（门禁豁免路由）。
 * 只做鉴权与名片识别可用性判定；资料在客户端经 /api/profile 读写。
 *
 * 2026-11-30 新风格 NSW4-auth（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 onboarding 时走新页面 NsOnboarding（同一个 useOnboardingFlow）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-onboarding，非生产），`?nsfx=` 选画板（loading / filled / empty / qr / step2 / step3 / generating / genFail / resume）。
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "../../../../../auth";
import { resolveBusinessCardCaptureAvailability } from "../../../../../features/acquisition/business-card-capture-availability";
import { OnboardingFlow } from "../../orbit-2026/onboarding/onboarding-flow";
import { NsOnboarding } from "../../orbit-ns/onboarding/NsOnboarding";
import type { ObFixtureVariant } from "../../orbit-ns/onboarding/onboarding-vm";
import type { NsPageKey } from "../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import {
  normalizeProfileOnboardingNext,
  profileOnboardingFlowPath,
} from "../profile-onboarding-navigation";
import { ONBOARDING_RETURN_COOKIE, resolveOnboardingNext } from "../profile-onboarding-return-cookie";

export const dynamic = "force-dynamic";

const KEY: NsPageKey = "onboarding";
const VARIANTS: readonly ObFixtureVariant[] = ["loading", "filled", "empty", "qr", "step2", "step3", "generating", "genFail", "resume"];

export default async function AppProfileOnboardingPage({
  searchParams,
}: {
  searchParams?: Promise<{ next?: string | string[]; nsfx?: string | string[] }>;
} = {}) {
  const params = await searchParams;
  const session = await auth();

  if (!session?.user?.id) {
    const requested = normalizeProfileOnboardingNext(params?.next);
    redirect(`/app/account/login?next=${encodeURIComponent(profileOnboardingFlowPath(requested))}`);
  }
  const next = resolveOnboardingNext(params?.next, (await cookies()).get(ONBOARDING_RETURN_COOKIE)?.value, session.user.id);
  if (nsEnabledPages().includes(KEY)) {
    const flowProps = {
      actorKey: session.user.id,
      cardScanAvailable: resolveBusinessCardCaptureAvailability().available,
      next,
      todayIso: new Date().toISOString().slice(0, 10),
    };
    if (!nsDesignFixtureOn(KEY)) return <NsOnboarding {...flowProps} />;
    const raw = Array.isArray(params?.nsfx) ? params.nsfx[0] : params?.nsfx;
    const variant = VARIANTS.find((item) => item === raw) ?? "filled";
    const { nsOnboardingDesignFixture } = await import("../../../../../shared/mock/ns-design/onboarding");
    return <NsOnboarding {...flowProps} fixture={nsOnboardingDesignFixture(variant)} />;
  }

  return (
    <div data-r28-onboarding data-orbit-route="app-profile-onboarding-route">
      <OnboardingFlow
        actorKey={session.user.id}
        cardScanAvailable={resolveBusinessCardCaptureAvailability().available}
        next={next}
        todayIso={new Date().toISOString().slice(0, 10)}
      />
    </div>
  );
}
