"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";

/** global-overlays .pop/.mi menu, anchored beside the narrow desktop rail. */
export function NsMeMenuDesktop({ anchor, title, initialLast, onClose, children }: {
  anchor: RefObject<HTMLElement | null>; title: string; initialLast: boolean; onClose: () => void; children: ReactNode;
}) {
  const pop = useRef<HTMLDivElement>(null);
  // Keep global menu dismissal independent of the contact filter/editor dependency tree.
  useEffect(() => {
    const outside = (event: MouseEvent) => {
      if (!pop.current?.contains(event.target as Node) && !anchor.current?.contains(event.target as Node)) onClose();
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); };
  }, [anchor, onClose]);
  useLayoutEffect(() => {
    const element = pop.current;
    if (!element) return;
    const place = () => {
      const trigger = anchor.current;
      if (!trigger) return;
      const r = trigger.getBoundingClientRect();
      const parent = (element.offsetParent ?? document.body).getBoundingClientRect();
      const left = Math.min(r.right + 4, window.innerWidth - element.offsetWidth - 4);
      const top = Math.max(4, Math.min(r.bottom - element.offsetHeight, window.innerHeight - element.offsetHeight - 4));
      element.style.left = `${Math.round(left - parent.left)}px`;
      element.style.top = `${Math.round(top - parent.top)}px`;
    };
    place();
    const items = element.querySelectorAll<HTMLElement>('[role="menuitem"]');
    items[initialLast ? items.length - 1 : 0]?.focus({ preventScroll: true });
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [anchor, initialLast]);
  return <div ref={pop} className="pop" role="menu" aria-label={title} onKeyDown={event => {
    if (event.key === "Tab") { event.preventDefault(); onClose(); return; }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (current + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus({ preventScroll: true });
  }}>{children}</div>;
}
