"use client";

// 手机 iOrbit 全屏临时界面（12-05 晚定稿，inbox-iorbit-mobile.html 画板 19–26）的打开 / 关闭约定：
// - 底栏「iOrbit」= 打开按钮（不高亮）。点了记下来源页，再进 /app/agent（一条记录）；× / 系统返回 = history.back()，
//   回到打开前那一页、同一滚动位置（浏览器 / Next 恢复），不留多余记录。
// - 每次打开 = 新会话；例外：上次的回答还在生成、或输入框里有未发送的文字 → 回到那个会话（并带回未发送的文字）。
// - 从下往上推出一层（300ms）；减少动效时不动画。直接打开（地址栏 / 门禁）不播。
import { useContext, useEffect, useLayoutEffect } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

export const NS_IORBIT_FROM = "ns-iorbit-from";
const RESUME = "ns-iorbit-resume";
const ANIM = "ns-iorbit-anim";

type Resume = { session: string; draft: string };

function store(): Storage | null {
  try { return window.sessionStorage; } catch { return null; }
}

/** 底栏 iOrbit 的去处：有要回去的会话就带上它。 */
export function nsIOrbitOpenHref(): string {
  const raw = store()?.getItem(RESUME);
  if (!raw) return "/app/agent";
  try {
    const r = JSON.parse(raw) as Partial<Resume>;
    return typeof r.session === "string" && r.session ? `/app/agent?session=${encodeURIComponent(r.session)}` : "/app/agent";
  } catch { return "/app/agent"; }
}

/** 点底栏 iOrbit：记下来源页（关闭时回去）和「要播推上来的动画」。 */
export function markNsIOrbitOpen(from: string): void {
  const s = store();
  if (!s) return;
  try { s.setItem(NS_IORBIT_FROM, from); s.setItem(ANIM, String(Date.now())); } catch { /* 存储满 / 不可用：照常打开 */ }
}

/** iorbit-live：生成中或有未发送文字时记住会话，否则清掉（下次打开 = 新会话）。 */
export function rememberNsIOrbitResume(session: string | null, thinking: boolean, draft: string): void {
  const s = store();
  if (!s) return;
  try {
    if (session && (thinking || draft.trim())) s.setItem(RESUME, JSON.stringify({ session, draft } satisfies Resume));
    else s.removeItem(RESUME);
  } catch { /* 不可用 = 不恢复 */ }
}

/** 回到那个会话时带回的未发送文字（只取一次）。 */
export function takeNsIOrbitResumeDraft(session: string | null): string | null {
  const s = store();
  const raw = s?.getItem(RESUME);
  if (!raw || !session) return null;
  try {
    const r = JSON.parse(raw) as Partial<Resume>;
    return r.session === session && typeof r.draft === "string" && r.draft ? r.draft : null;
  } catch { return null; }
}

/** 从底栏打开时：手机画框从下往上推出（300ms，cubic-bezier(.2,0,0,1)）。 */
export function useNsIOrbitSlideUp(): void {
  const iso = typeof window === "undefined" ? useEffect : useLayoutEffect;
  iso(() => {
    const s = store();
    const at = Number(s?.getItem(ANIM) ?? 0);
    if (!at) return;
    try { s?.removeItem(ANIM); } catch { /* ignore */ }
    if (Date.now() - at > 4000 || !window.matchMedia("(max-width: 1023.98px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = document.querySelector<HTMLElement>(".ns-root > .m3.ns-m");
    if (el && typeof el.animate === "function") el.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,0,0,1)" });
  }, []);
}

/** 有 App Router 时用它跳转（单测里没有 Router → 退回浏览器跳转）。 */
export function useNsIOrbitNav(): { push(href: string): void; back(): void } {
  const router = useContext(AppRouterContext);
  return {
    push: (href) => { if (router) router.push(href); else window.location.assign(href); },
    back: () => { if (router) router.back(); else window.history.back(); },
  };
}
