"use client";

// 新风格 · 人脈 / 人物ページ 的浮层外框（NSW4-A）。DOM 照抄设计稿的几个小模板：
//   电脑 network-detail-new-style.html：mdl()（.ovl > .mdl）、抽屉（.ovl.right > .drw）、obj3()（.nw3-obj）、XP 图标（J）
//   手机 network-detail-mobile.html：SHEET()（.mw-ovl + .mw-sheet）、full()（.mw-nav 带标题 + 内容 + .mw-actbar）、obj() / objP()
// 浮层不单独画一层「画框」：电脑浮层放进电脑画框（NsShell main），手机整页 / 底部面板放进手机画框（NsLayers 交给 NsShell）。
import "../kit/ns-ext-network.css";
import "../kit/ns-mobile-ext-mwn2.css";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import { I, useNsText, type NsMsg } from "../ns-ui";
import { OX } from "./overlay-copy";
import { Av } from "../ns-avatar";

/** 设计稿页内补的几个线性图标（组件库没有；同一套 24 网格）。 */
const XP: Record<string, string> = {
  upload: '<path d="M12 15.5v-11M7.5 9 12 4.5 16.5 9"/><path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  file: '<path d="M6.5 3.5h7l4 4v13h-11Z"/><path d="M13.5 3.5v4h4M9 13h6M9 16.5h6"/>',
  trash: '<path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12.5h9l1-12.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  alert: '<path d="M12 4.5 20.5 19h-17Z"/><path d="M12 10v4M12 16.8v.2"/>',
  open: '<path d="M13.5 4.5h6v6M19.5 4.5 11 13"/><path d="M17.5 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V8A1.5 1.5 0 0 1 6 6.5h4.5"/>',
  undo: '<path d="M8.5 6.5 4.5 10.5l4 4"/><path d="M4.5 10.5h10a5 5 0 0 1 0 10h-3"/>',
};
/** 设计稿 J(name)：页内补的图标优先，其余同 ic(name)。 */
export function J({ n }: { n: string }) {
  const own = XP[n];
  return own ? <svg className="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: own }} /> : <I n={n} />;
}

/** 可点的非按钮元素（设计稿用 span / div 画按钮）：Enter / 空格同点击。 */
export const go = (fn: () => void, disabled = false) => ({
  role: "button" as const, tabIndex: disabled ? -1 : 0, "aria-disabled": disabled || undefined,
  onClick: disabled ? undefined : fn,
  onKeyDown: (e: KeyboardEvent) => { if (!disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fn(); } },
});
/** 不能点时的样式（设计稿没画禁用态；同产品其他新页面：半透明、不接事件）。 */
export const off = (disabled: boolean) => (disabled ? { opacity: 0.5, pointerEvents: "none" as const } : undefined);

/** < 1024 = 手机稿（frame.css 同一断点）。浮层只渲染一份，放进看得见的那个画框。 */
export function useMobile(): boolean {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 1023.98px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}

/** Esc 关闭（忙时不关）。 */
export function useEscape(open: boolean, close: () => void, busy = false) {
  useEffect(() => {
    if (!open) return;
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape" && !busy) close(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, close, busy]);
}

/**
 * 页面上要叠加的浮层：desktop = 放进电脑画框的弹窗 / 抽屉 / Toast；mobilePage = 手机整页（顶栏 + 内容，底部操作条）——打开时代替页面内容；
 * mobileOverlay = 手机画框里的底部面板 / Toast（压在内容与胶囊之上）。
 */
export interface NsLayers { desktop?: ReactNode; mobilePage?: { body: ReactNode; bar?: ReactNode } | null; mobileOverlay?: ReactNode }
const LayersContext = createContext<NsLayers | null>(null);
export const NsLayersProvider = LayersContext.Provider;
/** NsShell 用：上层（NsNetworkActions）提供的浮层。 */
export const useNsLayers = () => useContext(LayersContext);

/** 设计稿 obj3()：浮层顶部对象预览（头像 + 名字 + 一句；右侧可放说明 / 按钮）。 */
export function NsObj({ initial, name, sub, right, self = false, seed }: { initial: string; name: string; sub: string; right?: ReactNode; self?: boolean; /** 头像 seed：联系人 ID / 本人 user:<ID> */ seed?: string | null }) {
  return <div className={`nw3-obj${self ? " self" : ""}`}><Av cls="avM m" t={initial} seed={seed} /><div className="t"><b>{name}</b><span>{sub}</span></div>{right}</div>;
}
/** 手机 obj()：面板里的对象预览。 */
export function NsMObj({ initial, name, sub, right, self = false, seed }: { initial: string; name: string; sub: string; right?: ReactNode; self?: boolean; /** 头像 seed：联系人 ID / 本人 user:<ID> */ seed?: string | null }) {
  return <div className="mw-obj"><Av cls={`avM${self ? " self" : ""}`} t={initial} seed={seed} /><div className="m"><b>{name}</b><span>{sub}</span></div>{right ? <span className="r">{right}</span> : null}</div>;
}
/** 手机 objP()：整页上的对象预览（一级卡 .card.mw-list > .mw-row）。 */
export function NsMObjP({ initial, name, sub, right, seed }: { initial: string; name: string; sub: string; right?: ReactNode; seed?: string | null }) {
  return <div className="card mw-list"><div className="mw-row"><Av cls="avM m" t={initial} seed={seed} /><div className="m"><b>{name}</b><div className="s"><span>{sub}</span></div></div><span className="r">{right}</span></div></div>;
}

/** 设计稿 mdl(size, title, sub, body, foot)：.ovl > .mdl（s 440 / 默认 600 / l 800）。点遮罩、Esc、× 关闭。 */
/** scope：浮层根的 kit 扩展作用域类（默认 ns-x-network；設定 = ns-x-settings）；bodyCls：.mb 上的设计稿类（設定 表单 = st2-form）。不传时 DOM 不变。 */
export function NsModal({ size = "", title, sub, headerStart, children, foot, onClose, busy = false, scope = "ns-x-network", bodyCls }: { size?: "" | "s" | "l"; title: ReactNode; sub?: ReactNode; headerStart?: ReactNode; children: ReactNode; foot: ReactNode; onClose: () => void; busy?: boolean; scope?: string; bodyCls?: string }) {
  const t = useNsText();
  useEscape(true, onClose, busy);
  return (
    <div className={`ovl ${scope} ns-fixed`} onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={`mdl${size ? ` ${size}` : ""}`} role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
        <div className="mh">{headerStart}<div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div><span className="ib3 xs" aria-label={t(OX.close)} {...go(onClose, busy)}><I n="x" /></span></div>
        <div className={bodyCls ? `mb ${bodyCls}` : "mb"}>{children}</div>
        <div className="mf">{foot}</div>
      </div>
    </div>
  );
}

/** 设计稿抽屉：.ovl.right > .drw（480；wide = .drw.w 560）。scope / bodyCls 同 NsModal。不传时 DOM 不变。 */
export function NsDrawer({ title, sub, headerStart, headerEnd, children, foot, onClose, busy = false, wide = false, scope = "ns-x-network", bodyCls }: { title: string; sub?: ReactNode; /** 设计稿头部：标题前的头像、标题后的状态。省略时不增加节点。 */ headerStart?: ReactNode; headerEnd?: ReactNode; children: ReactNode; foot: ReactNode; onClose: () => void; busy?: boolean; wide?: boolean; scope?: string; bodyCls?: string }) {
  const t = useNsText();
  useEscape(true, onClose, busy);
  return (
    <div className={`ovl right ${scope} ns-fixed`} onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={wide ? "drw w" : "drw"} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh">{headerStart}<div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div>{headerEnd}<span className="ib3 xs" aria-label={t(OX.close)} {...go(onClose, busy)}><I n="x" /></span></div>
        <div className={bodyCls ? `mb ${bodyCls}` : "mb"}>{children}</div>
        <div className="mf">{foot}</div>
      </div>
    </div>
  );
}

/** 手机 SHEET(title, sub, body, btns, note)：遮罩 + 底部面板；脚 = 说明一句 + 撑满的按钮。 */
export function NsSheet({ title, sub, headerStart, children, btns, note, onClose, busy = false, hideHeader = false, scope = "ns-x-mwn2", manageFocus = false }: { title: string; sub?: string; headerStart?: ReactNode; children: ReactNode; btns?: ReactNode; note?: ReactNode; onClose: () => void; busy?: boolean; hideHeader?: boolean; scope?: string; manageFocus?: boolean }) {
  const t = useNsText();
  useEscape(true, onClose, busy);
  const sheet = useRef<HTMLDivElement>(null);
  // Opt-in for headerless sheets: focus stays inside the dialog and returns to its trigger.
  useLayoutEffect(() => {
    if (!manageFocus) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = sheet.current;
    const controls = () => Array.from(element?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]') ?? []).filter(el => el.getClientRects().length && el.getAttribute("aria-disabled") !== "true");
    controls()[0]?.focus({ preventScroll: true });
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = controls();
      if (!items.length) { event.preventDefault(); return; }
      const first = items[0]!, last = items[items.length - 1]!;
      if (!element?.contains(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault(); (event.shiftKey ? last : first).focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [manageFocus]);
  return (
    <>
      <div className="mw-ovl" onClick={() => !busy && onClose()} />
      <div ref={sheet} className={`mw-sheet ${scope}`} role="dialog" aria-modal="true" aria-label={title}>
        <span className="gr" />
        {hideHeader ? null : <div className="sh">{headerStart}{sub ? <div className="t"><b>{title}</b><span>{sub}</span></div> : <b>{title}</b>}<span className="sp" /><span className="ib3 xs" aria-label={t(OX.close)} {...go(onClose, busy)}><I n="x" /></span></div>}
        {children}
        {btns ? <>{note ? <div className="mw-note"><span>{note}</span></div> : null}<div className="mw-btns w" style={{ marginTop: 4 }}>{btns}</div></> : null}
      </div>
    </>
  );
}

/** 手机 full(t, sub, body, bar)：顶栏（‹ + 标题 + 一句）+ 内容；BAR(btns, note, fit) = 底部固定操作条。返回给 NsLayers.mobilePage。 */
export function nsFullPage({ title, sub, body, btns, note, fit = false, onBack, backLabel }: { title: string; sub?: string; body: ReactNode; btns: ReactNode; note?: ReactNode; fit?: boolean; onBack: () => void; backLabel: string }) {
  return {
    body: <><div className="mw-nav"><span className="bk" aria-label={backLabel} {...go(onBack)}><I n="left" /></span><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div></div>{body}</>,
    bar: <div className="mw-actbar">{note ? <div className="nt">{note}</div> : null}<div className={`bts${fit ? " auto" : ""}`}>{btns}</div></div>,
  };
}

/** Toast（设计稿 .tst；手机 .tst.mw-tst）：一句 + 可选「元に戻す」。 */
export function NsToast({ msg, mobile, low = false, undo, undoLabel }: { msg: NsMsg; mobile: boolean; /** 手机无底栏的设计稿 .lo：bottom 24px。 */ low?: boolean; undo?: () => void; undoLabel?: string }) {
  const t = useNsText();
  // frame 的固定定位规则预留了底栏 90px；低位变体按 kit 的 .lo 数值显式覆盖。
  return <div className={`tst${mobile ? ` mw-tst${low ? " lo" : ""}` : ""} ns-fixed`} style={mobile && low ? { bottom: 24 } : undefined} role="status"><I n="check" /><span>{t(msg)}</span>{undo && undoLabel ? <span className="ta2" {...go(undo)}>{undoLabel}</span> : null}</div>;
}

/** 设计稿 .tarea（一段字的框）→ 同类名 textarea，高度随内容（设计稿的框按字数撑高）。 */
export function NsTextArea({ value, onChange, cls = "", style, label, placeholder, disabled = false, maxLength }: { value: string; onChange: (v: string) => void; cls?: string; style?: CSSProperties; label: string; placeholder?: string; disabled?: boolean; maxLength?: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; }, [value]);
  return <textarea ref={ref} className={`tarea${cls ? ` ${cls}` : ""}`} style={style} aria-label={label} placeholder={placeholder} value={value} disabled={disabled} maxLength={maxLength} rows={1} onChange={(e) => onChange(e.target.value)} />;
}

/** 设计稿 sel(v)：.sel（文字 + ▾）；透明的原生 select 盖在上面接收选择。 */
/** cls：设计稿 .sel 上的附加类（如 設定 #20 时区的 `.w` = 260 宽）；不传时 DOM 不变。 */
export function NsSelect({ text, value, onChange, label, children, disabled = false, placeholder = false, cls }: { text: string; value: string; onChange: (v: string) => void; label: string; children: ReactNode; disabled?: boolean; placeholder?: boolean; cls?: string }) {
  return <div className={`sel ns-sel${cls ? ` ${cls}` : ""}${placeholder ? " ph" : ""}`}><select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{children}</select><span>{text}</span><I n="down" /></div>;
}

/** 复制到剪贴板（成功 true）。 */
export async function nsCopy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

/**
 * 设计稿 inp(v)：.inp 里一段字。产品要能输入：字照样画在 .inp 里，透明 input 盖在整个框上接收输入（只露光标）；聚焦时加设计稿的 .focus。
 * （同 SearchBox 的做法；直接把 input 套 .inp 的话浏览器的文字基线和设计稿差 1px。）
 */
/** err：设计稿 .inp.err（红色细边；有焦点时仍画焦点框，同 kit 层叠）。不传时 DOM 不变。 */
export function NsInput({ value, onChange, label, type = "text", disabled = false, maxLength, placeholder, autoFocus = false, err = false }: { value: string; onChange: (v: string) => void; label: string; type?: string; disabled?: boolean; maxLength?: number; placeholder?: string; autoFocus?: boolean; err?: boolean }) {
  const [focus, setFocus] = useState(false);
  return (
    <div className={`inp ns-srch${focus ? " focus" : ""}${err ? " err" : ""}${!value && placeholder ? " ph" : ""}`} style={{ ["--ns-srch-x" as string]: "12px" }}>
      <span className="ns-inp-tx">{value || placeholder || ""}</span>
      <input className="ns-srch-in" type={type} aria-label={label} aria-invalid={err || undefined} value={value} disabled={disabled} maxLength={maxLength} autoFocus={autoFocus} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
