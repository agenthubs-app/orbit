"use client";

// app/(app)/app/loading.tsx 的新风格分支：跳到开关打开的新风格页面时，读取中画新外壳（NsShell）+ 主区留空——
// 与各新风格页面自己的读取中一致（「外壳照常，主区先空」，骨架屏属 NSW4 全局状态稿，接入前不画近似骨架）。
// 没开新风格的地址照旧走旧的 RouteSkeleton（fallback）；开了新风格但没有外壳的页面留空。
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { NsShell } from "./NsShell";
import { NsEventDetailScreen, type NsEvDetailActions } from "./events/detail/NsEventDetailScreen";
import { NsHomeSkeleton } from "./home/NsHomeScreen";
import { NsNetworkSkeleton } from "./network/NsNetworkScreen";
import { nsPageFor, type NsPageKey } from "./ns-routes";

type Active = Parameters<typeof NsShell>[0]["active"];

const USERS = new Set<NsPageKey>(["network", "contact", "analysis", "drill", "scan", "scanBatch", "add", "import", "importBatch", "suggestions"]);

/** 页面键 → 外壳高亮；null = 这个页面没有 NsShell 外壳（认证、引导、公开页等），读取中留空。 */
export function nsLoadingActive(key: NsPageKey): Active | null {
  if (key === "home") return "home";
  if (USERS.has(key)) return "users";
  if (key === "agent") return "sparkle";
  if (key === "events" || key.startsWith("event")) return "calendar";
  if (key === "tasks" || key.startsWith("task") || key === "planType" || key === "planDone") return "task";
  if (key === "inbox") return "inbox";
  if (key === "profile" || key.startsWith("settings")) return "settings";
  return null;
}

export function NsRouteLoading({ enabled, fallback }: { enabled: readonly string[]; fallback: ReactNode }) {
  const pathname = usePathname() ?? "";
  const search = useSearchParams();
  const key = enabled.length ? nsPageFor(pathname, enabled, search ? new URLSearchParams(search.toString()) : null) : null;
  if (!key) return <>{fallback}</>;
  const active = nsLoadingActive(key as NsPageKey);
  // 开了新风格、但没有 NsShell 外壳的页面（认证 / 引导 / 账户状态页）：读取中留空，不画旧的落地页或旧骨架（设计稿没画这些页的读取中）。
  if (!active) return null;
  // 有读取中骨架的页面用那张骨架（人脈：network-detail 稿「読み込み中（骨架）」；イベント詳細：events-detail 稿「読み込み中」；ホーム：照人脈做法），
  // 其余没画的页面外壳照常、主区留空，不自己发明骨架。
  if (key === "network") return <NsNetworkSkeleton />;
  // ホーム：设计稿没画读取中，照 人脈 骨架的做法（NsHomeSkeleton，12-01 补）。
  if (key === "home") return <NsHomeSkeleton />;
  if (key === "eventDetail") return <NsEventDetailScreen vm={null} status="loading" actions={LOADING_ACTIONS} />;
  return <NsShell active={active} main={null} mobile={null} />;
}

/** 读取中画面不会调用任何动作（只有返回链接和骨架）。 */
const LOADING_ACTIONS = {} as NsEvDetailActions;
