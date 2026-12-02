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
import styles from "./home-widgets.module.css";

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
  const heading = header ?? <div className={mobile && widget === "pending" && !empty ? "mw-sec" : "ch"}><b>{t(HOME_EDITOR[widget])}</b>{counted && (widget === "pending" || widget === "week" || mobile && widget === "memo") ? <span className={mobile && widget === "pending" ? undefined : "cnt3"}>{mobile && widget === "pending" ? t(W.count, { n: total }) : total}</span> : null}<span className="sp" />{more}</div>;
  const perform = async (operation: () => Promise<void>) => { if (busy) return; setBusy(true); setWriteFailed(false); try { await operation(); retry(); } catch { setWriteFailed(true); } finally { setBusy(false); } };
  const btn = (label: NsMsg, action: () => void, cls = "btn3") => <span className={cls} {...go(action, busy)}>{t(label)}</span>;
  const fail = <div className="none" role="alert"><span>{t(state.kind === "error" ? W.failed : W.writeFailed)}</span>{btn(W.retry, retry, "btn3 xs")}</div>;
  const body = state.kind === "loading" ? mobile || widget === "nextAction" ? <WidgetSkeleton widget={widget} mobile={mobile} /> : <div><WidgetSkeleton widget={widget} mobile={mobile} /></div> : state.kind === "error" ? fail : empty ? <div className="none"><I n={ICON[widget]} />{t(mobile ? W.emptyMobile : EMPTY[widget as keyof typeof EMPTY])}</div> : value ? content(value) : null;
  function content(v: HomeWidgetValue): ReactNode {
    if (v.key === "pending") return v.items.map(row => {
      const primary = () => { if (row.yes?.href) router.push(row.yes.href); else if (row.yes?.action && page) void perform(() => actions.decide(page, row.key, row.yes!.action as "accept")); };
      return mobile ? <div className="mw-row" key={row.key}><span className="mw-ic acc"><I n={row.mobileIcon} /></span><div className="m"><b>{row.title}</b><div className="s"><span>{t(row.src)}{row.sub ? ` · ${row.sub}` : ""}</span></div></div>{row.yes ? <span className="r">{btn(row.yes.label, primary, "btn3 xs p")}</span> : null}</div>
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
  const inner = widget === "pending" && mobile && !header && !empty ? <>{heading}<div className="card mw-list mw-dec">{body}{writeFailed ? fail : null}</div></> : <div className={`${cls} ${styles.widget}`} data-ns-widget={widget} data-ns-widget-state={state.kind} {...containerProps}>{heading}{widget === "week" || widget === "memo" ? <div className={mobile ? undefined : "lbody"}>{body}</div> : body}{writeFailed ? fail : null}</div>;
  // Mobile empty cards place the title and empty message on one line.
  if (mobile && empty && !header) return <div className={`card mw-line ${styles.widget}`} data-ns-widget={widget}><b>{t(HOME_EDITOR[widget])}</b><span className="sp" />{body}</div>;
  return <Fragment>{inner}</Fragment>;
}
function WidgetSkeleton({ widget, mobile }: { widget: HomeOptionalKey; mobile: boolean }) {
  if (widget === "nextAction") return mobile ? <><NsBone w="70%" h={18} /><NsBone w="90%"  h={12} /><div className="ft"><span className="sp" /><NsBone w={64} h={24} /><NsBone w={104} h={24} /></div></> : <div className="gl-skc"><NsBone w="65%" h={14} /><NsBone w="85%"  h={12} /><span style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 2 }}><NsBone w={64} h={32} r={10} /><NsBone w={112} h={32} r={10} /></span></div>;
  const n = widget === "memo" ? 3 : 2;
  return Array.from({ length: n }, (_, i) => mobile ? <div className="mw-sk" key={i}><NsBone w={32} h={32} r="50%" /><div className="tx"><NsBone w={`${[64, 52, 50][i]}%`}  h={12} /><NsBone w="45%"  h={12} /></div><NsBone w={32}  h={12} /></div>
    : widget === "pending" ? <div className="gl-sk" key={i}><div className="tx"><NsBone w="40%" h={10} /><NsBone w="75%"  h={12} /><NsBone w="50%" h={10} /></div><NsBone w={72} h={24} r={8} /></div>
      : <div className="gl-sk" key={i}><div className="tx"><NsBone w="70%"  h={12} /><NsBone w="45%"  h={12} /></div><NsBone w={24} h={24} r="50%" /><div className="tx" style={{ flex: "none", width: 72 }}><NsBone w="100%"  h={12} /><NsBone w="60%"  h={12} /></div></div>);
}
