"use client";

import "../kit/ns-ext-global.css";
import "../kit/ns-mobile-ext-mwg.css";
import "./ns-ext-global-viewport.css";
import { useEffect, useRef, useState } from "react";
import type { ToastState } from "../../orbit-2026/ui/toast-model";
import type { NsToastEntry } from "./global-toast-bridge";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { GLOBAL_STATE as C } from "./global-state-copy";

export function NsGlobalToastStack({ stack, mobile, dismiss, preview = false }: { stack: readonly ToastState[]; mobile: boolean; dismiss: (id: number) => void; preview?: boolean }) {
  return <div className={mobile ? "mw-tsts up ns-x-mwg ns-x-global" : "gl-tsts ns-x-global"} aria-live="polite" aria-relevant="additions">
    {stack.map(toast => <GlobalToast key={toast.id} toast={toast} mobile={mobile} dismiss={dismiss} preview={preview} />)}
  </div>;
}
function GlobalToast({ toast, mobile, dismiss, preview }: { toast: ToastState; mobile: boolean; dismiss: (id: number) => void; preview: boolean }) {
  const t = useNsText();
  const [paused, setPaused] = useState(false);
  const remaining = useRef((toast as NsToastEntry).clock?.remaining ?? toast.autoDismissMs ?? 0);
  const close = useRef(dismiss);
  close.current = dismiss;
  useEffect(() => {
    if (preview || paused || toast.autoDismissMs === null) return;
    const started = Date.now();
    const timer = setTimeout(() => close.current(toast.id), remaining.current);
    return () => { clearTimeout(timer); remaining.current = Math.max(0, remaining.current - (Date.now() - started)); const clock = (toast as NsToastEntry).clock; if (clock) clock.remaining = remaining.current; };
  }, [toast.id, toast.autoDismissMs, paused, preview]);
  const persistent = toast.autoDismissMs === null;
  const action = toast.undo ? { label: t(C.undo), onSelect: toast.undo } : toast.action;
  const icon = toast.kind === "error" ? "alert" : toast.keep ? "trash" : "check";
  return <div className={`tst${toast.sub ? mobile ? " mw-tst" : " gl-2l" : ""}`} role={toast.kind === "error" ? "alert" : "status"}
    onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
    <StateIcon n={icon} cls={mobile ? "" : toast.kind === "error" ? "gl-bad" : toast.keep ? "gl-inf" : ""} />
    {toast.sub ? mobile ? <div className="t2"><b>{toast.message}</b><span>{toast.sub}</span></div> : <div className="gl-ts"><span>{toast.message}</span><small>{toast.sub}</small></div> : <span>{toast.message}</span>}
    {action ? <span className="ta2" {...go(() => { action.onSelect(); dismiss(toast.id); })}>{action.label}</span> : null}
    {persistent ? <>{mobile ? null : <span className="gl-sep" />}<span className={mobile ? "x" : "gl-tx"} title={t(C.close)} aria-label={t(C.close)} {...go(() => dismiss(toast.id))}><I n="x" /></span></> : null}
  </div>;
}

/** The owner supplies actual queue/replay facts; connectivity alone is not proof of synchronization. */
export function NsOfflineStateBar({ mobile, pending, synced = false, viewport = false }: { mobile: boolean; pending: number; synced?: boolean; viewport?: boolean }) {
  const t = useNsText();
  return <div className={mobile ? `tst mw-tst ns-x-mwg${viewport ? " ns-x-global ns-global-status" : ""}` : `bnr${synced ? "" : " warn"} gl-sbar ns-x-global`} role="status"><StateIcon n={synced ? "check" : "wifioff"} /><span>{t(synced ? C.synced : C.offline)}</span>{!synced && pending > 0 ? <span className={mobile ? "ta2" : "pill flat"}>{t(C.pending, { n: pending })}</span> : null}</div>;
}
export function NsVersionStateBar({ mobile, onReload, viewport = false }: { mobile: boolean; onReload: () => void; viewport?: boolean }) {
  const t = useNsText();
  return <div className={mobile ? `tst mw-tst ns-x-mwg${viewport ? " ns-x-global ns-global-status" : ""}` : "bnr gl-sbar ns-x-global"} role="status"><I n="refresh" />{mobile ? <span>{t(C.version)}<br />{t(C.versionBody)}</span> : <><span>{t(C.version)}</span><span className="sub">{t(C.versionBody)}</span></>}<span className={mobile ? "ta2" : "btn3 xs p"} {...go(onReload)}>{t(C.reload)}</span></div>;
}

export function NsGlobalFailureCard({ kind, mobile, onRetry, onHome, title }: { kind: "retry" | "notFound" | "error"; mobile: boolean; onRetry?: () => void; onHome?: () => void; title?: NsMsg }) {
  const t = useNsText();
  const heading = title ?? (kind === "retry" ? C.failureTitle : kind === "notFound" ? C.notFoundTitle : C.errorTitle);
  const body = kind === "retry" ? C.failureBody : kind === "notFound" ? C.notFoundBody : C.errorBody;
  const icon = <StateIcon n={kind === "notFound" ? "search" : "alert"} cls={!mobile && kind !== "notFound" ? "gl-bad" : ""} />;
  const acts = <>{kind !== "retry" ? <span className={`btn3${kind === "notFound" ? " p" : ""}`} {...go(onHome ?? (() => window.location.assign("/app/home")))}>{t(C.home)}</span> : null}{kind !== "notFound" ? <span className="btn3 p" {...go(() => onRetry?.(), !onRetry)}><I n="refresh" />{t(C.retry)}</span> : null}</>;
  return <div className={mobile ? "card ns-x-mwg" : `card ${kind === "retry" ? "gl-mid" : "gl-full"} ns-x-global`} role="alert"><div className={mobile ? `mw-empty${kind === "retry" ? "" : " full"}` : "none2"}>
    {mobile ? <span className="mw-ic">{icon}</span> : icon}
    {mobile || kind === "retry" ? <b>{t(heading)}</b> : <div className="gl-big">{t(heading)}</div>}
    <span>{t(body)}</span><div className={mobile ? "mw-btns" : "acts2"}>{acts}</div>
  </div></div>;
}

/** The three icons declared by the global-overlays design itself (not present in kit ic()). */
function StateIcon({ n, cls = "" }: { n: string; cls?: string }) {
  if (n === "alert") return <svg className={`i ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4Z" /><path d="M12 10v4.5M12 17.3v.2" /></svg>;
  if (n === "trash") return <svg className={`i ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 7V4.5h4V7M6.5 7l1 13h9l1-13" /></svg>;
  if (n === "wifioff") return <svg className={`i ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18" /><path d="M8.6 16.3a5 5 0 0 1 6.8 0M5.2 12.7a10 10 0 0 1 4-2.3M18.8 12.7a10 10 0 0 0-2.4-1.7M2.2 9.2a15 15 0 0 1 4.2-2.7M21.8 9.2a15 15 0 0 0-10.6-3.9" /><path d="M12 19.6v.2" /></svg>;
  return <I n={n} cls={cls} />;
}
