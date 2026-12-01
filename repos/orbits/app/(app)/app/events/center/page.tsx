/**
 * R17 運営センター（host DESIGN §2.1）：要登录；数据在客户端读 GET /api/host/center。
 *
 * 2026-11-30 新风格 NSW4-H · H1（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 hostCenter 时走新页面（同一接口）；
 * 本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-hostCenter，非生产），`?nsfx=empty|few|many|loading|error` 选画板。
 */
import { redirect } from "next/navigation";

import { auth } from "../../../../../auth";
import { getOrbitServerLanguage } from "../../orbit-language-server";
import { HostCenter } from "../../orbit-2026/host/HostCenter";
import { NsHostCenterScreen } from "../../orbit-ns/host/center/NsHostCenterScreen";
import type { NsPageKey } from "../../orbit-ns/ns-routes";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

const KEY: NsPageKey = "hostCenter";

export default async function EventCenterPage({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const [session, language, search] = await Promise.all([auth(), getOrbitServerLanguage(), searchParams ?? Promise.resolve({} as Record<string, string | string[] | undefined>)]);
  if (!session?.user?.id) {
    redirect("/app/account/login?next=%2Fapp%2Fevents%2Fcenter");
  }
  if (nsEnabledPages().includes(KEY)) {
    if (!nsDesignFixtureOn(KEY)) return <NsHostCenterScreen />;
    const raw = search.nsfx;
    const { nsHostCenterDesignFixture, NS_HOST_CENTER_FIXTURES } = await import("../../../../../shared/mock/ns-design/host-center");
    const name = NS_HOST_CENTER_FIXTURES.find((n) => n === (Array.isArray(raw) ? raw[0] : raw)) ?? "few";
    return <NsHostCenterScreen fixture={nsHostCenterDesignFixture(name)} />;
  }
  return <HostCenter language={language} />;
}
