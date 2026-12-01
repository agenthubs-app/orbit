"use client";

import { createElement, Fragment, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname, useSearchParams } from "next/navigation";
import { SHELL_TOAST_EVENT } from "../../orbit-2026/shell/shell-toast-bridge";
import { createToast, pushToast, removeToast, type ToastInput, type ToastState } from "../../orbit-2026/ui/toast-model";
import { nsDesignFixtureOn } from "../ns-routes";
import { useNsPages } from "../ns-pages-context";
import { NsRoot, useNsText } from "../ns-ui";
import { useMobile } from "../overlays/ns-overlay";
import { NsGlobalFixtureBackdrop, type NsDesignNode } from "./NsGlobalFixtureBackdrop";
import { NsGlobalFailureCard, NsGlobalToastStack, NsOfflineStateBar, NsVersionStateBar } from "./NsGlobalStates";
import { GLOBAL_STATE as C } from "./global-state-copy";

type Fixture = typeof import("../../../../../shared/mock/ns-design/global-state");
type Scenario = keyof Fixture["globalStateBoards"];
const SCENARIOS: readonly string[] = ["toast", "offline", "version", "retry", "notFound", "error"];

/** One NsShell mount. Live integration awaits the shared viewport anchoring for stacks. */
export function NsGlobalStateHost({ children, enableToasts = false }: { children: ReactNode; enableToasts?: boolean }) {
  const pages = useNsPages();
  const mobile = useMobile();
  const search = useSearchParams();
  const pathname = usePathname();
  const scenario = search?.get("nsgState") ?? "";
  // Reuse the existing G2 global-fixture gate, including its local enabled-page fallback.
  const fixtureOn = nsDesignFixtureOn("search", { NODE_ENV: process.env.NODE_ENV, ORBIT_REDESIGN_MOCK: process.env.NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE ?? (pages.includes("search") ? "ns-search" : "") });
  const specimen = fixtureOn && pages.includes("search") && SCENARIOS.includes(scenario) ? scenario as Scenario : null;
  const [fixture, setFixture] = useState<Fixture | null>(null);
  const [stack, setStack] = useState<ToastState[]>([]);
  const [frames, setFrames] = useState<{ desktop: Element; mobile: Element } | null>(null);
  useEffect(() => {
    if (!specimen) { setFixture(null); return; }
    let alive = true;
    void import("../../../../../shared/mock/ns-design/global-state").then(value => { if (alive) setFixture(value); });
    return () => { alive = false; };
  }, [specimen]);
  useEffect(() => {
    // .gl-tsts / .mw-tsts are absolute in kit. Do not consume an event and suppress
    // its existing fallback until the shared frame can anchor the stack to the viewport.
    if (specimen || !enableToasts) return;
    const root = Array.from(document.querySelectorAll(".ns-root")).find(element => element.getClientRects().length);
    const desktop = root?.querySelector(".m3.ns-d");
    const mobile = root?.querySelector(".m3.ns-m");
    setFrames(desktop && mobile ? { desktop, mobile } : null);
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<{ input: ToastInput; handled: boolean }>).detail;
      if (!detail?.input?.message || detail.handled) return;
      detail.handled = true;
      setStack(current => pushToast(current, createToast({ ...detail.input, keep: detail.input.keep || Boolean(detail.input.undo) }, 0)));
    };
    window.addEventListener(SHELL_TOAST_EVENT, receive);
    return () => window.removeEventListener(SHELL_TOAST_EVENT, receive);
  }, [specimen, pathname, enableToasts]);
  const dismiss = (id: number) => setStack(current => removeToast(current, id));
  if (specimen && fixture) return <GlobalStateSpecimen key={specimen} scenario={specimen} boards={fixture.globalStateBoards[specimen]} />;
  // Only the visible frame owns countdowns; a hidden copy must not dismiss a hovered toast.
  return <>{children}{frames && stack.length ? createPortal(<NsGlobalToastStack stack={stack} mobile={mobile} dismiss={dismiss} />, mobile ? frames.mobile : frames.desktop) : null}</>;
}

// Replace only explicit specimen slots, leaving the existing generic backdrop renderer unchanged.
function fixtureTree(nodes: NsDesignNode[], foreground: ReactNode): ReactNode {
  const hasSlot = (node: NsDesignNode): boolean => typeof node !== "string" && (node.attrs["data-n3-slot"] !== undefined || node.children.some(hasSlot));
  return nodes.map((node, index) => {
    if (typeof node === "string") return node;
    if (node.attrs["data-n3-slot"] !== undefined) return <Fragment key={index}>{foreground}</Fragment>;
    if (!hasSlot(node) && !node.attrs.style?.includes("--rcol")) return <NsGlobalFixtureBackdrop key={index} nodes={[node]} />;
    const attrs: Record<string, unknown> = { key: index };
    for (const [name, value] of Object.entries(node.attrs)) {
      if (name === "style") {
        attrs.style = Object.fromEntries((value ?? "").split(";").filter(pair => pair.includes(":")).map(pair => { const at = pair.indexOf(":"); return [pair.slice(0, at).trim().replace(/-([a-z])/gu, (_, c: string) => c.toUpperCase()), pair.slice(at + 1).trim()]; })) as CSSProperties;
        // Kit's --rcol:0px attribute selector depends on the authored spelling.
        // React's style setter inserts a space, which would leave a phantom 14px column gap.
        attrs.ref = (element: HTMLElement | null) => { element?.setAttribute("style", value ?? ""); };
      }
      else attrs[name === "class" ? "className" : name] = value;
    }
    return createElement(node.tag, attrs, fixtureTree(node.children, foreground));
  });
}
function GlobalStateSpecimen({ scenario, boards }: { scenario: Scenario; boards: { desktop: NsDesignNode[]; mobile: NsDesignNode[] } }) {
  const t = useNsText();
  const initial = useMemo(() => [
    createToast({ message: t(C.addedTask), action: { label: t(C.open), onSelect: () => window.location.assign("/app/tasks") } }, 0),
    createToast({ message: t(C.deletedConversation), keep: true, undo: () => undefined }, 0),
    createToast({ kind: "error", message: t(C.saveFailed), sub: t(C.failureBody), action: { label: t(C.retry), onSelect: () => undefined } }, 0),
  ], [t]);
  const [hidden, setHidden] = useState<number[]>([]);
  const foreground = (mobile: boolean) => scenario === "toast" ? <NsGlobalToastStack stack={initial.filter(toast => !hidden.includes(toast.id))} mobile={mobile} preview dismiss={id => setHidden(current => [...current, id])} />
    : scenario === "offline" ? <NsOfflineStateBar mobile={mobile} pending={2} />
      : scenario === "version" ? <NsVersionStateBar mobile={mobile} onReload={() => window.location.reload()} />
        : <NsGlobalFailureCard kind={scenario} mobile={mobile} onRetry={() => window.location.reload()} />;
  // The mobile design does not load ns-ext-global. Scope desktop extensions to
  // its existing top-level nodes so their dark toast rule cannot recolor mobile.
  const desktop = boards.desktop.map(node => typeof node === "string" ? node : { ...node, attrs: { ...node.attrs, class: `${node.attrs.class ?? ""} ns-x-global` } });
  return <div data-ns-global-state={scenario}><NsRoot rootClass="ns-x-mwg" desktop={fixtureTree(desktop, foreground(false))} mobile={fixtureTree(boards.mobile, foreground(true))} /></div>;
}
