"use client";
// 新风格开关在客户端的只读副本：layout 把服务端 nsEnabledPages() 的结果放进来，客户端组件（NsShell 等）据此分支。
import { createContext, useContext, type ReactNode } from "react";

const NsPages = createContext<readonly string[]>([]);

export function NsPagesProvider({ pages, children }: { pages: readonly string[]; children: ReactNode }) {
  return <NsPages.Provider value={pages}>{children}</NsPages.Provider>;
}

export function useNsPages(): readonly string[] {
  return useContext(NsPages);
}

/** G2a：⌘K 只有在 search 页面键开着时才换成新面板；没开（含生产，search 不在 NS_LIVE_READY）保留旧 CommandPalette。 */
export function nsUsesNewPalette(pages: readonly string[]): boolean {
  return pages.includes("search");
}
