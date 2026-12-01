"use client";
import type { ReactNode } from "react";
import { I } from "../ns-ui";
import { go, NsToast } from "../overlays/ns-overlay";

/** Settings row()/sr(): preserve the distinct desktop and mobile design tags. */
export function GRow({ mobile, label, desc, children, lead, stacked = false }: { mobile: boolean; label: ReactNode; desc?: ReactNode; children?: ReactNode; lead?: ReactNode; stacked?: boolean }) {
  if (!mobile) return <div className="st2-row">{lead}<div className="t"><span>{label}</span>{desc ? <em>{desc}</em> : null}</div>{children}</div>;
  if (lead) return <div className="mw-row">{lead}<div className="m"><b>{label}</b>{desc ? <div className="s"><span>{desc}</span></div> : null}</div><span className="r">{children ? <span className="mw-line">{children}</span> : null}</span></div>;
  if (stacked) return <div className="fld"><label>{label}</label>{desc ? <span className="hint">{desc}</span> : null}<span className="mw-line">{children}</span></div>;
  return <div className="mw-sw"><div className={desc ? "m" : "m t"}>{desc ? <b>{label}</b> : label}{desc ? <span>{desc}</span> : null}</div>{children ? <span className="mw-line">{children}</span> : <span />}</div>;
}
export function GSwitch({ on, label, change, disabled = false }: { on: boolean; label: string; change: (next: boolean) => void; disabled?: boolean }) {
  return <span className={`sw ${on ? "on" : ""}`} aria-label={label} aria-checked={on} {...go(() => change(!on), disabled)} role="switch"><i /></span>;
}
export function GButton({ children, click, primary = false, cls = "", icon, disabled = false }: { children: ReactNode; click: () => void; primary?: boolean; cls?: string; icon?: string; disabled?: boolean }) {
  return <span className={`btn3 xs${primary ? " p" : ""}${cls ? ` ${cls}` : ""}`} {...go(click, disabled)}>{icon ? <I n={icon} /> : null}{children}</span>;
}
export function GCols({ main, rail }: { main: ReactNode; rail: ReactNode }) { return <div className="st2-cols"><div className="st2-col">{main}</div><div className="st2-col">{rail}</div></div>; }
export function GToast({ mobile, children }: { mobile: boolean; children: string }) { return mobile ? <div className="tst mw-tst lo" role="status"><I n="check" /><span>{children}</span></div> : <NsToast msg={children} mobile={false} />; }
