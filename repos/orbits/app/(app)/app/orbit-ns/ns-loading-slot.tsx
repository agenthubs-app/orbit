"use client";

// 路由读取中（app/(app)/app/loading.tsx）的新风格画面由根 layout 提供（Orbit2026Shell 把 NsRouteLoading 放进这个 context），
// loading.tsx 只从 context 取来画——这个文件和 loading.tsx 都不 import 任何样式。
// 原因（12-01，主办方 H2 报告）：loading.tsx 若直接 import NsShell，kit CSS 会再打进 loading.css，而 loading.css 排在页面 CSS 之后，
// 同权重的 kit 基础规则会盖掉页面扩展样式（手机议程输入框 40px → 44px）。kit CSS 已在 layout.css 里，从 layout 拿组件就不会重复。
import { createContext, useContext, type ComponentType, type ReactNode } from "react";

export type NsRouteLoadingComponent = ComponentType<{ enabled: readonly string[]; fallback: ReactNode }>;

export const NsLoadingSlot = createContext<NsRouteLoadingComponent | null>(null);

export function NsRouteLoadingFromSlot({ enabled, fallback }: { enabled: readonly string[]; fallback: ReactNode }) {
  const Loading = useContext(NsLoadingSlot);
  return Loading ? <Loading enabled={enabled} fallback={fallback} /> : <>{fallback}</>;
}
