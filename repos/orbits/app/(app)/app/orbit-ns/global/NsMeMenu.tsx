"use client";

import "../kit/ns-mobile-ext-mwg.css";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { signOutAndForget } from "../../orbit-sign-out";
import { useNsText } from "../ns-ui";
import { nsDesignFixtureOn } from "../ns-routes";
import { NsModal, NsSheet, useMobile } from "../overlays/ns-overlay";
import { NsGlobalFixtureBackdrop } from "./NsGlobalFixtureBackdrop";
import { NsMeMenuContent } from "./NsMeMenuContent";
import { NsMeMenuHomeEditor } from "./NsMeMenuHomeEditor";
import { NsMeMenuDesktop } from "./NsMeMenuDesktop";
import { ME_MENU } from "./memenu-copy";

type Fixture = typeof import("../../../../../shared/mock/ns-design/global-memenu");

/** Both avatar entries share identity, navigation, sign-out and the versioned home editor. */
export function useNsMeMenu(searchEnabled: boolean) {
  const t = useNsText();
  const router = useRouter();
  const pathname = usePathname();
  const mobile = useMobile();
  const user = useSession().data?.user;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [initialLast, setInitialLast] = useState(false);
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
  useEffect(() => { setOpen(false); setEditing(false); }, [mobile]);
  const restore = () => requestAnimationFrame(() => {
    const target = trigger.current?.isConnected && trigger.current.getClientRects().length ? trigger.current : Array.from(document.querySelectorAll<HTMLElement>("[data-ns-me-trigger]")).find(element => element.getClientRects().length);
    target?.focus({ preventScroll: true });
  });
  const close = () => { setOpen(false); restore(); };
  const me = fixture?.nsMeMenuPerson ?? { name: user?.name ?? "", email: user?.email ?? "", seed: user?.id ? `user:${user.id}` : null };
  const content = <NsMeMenuContent me={me} desktop={!mobile}
      onProfile={() => { close(); router.push("/app/profile"); }}
      onEditHome={() => { setOpen(false); setEditing(true); }}
      onSettings={() => { close(); router.push("/app/settings"); }}
      onSignOut={() => { close(); void signOutAndForget("/app"); }} />;
  const overlay = open && (!scenario || fixture) ? mobile
    ? <NsSheet title={t(ME_MENU.title)} hideHeader scope="ns-x-mwg" manageFocus onClose={close}>{content}</NsSheet>
    : <NsMeMenuDesktop anchor={trigger} title={t(ME_MENU.title)} initialLast={initialLast} onClose={close}>{content}</NsMeMenuDesktop>
    : null;
  const finishEditing = () => { setEditing(false); restore(); };
  return {
    title: t(ME_MENU.title), open, me,
    show: (element: HTMLElement, last = false) => { trigger.current = element; element.focus({ preventScroll: true }); setInitialLast(last); setOpen(value => !value); },
    overlay: mobile ? overlay : null,
    desktopOverlay: !mobile ? overlay : null,
    desktopEditor: !mobile && editing ? <NsModal title={t(ME_MENU.editHome)} scope="ns-x-global" foot={null} onClose={finishEditing}><NsMeMenuHomeEditor desktop onClose={finishEditing} /></NsModal> : null,
    fixtureMobile: mobile && open && fixture ? <NsGlobalFixtureBackdrop nodes={fixture.nsMeMenuBackground} /> : null,
    mobilePage: mobile && editing ? { body: <NsMeMenuHomeEditor onClose={finishEditing} />, bar: undefined } : null,
  };
}
