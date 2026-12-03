"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useMemo, useRef, useState, type ReactNode, type HTMLAttributes } from "react";
import { z } from "zod";
import type { TodoPageContract } from "../../../../../shared/contract/todo-page";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useHomeResource } from "../../orbit-2026/home/use-home-resource";
import { createTodoDecisionClient } from "../../orbit-2026/todo/todo-decision-client";
import { draftMailto } from "../../orbit-2026/todo/TodoDraftDrawer";
import { createTasksClient } from "../../tasks/tasks-client";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { NsBone } from "../ns-loading";
import { NsCountSkeleton } from "../ns-count-skeleton";
import { Av } from "../ns-avatar";
import { go, type NsLayers } from "../overlays/ns-overlay";
import { HOME_EDITOR } from "../global/home-editor-copy";
import { showShellToast } from "../../orbit-2026/shell/shell-toast-bridge";
import { pushNsToast, nsToastSink } from "../global/global-toast-bridge";
import { draftLayers } from "../tasks/overlays/todo-overlays";
import type { NsDraftVM } from "../tasks/overlays/overlays-vm";
import type { NsNextMove } from "../tasks/tasks-vm";
import { useHomeFallback, useHomeNext, useHomeNotes, useHomePending, useHomeWeek } from "./home-widgets-live";
import { W, type HomeOptionalKey, type HomeWidgetState, type HomeWidgetValue } from "./home-widgets-model";

export interface HomeWidgetActions {
  decide: (page: TodoPageContract, key: string, action: "accept" | "dismiss") => Promise<void>;
  draft: (move: NsNextMove) => void;
  complete: (move: NsNextMove) => Promise<void>;
}
export function useHomeWidgetActions(): { actions: HomeWidgetActions; layers: NsLayers } {
  const t = useNsText();
  const [draft, setDraft] = useState<NsDraftVM | null>(null);
  const saved = useRef(new Map<string, NsDraftVM>());
  const decisionClient = useMemo(() => createTodoDecisionClient(), []);
  const taskClient = useMemo(() => createTasksClient(), []);
  const toast = (text: NsMsg) => { const input = { message: t(text) }; if (nsToastSink()) pushNsToast(input, 0); else showShellToast(input); };
  const actions: HomeWidgetActions = {
    decide: async (page, key, action) => { const item = page.decisions.items.find(item => item.key === key); if (!item) throw Error("Missing decision"); await decisionClient.decide(item, action); },
    draft: move => setDraft(saved.current.get(move.key) ?? { moveKey: move.key, contact: null, tag: null, to: "", subject: t(move.title), body: "", ai: false, basic: false }),
    complete: async move => { if (!move.taskId) return; await taskClient.setCompleted(move.taskId, true); toast(W.done); },
  };
  const mailto = draft ? draftMailto(draft) : null;
  const layers = draft ? draftLayers(draft, { onChange: setDraft, onClose: () => setDraft(null), designFocus: false,
    onSave: () => { saved.current.set(draft.moveKey, draft); toast(W.draftSaved); },
    onCopy: () => { if (draft.body.trim()) void navigator.clipboard.writeText(draft.body).then(() => toast(W.copied), () => toast(W.writeFailed)); },
    onOpenMail: () => { if (mailto) window.location.href = mailto; }, canMail: Boolean(mailto),
  }, t) : {};
  return { actions, layers };
}
export interface HomeWidgetProps { widget: HomeOptionalKey; mobile: boolean; header?: ReactNode; actions: HomeWidgetActions; fixture?: HomeWidgetState; containerProps?: HTMLAttributes<HTMLDivElement>; }
export function HomeWidget(props: HomeWidgetProps) {
  if (props.fixture) return <HomeWidgetCard {...props} actions={{ draft() {}, async decide() {}, async complete() {} }} state={props.fixture} retry={() => undefined} />;
  switch (props.widget) {
    case "pending": return <Pending {...props} />;
    case "week": return <Week {...props} />;
    case "memo": return <Notes {...props} />;
    case "nextAction": return <Next {...props} />;
  }
}
function Pending(props: HomeWidgetProps) { const r = useHomePending(); return <HomeWidgetCard {...props} {...r} />; }
function Week(props: HomeWidgetProps) { const { language } = useOrbitLanguage(); const r = useHomeWeek(language); return <HomeWidgetCard {...props} {...r} />; }
function Notes(props: HomeWidgetProps) { const r = useHomeNotes(); return <HomeWidgetCard {...props} {...r} />; }
function Next(props: HomeWidgetProps) {
  const r = useHomeNext();
  if (r.state) return <HomeWidgetCard {...props} state={r.state} retry={r.read.retry} />;
  if (r.read.kind !== "ready") return <HomeWidgetCard {...props} state={{ kind: r.read.kind }} retry={r.read.retry} />;
  return <Fallback {...props} />;
}
function Fallback(props: HomeWidgetProps) { const r = useHomeFallback(); return <HomeWidgetCard {...props} {...r} />; }
const contactNameSchema = z.object({ contact: z.object({ displayName: z.string() }) });
const eventNameSchema = z.object({ event: z.object({ title: z.string() }) });
const relatedNameSchema = z.union([contactNameSchema, eventNameSchema]);
function RelatedName({ id, eventId }: { id?: string; eventId?: string }) {
  const t = useNsText();
  const r = useHomeResource(id ? `/api/contacts/${encodeURIComponent(id)}` : `/api/events/${encodeURIComponent(eventId!)}`, relatedNameSchema);
  if (r.kind !== "ready") return r.kind === "loading" ? <NsBone w="4em" h="1lh" /> : <span {...go(r.retry)}>{t(W.retry)}</span>;
  return "contact" in r.data ? r.data.contact.displayName : r.data.event.title;
}
const HREF: Record<HomeOptionalKey, string> = { pending: "/app/tasks?tab=todo", week: "/app/tasks?tab=calendar&mode=week", memo: "/app/tasks?tab=memo", nextAction: "/app/tasks?tab=todo" };
const EMPTY = { pending: W.pendingEmpty, week: W.weekEmpty, memo: W.memoEmpty };
const ICON = { pending: "check", week: "calendar", memo: "note", nextAction: "flag" };
export function HomeWidgetCard({ widget, mobile, header, state, retry, actions, page = null, containerProps }: HomeWidgetProps & { state: HomeWidgetState; retry: () => void; page?: TodoPageContract | null }) {
  const t = useNsText();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [writeFailed, setWriteFailed] = useState(false);
  const [at, setAt] = useState(0);
  const value = state.kind === "ready" ? state.value : null;
  const empty = value && widget !== "nextAction" && value.items.length === 0;
  const total = value?.total ?? 0;
  const counted = value && total > 0 && !empty;
  const more = counted ? <Link prefetch href={HREF[widget]}>{t(mobile ? W.allMobile : W.all, { n: total })}<I n="right" /></Link> : null;
  const heading = header ?? <div className={mobile && widget === "pending" && !empty ? "mw-sec" : "ch"}><b>{t(HOME_EDITOR[widget])}</b>{(widget === "pending" || widget === "week" || mobile && widget === "memo") ? <span className={mobile && widget === "pending" ? undefined : "cnt3"} style={{ visibility: state.kind !== "loading" && !counted ? "hidden" : undefined }}><NsCountSkeleton loading={state.kind === "loading"} sample={mobile && widget === "pending" ? t(W.count, { n: "00" }) : "00"}>{mobile && widget === "pending" ? t(W.count, { n: total }) : total}</NsCountSkeleton></span> : null}<span className="sp" />{more}</div>;
  const perform = async (operation: () => Promise<void>) => { if (busy) return; setBusy(true); setWriteFailed(false); try { await operation(); retry(); } catch { setWriteFailed(true); } finally { setBusy(false); } };
  const btn = (label: NsMsg, action: () => void, cls = "btn3") => <span className={cls} {...go(action, busy)}>{t(label)}</span>;
  const fail = <div className="none" role="alert"><span>{t(state.kind === "error" ? W.failed : W.writeFailed)}</span>{btn(W.retry, retry, "btn3 xs")}</div>;
  const body = state.kind === "loading" ? <WidgetSkeleton widget={widget} mobile={mobile} /> : state.kind === "error" ? fail : empty ? <div className="none"><I n={ICON[widget]} />{t(mobile ? W.emptyMobile : EMPTY[widget as keyof typeof EMPTY])}</div> : value ? content(value) : null;
  function content(v: HomeWidgetValue): ReactNode {
    if (v.key === "pending") return v.items.map(row => {
      const primary = () => { if (row.yes?.href) router.push(row.yes.href); else if (row.yes?.action && page) void perform(() => actions.decide(page, row.key, row.yes!.action as "accept")); };
      return mobile ? <div className="mw-row" key={row.key}><span className="mw-ic acc"><I n={row.mobileIcon} /></span><div className="m"><b>{row.title}</b><div className="s"><span>{t(row.src)}{row.sub ? ` · ${row.sub}` : ""}</span></div></div>{row.yes ? <span className="r">{btn(row.yes.label, primary, "btn3 xs")}</span> : null}</div>
        : <div className="dec" key={row.key}><span className="src"><I n={row.icon} />{t(row.src)}</span><b>{row.title}</b>{row.sub ? <p>{row.sub}</p> : null}{row.yes || row.no ? <div className="acts">{row.yes ? btn(row.yes.label, primary, "btn3 p") : null}{row.no ? btn(row.no.label, () => { if (page) void perform(() => actions.decide(page, row.key, row.no!.action as "dismiss")); }) : null}</div> : null}</div>;
    });
    if (v.key === "week") return v.items.map(row => mobile ? <Link prefetch href={row.href} className="mw-row" key={row.key}><span className="mw-ic"><I n={row.icon} /></span><div className="m"><b>{row.title}</b><div className="s"><span>{t(row.sub)}</span></div></div><span className="r"><b>{t(row.date)}</b><span>{t(row.time)}</span></span></Link>
      : <Link prefetch href={row.href} className="crow cmp" key={row.key}><div className="nm"><div style={{ minWidth: 0 }}><b>{row.title}</b><div className="sub2"><span className="mm">{t(row.sub)}</span></div></div></div><div className="tc mcell"><span className="ld"><span className="lic"><I n={row.icon} /></span></span><span className="tx"><span className="l1">{t(row.date)}</span><em>{t(row.time)}</em></span></div></Link>);
    if (v.key === "memo") return v.items.map(row => {
      const relation = row.relation;
      const name = relation.name ? t(relation.name) : <RelatedName id={relation.id} eventId={relation.eventId} />;
      return mobile ? <Link prefetch href={row.href} className="mw-row" key={row.key}><span className="mw-ic"><I n={relation.icon} /></span><div className="m"><b>{row.title}</b><div className="s">{row.plan ? <span className="ptag goal">{t(W.plan)}</span> : null}<span>{row.body}</span></div></div><span className="r one"><span>{row.date}</span></span></Link>
        : <Link prefetch href={row.href} className="crow cmp" key={row.key}><div className="nm"><div style={{ minWidth: 0 }}><b>{row.title}</b><div className="sub2">{row.plan ? <span className="ptag goal">{t(W.plan)}</span> : null}<span className="mm">{row.body}</span></div></div></div><div className="tc mcell"><span className="ld">{relation.icon === "users" && relation.name && typeof relation.name === "string" ? <Av cls="avM" t={relation.name.charAt(0)} seed={relation.id} /> : <span className="lic"><I n={relation.icon} /></span>}</span><span className="tx"><span className="l1">{name}</span><em>{row.date}</em></span></div></Link>;
    });
    const move = v.items[at % v.items.length];
    if (!move) return null;
    const primary = () => move.primary.kind === "link" ? router.push(move.primary.href) : actions.draft(move);
    const later = () => setAt(n => n + 1);
    const mainButton = <span className={mobile ? "btn3 xs p" : "btnP"} {...go(primary, busy)}><I n={move.primary.kind === "link" ? move.primary.icon : "pen"} />{t(move.primary.kind === "link" ? move.primary.label : W.openDraft)}</span>;
    const laterButton = btn(W.later, later, mobile ? "btn3 xs" : "btnS");
    const doneButton = move.taskId ? <span className={mobile ? "btn3 xs" : "btnS"} {...go(() => void perform(() => actions.complete(move)), busy)}><I n="check" />{t(W.done)}</span> : null;
    return mobile ? <><h4>{t(move.title)}</h4>{move.reason ? move.fallback ? <div className="np"><I n={move.reasonIcon} /><span>{t(move.reason)}</span></div> : <p className="mw-p s">{t(move.reason)}</p> : null}<div className="ft"><span className="sp" />{laterButton}{doneButton}{mainButton}</div></>
      : <><div className="tt">{t(move.title)}</div>{move.reason ? <div className="rsn"><I n={move.reasonIcon} />{t(move.reason)}</div> : null}<div className="acts">{mainButton}{laterButton}{doneButton}</div></>;
  }
  const cls = header ? mobile ? "mwg-ed" : `card gl-ed${widget === "nextAction" ? " nm2" : ""}` : mobile ? empty ? "card mw-line" : widget === "nextAction" ? "card mw-nudge" : "card mw-list" : `card hov${widget === "nextAction" ? " nm2" : ""}`;
  const inner = widget === "pending" && mobile && !header && !empty ? <>{heading}<div className="card mw-list mw-dec">{body}{writeFailed ? fail : null}</div></> : <div className={cls} data-ns-widget={widget} data-ns-widget-state={state.kind} {...containerProps}>{heading}{widget === "week" || widget === "memo" ? <div className={mobile ? undefined : "lbody"}>{body}</div> : body}{writeFailed ? fail : null}</div>;
  // Mobile empty cards place the title and empty message on one line.
  if (mobile && empty && !header) return <div className="card mw-line" data-ns-widget={widget}><b>{t(HOME_EDITOR[widget])}</b><span className="sp" />{body}</div>;
  return <Fragment>{inner}</Fragment>;
}
/** Keep the real row structure: maximum 2 decisions / 4 events / 3 notes / 1 move. */
function WidgetSkeleton({ widget, mobile }: { widget: HomeOptionalKey; mobile: boolean }) {
  if (widget === "nextAction") return mobile ? <><h4><NsBone w="90%" h={18} /><br /><NsBone w="60%" h={18} /></h4><p className="mw-p s"><NsBone w="90%" h={12} /></p><div className="ft"><span className="sp" /><span className="btn3 xs"><NsBone w={40} h={12} /></span><span className="btn3 xs"><NsBone w={32} h={12} /></span><span className="btn3 xs p"><NsBone w={96} h={12} /></span></div></>
    : <><div className="tt"><NsBone w="90%" h={14} /></div><div className="rsn"><I n="msg" /><span><NsBone w="14em" h={12} /><br /><NsBone w="8em" h={12} /></span></div><div className="acts"><span className="btnP"><NsBone w={112} h={12} /></span><span className="btnS"><NsBone w={40} h={12} /></span><span className="btnS"><NsBone w={32} h={12} /></span></div></>;
  const n = widget === "pending" ? 2 : widget === "week" ? 4 : 3;
  return Array.from({ length: n }, (_, i) => mobile ? <div className="mw-row" key={i}><span className={`mw-ic${widget === "pending" ? " acc" : ""}`}><NsBone w={16} h={16} /></span><div className="m"><b><NsBone w={`${[64, 52, 50, 60][i]}%`} h={12} /></b><div className="s"><span><NsBone w="8em" h={12} /></span></div></div><span className="r">{widget === "pending" ? <span className="btn3 xs p"><NsBone w={60} h={12} /></span> : <><b><NsBone w={32} h={12} /></b><span><NsBone w={32} h={12} /></span></>}</span></div>
    : widget === "pending" ? <div className="dec" key={i}><span className="src"><I n="sparkle" /><span><NsBone w="6em" h={10} /></span></span><b><NsBone w="80%" h={12} /></b><p><NsBone w="60%" h={10} /></p><div className="acts"><span className="btn3 p"><NsBone w={72} h={12} /></span><span className="btn3"><NsBone w={40} h={12} /></span></div></div>
      : <div className="crow cmp" key={i}><div className="nm"><div><b><NsBone w="9em" h={12} /></b><div className="sub2"><span className="mm"><NsBone w="7em" h={12} /></span></div></div></div><div className="tc mcell"><span className="ld"><NsBone w={24} h={24} r="50%" /></span><span className="tx"><span className="l1"><NsBone w="4em" h={12} /></span><em><NsBone w="3em" h={12} /></em></span></div></div>);
}
