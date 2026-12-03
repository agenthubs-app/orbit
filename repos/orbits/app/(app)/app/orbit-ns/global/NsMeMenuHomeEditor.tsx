"use client";
import "../kit/ns-ext-global.css";
import { Fragment, Children, cloneElement, isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode, type HTMLAttributes } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { HomeLayoutContract, HomeWidgetKey, HomeWidgetSlot } from "../../../../../shared/contract/home-layout";
import { completeHomeWidgetSlots } from "../../../../../shared/api-schema/home-layout";
import { homeCopy } from "../../orbit-2026/home/home-copy";
import { moveHomeWidget } from "../../orbit-2026/home/home-model";
import { useCardDrag } from "../../orbit-2026/home/use-card-drag";
import { useHomeLayout } from "../../orbit-2026/home/use-home-layout";
import { showShellToast } from "../../orbit-2026/shell/shell-toast-bridge";
import { nsToastSink, pushNsToast, dismissNsToast } from "./global-toast-bridge";
import { NsShell } from "../NsShell";
import { I, useNsText } from "../ns-ui";
import { nsDesignFixtureOn } from "../ns-routes";
import { useNsPages } from "../ns-pages-context";
import { NsDrawer, go, useMobile } from "../overlays/ns-overlay";
import { NsGlobalFixtureBackdrop } from "./NsGlobalFixtureBackdrop";
import { NsGlobalFailureCard } from "./NsGlobalStates";
import { HOME_EDITOR as C, NS_HOME_WIDGETS } from "./home-editor-copy";

import { HomeWidget, useHomeWidgetActions } from "../home/HomeWidgets";
import { isHomeOptional, type HomeOptionalKey, type HomeWidgetState } from "../home/home-widgets-model";
import { NsBone } from "../ns-loading";
import { NS_EDIT_HOME_EVENT } from "./home-edit-event";
type Fixture = typeof import("../../../../../shared/mock/ns-design/global-home-editor")["homeEditorFixture"];
type Widget = typeof NS_HOME_WIDGETS[number]["key"];
type ElementProps = HTMLAttributes<HTMLElement> & { className?: string; children?: ReactNode; "data-ns-card"?: string; "data-ns-home-key"?: Widget };
const CARD_KEYS: Record<string, Widget> = { "home-events": "pastEvents", "home-todo": "today", "home-add": "growNetwork", "home-me": "intro", "home-iorbit": "askOrbit" };
const initialSlots = (): HomeWidgetSlot[] => completeHomeWidgetSlots(NS_HOME_WIDGETS.map((item, i) => ({ key: item.key, size: "m", hidden: i > 4 })), "web");
const known = (key: HomeWidgetKey): key is Widget => NS_HOME_WIDGETS.some(item => item.key === key);
const flatten = (nodes: ReactNode): ReactElement<ElementProps>[] => Children.toArray(nodes).flatMap(node => isValidElement<ElementProps>(node) ? typeof node.type === "symbol" ? flatten(node.props.children) : [node] : []);
function findCards(nodes: ReactNode, result = new Map<Widget, ReactElement<ElementProps>>()) {
  for (const node of flatten(nodes)) {
    const key = CARD_KEYS[node.props["data-ns-card"] ?? ""];
    if (key) result.set(key, node); else if (node.props.children) findCards(node.props.children, result);
  }
  return result;
}
function visibleTree(nodes: ReactNode, slots: readonly HomeWidgetSlot[]): ReactNode {
  return Children.map(nodes, node => {
    if (!isValidElement<ElementProps>(node)) return node;
    const key = node.props["data-ns-home-key"] ?? CARD_KEYS[node.props["data-ns-card"] ?? ""];
    if (key && slots.find(slot => slot.key === key)?.hidden) return null;
    return node.props.children ? cloneElement(node, {}, visibleTree(node.props.children, slots)) : node;
  });
}

/** Home owns its draft/revision, so background reads cannot replace an edit in progress. */
export function NsHomeWorkspace({ main, mobile: mobileContent, visualFixture = false }: { main: ReactNode; mobile: ReactNode; visualFixture?: boolean }) {
  const resource = useHomeLayout();
  const widgetActions = useHomeWidgetActions();
  const mobile = useMobile();
  const pages = useNsPages();
  const search = useSearchParams();
  const router = useRouter();
  const t = useNsText();
  const fixtureOn = nsDesignFixtureOn("search", { NODE_ENV: process.env.NODE_ENV, ORBIT_REDESIGN_MOCK: process.env.NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE ?? (pages.includes("search") ? "ns-search" : "") }) && search?.get("nsgHome") === "1";
  const widgetVariant = fixtureOn ? search?.get("nsgWidgets") : null;
  const [widgetFixtures, setWidgetFixtures] = useState<Partial<Record<HomeOptionalKey, HomeWidgetState>>>({});
  const [widgetLoadingBase, setWidgetLoadingBase] = useState<ReturnType<typeof import("../../../../../shared/mock/ns-design/home-widgets")["homeWidgetsDesktopLoadingFixture"]> | null>(null);
  useEffect(() => {
    if (!widgetVariant) { setWidgetFixtures({}); setWidgetLoadingBase(null); return; }
    let alive = true;
    void import("../../../../../shared/mock/ns-design/home-widgets").then(m => { if (alive) {
      setWidgetFixtures(m.homeWidgetsFixture(widgetVariant));
      setWidgetLoadingBase(widgetVariant === "loading" ? m.homeWidgetsDesktopLoadingFixture() : null);
    } });
    return () => { alive = false; };
  }, [widgetVariant]);
  const widgetSlots = () => initialSlots().map(slot => isHomeOptional(slot.key) && (widgetVariant === "pair" ? ["pending", "week"].includes(slot.key) : widgetVariant === "notes" ? ["memo", "nextAction"].includes(slot.key) : true) ? { ...slot, hidden: false } : slot);
  const [fixtureDate, setFixtureDate] = useState<import("../ns-text").NsText | null>(null);
  const [fixture, setFixture] = useState<Fixture | null>(null);
  const [draft, setDraft] = useState<HomeWidgetSlot[] | null>(null);
  const base = useRef<HomeLayoutContract | null>(null);
  const [library, setLibrary] = useState(false);
  const [error, setError] = useState(false);
  const removalToasts = useRef<number[]>([]);
  const clearRemovalToasts = () => { for (const id of removalToasts.current) dismissNsToast(id); removalToasts.current = []; };
  useEffect(() => () => clearRemovalToasts(), []);
  const [requested, setRequested] = useState(search?.get("edit") === "1");
  useEffect(() => {
    if (!fixtureOn) { setFixture(null); return; }
    let alive = true;
    void import("../../../../../shared/mock/ns-design/global-home-editor").then(value => { if (alive) { setFixture(value.homeEditorFixture); setFixtureDate(value.homeEditorWidgetDate); } });
    return () => { alive = false; };
  }, [fixtureOn]);
  const enter = () => {
    setRequested(true);
    if (resource.state === "loading" || resource.state === "error") return;
    base.current = resource.layout;
    const next = fixtureOn ? widgetVariant ? widgetSlots() : initialSlots() : [...resource.layout.web];
    const phoneDefault: readonly HomeWidgetKey[] = ["today", "pastEvents", "askOrbit", "intro", "growNetwork"];
    setDraft(mobile && !resource.layout.webCustomizedAt
      ? [...phoneDefault.flatMap(key => next.filter(slot => slot.key === key)), ...next.filter(slot => !phoneDefault.includes(slot.key))]
      : next);
  };
  useEffect(() => {
    const receive = (event: Event) => { (event as CustomEvent<{ handled: boolean }>).detail.handled = true; enter(); };
    window.addEventListener(NS_EDIT_HOME_EVENT, receive);
    return () => window.removeEventListener(NS_EDIT_HOME_EVENT, receive);
  });
  useEffect(() => { if (requested && !draft && (resource.state === "ready" || resource.state === "fallback")) enter(); }, [requested, resource.state]);
  const editing = requested;
  const slots = draft ?? (widgetVariant ? widgetSlots() : visualFixture ? initialSlots() : resource.layout.web);
  const visible = slots.filter(slot => !slot.hidden && known(slot.key));
  const reorder = (key: HomeWidgetKey, to: number) => setDraft(current => {
    if (!current) return current;
    const shown = current.filter(slot => !slot.hidden && known(slot.key));
    return [...moveHomeWidget(shown, key, to), ...current.filter(slot => slot.hidden || !known(slot.key))];
  });
  const drag = useCardDrag({ enabled: editing && !resource.saving, order: visible.map(slot => slot.key), onMove: reorder });
  const dismiss = () => { clearRemovalToasts(); setDraft(null); setRequested(false); setLibrary(false); setError(false); if (search?.has("edit")) router.replace("/app/home", { scroll: false }); };
  const finish = async () => {
    if (fixtureOn) { dismiss(); return; }
    if (!draft || resource.saving) return;
    const result = await resource.save({ web: draft }, base.current?.revision);
    if (result.kind === "saved") dismiss();
    else { setError(true); if (result.kind === "conflict" && result.layout) { clearRemovalToasts(); base.current = result.layout; setDraft([...result.layout.web]); } }
  };
  const remove = (key: HomeWidgetKey) => {
    if (!draft || resource.saving) return;
    const before = draft;
    setDraft(draft.map(slot => slot.key === key ? { ...slot, hidden: true } : slot));
    const input = { message: t(C.remove), undo: () => setDraft(before) };
    if (nsToastSink()) removalToasts.current.push(pushNsToast(input, 0));
    else showShellToast(input);
  };
  const add = (key: HomeWidgetKey) => setDraft(current => current && [...current.filter(slot => slot.key !== key), { key, size: "m", hidden: false }]);
  const title = (key: Widget) => t(C[key]);
  const item = (key: Widget) => NS_HOME_WIDGETS.find(item => item.key === key)!;
  const thumb = (key: Widget, small = false) => small ? <span className="mwg-wth"><I n={item(key).icon} /><u /><u /><u /></span> : <i className={`gl3-th${key === "pastEvents" ? " cv" : ""}`}><I n={item(key).icon} /><u /><u /><u /></i>;
  const grip = (key: Widget, index: number) => <svg className={mobile ? "i" : "i gl-grip"} viewBox="0 0 24 24" role="button" tabIndex={resource.saving ? -1 : 0} aria-label={`${title(key)} · ${t(homeCopy.moveUp)} / ${t(homeCopy.moveDown)}`} onKeyDown={event => { if (resource.saving || !["ArrowUp", "ArrowDown"].includes(event.key)) return; event.preventDefault(); reorder(key, index + (event.key === "ArrowUp" ? -1 : 1)); }}><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3" /></svg>;
  const close = (key: Widget) => <span className="ib3 xs" data-no-drag title={t(C.remove)} aria-label={`${title(key)} · ${t(C.remove)}`} {...go(() => remove(key), resource.saving)}><I n="x" /></span>;
  const slot = (target = false) => <div className={mobile ? `mw-slot${target ? " tgt" : ""}` : `drop gl-slot${target ? " gl-tgt" : ""}`} {...go(() => setLibrary(true), resource.saving)}>{mobile ? null : <I n="plus" />}<b>{t(target ? C.move : C.slot)}</b>{target ? null : <span>{t(C.slotHint)}</span>}</div>;
  const original = findCards(main);
  const baseFixture = widgetVariant === "loading" && !editing ? widgetLoadingBase : fixture;
  const optional = (key: HomeOptionalKey, small: boolean, header?: ReactNode, containerProps?: HTMLAttributes<HTMLDivElement>) => <HomeWidget key={key} widget={key} mobile={small} header={header} actions={widgetActions.actions} fixture={widgetVariant ? widgetFixtures[key] ?? { kind: "loading" } : undefined} containerProps={containerProps} />;
  if (widgetVariant && baseFixture) for (const key of ["pastEvents", "today", "growNetwork", "intro", "askOrbit"] as Widget[]) {
    const more = key === "pastEvents" || key === "today" ? <a>{t({ ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" }, { n: key === "pastEvents" ? 4 : 3 })}<I n="right" /></a> : key === "intro" ? <span className="btn3 xs"><I n="pen" />{t(C.edit)}</span> : null;
    original.set(key, <div className={`card hov${key === "intro" ? " lift" : ""}`}><div className="ch"><b>{title(key)}</b><span className="sp" />{more}</div><NsGlobalFixtureBackdrop nodes={baseFixture.desktopBodies[key]!} /></div>);
  }
  const previewDrag = fixtureOn && !widgetVariant && !library;
  const card = (key: Widget, index: number) => {
    if (isHomeOptional(key)) return optional(key, false, <div className="ch">{grip(key, index)}<b>{title(key)}</b><span className="sp" />{close(key)}</div>, { "data-ns-home-widget": key, ...(!mobile ? drag.bind(key) : {}) } as HTMLAttributes<HTMLDivElement>);
    const source = original.get(key);
    const body = fixture?.desktopBodies[key] ? <NsGlobalFixtureBackdrop nodes={fixture.desktopBodies[key]!} /> : source ? flatten(source.props.children).filter(node => node.props.className !== "ch") : null;
    if (!body) return null;
    return <div key={key} data-ns-home-widget={key} className={`card gl-ed${drag.dragging === key || (previewDrag && key === "askOrbit") ? " gl-drag" : ""}`} {...(!mobile ? drag.bind(key) : {})}><div className="ch">{grip(key, index)}<b>{title(key)}</b><span className="sp" />{close(key)}</div>{body}</div>;
  };
  const canAdd = (key: Widget) => isHomeOptional(key) || fixtureOn || original.has(key);
  const catalog = (small: boolean) => {
    const row = (key: Widget, added: boolean) => small ? <div className="mw-row" key={key}>{key === "pastEvents" && fixture ? <span className="mwg-wth cv" style={{ backgroundImage: `url('https://images.pexels.com/photos/19020778/pexels-photo-19020778.jpeg?auto=compress&cs=tinysrgb&w=800')` }} /> : thumb(key, true)}<div className="m"><b>{title(key)}</b>{"description" in item(key) ? <div className="s"><span>{t(C[(item(key) as {description: "descPending"}).description])}</span></div> : null}</div>{added ? <span className="r"><span className="mw-st acc">{t(C.added)}</span></span> : <span className="btn3 xs" {...go(() => add(key), resource.saving || !canAdd(key))}>{t(C.addOne)}</span>}</div>
      : <div className="ocard gl-w" key={key}>{thumb(key)}<div><b>{title(key)}</b>{"description" in item(key) ? <span>{t(C[(item(key) as {description: "descPending"}).description])}</span> : null}</div>{added ? <span className="gl-done"><I n="check" />{t(C.added)}</span> : <span className="btn3 xs" {...go(() => add(key), resource.saving || !canAdd(key))}>{t(C.addOne)}</span>}</div>;
    const added = NS_HOME_WIDGETS.filter(widget => visible.some(slot => slot.key === widget.key));
    const available = NS_HOME_WIDGETS.filter(widget => !visible.some(slot => slot.key === widget.key));
    return small ? <><div className="card mw-list"><div className="ch"><b>{t(C.available)}</b></div>{available.map(widget => row(widget.key, false))}</div><div className="card mw-list"><div className="ch"><b>{t(C.onHome)}</b></div>{added.map(widget => row(widget.key, true))}</div><div className="mw-note"><I n="refresh" /><span>{t(C.restore)}</span></div></>
      : <><div className="sect">{t(C.available)}</div>{available.map(widget => row(widget.key, false))}<div className="sect">{t(C.onHome)}</div>{added.map(widget => row(widget.key, true))}</>;
  };
  const mainParts = flatten(main);
  const oldTop = mainParts.find(node => node.props.className === "top");
  const greeting = fixture?.greeting ?? flatten(oldTop?.props.children)[0]?.props.children;
  const toolbar = <div className="top"><h2>{greeting}</h2><span className="sub">{t(C.editing)}</span><span className="sp" /><span className="btn3" {...go(() => setLibrary(true), resource.saving)}><I n="plus" />{t(C.add)}</span><span className="btn3 p" {...go(() => void finish(), resource.saving)}>{t(homeCopy.done)}</span></div>;
  const cards = visible.filter(slot => isHomeOptional(slot.key) || original.has(slot.key as Widget) || fixture?.desktopBodies[slot.key]);
  const left = cards.slice(0, 3), right = cards.slice(3);
  const desktopEdit = <>{toolbar}{fixture ? <NsGlobalFixtureBackdrop nodes={fixture.desktopKpis} /> : mainParts.find(node => node.props["data-ns-card"] === "home-kpis")}<div className="grid"><div className="col">{left[0] ? card(left[0].key as Widget, 0) : null}<div className="split">{left.slice(1).map((slot, index) => card(slot.key as Widget, index + 1))}</div>{slot()}</div><div className="col">{right.map((entry, index) => <Fragment key={entry.key}>{previewDrag && entry.key === "askOrbit" ? slot(true) : null}{card(entry.key as Widget, index + 3)}</Fragment>)}</div></div></>;
  const mobileOrder: Widget[] = fixture ? ["today", "pastEvents", "askOrbit", "intro", "growNetwork", ...visible.map(slot => slot.key).filter((key): key is Widget => known(key) && !["today", "pastEvents", "askOrbit", "intro", "growNetwork"].includes(key))] : visible.map(slot => slot.key as Widget);
  const mobileEdit = <>{widgetVariant !== "edit" ? <>{library ? <div className="mw-nav"><span className="bk" {...go(() => setLibrary(false))}><I n="left" />{t(C.edit)}</span></div> : null}<div className="mw-top"><h2>{t(library ? C.add : C.edit)}</h2></div><div className="mw-sub">{t(library ? C.tapHint : C.hint)}</div></> : null}{library ? catalog(true) : <>{widgetVariant !== "edit" ? <><div className="mw-line"><span className="btn3" {...go(() => setLibrary(true), resource.saving)}><I n="plus" />{t(C.add)}</span><span className="sp" /><span className="btn3 p" {...go(() => void finish(), resource.saving)}>{t(homeCopy.done)}</span></div>{fixture ? <NsGlobalFixtureBackdrop nodes={fixture.mobileKpis} /> : <div className="mw-mini q2">{flatten(mobileContent).find(node => node.props.className === "mw-mini q2")?.props.children && flatten(flatten(mobileContent).find(node => node.props.className === "mw-mini q2")!.props.children).map((node, i) => <div key={i}>{flatten(node.props.children).slice(0, 2)}</div>)}</div>}</> : null}{mobileOrder.filter(key => visible.some(slot => slot.key === key) && (!widgetVariant || widgetVariant !== "edit" || key === "growNetwork" || isHomeOptional(key))).map((key, index) => <Fragment key={key}>{previewDrag && key === "pastEvents" ? slot(true) : null}<div className={`mwg-ed${drag.dragging === key || (previewDrag && key === "pastEvents") ? " drag" : ""}`} data-ns-home-widget={key} {...(mobile ? drag.bind(key) : {})}><div className="h">{grip(key, index)}<b>{title(key)}</b>{close(key)}</div><div className="pv">{isHomeOptional(key) ? <><I n={item(key).icon} /><NsBone w={key === "week" ? "60%" : key === "memo" ? "65%" : "70%"}  h={12} />{key === "week" ? <NsBone w="20%"  h={12} /> : null}</> : fixture?.mobilePreviews[key] ? <NsGlobalFixtureBackdrop nodes={fixture.mobilePreviews[key]!} /> : thumb(key, true)}</div></div></Fragment>)}{slot()}</>}</>;
  const failure = (small: boolean) => <NsGlobalFailureCard kind="retry" mobile={small} title={homeCopy.unavailable} onRetry={() => void resource.reload()} />;
  const alert = error ? <div className="prog" role="alert"><span>{t(homeCopy.unavailable)}</span><span className="btn3 xs" {...go(() => void finish(), resource.saving)}>{t(homeCopy.retry)}</span></div> : null;
  const baseCards = slots.filter(slot => !slot.hidden && known(slot.key) && !isHomeOptional(slot.key) && original.has(slot.key as Widget)).map(slot => original.get(slot.key as Widget)!);
  const optionalCards = slots.filter(slot => !slot.hidden && isHomeOptional(slot.key)).map(slot => optional(slot.key as HomeOptionalKey, false));
  const savedGrid = (resource.layout.webCustomizedAt && !visualFixture || visible.some(slot => isHomeOptional(slot.key)) || widgetVariant) ? <div className="grid"><div className="col">{baseCards[0]}<div className="split">{baseCards.slice(1,3)}</div></div><div className="col">{baseCards.slice(3)}{optionalCards}</div></div> : null;
  const normalMain = widgetVariant && fixture && baseFixture ? <><div className="top"><h2>{fixture.greeting}</h2><span className="sub">{fixtureDate ? t(fixtureDate) : null}</span><span className="sp" /><span className="btn3" {...go(enter)}><I n="grid" />{t({ ja: "編集", zh: "编辑", en: "Edit" })}</span></div><NsGlobalFixtureBackdrop nodes={baseFixture.desktopKpis} />{savedGrid}</> : Children.map(main, node => isValidElement<ElementProps>(node) && typeof node.type === "symbol" ? cloneElement(node, {}, Children.map(node.props.children, child => isValidElement<ElementProps>(child) && child.props.className === "top" ? cloneElement(child, {}, Children.map(child.props.children, button => isValidElement<ElementProps>(button) && button.props.className === "btn3" ? cloneElement(button, go(enter)) : button)) : isValidElement<ElementProps>(child) && child.props.className === "grid" && savedGrid ? savedGrid : child)) : node);
  const mobileParts = flatten(mobileContent);
  const normalMobile = widgetVariant ? <>{mobileParts.filter(node => node.props["data-ns-home-key"] === "growNetwork")}{slots.filter(slot => !slot.hidden && isHomeOptional(slot.key)).map(slot => optional(slot.key as HomeOptionalKey, true))}</> : resource.layout.webCustomizedAt && !visualFixture
    ? <>{mobileParts.filter(node => !node.props["data-ns-home-key"])}{slots.filter(slot => !slot.hidden && !isHomeOptional(slot.key)).flatMap(slot => mobileParts.filter(node => node.props["data-ns-home-key"] === slot.key))}{slots.filter(slot => !slot.hidden && isHomeOptional(slot.key)).map(slot => optional(slot.key as HomeOptionalKey, true))}</>
    : <>{mobileContent}{slots.filter(slot => !slot.hidden && isHomeOptional(slot.key)).map(slot => optional(slot.key as HomeOptionalKey, true))}</>;
  return <NsShell active="home" layers={widgetActions.layers} rootClass={editing || widgetVariant ? "ns-x-global ns-x-mwg" : "ns-x-global"} mobileTop={!library && !widgetVariant} mobileBare={editing && library} main={editing ? <>{resource.state === "error" && !fixture ? failure(false) : desktopEdit}{alert}{library ? <NsDrawer title={t(C.add)} sub={t(C.addHint)} scope="ns-x-global" foot={<><span className="nt">{t(C.restore)}</span><span className="sp" /><span className="btn3" {...go(() => setLibrary(false))}>{t(homeCopy.close)}</span></>} onClose={() => setLibrary(false)}>{catalog(false)}</NsDrawer> : null}</> : visibleTree(normalMain, slots)} mobile={editing ? <>{resource.state === "error" && !fixture ? failure(true) : mobileEdit}{alert}</> : visibleTree(normalMobile, slots)} />;
}
