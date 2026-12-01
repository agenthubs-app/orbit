"use client";

// 根 layout 专用：把新风格的路由读取中画面（NsRouteLoading）放进 NsLoadingSlot，loading.tsx 从 context 取来画。
// 只能由 layout.tsx import——旧骨架（RouteSkeleton）的依赖链会经过 Orbit2026Shell 等旧模块，放在那些模块里会把 kit CSS 再带进 loading.css（ns-loading-slot.tsx 说明）。
import type { ReactNode } from "react";

import { NsLoadingSlot } from "./ns-loading-slot";
import { NsRouteLoading } from "./NsRouteLoading";

export function NsLoadingProvider({ children }: { children: ReactNode }) {
  return <NsLoadingSlot.Provider value={NsRouteLoading}>{children}</NsLoadingSlot.Provider>;
}
