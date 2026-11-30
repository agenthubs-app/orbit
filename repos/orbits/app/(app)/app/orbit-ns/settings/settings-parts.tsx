"use client";

import type { ReactNode } from "react";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { go } from "../overlays/ns-overlay";

/** settings card()/xs(); mobile B() uses the same design tags with its own classes. */
export function SettingsCard({ title, right, children, cls = "" }: { title?: NsMsg; right?: ReactNode; children: ReactNode; cls?: string }) {
  const t = useNsText();
  return <div className={`card ${cls}`.trim()}>{title ? <div className="ch"><b>{t(title)}</b><span className="sp" />{right}</div> : null}{children}</div>;
}
export function SettingsButton({ text, icon, onClick }: { text: NsMsg; icon?: string; mobile?: boolean; onClick: () => void }) {
  const t = useNsText();
  return <span className="btn3 xs" {...go(onClick)}>{icon ? <I n={icon} /> : null}{t(text)}</span>;
}
