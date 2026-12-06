import { deploymentCommitSha } from "../../../shared/runtime-target";
/**
 * `/app` 分组 layout。
 *
 * 这里从请求头或 cookie 中恢复 Orbit 语言设置，然后把语言上下文提供给所有内部页面。
 *
 * 不 import `../../globals.css`：那是 `/dev` workbench 的内部样式表（裸
 * button/input/select/textarea 重置、`--orbit-*` token），规则全部收在
 * `.orbit-dev-root` 前缀下，产品页面不需要也不应该继承它。见
 * `.superpowers/sdd/p4-t8-report.md`。
 */
import type { ReactNode } from "react";
import { cookies, headers } from "next/headers";
import { SessionProvider } from "next-auth/react";

import { auth } from "../../../auth";
import { CardBatchHost } from "./contacts/card-batch-0918/card-batch-host";
import { ContactDetailReturnRecorder } from "./contacts/network-0918/detail-return-recorder";
import { OrbitAskProvider } from "./orbit-global-ask/orbit-ask-context";
import { OrbitAppearanceBootstrap } from "./orbit-appearance-bootstrap";
import { ACCOUNT_APPEARANCE_COOKIE } from "../../../features/account-appearance/cookie";
import { OrbitLanguageProvider } from "./orbit-language-context";
import { resolveRequestOrbitLanguage } from "./orbit-language-core";
import { OrbitResponsiveA11y } from "./orbit-responsive-a11y";
import { OrbitThemeRuntime, OrbitThemeStyles } from "./orbit-theme";
import { OrbitWebTiming } from "./orbit-web-timing";
import { EmailVerificationNotice } from "./orbit-2026/email-verification/EmailVerificationNotice";
import { Orbit2026Shell } from "./orbit-2026/shell/Orbit2026Shell";
import { MatchFieldsConfirmHost } from "./orbit-2026/profile-match/MatchFieldsConfirm";
import { NsLoadingProvider } from "./orbit-ns/NsLoadingProvider";
import { NsAvatarMode } from "./orbit-ns/ns-avatar";
import { NsPagesProvider } from "./orbit-ns/ns-pages-context";
import { nsDesignAvatarsOn, nsEnabledPages } from "./orbit-ns/ns-routes";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const requestHeaders = await headers();
  const cookieStore = await cookies();
  const session = await auth();
  const language = resolveRequestOrbitLanguage({
    header: requestHeaders.get("x-orbit-lang"),
    cookie: cookieStore.get("orbit-lang")?.value,
    acceptLanguage: requestHeaders.get("accept-language"),
  });
  // Capture the build that produced this page, before the live endpoint can change.
  const build = deploymentCommitSha()?.trim();
  const currentBuildId = build && /^[a-f\d]{7,40}$/iu.test(build) ? build : undefined;
  const nsPages = nsEnabledPages();

  return (
    <SessionProvider refetchOnWindowFocus={false} session={session}>
      <OrbitLanguageProvider initialLanguage={language}>
        <OrbitResponsiveA11y />
        <OrbitThemeStyles />
        <OrbitThemeRuntime />
        {/* 12-01 账户外观（主色 / 背景）：本机没有 cookie 时补一次（新设备登录）；有 cookie 时不读库。 */}
        <OrbitAppearanceBootstrap
          cookieValue={cookieStore.get(ACCOUNT_APPEARANCE_COOKIE)?.value}
          signedIn={Boolean(session?.user)}
        />
        {/* P0 计量（docs/2026-11-21-data-access-redesign.md）：首屏与站内换页时间，只写日志，一周后自动停。 */}
        <OrbitWebTiming />
        {/* iOrbit 提问的草稿与交接（R07 起由新壳的 ⌘K 面板使用）。挂在 layout：
            App Router 换页时只有 layout 存活，草稿要跨页保留就必须住在这一层。 */}
        {/* 2026-11-25 邮箱没验证：每个登录后的页面最上面一条，随内容滚走。状态来自上面那次会话读取。 */}
        <EmailVerificationNotice />
        <OrbitAskProvider>
          {/* R07 (RD-19)：所有已登录页面由新壳 Orbit2026Shell 统一挂导航（左栏、主标题区、右栏、⌘K）；
              页面不再自己挂顶栏。壳自己按路由决定是否出现（公开页、登录页、管理台不出现）。 */}
          {/* 新风格人像头像：本机设计稿示例数据模式下按设计稿规则挑（门禁逐像素一致）；其余按联系人 / 用户 ID。 */}
          <NsAvatarMode design={nsDesignAvatarsOn()}>
            {/* 新风格开关的客户端副本（NsShell 据 search 键决定 ⌘K 用新面板还是旧 CommandPalette）。 */}
            <NsPagesProvider pages={nsPages}>
              {/* 12-01：新风格页的路由读取中画面由这里提供给 loading.tsx（orbit-ns/NsLoadingProvider：kit 样式留在 layout.css，不进 loading.css）。 */}
              <NsLoadingProvider>
              <Orbit2026Shell language={language} signedIn={Boolean(session?.user)} currentBuildId={currentBuildId} nsPages={nsPages}>
                {children}
              </Orbit2026Shell>
              </NsLoadingProvider>
            </NsPagesProvider>
          </NsAvatarMode>
          {/* 全站名片解析提醒：上传/识别在后台继续，完成后在任意页面弹出（新用户引导.dc.html 621–650）。 */}
          <CardBatchHost />
          {/* 2026-11-28 老用户登录后确认一次匹配资料（不能跳过；确认过的不再读）。 */}
          <MatchFieldsConfirmHost nsPages={nsPages} />
          {/* W0059：记下站内去联系人详情的一次性导航意图，详情关闭时据此后退回原页。 */}
          <ContactDetailReturnRecorder />
        </OrbitAskProvider>
      </OrbitLanguageProvider>
    </SessionProvider>
  );
}
