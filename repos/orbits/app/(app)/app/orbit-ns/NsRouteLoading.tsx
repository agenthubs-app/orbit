"use client";

// 路由读取中经根 layout context 提供。一级页复用真实布局，静态页头／页签／标题／按钮直接显示，数据槽画 bone。
// 没开新风格的地址保留旧 fallback；其余页面沿用各自的读取中策略。
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

import { NsShell } from "./NsShell";
import { NsEventDetailScreen, type NsEvDetailActions } from "./events/detail/NsEventDetailScreen";
import { NsGoingLoading } from "./events/going/NsGoingScreen";
import { NsAssessLoading } from "./events/going/NsAssessScreen";
import { NsEventsLoading } from "./events/NsEventsScreen";
import { NsLoading as NsEventJourneyLoading } from "./events/prep/state-parts";
import { NsPrepLoading } from "./events/prep/NsPrepScreen";
import { NsVenueLoading } from "./events/venue/NsVenueScreen";
import { NsTaskPlanLoading } from "./tasks/plan/NsPlanScreen";
import { NsAnalysisLoading } from "./analysis/NsAnalysisScreen";
import { PPX } from "./events/people/people-copy";
import { AX } from "./events/after/after-copy";
import { NsTasksLoading } from "./tasks/NsTasksScreen";
import { NsTaskHeadD, NsTaskTopM, TASK_RCOL } from "./tasks/task-frame";
import { NsInboxLoading } from "./inbox/NsInboxScreen";
import { NsPlanLoading } from "./settings/plan/NsPlanScreen";
import { NsProfileLoading } from "./settings/profile/NsProfileScreen";
import { NsSettingsPage } from "./settings/NsSettingsFrame";
import { NS_SETTINGS_LOADING } from "./settings/settings-loading";
import { NsHostCenterLoading, NsHostFormLoading, NsHostSectionLoading } from "./host/host-loading";
import { NsHomeLoading } from "./home/NsHomeScreen";
import { NsIOrbitLoading } from "./iorbit/NsIOrbitScreen";
import { NsNetworkSkeleton } from "./network/NsNetworkScreen";
import { nsPageFor, type NsPageKey } from "./ns-routes";

import { nsLoadingActive } from "./ns-loading-active";
export { nsLoadingActive } from "./ns-loading-active";

export function NsRouteLoading({ enabled, fallback }: { enabled: readonly string[]; fallback: ReactNode }) {
  const pathname = usePathname() ?? "";
  const search = useSearchParams();
  const key = enabled.length ? nsPageFor(pathname, enabled, search ? new URLSearchParams(search.toString()) : null) : null;
  if (!key) return <>{fallback}</>;
  const active = nsLoadingActive(key as NsPageKey);
  // 开了新风格、但没有 NsShell 外壳的页面（认证 / 引导 / 账户状态页）：读取中留空，不画旧的落地页或旧骨架（设计稿没画这些页的读取中）。
  if (!active) return null;
  if (key === "network") return <NsNetworkSkeleton />;
  if (key === "home") return <NsHomeLoading />;
  if (key === "agent") return <NsIOrbitLoading />;
  if (key === "events") return <NsEventsLoading />;
  if (key === "eventGoing") return <NsGoingLoading />;
  if (key === "eventAssess") return <NsAssessLoading />;
  if (key === "tasks") return <NsTasksLoading />;
  if (key === "taskDetail") return <NsTasksLoading />;
  if (key === "taskPlan") return <NsTaskPlanLoading />;
  if (key === "analysis") return <NsAnalysisLoading />;
  if (key === "taskCalendar" || key === "taskMemo") {
    const tab = key === "taskCalendar" ? "calendar" : "memo";
    return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<NsTaskHeadD tab={tab} head={null} openTotal={null} />} mobile={<NsTaskTopM tab={tab} />} mobileTop={false} />;
  }
  if (key === "inbox") return <NsInboxLoading />;
  if (key === "profile" || key === "settings") return <NsProfileLoading index={key === "settings"} />;
  if (key === "settingsPlan") return <NsPlanLoading />;
  const settingsHeader = NS_SETTINGS_LOADING[key];
  if (settingsHeader) return <NsSettingsPage {...settingsHeader} body={null} mobile={null} />;
  if (key === "eventDetail") return <NsEventDetailScreen vm={null} status="loading" actions={LOADING_ACTIONS} />;
  if (key === "eventLive") return <NsVenueLoading eventId={decodeURIComponent(pathname.split("/")[3] ?? "")} />;
  if (key === "eventPrep") return <NsPrepLoading eventId={decodeURIComponent(pathname.split("/")[3] ?? "")} />;
  if (key === "eventPeople" || key === "eventAfter") return <NsEventJourneyLoading back={PPX.events} backHref={pathname.replace(/\/(people|after)\/?$/, "")} title={key === "eventPeople" ? PPX.title : AX.title} sub={key === "eventPeople" ? PPX.publicOnly : undefined} />;
  if (key === "hostCenter") return <NsHostCenterLoading />;
  if (key === "hostNew" || key === "hostEdit") return <NsHostFormLoading mode={key === "hostNew" ? "create" : "edit"} />;
  const hostTab = key === "hostOps" ? "overview" : key === "hostMatching" ? "matching" : key === "hostPeople" ? "people" : key === "hostCheckin" ? "checkin" : key === "hostSetup" ? "setup" : key === "hostReport" ? "report" : null;
  if (hostTab) return <NsHostSectionLoading eventId={decodeURIComponent(pathname.split("/")[3] ?? "")} tab={hostTab} />;
  return <NsShell active={active} main={null} mobile={null} />;
}

/** 读取中画面不会调用任何动作（只有返回链接和骨架）。 */
const LOADING_ACTIONS = {} as NsEvDetailActions;
