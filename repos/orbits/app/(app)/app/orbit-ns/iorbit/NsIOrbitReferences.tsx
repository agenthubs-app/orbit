"use client";

// NS multi-select keeps the existing reference contract, endpoint and pure binding rules.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { AgentReferenceCandidateContract, AgentReferenceSearchKind, AgentReferenceSearchResultContract } from "../../../../../shared/contract/agent-v1";
import { agentReferenceSearchResultSchema } from "../../../../../shared/api-schema/agent-v1";
import { atTriggerOf, insertReference, reconcileBindings, referenceChipHint, referenceDetailLine, referenceKindLabel, referenceAllLabel, referencesForSend, removeBinding, type ReferenceBinding, type ReferenceLanguage } from "../../../../../shared/compute/agent-references";
import { I, useNsText } from "../ns-ui";
import { Av } from "../ns-avatar";
import { NsSheet, useMobile, go, useEscape } from "../overlays/ns-overlay";
import { IOrbitSecondaryIcon } from "./iorbit-secondary-icon";
import { IO2 } from "./iorbit-secondary-copy";
export const candidateKey = (candidate: { type: string; id: string }) => `${candidate.type}:${candidate.id}`;
export type PickerState = null | { mode: "at"; start: number } | { mode: "plus"; caret: number };

export interface ReferenceComposer {
  bindings: ReferenceBinding[];
  picker: PickerState;
  /** The words typed after the @ (the search), or the plus picker's own words. */
  query: string;
  setPlusQuery(query: string): void;
  /** The textarea changed: move or drop the marks, open or follow the @ picker. */
  onTextChange(next: string, caret: number): void;
  openPlus(caret: number): void;
  close(): void;
  pick(candidate: AgentReferenceCandidateContract): { text: string; caret: number };
  pickMany(candidates: readonly AgentReferenceCandidateContract[]): { text: string; caret: number };
  remove(binding: ReferenceBinding): string;
  /** ⌘Z right after an edit that dropped a mark: the words and the mark come back together. */
  undo(current: string): { text: string } | null;
  markGone(keys: ReadonlySet<string>): void;
  forSend(text: string): ReturnType<typeof referencesForSend>;
  clear(): void;
}

export function useNsReferenceComposer(text: string, setText: (text: string) => void, language: ReferenceLanguage): ReferenceComposer {
  const [bindings, setBindings] = useState<ReferenceBinding[]>([]);
  const [picker, setPicker] = useState<PickerState>(null);
  const [plusQuery, setPlusQuery] = useState("");
  const [caret, setCaret] = useState(0);
  const undoRef = useRef<{ before: { text: string; bindings: ReferenceBinding[] }; after: string } | null>(null);
  const textRef = useRef(text);
  textRef.current = text;
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  const query = picker?.mode === "at" ? text.slice(picker.start + 1, Math.max(picker.start + 1, caret)) : plusQuery;

  const onTextChange = useCallback((next: string, nextCaret: number) => {
    const previous = textRef.current;
    const kept = reconcileBindings(previous, next, bindingsRef.current);
    undoRef.current = kept.length < bindingsRef.current.length ? { after: next, before: { bindings: bindingsRef.current, text: previous } } : null;
    setBindings(kept);
    setCaret(nextCaret);
    setText(next);
    setPicker((current) => {
      if (current?.mode === "plus") return current;
      const trigger = atTriggerOf(next, nextCaret, kept);
      if (current?.mode === "at") return trigger && trigger.start === current.start ? current : null;
      const typedAt = next.length > previous.length && next[nextCaret - 1] === "@";
      return typedAt && trigger ? { mode: "at", start: trigger.start } : null;
    });
  }, [setText]);

  const toPicked = useCallback((candidate: AgentReferenceCandidateContract) => {
    const hint = referenceChipHint(candidate, language);
    return { id: candidate.id, name: candidate.name, type: candidate.type, ...(candidate.eventKind ? { eventKind: candidate.eventKind } : {}), ...(hint ? { hint } : {}) };
  }, [language]);

  const pick = useCallback((candidate: AgentReferenceCandidateContract) => {
    const current = textRef.current;
    const from = picker?.mode === "at" ? picker.start : picker?.mode === "plus" ? picker.caret : caret;
    const to = picker?.mode === "at" ? Math.max(caret, picker.start + 1) : from;
    const out = insertReference(current, from, to, bindingsRef.current, toPicked(candidate));
    setBindings(out.bindings);
    setText(out.text);
    setCaret(out.caret);
    setPicker(null);
    setPlusQuery("");
    return { caret: out.caret, text: out.text };
  }, [caret, picker, setText, toPicked]);

  const pickMany = useCallback((candidates: readonly AgentReferenceCandidateContract[]) => {
    let state = { bindings: bindingsRef.current, caret: picker?.mode === "at" ? picker.start : picker?.mode === "plus" ? picker.caret : caret, text: textRef.current };
    let to = picker?.mode === "at" ? Math.max(caret, picker.start + 1) : state.caret;
    for (const candidate of candidates) {
      const out = insertReference(state.text, state.caret, to, state.bindings, toPicked(candidate));
      state = out; to = out.caret;
    }
    setBindings(state.bindings);
    setText(state.text);
    setCaret(state.caret);
    setPicker(null);
    setPlusQuery("");
    return { caret: state.caret, text: state.text };
  }, [caret, picker, setText, toPicked]);

  const remove = useCallback((binding: ReferenceBinding) => {
    const out = removeBinding(textRef.current, bindingsRef.current, binding);
    undoRef.current = { after: out.text, before: { bindings: bindingsRef.current, text: textRef.current } };
    setBindings(out.bindings);
    setText(out.text);
    return out.text;
  }, [setText]);

  return {
    bindings,
    clear: () => { setBindings([]); setPicker(null); setPlusQuery(""); undoRef.current = null; },
    close: () => { setPicker(null); setPlusQuery(""); },
    forSend: (current) => referencesForSend(current, bindingsRef.current),
    markGone: (keys) => setBindings((current) => current.map((binding) => (keys.has(candidateKey(binding)) ? { ...binding, gone: true } : binding))),
    onTextChange,
    openPlus: (at) => { setCaret(at); setPicker({ caret: at, mode: "plus" }); setPlusQuery(""); },
    pick,
    pickMany,
    picker,
    query,
    remove,
    setPlusQuery,
    undo: (current) => {
      const saved = undoRef.current;
      if (!saved || saved.after !== current) return null;
      undoRef.current = null;
      setBindings(saved.before.bindings);
      setText(saved.before.text);
      return { text: saved.before.text };
    },
  };
}

type SearchState = { status: "loading" | "ready" | "error"; result: AgentReferenceSearchResultContract | null };

function useReferenceSearch(query: string, kind: AgentReferenceSearchKind | null, request: typeof fetch): SearchState {
  const [state, setState] = useState<SearchState>({ result: null, status: "loading" });
  useEffect(() => {
    if (request === fixtureRequest) { setState({ result: null, status: "ready" }); return; }
    const controller = new AbortController();
    setState((current) => ({ result: current.result, status: "loading" }));
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: query.trim() });
      if (kind) params.set("kind", kind);
      request(`/api/agent/references/search?${params}`, { cache: "no-store", credentials: "same-origin", signal: controller.signal })
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as { data?: unknown } | null;
          const parsed = agentReferenceSearchResultSchema.safeParse(body?.data);
          if (!response.ok || !parsed.success) throw new Error("REFERENCE_SEARCH_FAILED");
          if (!controller.signal.aborted) setState({ result: parsed.data, status: "ready" });
        })
        .catch(() => { if (!controller.signal.aborted) setState({ result: null, status: "error" }); });
    }, 120);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [query, kind, request]);
  return state;
}


export interface NsReferenceFixture {
  query: string;
  result: AgentReferenceSearchResultContract;
  chosen: AgentReferenceCandidateContract[];
  bindings: ReferenceBinding[];
  details?: Record<string, string>;
  mobileDetails?: Record<string, string>;
}
const DISPLAY_KINDS = ["contact", "event", "memo", "schedule", "todo", "attendance"] as const;
const icons: Record<AgentReferenceSearchKind, string> = { contact: "users", event: "ticket", memo: "note", schedule: "calendar", todo: "task", attendance: "check" };

export function NsReferenceChips({ bindings, language, remove, mobile = false }: { bindings: readonly ReferenceBinding[]; language: ReferenceLanguage; remove(binding: ReferenceBinding): void; mobile?: boolean }) {
  const t = useNsText();
  return <div className={mobile ? "mw-choice ns-x-mwg" : "gl-refs ns-x-global"} data-orbit-reference-chips><span className={mobile ? "mw-src" : "lb"}>{t(IO2.picked)}</span>{bindings.map(binding => <span key={`${candidateKey(binding)}@${binding.start}`} className={mobile ? "mw-chip s" : "gl-chip"}><em>{referenceKindLabel(binding.type, language)}</em>{binding.name}{mobile ? <svg className="i" viewBox="0 0 24 24" aria-label={t(IO2.refRemove, { name: binding.name })} {...go(() => remove(binding))}><path d="m6 6 12 12M18 6 6 18" /></svg> : <span className="ib3 xs" aria-label={t(IO2.refRemove, { name: binding.name })} {...go(() => remove(binding))}><I n="x" /></span>}</span>)}</div>;
}

/** Both @ and + stage selections; only Done inserts records and closes. */
export function NsReferencePicker({ composer, language, keysRef, onPicked, fixture, anchor, mobile = false }: {
  composer?: ReferenceComposer; language: ReferenceLanguage;
  keysRef?: { current: { onKeyDown(event: ReactKeyboardEvent): boolean } | null };
  onPicked?(result: { text: string; caret: number }): void;
  fixture?: NsReferenceFixture;
  anchor?: { current: HTMLElement | null };
  mobile?: boolean;
}) {
  const t = useNsText();
  const visibleMobile = useMobile();
  const [kind, setKind] = useState<AgentReferenceSearchKind | null>(null);
  const [chosen, setChosen] = useState(fixture?.chosen ?? []);
  const [active, setActive] = useState(0);
  const [closed, setClosed] = useState(false);
  const query = fixture?.query ?? composer?.query ?? "";
  const search = useReferenceSearch(query, kind, fixture || mobile !== visibleMobile ? fixtureRequest : fetch);
  const result = fixture?.result ?? search.result;
  const bindings = fixture?.bindings ?? composer?.bindings ?? [];
  const selected = new Set(bindings.map(candidateKey));
  const groups = [...(result?.groups ?? [])].sort((a, b) => DISPLAY_KINDS.indexOf(a.type) - DISPLAY_KINDS.indexOf(b.type)).filter(group => !kind || group.type === kind).map(group => ({ ...group, items: group.items.filter(item => !selected.has(candidateKey(item))) }));
  const flat = groups.flatMap(group => group.items);
  const pop = useRef<HTMLDivElement>(null);
  const close = () => { setClosed(true); composer?.close(); };
  useEscape(!closed && mobile === visibleMobile, close);
  useLayoutEffect(() => {
    if (mobile || visibleMobile || closed) return;
    const node = pop.current, button = anchor?.current;
    if (!node) return;
    const target = button ?? document.querySelector<HTMLElement>(".ns-d .cmpz .ib3");
    if (!node || !target) return;
    const place = () => {
      const frame = (node.offsetParent ?? document.body).getBoundingClientRect(), rect = target.getBoundingClientRect();
      node.style.left = `${Math.round(rect.left - frame.left)}px`;
      node.style.top = `${Math.round(rect.top - frame.top - node.offsetHeight - 4)}px`;
    };
    place(); window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [mobile, visibleMobile, closed, flat.length, query, anchor]);
  const choose = (item: AgentReferenceCandidateContract) => setChosen(current => current.some(entry => candidateKey(entry) === candidateKey(item)) ? current.filter(entry => candidateKey(entry) !== candidateKey(item)) : [...current, item]);
  const done = () => {
    if (composer && chosen.length) { const result = composer.pickMany(chosen); onPicked?.(result); }
    else composer?.close();
    setClosed(true);
  };
  const keys = (event: ReactKeyboardEvent) => {
    if (event.key === "Escape") { event.preventDefault(); close(); return true; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); if (flat.length) setActive(index => (index + (event.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length); return true; }
    if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); if (flat[active]) choose(flat[active]); return true; }
    return false;
  };
  useEffect(() => { if (mobile === visibleMobile && keysRef) keysRef.current = { onKeyDown: keys }; return () => { if (mobile === visibleMobile && keysRef) keysRef.current = null; }; });
  if (closed) return null;
  const seg = <span className="seg3">{([null, ...DISPLAY_KINDS] as const).map(value => <span key={value ?? "all"} className={kind === value ? "on" : ""} role="button" aria-pressed={kind === value} tabIndex={0} onClick={() => { setKind(value); setActive(0); }} onKeyDown={e => { if(e.key === "Enter" || e.key === " ") { e.preventDefault(); setKind(value); setActive(0); } }}>{value ? referenceKindLabel(value, language) : referenceAllLabel(language)}</span>)}</span>;
  const emptyKinds = groups.filter(group => !group.items.length && !group.unavailable).map(group => referenceKindLabel(group.type, language));
  const unavailable = groups.filter(group => group.unavailable).map(group => referenceKindLabel(group.type, language));
  const emptyText = emptyKinds.length ? t(IO2.refEmpty, { kinds: emptyKinds.join(language === "en" ? ", " : "、"), q: query }) : "";
  const unavailableText = unavailable.length || search.status === "error" ? t(IO2.refUnavailable, { kinds: unavailable.join(language === "en" ? ", " : "、") || t(IO2.addContext) }) : "";
  const rows = groups.filter(group => group.items.length).map(group => <div key={group.type} role="group" aria-label={referenceKindLabel(group.type, language)}><div className={mobile ? "mw-line" : "gl-g"}><span>{referenceKindLabel(group.type, language)} · {group.items.length}</span><span className="sp" /></div>{group.items.map(item => {
    const on = chosen.some(entry => candidateKey(entry) === candidateKey(item));
    const detail = (mobile ? fixture?.mobileDetails?.[candidateKey(item)] : undefined) ?? fixture?.details?.[candidateKey(item)] ?? referenceDetailLine(item, language);
    const icon = item.type === "contact" ? <Av cls={mobile ? "avM m" : "avM xs"} t={item.name[0] ?? ""} /> : <span className={mobile ? "mw-ic" : "gl-ico"}><I n={icons[item.type]} /></span>;
    return <div key={candidateKey(item)} className={mobile ? `mw-row pk${on ? " on" : ""}` : `gl-r${on ? " on" : ""}`} role="option" aria-selected={on} tabIndex={0} onClick={() => choose(item)} onKeyDown={e => { if(e.key === " " || e.key === "Enter") { e.preventDefault(); choose(item); } }} data-orbit-reference-option={candidateKey(item)}><span className={`ck${on ? " on" : ""}`}>{on ? <I n="check" /> : null}</span>{icon}<div className={mobile ? "m" : "tx"}><b>{item.name}</b>{detail ? mobile ? <div className="s"><span>{detail}</span></div> : <span>{detail}</span> : null}</div>{mobile ? <span className="r" /> : null}</div>;
  })}</div>);
  const empty = !flat.length && (fixture || search.status !== "loading") ? mobile ? <div className="mw-empty"><span className="mw-ic"><I n="search" /></span><b>{t(IO2.refNone)}</b><span>{emptyText}</span></div> : <div className="gl-emp"><div className="none2"><I n="search" /><b>{t(IO2.refNone)}</b><span>{emptyText}</span></div></div> : null;
  const note = unavailableText ? <div className={mobile ? "mw-note" : "gl-note"}><IOrbitSecondaryIcon name="alert" />{mobile ? <span>{unavailableText}</span> : unavailableText}</div> : null;
  const n = chosen.length + bindings.length;
  return mobile ? <NsSheet title={t(IO2.addContext)} sub={flat.length ? t(IO2.atHint) : undefined} onClose={close} scope="ns-x-mwg">
    <div className="mw-tabs">{seg}</div>{rows.length ? <div>{rows}</div> : null}{empty}{note}{!fixture && search.status === "loading" ? <div className="mw-note">{t(IO2.refLoading)}</div> : null}
    <div className="mw-btns w"><span className="btnP" {...go(done)}>{t(IO2.refDone, { n })}</span></div>
  </NsSheet> : <><div className="ovl gl-clear ns-x-global" onClick={close} /><div ref={pop} className="pop gl-ref ns-x-global" data-side="top" data-align="left" role="dialog" aria-label={t(IO2.addContext)}><div className="hd">{seg}</div><div className="rb">{rows}{empty}{note}{!fixture && search.status === "loading" ? <div className="gl-note">{t(IO2.refLoading)}</div> : null}</div><div className="ft"><span>{t(IO2.refKeys)}</span><span className="sp" /><span className="btn3 xs p" {...go(done)}>{t(IO2.refDone, { n })}</span></div></div></>;
}
const fixtureRequest: typeof fetch = async () => new Response(JSON.stringify({ data: { groups: [] } }));
