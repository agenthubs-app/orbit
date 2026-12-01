"use client";

export const NS_VERSION_INTERVAL_MS = 10 * 60 * 1000;

type VersionEnvironment = {
  fetch: typeof fetch;
  window: Pick<Window, "addEventListener" | "removeEventListener">;
  document: Pick<Document, "hidden" | "addEventListener" | "removeEventListener">;
  every: (callback: () => void, milliseconds: number) => () => void;
};

/** Keep the first successful deployment identity for the lifetime of this page's JS,
 * including NsShell remounts. A failed read never becomes a baseline or an update. */
export function createNsVersionObserver() {
  let baseline: string | undefined;
  return (onUpdate: (deploymentId: string | null) => void, env: VersionEnvironment = {
    fetch: window.fetch.bind(window), window, document,
    every: (callback, milliseconds) => {
      const interval = window.setInterval(callback, milliseconds);
      return () => window.clearInterval(interval);
    },
  }) => {
    let alive = true;
    let pending: AbortController | null = null;
    const check = () => {
      if (!alive || env.document.hidden || pending) return;
      const controller = new AbortController();
      pending = controller;
      void (async () => {
        try {
          const response = await env.fetch("/api/version", { cache: "no-store", signal: controller.signal });
          if (!response.ok) return;
          const body: unknown = await response.json();
          const id = body && typeof body === "object" ? (body as { deploymentId?: unknown }).deploymentId : undefined;
          if (!alive || controller.signal.aborted || typeof id !== "string" || !id.trim()) return;
          baseline ??= id;
          onUpdate(id === baseline ? null : id);
        } catch { /* Offline, authentication and malformed responses do not prove a new version. */ }
        finally { if (pending === controller) pending = null; }
      })();
    };
    env.window.addEventListener("focus", check);
    env.document.addEventListener("visibilitychange", check);
    const stopInterval = env.every(check, NS_VERSION_INTERVAL_MS);
    check();
    return () => {
      alive = false;
      pending?.abort();
      stopInterval();
      env.window.removeEventListener("focus", check);
      env.document.removeEventListener("visibilitychange", check);
    };
  };
}

/** Ready for the shared viewport host; does not mutate storage or force a reload. */
export const observeNsDeployment = createNsVersionObserver();
