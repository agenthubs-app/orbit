// 12-06 TAB-NOANIM：一级页的下拉刷新圈只在用户自己下拉时出现。
// 页面每次切进来都会后台同步（syncing / refreshing = true）；把这个值直接给 RefreshControl，
// iOS 会把整页往下拉开、转圈、再收回——切到タスク时看到的「下拉」就是它。
import { useCallback, useEffect, useRef, useState } from "react";

/** 下拉后读取一直没开始，多久后收起圈（下拉没真的触发读取时，圈不能一直转）。 */
export const PULL_REFRESH_IDLE_MS = 1000;

export type PullState = { pulled: boolean; sawBusy: boolean };

/** 页面「正在读取」变成 `busy` 时，下拉圈的状态；`wait` = 开始等 PULL_REFRESH_IDLE_MS。 */
export function settlePull(state: PullState, busy: boolean): PullState & { wait: boolean } {
  if (!state.pulled) return { pulled: false, sawBusy: false, wait: false }; // 没下拉：后台读取不画圈
  if (busy) return { pulled: true, sawBusy: true, wait: false };
  if (state.sawBusy) return { pulled: false, sawBusy: false, wait: false }; // 下拉触发的读取结束
  return { ...state, wait: true };
}

/** `busy`：页面自己的「正在读取」；返回给 RefreshControl 的 refreshing / onRefresh。 */
export function usePullRefresh(busy: boolean, refresh: () => void): { refreshing: boolean; onRefresh: () => void } {
  const [pulled, setPulled] = useState(false);
  const sawBusy = useRef(false);
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    const next = settlePull({ pulled, sawBusy: sawBusy.current }, busy);
    sawBusy.current = next.sawBusy;
    if (next.pulled !== pulled) setPulled(next.pulled);
    if (!next.wait) return;
    const timer = setTimeout(() => setPulled(false), PULL_REFRESH_IDLE_MS);
    return () => clearTimeout(timer);
  }, [pulled, busy]);
  const onRefresh = useCallback(() => {
    sawBusy.current = false;
    setPulled(true);
    latest.current();
  }, []);
  return { refreshing: pulled, onRefresh };
}
