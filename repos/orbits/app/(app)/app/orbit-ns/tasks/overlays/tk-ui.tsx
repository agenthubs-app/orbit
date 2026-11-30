"use client";

// Task 浮层（NSW4-E part 3 · task-detail 稿）共用的小外框。DOM 照抄设计稿的模板：
//   电脑 task-detail-new-style.html：MDL(size, t, s, body, foot)（.ovl > .mdl）、DRW(w, …)（.ovl.right > .drw）、FN(icon, t)、OBJ(lead, b, s, r, sm)（.tk3-obj）、STRIP
//   手机 task-detail-mobile.html：SHEET(title, body, ft, head)（.mw-ovl + .mw-sheet）、FULL / NAV / BAR（整页 + .mw-actbar）、OBJ（.mw-obj / 一级卡）、KV、CHIPS、STRIP
// 浮层根带 ns-x-task（kit ns-ext-task.css 的作用域）；手机面板不带 ns-x-mwn2（task-detail 手机稿只加载 ns-mobile.css + mwt2 扩展）。
// 与 overlays/ns-overlay.tsx 的人脈版不同之处：页内图标（info / alert / undo / trash）、NAV 的返回带文字、面板 .ft 脚。
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";

import { useNsText, type NsText } from "../../ns-ui";
import { I, go } from "../task-frame";

export const TKX = {
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
} satisfies Record<string, NsText>;

/** Esc 关闭（忙时不关）。 */
export function useTkEscape(open: boolean, close: () => void, busy = false) {
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) close(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, close, busy]);
}

/** 设计稿 MDL：.ovl > .mdl（s 440 / 默认 600 / l 800）。点遮罩、Esc、× 关闭。 */
export function TkModal({ size = "", title, sub, children, foot, onClose, busy = false }: { size?: "" | "s" | "l"; title: string; sub?: string; children: ReactNode; foot: ReactNode; onClose: () => void; busy?: boolean }) {
  const t = useNsText();
  useTkEscape(true, onClose, busy);
  return (
    <div className="ovl ns-x-task ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={`mdl${size ? ` ${size}` : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh"><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div><span className="ib3 xs" aria-label={t(TKX.close)} {...go(() => { if (!busy) onClose(); })}><I n="x" /></span></div>
        <div className="mb">{children}</div>
        <div className="mf">{foot}</div>
      </div>
    </div>
  );
}

/** 设计稿 DRW：.ovl.right > .drw（480；wide = .drw.w 560）。 */
/** after：放在 .drw 之后、同一层（弹出层要压在抽屉之上时，如 メモ 的 @ 候补）。 */
export function TkDrawer({ wide = false, title, sub, children, foot, onClose, busy = false, after }: { wide?: boolean; title: string; sub?: string; children: ReactNode; foot: ReactNode; onClose: () => void; busy?: boolean; after?: ReactNode }) {
  const t = useNsText();
  useTkEscape(true, onClose, busy);
  return (
    <div className="ovl right ns-x-task ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={wide ? "drw w" : "drw"} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh"><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div><span className="ib3 xs" aria-label={t(TKX.close)} {...go(() => { if (!busy) onClose(); })}><I n="x" /></span></div>
        <div className="mb">{children}</div>
        <div className="mf">{foot}</div>
      </div>
      {after}
    </div>
  );
}

/** 设计稿 FN(icon, t)：弹窗脚左侧一句。 */
export const TkFn = ({ icon, text }: { icon: string; text?: string }) => <><span className="nt"><I n={icon} />{text}</span><span className="sp" /></>;

/** 设计稿 OBJ(lead, b, s, r, sm)：浮层顶部对象预览（.tk3-obj）。 */
export const TkObj = ({ lead, b, s, r, sm = false, mCls = "m" }: { lead: ReactNode; b: ReactNode; s?: ReactNode; r?: ReactNode; sm?: boolean; mCls?: string }) => (
  <div className={`tk3-obj${sm ? " s" : ""}`}>{lead}<div className={mCls}><b>{b}</b>{s ? <span>{s}</span> : null}</div>{r ? <div className="r">{r}</div> : <span />}</div>
);

/** 手机 OBJ(lead, b, s, r)：面板 / 卡内的对象预览（.mw-obj）。 */
export const TkMObj = ({ lead, b, s, r, children }: { lead: ReactNode; b: ReactNode; s?: ReactNode; r?: ReactNode; children?: ReactNode }) => (
  <div className="mw-obj">{lead}<div className="m"><b>{b}</b>{s ? <span>{s}</span> : null}{children}</div>{r ? <span className="r">{r}</span> : <span />}</div>
);
/** 手机 OBJ(…, 'c', note)：直接放在页面上的对象预览（一级卡 .card.mw-list > .mw-row）。 */
export const TkMObjCard = ({ lead, b, s, r, note }: { lead: ReactNode; b: ReactNode; s?: ReactNode; r?: ReactNode; note?: ReactNode }) => (
  <div className="card mw-list"><div className="mw-row">{lead}<div className="m"><b>{b}</b>{s ? <div className="s"><span>{s}</span></div> : null}</div><span className="r">{r}</span></div>{note ? <p className="mw-p s">{note}</p> : null}</div>
);

/** 设计稿 SHEET(title, body, ft, head)：遮罩 + 底部面板；head 传了就代替标题行。 */
export function TkSheet({ title, head, children, ft, onClose, busy = false }: { title?: string; head?: ReactNode; children: ReactNode; ft?: ReactNode; onClose: () => void; busy?: boolean }) {
  const t = useNsText();
  useTkEscape(true, onClose, busy);
  return (
    <>
      <div className="mw-ovl" onClick={() => { if (!busy) onClose(); }} />
      <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={title ?? ""}>
        <span className="gr" />
        {head ?? <div className="sh"><b>{title}</b><span className="sp" /><span className="ib3 xs" aria-label={t(TKX.close)} {...go(() => { if (!busy) onClose(); })}><I n="x" /></span></div>}
        {children}
        {ft ? <div className="ft">{ft}</div> : null}
      </div>
    </>
  );
}

/** 设计稿 FULL(back, t, s, body, bar)：手机整页（NAV 带返回文字）+ BAR（.mw-actbar，nt = 一句，可只有图标）。返回给 NsLayers.mobilePage。 */
export function tkFullPage({ back, title, sub, right, body, rows, note, onBack }: { back: string; title: string; sub?: string; right?: ReactNode; body: ReactNode; rows: ReactNode[]; note?: ReactNode; onBack: () => void }) {
  return {
    body: <><div className="mw-nav"><span className="bk" {...go(onBack)}><I n="left" />{back}</span>{title ? <div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div> : <span className="sp" />}{right}</div>{body}</>,
    bar: rows.length ? <div className="mw-actbar">{note ? <div className="nt">{note}</div> : null}{rows.map((r, k) => <div key={k} className="bts">{r}</div>)}</div> : undefined,
  };
}

/** 设计稿 KV(rows)（手机 .mw-kv 行）。 */
export const TkKv = ({ rows }: { rows: [string, ReactNode, ReactNode?, boolean?][] }) => (
  <div>{rows.map(([l, v, b, top], k) => <div key={k} className={`mw-kv${top ? " t" : ""}`}><span className="l">{l}</span><div className="v">{v}</div>{b}</div>)}</div>
);

/** 设计稿 CAL(m, d)（手机日期方块）与电脑 .tk2-dt。 */
export const TkCalM = ({ m, d }: { m: string; d: string | number }) => <span className="mw-cal"><small>{m}</small><b>{d}</b></span>;
export const TkCalD = ({ m, d }: { m: string; d: string | number }) => <i className="tk2-dt"><small>{m}</small><b>{d}</b></i>;

/** 设计稿 STRIP（日程条 9:00–21:00）：电脑 .tk3-strip + .tk3-ax；手机 .mwt2-strip + .mw-axis。kind nw = 正在添加（虚线框）。 */
export interface TkStripItem { key: string; kind: "gg" | "mt" | "pv" | "ev" | "nw"; start: number; end: number }
const STRIP_X = (minute: number) => Math.min(100, Math.max(0, ((minute - 540) / 720) * 100));
const AXIS = ["9:00", "12:00", "15:00", "18:00", "21:00"];
export function TkStrip({ items, now, mobile = false }: { items: TkStripItem[]; now?: number | null; mobile?: boolean }) {
  const bars = items.map((e) => <i key={e.key} className={e.kind} style={{ left: `${STRIP_X(e.start).toFixed(2)}%`, width: `${(STRIP_X(e.end) - STRIP_X(e.start)).toFixed(2)}%` }} />);
  const line = now != null ? <u style={{ left: `${STRIP_X(now).toFixed(2)}%` }} /> : null;
  return mobile
    ? <><div className="mwt2-strip">{bars}{line}</div><div className="mw-axis">{AXIS.map((a) => <span key={a}>{a}</span>)}</div></>
    : <><div className="tk3-strip">{bars}{line}</div><div className="tk3-ax">{AXIS.map((a) => <span key={a}>{a}</span>)}</div></>;
}

/**
 * 设计稿 inp(v)：.inp 里一段字（可带前置图标）。透明 input 盖在整个框上接收输入；focus = 设计稿 .focus（聚焦或示例数据指定）。
 * 空 = 提示语（.ph）。
 */
export function TkInp({ value, onChange, label, placeholder, lead, focus: designFocus = false, disabled = false, maxLength, onEnter, type = "text", autoFocus = false }: { value: string; onChange: (v: string) => void; label: string; placeholder?: string; lead?: ReactNode; focus?: boolean; disabled?: boolean; maxLength?: number; onEnter?: () => void; type?: string; autoFocus?: boolean }) {
  const [focused, setFocused] = useState(false);
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft - box.current.clientLeft}px`); });
  return (
    <div ref={box} className={`inp ns-srch${designFocus || focused ? " focus" : ""}${!value && placeholder ? " ph" : ""}`}>
      {lead}<span ref={text} className="ns-inp-tx">{value || placeholder || ""}</span>
      <input className="ns-srch-in" type={type} aria-label={label} value={value} disabled={disabled} maxLength={maxLength} autoFocus={autoFocus}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") onEnter?.(); }} />
    </div>
  );
}

/**
 * 设计稿 .tarea > div：一段可换行的字（@ 关联可以是主色字的 span）。产品要能输入：字照样画在框里（mirror），
 * 透明 textarea 盖在上面（同字体、同内边距、同换行）接收输入；focus = 设计稿 .focus。
 */
export function TkTextArea({ value, onChange, label, cls = "", focus: designFocus = false, disabled = false, maxLength, render, onCaret, textareaRef, placeholder }: { value: string; onChange: (v: string, caret: number) => void; label: string; cls?: string; focus?: boolean; disabled?: boolean; maxLength?: number; render?: (value: string) => ReactNode; onCaret?: (caret: number) => void; textareaRef?: RefObject<HTMLTextAreaElement | null>; placeholder?: string }) {
  const [focused, setFocused] = useState(false);
  const lines = (s: string) => s.split("\n").flatMap((line, k) => (k ? [<br key={`b${k}`} />, line] : [line]));
  const overlay: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, border: 0, outline: 0, padding: "inherit", font: "inherit", lineHeight: "inherit", letterSpacing: "inherit", background: "transparent", color: "transparent", caretColor: "var(--ink)", resize: "none", overflow: "hidden", boxSizing: "border-box", whiteSpace: "pre-wrap", wordBreak: "inherit", overflowWrap: "inherit" };
  return (
    <div className={`tarea${cls ? ` ${cls}` : ""}${designFocus || focused ? " focus" : ""}`} style={{ position: "relative" }}>
      <div style={value ? undefined : { color: "var(--ink-4)" }}>{value ? (render ? render(value) : lines(value)) : placeholder ?? ""}{value.endsWith("\n") ? <br /> : null}</div>
      <textarea ref={textareaRef} aria-label={label} value={value} disabled={disabled} maxLength={maxLength} style={overlay}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value, e.target.selectionStart)} onSelect={(e) => onCaret?.(e.currentTarget.selectionStart)} />
    </div>
  );
}

/**
 * 设计稿 NS.place（kit/ns.js）：弹出层贴触发控件——下方 4px、右缘对齐（默认）；align left = 左缘对齐；side top = 放在上方。
 * 页签行里的下拉：顶边对齐下面内容的顶边。
 */
export function useTkPlace(open: boolean, anchor: RefObject<HTMLElement | null>, pop: RefObject<HTMLElement | null>, opts: { align?: "left"; side?: "top" } = {}, deps: unknown[] = []) {
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const p = pop.current, a = anchor.current;
      if (!p || !a) return;
      const o = (p.offsetParent ?? document.body).getBoundingClientRect(), r = a.getBoundingClientRect();
      const w = p.offsetWidth, h = p.offsetHeight;
      const left = opts.align === "left" ? r.left - o.left : r.right - o.left - w;
      let top = opts.side === "top" ? r.top - o.top - 4 - h : r.bottom - o.top + 4;
      const nx = a.closest(".ptabs")?.nextElementSibling;
      if (!opts.side && nx) { const nt = nx.getBoundingClientRect().top; if (nt - r.bottom >= 0 && nt - r.bottom <= 40) top = nt - o.top; }
      p.style.left = `${Math.round(left)}px`;
      p.style.top = `${Math.round(top)}px`;
    };
    place();
    const late = window.setTimeout(place, 60);
    window.addEventListener("resize", place);
    return () => { window.clearTimeout(late); window.removeEventListener("resize", place); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, anchor, pop, opts.align, opts.side, ...deps]);
}

/** 点外面 / Esc 关闭弹出层。 */
export function useTkDismiss(open: boolean, close: () => void, inside: RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!inside.some((r) => r.current?.contains(e.target as Node))) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open, close, inside]);
}

/** 不能点时（设计稿 .tk2-dis 之外的禁用）：半透明、不接事件。 */
export const tkOff = (disabled: boolean): CSSProperties | undefined => (disabled ? { opacity: 0.5, pointerEvents: "none" } : undefined);
