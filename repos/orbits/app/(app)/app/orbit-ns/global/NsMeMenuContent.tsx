"use client";

import { initials } from "../../orbit-2026/ui/Basics";
import { Av } from "../ns-avatar";
import { I, useNsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { ME_MENU } from "./memenu-copy";

export interface NsMeMenuPerson { name: string; email: string; seed: string | null }

/** meMenu board #78/79: the exact children of the existing bottom sheet. */
export function NsMeMenuContent({ me, onProfile, onEditHome, onSettings, onSignOut, desktop = false }: {
  desktop?: boolean;
  me: NsMeMenuPerson;
  onProfile: () => void;
  onEditHome: () => void;
  onSettings: () => void;
  onSignOut: () => void;
}) {
  const t = useNsText();
  if (desktop) {
    const item = (action: () => void) => ({ ...go(action), role: "menuitem", tabIndex: -1 });
    return <>
      <div className="mi" aria-label={`${me.name} · ${t(ME_MENU.profile)}`} {...item(onProfile)}><Av cls="avM xs self" t={initials(me.name) || "·"} seed={me.seed} /><span>{me.name}</span></div>
      <div className="mi" {...item(onEditHome)}><I n="grid" />{t(ME_MENU.editHome)}</div>
      <div className="mi" {...item(onSettings)}><I n="settings" />{t(ME_MENU.settings)}</div>
      <div className="sep" role="separator" />
      <div className="mi" {...item(onSignOut)}><I n="out" />{t(ME_MENU.signOut)}</div>
    </>;
  }
  return <>
    <div className="mw-obj" aria-label={t(ME_MENU.profile)} {...go(onProfile)}><Av cls="avM self" t={initials(me.name) || "·"} seed={me.seed} /><div className="m"><b>{me.name}</b><span>{me.email}</span></div><span /></div>
    <div className="mw-ml"><div className="mw-mi" {...go(onEditHome)}><I n="grid" /><span>{t(ME_MENU.editHome)}</span></div><div className="mw-mi" {...go(onSettings)}><I n="settings" /><span>{t(ME_MENU.settings)}</span></div></div>
    <div className="mw-sep full" />
    <div className="mw-ml"><div className="mw-mi" {...go(onSignOut)}><I n="out" /><span>{t(ME_MENU.signOut)}</span></div></div>
  </>;
}
