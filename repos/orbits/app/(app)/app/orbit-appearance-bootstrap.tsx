// 服务端：已登录且本机没有 cookie `orbit-appearance`（新设备 / 清过 cookie）时，
// 按账户读一条外观记录（一次主键读取），交给 OrbitAppearanceSync 补上 <html> 属性和 cookie。
// 有 cookie 时什么都不读。读不到（未配置库 / 出错）时什么都不渲染，页面保持标准外观。
import { resolveAuthenticatedApiActor } from "../../api/_shared/authenticated-actor";
import type { AccountAppearancePreferenceService } from "../../../features/account-appearance/contract";
import { parseAccountAppearanceCookie } from "../../../features/account-appearance/cookie";
import { createConfiguredAccountAppearancePreferenceService } from "../../../features/account-appearance/service-factory";
import { OrbitAppearanceSync } from "./orbit-appearance-sync";

export async function OrbitAppearanceBootstrap({
  cookieValue,
  signedIn,
  createService = createConfiguredAccountAppearancePreferenceService,
  resolveActor = resolveAuthenticatedApiActor,
}: {
  cookieValue: string | undefined;
  signedIn: boolean;
  createService?: () => AccountAppearancePreferenceService | null;
  resolveActor?: () => Promise<{ id: string } | null>;
}) {
  if (!signedIn || parseAccountAppearanceCookie(cookieValue)) return null;
  try {
    const actor = await resolveActor();
    const service = actor ? createService() : null;
    if (!actor || !service) return null;
    const result = await service.read({ actorId: actor.id });
    if (!result.success) return null;
    return <OrbitAppearanceSync appearance={{ accent: result.data.accent, background: result.data.background }} />;
  } catch {
    return null;
  }
}
