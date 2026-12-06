/**
 * `/app` 路由组的语言偏好 proxy。
 *
 * 用户通过 `?lang=zh|en|ja` 切换语言时，这里把语言写入请求头和 cookie。
 * 页面 layout 再从 `x-orbit-lang` 或 `orbit-lang` cookie 恢复语言上下文。
 */
import { NextResponse } from "next/server";

import { EMAIL_NOTICE_COOKIE } from "./app/(app)/app/email-notice-cookie";
import { parseOrbitLanguage } from "./app/(app)/app/orbit-language-core";
import { auth } from "./auth";
import {
  isOrbitPrivateAppPath,
  normalizeOrbitAuthReturnPath,
} from "./features/auth/app-auth-routing";
import {
  profileOnboardingRedirectPath,
  profileOnboardingSettled,
  requestSearchWithoutRsc,
  shouldGateProfileOnboardingRequest,
} from "./app/(app)/app/profile/profile-onboarding-route-policy";
import {
  ONBOARDING_SETTLED_COOKIE,
  ONBOARDING_SETTLED_MAX_AGE,
  hasOnboardingSettledValue,
  onboardingSettledValue,
} from "./app/(app)/app/profile/profile-onboarding-settled-cookie";
import {
  ONBOARDING_RETURN_COOKIE,
  ONBOARDING_RETURN_MAX_AGE,
  onboardingReturnValue,
} from "./app/(app)/app/profile/profile-onboarding-return-cookie";
import { PROFILE_ONBOARDING_FLOW_ROUTE } from "./app/(app)/app/profile/profile-onboarding-navigation";

function isPublicApiPath(pathname: string): boolean {
  return (
    pathname === "/api/health" ||
    pathname === "/api/rum" ||
    pathname === "/api/health/error" ||
    pathname.startsWith("/api/events/public") ||
    // 注册前聚类预览只返回阈值保护后的聚合桶（无任何个人数据），供匿名
    // 详情页展示"谁会来"，因此放行；正则精确到该单一路径。
    /^\/api\/events\/[^/]+\/registration\/preview$/u.test(pathname) ||
    // R27（R26-08）：未登录可看活动列表（探す「すべて」，只公开目录、无分数）与详情（只公开资料的参加者）。
    pathname === "/api/events/discover" ||
    /^\/api\/events\/[^/]+\/overview$/u.test(pathname) ||
    // R08: an invite preview (only the fields the inviter chose to share) is read
    // before sign-in, and the App asks for the minimum version at start-up.
    /^\/api\/invite-codes\/[^/]+\/preview$/u.test(pathname) ||
    pathname === "/api/app/version" ||
    // 2026-11-21 活动图片（内容寻址的 webp，活动本身公开）。
    /^\/api\/event-covers\/[0-9a-f]{20}\/[0-9a-f]{24}\.webp$/u.test(pathname) ||
    // R17（host/DESIGN.md §2.8、§2.11）：公开主办方页的资料读取，与共同运营邀请的落地预览（无效码一律同一回答、有限流）。
    /^\/api\/organizers\/by-slug\/[^/]+$/u.test(pathname) ||
    /^\/api\/host\/cohost-invites\/[^/]+$/u.test(pathname) ||
    // R17-16：申込页短链 slug → 活动 id（只认已公开活动；与网页 `/e/<slug>` 的跳转同等公开）。
    /^\/api\/events\/by-slug\/[^/]+$/u.test(pathname) ||
    pathname.startsWith("/api/auth/") ||
    /^\/api\/integrations\/[^/]+\/callback$/u.test(pathname)
  );
}

export const proxy = auth(async (request) => {
  // Next proxy 不能直接改原 request，因此复制 headers 后交给 NextResponse.next。
  // 复用产品语言命名空间，但保留 null 语义，避免非法 query 污染 header/cookie。
  const language = parseOrbitLanguage(request.nextUrl.searchParams.get("lang"));
  const requestHeaders = new Headers(request.headers);
  // 只有页面地址里的 `?lang=` 是「用户选了语言」，才写进 cookie。API 的 `?lang=` 是数据参数（例如
  // value-lines 曾只分 zh/en、日文界面传 en；12-01 起已认 ja）：若也写 cookie，日文界面会被悄悄改成英文——导航栏（布局首次加载
  // 时定）还是日文，之后每次换页的页面主体却变英文（2026-11-21 会場の記録 中日英混杂的根因）。
  const rememberLanguage = request.nextUrl.pathname.startsWith("/api/") ? null : language;

  // CORS preflight 按规范不携带业务会话，只声明随后请求的方法和 headers。
  // 这里仅确认 `/api` 的传输能力；真正的 GET/POST/PUT/PATCH/DELETE 仍继续
  // 经过下面的账号认证边界和各 route 自己的 actor 校验。
  if (
    request.method === "OPTIONS" &&
    request.nextUrl.pathname.startsWith("/api/")
  ) {
    return new NextResponse(null, {
      headers: {
        "cache-control": "no-store",
      },
      status: 204,
    });
  }

  if (language) {
    requestHeaders.set("x-orbit-lang", language);
  }

  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    !isPublicApiPath(request.nextUrl.pathname) &&
    // Cron is a service identity, not an Auth.js user. Only this exact GET
    // delegates authentication to handleMaintenanceRequest's constant-time
    // CRON_SECRET guard. Queue consumers remain private Vercel triggers and
    // are not made public here; other internal APIs still require a session.
    !(request.method === "GET" && request.nextUrl.pathname === "/api/internal/maintenance") &&
    // agent-design AG15: the scheduled-rule dispatch is the same kind of service identity — only this exact POST, whose
    // handler (handleAutomationDispatchRequest) checks CRON_SECRET in constant time and takes no account from the request.
    !(request.method === "POST" && request.nextUrl.pathname === "/api/internal/agent/automations") &&
    !request.auth?.user?.id
  ) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication is required for this Orbit API.",
        },
      },
      {
        headers: {
          "cache-control": "no-store",
        },
        status: 401,
      },
    );
  }

  if (isOrbitPrivateAppPath(request.nextUrl.pathname) && !request.auth?.user?.id) {
    const loginUrl = new URL("/app/account/login", request.url);
    loginUrl.searchParams.set(
      "next",
      normalizeOrbitAuthReturnPath(
        `${request.nextUrl.pathname}${requestSearchWithoutRsc(request.nextUrl.search)}`,
      ),
    );

    const redirectResponse = NextResponse.redirect(loginUrl);
    if (rememberLanguage) {
      redirectResponse.cookies.set("orbit-lang", rememberLanguage, {
        maxAge: 31536000,
        path: "/",
        sameSite: "lax",
      });
    }
    return redirectResponse;
  }

  if (request.auth?.user?.id &&
      (request.nextUrl.pathname.startsWith("/api/") || request.nextUrl.pathname.startsWith("/app/")) &&
      !request.nextUrl.pathname.startsWith("/api/auth/")) {
    const { accountRightsAccessDecision, readAccountRightsGateState } = await import("./features/account/data-rights/access-policy");
    // LF4: cached per instance for a few seconds; an unreadable store lets the request through (see the gate's comment).
    const state = await readAccountRightsGateState(request.auth.user.id);
    const decision = accountRightsAccessDecision(state, request.method, request.nextUrl.pathname);
    if (decision === "reject-api") {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Account deletion is in progress.",
        context: { reason: state === "unavailable" ? "ACCOUNT_STATUS_UNAVAILABLE" : "ACCOUNT_DELETION_PENDING" } } },
      { status: state === "unavailable" ? 503 : 423, headers: { "cache-control": "private, no-store" } });
    }
    if (decision === "redirect-pending") {
      return NextResponse.redirect(new URL("/app/account/pending", request.url), { headers: { "cache-control": "private, no-store" } });
    }
  }

  // Set when this request proved the setup is done: remembered in a signed cookie so later pages do not read for it.
  let settledValue: string | null = null;

  if (
    shouldGateProfileOnboardingRequest({
      authenticated: Boolean(request.auth?.user?.id),
      method: request.method,
      pathname: request.nextUrl.pathname,
    })
  ) {
    let access: { actorId?: string; answered?: boolean; status: "complete" | "incomplete" | "unavailable" } = {
      status: "unavailable",
    };
    try {
      const onboardingAccess = await import(
        "./app/(app)/app/profile/profile-onboarding-access.server"
      );
      access = await onboardingAccess.readProfileOnboardingAccess({
        email: request.auth?.user?.email,
        name: request.auth?.user?.name,
        userId: request.auth!.user!.id,
      });
    } catch {
      // A gate dependency failure must not turn into an accidental pass.
    }

    // A complete profile is only the first step of setup: an unfinished flow goes back to it (same rule as
    // /app/profile/continue). Read once per browser — the cookie answers afterwards; "not finished" is never remembered.
    let finished = true;
    const userId = request.auth!.user!.id!;
    if (access.status === "complete" && !hasOnboardingSettledValue(request.cookies.get(ONBOARDING_SETTLED_COOKIE)?.value, userId)) {
      try {
        const { resolveProfileOnboardingProgressService } = await import(
          "./features/profile/onboarding-progress-factory"
        );
        const progress = access.actorId ? resolveProfileOnboardingProgressService(access.actorId) : null;
        if (!progress) throw new Error("Progress storage unavailable");
        finished = profileOnboardingSettled({ answered: access.answered, flow: await progress.get() });
        if (finished) settledValue = onboardingSettledValue(userId);
      } catch {
        // The profile itself was readable and complete: an unreadable progress record must not lock every finished
        // account out of the product. Nothing is remembered, so the next page asks again.
        console.warn(JSON.stringify({ event: "onboarding_progress_gate_unreadable" }));
      }
    }

    if (access.status !== "complete" || !finished) {
      const redirectResponse = NextResponse.redirect(
        new URL(
          profileOnboardingRedirectPath({
            pathname: request.nextUrl.pathname,
            search: request.nextUrl.search,
          }),
          request.url,
        ),
      );
      redirectResponse.headers.set("cache-control", "no-store");
      if (rememberLanguage) {
        redirectResponse.cookies.set("orbit-lang", rememberLanguage, {
          maxAge: 31536000,
          path: "/",
          sameSite: "lax",
        });
      }
      return redirectResponse;
    }
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // A signed-in /app page carries this person's data: no browser or shared cache keeps it, so after signing
  // out the Back button cannot show the previous person's page from the back/forward cache (web.dev sign-out
  // best practices). The app's own in-memory caches (router cache, orbit-last-answer) are unaffected.
  if (request.nextUrl.pathname.startsWith("/app") && request.auth?.user?.id) {
    response.headers.set("cache-control", "private, no-store");
  }

  // The email notice on this page asked to be told when the address is verified (another tab or device did it):
  // answered from the session read this request made anyway.
  if (request.cookies.get(EMAIL_NOTICE_COOKIE)?.value === "pending" && request.auth?.user?.emailVerification?.verified) {
    response.cookies.set(EMAIL_NOTICE_COOKIE, "done", { maxAge: 86400, path: "/", sameSite: "lax" });
  }

  // Opening the onboarding remembers where it goes afterwards, for a page that is closed half way; done = forgotten.
  const userId = request.auth?.user?.id;
  if (userId && request.nextUrl.pathname === PROFILE_ONBOARDING_FLOW_ROUTE) {
    const value = onboardingReturnValue(userId, request.nextUrl.searchParams.get("next"));
    if (value && value !== request.cookies.get(ONBOARDING_RETURN_COOKIE)?.value) {
      response.cookies.set(ONBOARDING_RETURN_COOKIE, value, {
        httpOnly: true, maxAge: ONBOARDING_RETURN_MAX_AGE, path: "/app", sameSite: "lax", secure: request.nextUrl.protocol === "https:",
      });
    }
  }
  if (settledValue && request.cookies.has(ONBOARDING_RETURN_COOKIE)) {
    response.cookies.set(ONBOARDING_RETURN_COOKIE, "", { maxAge: 0, path: "/app" });
  }

  if (settledValue) {
    response.cookies.set(ONBOARDING_SETTLED_COOKIE, settledValue, {
      httpOnly: true,
      maxAge: ONBOARDING_SETTLED_MAX_AGE,
      path: "/app",
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
    });
  }

  if (rememberLanguage) {
    // cookie 让后续没有 query 参数的 `/app` 页面继续使用用户选择的语言。
    response.cookies.set("orbit-lang", rememberLanguage, {
      maxAge: 31536000,
      path: "/",
      sameSite: "lax",
    });
  }

  return response;
});

export const config = {
  // 个人产品页面和 API 默认走统一会话边界；公开 API 由上面的窄白名单放行。
  matcher: ["/app/:path*", "/api/((?!rum/?$).*)"],
};
