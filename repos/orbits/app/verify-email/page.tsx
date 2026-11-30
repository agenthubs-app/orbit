import type { Metadata } from "next";
import { cookies, headers } from "next/headers";

import { VerifyEmailPage } from "../(app)/app/orbit-2026/email-verification/VerifyEmailPage";
import { resolveRequestOrbitLanguage } from "../(app)/app/orbit-language-core";
import { OrbitLanguageProvider } from "../(app)/app/orbit-language-context";
import { NsVerifyEmail } from "../(app)/app/orbit-ns/auth/NsVerifyEmail";
import type { NsPageKey } from "../(app)/app/orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../(app)/app/orbit-ns/ns-routes";

// 2026-11-30 新风格 NSW4-auth：ORBIT_NS 含 verifyEmail 时走新状态卡（同一读取）；本机门禁用设计稿示例状态
// （ORBIT_REDESIGN_MOCK=ns-verifyEmail，非生产），?nsfx=done / expired / fail。
const NS_KEY: NsPageKey = "verifyEmail";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

/** Public: the link in the verification mail. Reads no session. */
export default async function VerifyEmailRoute({ searchParams }: { searchParams: Promise<{ lang?: string; nsfx?: string }> }) {
  const [{ lang, nsfx }, requestHeaders, cookieStore] = await Promise.all([searchParams, headers(), cookies()]);
  const language = resolveRequestOrbitLanguage({
    header: lang ?? requestHeaders.get("x-orbit-lang"),
    cookie: cookieStore.get("orbit-lang")?.value,
    acceptLanguage: requestHeaders.get("accept-language"),
  });
  if (nsEnabledPages().includes(NS_KEY)) {
    const fixture = nsDesignFixtureOn(NS_KEY) ? (await import("../../shared/mock/ns-design/auth")).nsVerifyDesignFixture(nsfx) : null;
    return <OrbitLanguageProvider initialLanguage={language}><NsVerifyEmail fixture={fixture} /></OrbitLanguageProvider>;
  }
  return <VerifyEmailPage language={language} />;
}
