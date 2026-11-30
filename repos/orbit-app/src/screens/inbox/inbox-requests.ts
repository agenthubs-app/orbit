// 受信箱的请求层（从旧 RelationshipInboxScreen.tsx 原样挪出，2026-11-30 NS 受信箱）：前台生命周期内的请求作用域、
// 带刷新 / 轮询的资源、本机镜像读成同形状的资源状态。新页面（src/ns/pages/inbox/*）、通知详情、通知设定共用。
import { randomUUID } from "expo-crypto";
import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";

import { useOrbitApiBaseUrl } from "../../api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../api/AuthSessionProvider";
import type { ApiResult } from "../../api/types";
import type { ApiResourceState } from "../../hooks/useApiResource";
import type { LocalRelationshipConversationsState } from "../../hooks/useLocalRelationshipMessages";
import { useOrbitApiClient } from "../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../i18n/OrbitLocaleContext";
import { appPerformanceInput, appPerformanceScenarioForPath, isAppPerformanceEnabled, measureAppPerformance } from "../../performance/app-performance";
import { resultToRouteState, type RouteState } from "../../view-models/route-state";

export type ClientGet = (endpoint: string, options?: { signal?: AbortSignal }) => Promise<ApiResult<unknown>>;
export type ClientPost = (endpoint: string, body: unknown) => Promise<ApiResult<unknown>>;
export type ClientPut = (endpoint: string, body: unknown) => Promise<ApiResult<unknown>>;
export type ClientPatch = (endpoint: string, body: unknown, options?: { signal?: AbortSignal }) => Promise<{
  data?: unknown;
  error?: { message: string };
  success: boolean;
  status?: number;
}>;

export function useInboxIdentity(routeKey: string) {
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? "";
  const ready = auth.ready && auth.signedIn && server.ready && Boolean(actorId);
  // Opaque keys isolate reads and local drafts without storing credentials.
  const scopeKey = useMemo(() => randomUUID(), [actorId, auth.cookieHeader, server.baseUrl, ready, routeKey]);
  return { actorId, ready, scopeKey };
}

export function useInboxRequests(scopeKey: string) {
  const locale = useOrbitLocale();
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [resumeIndex, setResumeIndex] = useState(0);
  const nativeActive = useRef(foreground);
  const scope = useMemo(() => ({ key: randomUUID(), ready: focused && foreground, controller: new AbortController() }),
    [scopeKey, focused, foreground, resumeIndex]);
  const latest = useRef(scope);
  latest.current = scope;
  const client = useOrbitApiClient({ scopeKey: scope.key });
  useEffect(() => {
    const listener = AppState.addEventListener("change", state => {
      const active = state === "active";
      // Revoke before React commits so a late 401 cannot expire this session.
      if (!active) latest.current.controller.abort();
      if (active && !nativeActive.current) setResumeIndex(value => value + 1);
      nativeActive.current = active;
      setForeground(active);
    });
    return () => {
      listener.remove();
      latest.current.controller.abort();
    };
  }, []);
  useEffect(() => {
    // React may replay mount effects; that setup needs a new live controller.
    if (scope.controller.signal.aborted) scope.controller = new AbortController();
    return () => scope.controller.abort();
  }, [scope]);
  const isCurrent = useCallback(() => latest.current === scope && scope.ready && !scope.controller.signal.aborted, [scope]);
  const request = useCallback(async (method: "get" | "post" | "patch" | "put", endpoint: string, body?: unknown, signal?: AbortSignal): ReturnType<ClientGet> => {
    const inactive: ApiResult<unknown> = { success: false, status: 0, meta: { featureMode: null, privacy: null, runtimeBoundary: null }, error: { code: "ORBIT_APP_INACTIVE_REQUEST", message: locale.t("inbox.requestInactive") } };
    if (!isCurrent() || signal?.aborted) return inactive;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    scope.controller.signal.addEventListener("abort", abort, { once: true });
    try {
      const performanceScenario = method === "get" && isAppPerformanceEnabled()
        ? appPerformanceScenarioForPath(endpoint)
        : null;
      const execute = () => client[method]<unknown>(endpoint, { body, signal: controller.signal });
      const result = performanceScenario
        ? await measureAppPerformance(
            appPerformanceInput("app.resource", performanceScenario),
            execute,
          )
        : await execute();
      return isCurrent() && !controller.signal.aborted ? result : inactive;
    } finally {
      signal?.removeEventListener("abort", abort);
      scope.controller.signal.removeEventListener("abort", abort);
    }
  }, [client, isCurrent, scope]);
  const clientGet = useCallback((endpoint: string, options?: { signal?: AbortSignal }) => request("get", endpoint, undefined, options?.signal), [request]);
  const clientPost = useCallback((endpoint: string, body: unknown) => request("post", endpoint, body), [request]);
  const clientPatch = useCallback((endpoint: string, body: unknown, options?: { signal?: AbortSignal }) => request("patch", endpoint, body, options?.signal), [request]);
  const clientPut = useCallback((endpoint: string, body: unknown) => request("put", endpoint, body), [request]);
  return { clientGet, clientPost, clientPatch, clientPut, isCurrent };
}

// Inbox permissions/content must be confirmed by this foreground lifetime.
// Keep ordinary refresh behavior without changing other screens' cache policy.
export interface InboxResourceOptions {
  clearOnRefresh?: boolean;
  /** Sprint 0119: false while the device mirror is the source (no request, no polling). */
  enabled?: boolean;
  isValid?: (data: unknown) => boolean;
  refreshIntervalMs?: number;
}

export function useInboxResource(path: string, isEmpty: (data: unknown) => boolean,
  clientGet: ClientGet, isCurrent: () => boolean, options: InboxResourceOptions = {}): ApiResourceState<unknown> {
  const locale = useOrbitLocale();
  const [attempt, setAttempt] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const emptyRef = useRef(isEmpty);
  emptyRef.current = isEmpty;
  const validRef = useRef(options.isValid);
  validRef.current = options.isValid;
  const [snapshot, setSnapshot] = useState<{ clientGet: ClientGet; path: string; state: RouteState<unknown>; refreshing: boolean } | null>(null);
  const refresh = useCallback(() => {
    if (!isCurrent()) return;
    pending.current?.abort();
    setSnapshot(previous => ({ clientGet, path, state: !options.clearOnRefresh && previous?.clientGet === clientGet && previous.path === path ? previous.state : { kind: "loading" }, refreshing: true }));
    setAttempt(value => value + 1);
  }, [clientGet, isCurrent, options.clearOnRefresh, path]);
  const enabled = options.enabled !== false;
  useEffect(() => {
    if (!isCurrent() || !enabled) return;
    const controller = new AbortController();
    pending.current = controller;
    void clientGet(path, { signal: controller.signal }).then(received => {
      if (!isCurrent() || controller.signal.aborted) return;
      const result = received.success && (received.status < 200 || received.status >= 300)
        ? { ...received, success: false as const, error: { code: "ORBIT_APP_UNEXPECTED_STATUS", message: locale.t("inbox.requestFailed") } }
        : received.success && validRef.current && !validRef.current(received.data)
          ? { ...received, success: false as const, error: { code: "ORBIT_APP_INVALID_MESSAGE_STATE", message: locale.t("inbox.invalidMessageState") } }
          : received;
      setSnapshot({ clientGet, path, state: resultToRouteState(result, emptyRef.current), refreshing: false });
    }).catch(() => {
      if (!isCurrent() || controller.signal.aborted) return;
      setSnapshot({ clientGet, path, state: { kind: "failure", status: 0, meta: { featureMode: null, privacy: null, runtimeBoundary: null }, error: { code: "ORBIT_APP_UNEXPECTED_ERROR", message: locale.t("inbox.requestFailed") } }, refreshing: false });
    });
    return () => controller.abort();
  }, [attempt, clientGet, isCurrent, path, enabled]);
  useEffect(() => {
    if (!options.refreshIntervalMs || !isCurrent() || !enabled) return;
    const timer = setInterval(refresh, options.refreshIntervalMs);
    return () => clearInterval(timer);
  }, [isCurrent, options.refreshIntervalMs, refresh, enabled]);
  return { ...(isCurrent() && snapshot?.clientGet === clientGet && snapshot.path === path ? snapshot.state : { kind: "loading" as const }), refresh,
    refreshing: isCurrent() && snapshot?.clientGet === clientGet && snapshot.path === path ? snapshot.refreshing : false };
}

export function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

export const LOCAL_META = { featureMode: null, privacy: null, runtimeBoundary: null };

/**
 * Sprint 0119: a device-mirror read in the shape the inbox's network resources
 * have, so the screen renders the same states. Readable → the local data;
 * a first sync that failed → failure; otherwise loading.
 */
export function localResourceState(local: Pick<LocalRelationshipConversationsState, "freshness" | "refresh">, data: unknown | null, empty: boolean, failureMessage: string): ApiResourceState<unknown> {
  const refresh = () => { void local.refresh(); };
  if (local.freshness.readable && data !== null) return { kind: empty ? "empty" : "success", data, meta: LOCAL_META, status: 200, refresh, refreshing: local.freshness.refreshing };
  if (local.freshness.failure) return { kind: "failure", error: { code: "ORBIT_APP_SYNC_FAILURE", message: failureMessage }, meta: LOCAL_META, status: 0, refresh, refreshing: false };
  return { kind: "loading", refresh, refreshing: local.freshness.refreshing };
}
