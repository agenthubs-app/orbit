"use client";

// プランを作る 两页（① 目標 / ②–④ 流程）共用的小模板：DOM 照抄设计稿 task-detail-new-style.html 的 SUB / STEPS / GRID / MDL，
// task-detail-mobile.html 的 NAV / STP / BAR / SHEET。样式全部来自 orbit-ns/kit（ns-ext-task.css · ns-mobile-ext-mwt2.css）。
import { useState, type CSSProperties, type ReactNode } from "react";

import { useNsText } from "../../ns-ui";
import { I, go } from "../task-frame";
import { FC } from "./flow-copy";

export const off = (d: boolean): CSSProperties | undefined => (d ? { opacity: 0.5, pointerEvents: "none" } : undefined);
const STEP_LABELS = [FC.sGoal, FC.sBg, FC.sQ, FC.sDraft] as const;

/** 电脑 页头（设计稿 SUB）：‹ back · r1（标题 + 副标题 + 右侧）→ r2（步骤条，可空）。 */
export function HeadD({ back, title, sub, right, r2, onBack }: { back: string; title: string; sub: string | null; right?: ReactNode; r2?: ReactNode; onBack: () => void }) {
  return <>
    <div className="back" {...go(onBack)}><I n="left" />{back}</div>
    <div className="phd"><div className="r1"><h2>{title}</h2>{sub ? <span className="tk2-sub">{sub}</span> : null}{right}</div>
      <div className="r2">{r2}</div></div>
  </>;
}
/** 电脑 步骤条（设计稿 STEPS / RSTEPS）。 */
export function StepsD({ labels, cur }: { labels: readonly string[]; cur: number }) {
  return <div className="stp">{labels.map((s, i) => <StepD key={i} i={i} cur={cur} label={s} />)}</div>;
}

/** 电脑 页头：‹ タスク · プラン → プランを作る（+ 目標：…）→ 四段步骤条。 */
export function FlowHeadD({ goal, cur, onBack }: { goal: string | null; cur: number; onBack: () => void }) {
  const t = useNsText();
  return <HeadD back={t(FC.back)} title={t(FC.make)} sub={goal ? t(FC.goalLine, { g: goal }) : null} r2={<StepsD labels={STEP_LABELS.map((s) => t(s))} cur={cur} />} onBack={onBack} />;
}
function StepD({ i, cur, label }: { i: number; cur: number; label: string }) {
  return <>{i ? <span className="ln" /> : null}<span className={`st ${i < cur ? "done" : i === cur ? "cur" : ""}`}><i>{i < cur ? <I n="check" /> : i + 1}</i>{label}</span></>;
}

export const GridD = ({ l, r }: { l: ReactNode; r: ReactNode }) => <div className="grid"><div className="col">{l}</div><div className="col">{r}</div></div>;

/** 手机 整页顶部（设计稿 NAV）：‹ back + 标题（+ 副标题）。 */
export function NavM({ back, title, sub, onBack }: { back: string; title: string; sub: string | null; onBack: () => void }) {
  return <div className="mw-nav"><span className="bk" {...go(onBack)}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6" /></svg>{back}</span><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div></div>;
}
/** 手机 整页顶部：‹ タスク · プラン + プランを作る（+ 目標：…）。 */
export function FlowNavM({ goal, onBack }: { goal: string | null; onBack: () => void }) {
  const t = useNsText();
  return <NavM back={t(FC.back)} title={t(FC.make)} sub={goal ? t(FC.goalLine, { g: goal }) : null} onBack={onBack} />;
}

/** 手机 步骤条（mw-stp）。cur = labels.length → 確定済み · すべて完了。 */
export function StepsM({ labels, cur }: { labels: readonly string[]; cur: number }) {
  const t = useNsText();
  const n = labels.length;
  const cls = (i: number) => (i < cur ? "done" : i === cur ? "cur" : "");
  return <div className="mw-stp" style={{ "--n": n } as CSSProperties}><div className="t"><b>{cur < n ? labels[cur] : t(FC.allDone)}</b><span className="sp" /><em>{cur < n ? `${cur + 1} / ${n}` : t(FC.allDoneM)}</em></div>
    <div className="trk">{labels.map((_, i) => <i key={i} className={cls(i)} />)}</div><div className="lbs">{labels.map((l, i) => <span key={i} className={cls(i)}>{l}</span>)}</div></div>;
}
/** 手机 四段步骤条（プランを作る）。 */
export function FlowStepsM({ cur }: { cur: number }) {
  const t = useNsText();
  return <StepsM labels={STEP_LABELS.map((s) => t(s))} cur={cur} />;
}

/** 设计稿 XS（btn3 xs）。 */
export const XS = ({ children, p = false, on }: { children: ReactNode; p?: boolean; on?: () => void }) => <span className={`btn3 xs${p ? " p" : ""}`} {...(on ? go(on) : {})}>{children}</span>;
/** 手机 KV 一行（mw-kv）。 */
export const KvM = ({ l, v, b, wrap = false }: { l: ReactNode; v: ReactNode; b?: ReactNode; wrap?: boolean }) => <div className={`mw-kv${wrap ? " t" : ""}`}><span className="l">{l}</span><div className="v">{v}</div>{b}</div>;
/** 手机 类型图标（LT）。 */
export const LtM = ({ icon, s = false }: { icon: string; s?: boolean }) => <i className={`mwt2-lt ic ${s ? "s" : ""}`}><I n={icon} /></i>;

/** 手机 底部固定条（BAR）：一句 + 一行或几行按钮。 */
export const BarM = ({ nt, rows }: { nt?: ReactNode; rows: ReactNode[] }) => <div className="mw-actbar">{nt ? <div className="nt">{nt}</div> : null}{rows.map((r, i) => <div key={i} className="bts">{r}</div>)}</div>;

/** 电脑 Modal（MDL）：放在 .main3 里，ns-fixed 让它盖住整屏。 */
export const MdlD = ({ size = "", title, sub, body, foot, close }: { size?: string; title: string; sub?: string; body: ReactNode; foot: ReactNode; close: () => void }) => (
  <div className="ovl ns-x-task ns-fixed" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><div className={`mdl ${size}`} role="dialog" aria-modal="true" aria-label={title}><div className="mh"><div className="t"><b>{title}</b>{sub ? <span>{sub}</span> : null}</div><span className="ib3 xs" {...go(close)}><I n="x" /></span></div><div className="mb">{body}</div><div className="mf">{foot}</div></div></div>
);
/** 设计稿行内样式带 !important（覆盖 kit 的列宽）：React style 不支持，用 ref 写。 */
export const ImpRow = ({ cols, className, children, onClick }: { cols: string; className: string; children: ReactNode; onClick?: () => void }) => (
  <div className={className} ref={(el) => { el?.style.setProperty("grid-template-columns", cols, "important"); }} {...(onClick ? go(onClick) : {})}>{children}</div>
);
/** 手机 底部面板（SHEET）。 */
export const SheetM = ({ title, body, foot, close }: { title: string; body: ReactNode; foot?: ReactNode; close: () => void }) => (
  <><div className="mw-ovl" onClick={close} /><div className="mw-sheet" role="dialog" aria-modal="true" aria-label={title}><span className="gr" /><div className="sh"><b>{title}</b><span className="sp" /><span className="ib3 xs" {...go(close)}><I n="x" /></span></div>{body}{foot ? <div className="ft">{foot}</div> : null}</div></>
);

/**
 * 设计稿 .tarea / .inp：框里直接是一段字。产品要能输入：字照样画在框里，透明 textarea / input 盖在上面（同字体、同内边距）接收输入。
 * 空值时画 placeholder（设计稿的灰字 span）。
 */
export function FieldBox({ cls, value, placeholder = "", onChange, multi = false, style, label, max, lead, phStyle }: { cls: string; value: string; placeholder?: string; onChange: ((v: string) => void) | null; multi?: boolean; style?: CSSProperties; label: string; max?: number; lead?: ReactNode; phStyle?: CSSProperties }) {
  const [focus, setFocus] = useState(false);
  const overlay: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, border: 0, outline: 0, padding: "inherit", font: "inherit", lineHeight: "inherit", letterSpacing: "inherit", background: "transparent", color: "transparent", caretColor: "var(--ink)", resize: "none", overflow: "hidden", boxSizing: "border-box" };
  const input = !onChange ? null : multi
    ? <textarea aria-label={label} value={value} maxLength={max} style={overlay} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)} />
    : <input aria-label={label} value={value} maxLength={max} style={overlay} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onChange={(e) => onChange(e.target.value)} />;
  return <div className={`${cls}${focus && !cls.split(" ").includes("focus") ? " focus" : ""}`} style={{ position: "relative", ...style }}>{lead}{value ? value : placeholder ? <span style={phStyle}>{placeholder}</span> : null}{input}</div>;
}
