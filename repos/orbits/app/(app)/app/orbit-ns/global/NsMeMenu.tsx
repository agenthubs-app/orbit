"use client";

import "../kit/ns-mobile-ext-mwg.css";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { signOutAndForget } from "../../orbit-sign-out";
import { useNsText } from "../ns-ui";
import { nsDesignFixtureOn } from "../ns-routes";
import { NsSheet, useMobile } from "../overlays/ns-overlay";
import { NsGlobalFixtureBackdrop } from "./NsGlobalFixtureBackdrop";
import { NsMeMenuContent } from "./NsMeMenuContent";
import { NsMeMenuHomeEditor } from "./NsMeMenuHomeEditor";
import { ME_MENU } from "./memenu-copy";

type Fixture = typeof import("../../../../../shared/mock/ns-design/global-memenu");

/** Mobile avatar entry. Session identity and the existing sign-out/layout services stay authoritative. */
export function useNsMeMenu(searchEnabled: boolean) {
  const t = useNsText();
  const router = useRouter();
  const pathname = usePathname();
  const mobile = useMobile();
  const user = useSession().data?.user;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [fixture, setFixture] = useState<Fixture | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const fixtureOn = nsDesignFixtureOn("search", { NODE_ENV: process.env.NODE_ENV, ORBIT_REDESIGN_MOCK: process.env.NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE ?? (searchEnabled ? "ns-search" : "") });
  const scenario = open && fixtureOn && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("nsg") === "memenu";
  useEffect(() => {
    if (!scenario) { setFixture(null); return; }
    let alive = true;
    void import("../../../../../shared/mock/ns-design/global-memenu").then(value => { if (alive) setFixture(value); });
    return () => { alive = false; };
  }, [scenario]);
  useEffect(() => { setOpen(false); setEditing(false); }, [pathname]);
  useEffect(() => { if (!mobile) { setOpen(false); setEditing(false); } }, [mobile]);
  const restore = () => requestAnimationFrame(() => {
    const target = trigger.current?.isConnected ? trigger.current : document.querySelector<HTMLElement>("[data-ns-me-trigger]");
    target?.focus({ preventScroll: true });
  });
  const close = () => { setOpen(false); restore(); };
  const me = fixture?.nsMeMenuPerson ?? { name: user?.name ?? "", email: user?.email ?? "", seed: user?.id ? `user:${user.id}` : null };
  const overlay = mobile && open && (!scenario || fixture) ? <NsSheet title={t(ME_MENU.title)} hideHeader scope="ns-x-mwg" manageFocus onClose={close}>
    <NsMeMenuContent me={me}
      onProfile={() => { close(); router.push("/app/profile"); }}
      onEditHome={() => { setOpen(false); setEditing(true); }}
      onSettings={() => { close(); router.push("/app/settings"); }}
      onSignOut={() => { close(); void signOutAndForget("/app"); }} />
  </NsSheet> : null;
  return {
    title: t(ME_MENU.title), open,
    show: (element: HTMLElement) => { trigger.current = element; element.focus({ preventScroll: true }); setOpen(true); },
    overlay,
    fixtureMobile: mobile && open && fixture ? <NsGlobalFixtureBackdrop nodes={fixture.nsMeMenuBackground} /> : null,
    mobilePage: mobile && editing ? { body: <NsMeMenuHomeEditor onClose={() => { setEditing(false); restore(); }} />, bar: undefined } : null,
  };
}
