import { redirect } from "next/navigation";
import { auth } from "../../../../auth";
import { RelationshipInboxPage } from "./relationship-inbox-panel";
import { InboxShellTitle } from "./inbox-shell-title";
import styles from "./inbox-page.module.css";
import { NsInboxScreen } from "../orbit-ns/inbox/NsInboxScreen";
import type { NsInboxFixtureVariant } from "../../../../shared/mock/ns-design/inbox";
import { nsDesignFixtureOn, nsEnabledPages, nsKeepsOld } from "../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

type InboxSearchParams = Record<string, string | string[] | undefined>;
const NS_VARIANTS: readonly NsInboxFixtureVariant[] = ["default", "fresh", "thread", "det", "kind"];
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// R07: the inbox is a page (left rail 受信箱). Same reads as the drawer it replaces:
// the summary and the open tab, refreshed every 15 seconds while visible.
// 2026-11-30 新风格 P5（sprints/NS-new-style/WEB-1TO1-PLAN.md §10）：ORBIT_NS 含 inbox 时 メッセージ / 通知 一级页走新页面；
// 新会话草稿（?compose=1）仍是旧页面（ns-routes nsKeepsOld）。本机门禁用设计稿示例数据（ORBIT_REDESIGN_MOCK=ns-inbox，非生产），
// `?tab=notifications` 选页签，`?nsfx=fresh|thread|det|kind` 选画板（新用户 / 手机整页对话 / 通知の詳細 / 種類 底部面板）。
export default async function AppInboxPage({ searchParams }: { searchParams?: Promise<InboxSearchParams> } = {}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/app/account/login?next=%2Fapp%2Finbox");
  const params = (await searchParams) ?? {};
  if (nsEnabledPages().includes("inbox") && !nsKeepsOld("inbox", params)) {
    if (!nsDesignFixtureOn("inbox")) return <NsInboxScreen />;
    const variant = NS_VARIANTS.find((v) => v === first(params.nsfx)) ?? "default";
    const notif = first(params.tab) === "notifications" || variant === "det" || variant === "kind";
    const { nsInboxDesignFixture } = await import("../../../../shared/mock/ns-design/inbox");
    return <NsInboxScreen fixture={nsInboxDesignFixture(variant)} fixtureTab={notif ? "notif" : "msg"} sheet={variant === "det" || variant === "kind" ? variant : undefined} mobileThread={variant === "thread"} />;
  }
  return <><InboxShellTitle /><div className={styles.page}><RelationshipInboxPage /></div></>;
}
