"use client";

// iOrbit 一级页 · 新风格（NSW3 P6）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/iorbit-new-style-proposal.html 的 build(mode) / homeMain / chatMain / convRight / composer
//   回答卡 iorbit-cards-new-style.html 的 att / item / prog / clar / refs2（映射见 iorbit-cards.ts）
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/inbox-iorbit-mobile.html 的 ioChat / ioHome(fresh) / ioList
// 数据与读写见 iorbit-live.tsx（沿用旧 iOrbit 的会话、发送、停止、实时通道、确认卡接口）。布局样式来自 orbit-ns/kit；加载文字的原位占位见 iorbit-loading.module.css。
import { useEffect, useLayoutEffect, useRef, useState, Fragment, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import loadingStyles from "./iorbit-loading.module.css";
import "../kit/ns-ext-iorbit.css";
import "../kit/ns-ext-global.css";
import "../kit/ns-mobile-ext-mwg.css";
import "../kit/ns-ext-iost.css";
import "./iorbit-fullscreen.css";
import { NS_IORBIT_FROM, useNsIOrbitSlideUp } from "./iorbit-open";
import { useIofKeyboard } from "./iorbit-keyboard";

import { Orbit2026Scope } from "../../orbit-2026/ui";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useDismiss, usePlace } from "../network/NsNetworkFilters";
import { NsShell } from "../NsShell";
import { NsBone } from "../ns-loading";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import type { NsAtt, NsAttItem, NsBtn, NsConvRow, NsIOrbitVM, NsPart, NsRich, NsTurn } from "./iorbit-vm";
import { Av } from "../ns-avatar";
import { NsInput, NsModal, NsSheet, useMobile } from "../overlays/ns-overlay";
import { NsIOrbitUsage } from "./NsIOrbitUsage";
import { IOrbitSecondaryIcon } from "./iorbit-secondary-icon";
import { IO2 } from "./iorbit-secondary-copy";
import { nsUsesNewPalette, useNsPages } from "../ns-pages-context";
import { nsDesignFixtureOn } from "../ns-routes";
import { NsSearchIOrbitLandingDesktop, NsSearchIOrbitLandingMobile, NsSearchIOrbitLandingDock, type NsSearchLandingContext } from "../global/NsSearchIOrbitLanding";

type T = NsTextFn;

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/iorbit-new-style-proposal.json · 旧 iOrbit 同一句 orbit-2026/copy/iorbit.ts）———
export const IO_TX = {
  timesMonth: { ja: "回 今月", zh: "次 · 本月", en: "this month" },
  leftMonth: { ja: "今月あと {n} 回", zh: "本月还剩 {n} 次", en: "{n} left this month" },
  latest: { ja: "最新", zh: "最新", en: "Latest" },
  latestLine: { ja: "「{title}」 · {stamp}", zh: "「{title}」 · {stamp}", en: "“{title}” · {stamp}" },
  noConv: { ja: "まだ会話はありません", zh: "还没有对话", en: "No conversations yet" },
  noConvLeft: { ja: "左の入力欄から、最初の質問をどうぞ。", zh: "在左侧输入框提出第一个问题吧。", en: "Ask your first question in the box on the left." },
  noConvAbove: { ja: "上の入力欄から、最初の質問をどうぞ。", zh: "在上面的输入框问第一个问题吧。", en: "Ask your first question in the box above." },
  noMatch: { ja: "一致する会話はありません", zh: "没有匹配的对话", en: "No matching conversations" },
  readFailed: { ja: "会話を読み込めませんでした。", zh: "无法读取对话。", en: "Could not load conversations." },
  retry: { ja: "再試行", zh: "重试", en: "Retry" },
  newChat: { ja: "新しい会話", zh: "新对话", en: "New chat" },
  subtitle: { ja: "人脈・イベント・予定を知っている秘書", zh: "熟悉你的人脉、活动和日程的助手", en: "Knows your network, events, plans" },
  anywhere: { ja: "どこからでも", zh: "随处唤起", en: "from anywhere" },
  greetName: { ja: "{name}さん、何をお手伝いしましょう？", zh: "{name}，需要我帮你做什么？", en: "{name}, what can I help with?" },
  greet: { ja: "こんにちは、何をお手伝いしましょう？", zh: "你好，需要我帮你做什么？", en: "Hi, what can I help with?" },
  intro: { ja: "人脈やイベント、プランのこと。iOrbit に聞いてください。", zh: "人脉、活动、计划，都可以问 iOrbit。", en: "Ask iOrbit about your network, events or plan." },
  can: { ja: "iOrbit ができること", zh: "iOrbit 能帮你做什么", en: "What iOrbit can do" },
  placeholder: { ja: "質問・依頼を入力", zh: "输入问题或请求", en: "Type a question or request" },
  placeholderMore: { ja: "続けて質問・依頼を入力", zh: "继续提问或提出请求", en: "Ask a follow-up" },
  ask: { ja: "質問する", zh: "提问", en: "Ask" },
  addContext: { ja: "コンテキストを追加", zh: "添加上下文", en: "Add context" },
  dictate: { ja: "音声で入力", zh: "语音输入", en: "Dictate" },
  dictating: { ja: "音声入力を止める", zh: "停止语音输入", en: "Stop dictation" },
  privacy: { ja: "メール・メッセージは下書きまで。送信はあなたが行います。", zh: "邮件和消息只写到草稿，发送由你来做。", en: "Emails and messages stop at a draft. You do the sending." },
  conv: { ja: "会話", zh: "对话", en: "Chats" },
  newShort: { ja: "新規", zh: "新建", en: "New" },
  search: { ja: "会話を検索", zh: "搜索对话", en: "Search chats" },
  more: { ja: "もっと見る", zh: "查看更多", en: "Show more" },
  loadingMore: { ja: "読み込み中…", zh: "正在加载…", en: "Loading…" },
  all: { ja: "すべて", zh: "全部", en: "All" },
  monthChats: { ja: "今月の会話", zh: "本月对话", en: "Chats this month" },
  timesU: { ja: "回", zh: "次", en: "" },
  leftN: { ja: "あと {n} 回", zh: "还剩 {n} 次", en: "{n} left" },
  copy: { ja: "コピー", zh: "复制", en: "Copy" },
  copied: { ja: "コピーしました", zh: "已复制", en: "Copied" },
  stop: { ja: "停止", zh: "停止", en: "Stop" },
  list: { ja: "会話リスト", zh: "对话列表", en: "Chat list" },
  pin: { ja: "ピン留め", zh: "置顶", en: "Pin" },
  unpin: { ja: "ピン留めを外す", zh: "取消置顶", en: "Unpin" },
  rename: { ja: "名前を変更", zh: "重命名", en: "Rename" },
  copyLink: { ja: "共有用にコピー", zh: "复制分享链接", en: "Copy link" },
  moveGroup: { ja: "{group} に移動", zh: "移至{group}", en: "Move to {group}" },
  removeGroup: { ja: "グループから外す", zh: "移出分组", en: "Remove from group" },
  delete: { ja: "削除", zh: "删除", en: "Delete" },
  actions: { ja: "{title} の操作", zh: "{title}的操作", en: "Actions for {title}" },
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
  undo: { ja: "元に戻す", zh: "撤销", en: "Undo" },
  pageContext: { ja: "このページを文脈に含める", zh: "将此页面加入上下文", en: "Include this page as context" },
  back: { ja: "iOrbit", zh: "iOrbit", en: "iOrbit" },
  noneYet: { ja: "まだありません", zh: "暂无", en: "None yet" },
  information: { ja: "iOrbit が使う情報", zh: "iOrbit 使用的信息", en: "Information iOrbit uses" },
  settings: { ja: "設定", zh: "设置", en: "Settings" },
  currentGoal: { ja: "現在の目標", zh: "当前目标", en: "Current goal" },
  lookingFor: { ja: "求めていること", zh: "在寻找", en: "Looking for" },
  monthSummary: { ja: "今月 {used} 回 · あと {left} 回", zh: "本月 {used} 次 · 还剩 {left} 次", en: "{used} this month · {left} left" },
  // 12-05 建议叠放（iorbit-new-style-proposal.html 画板 5–12 字段表；手机 inbox-iorbit-mobile.html 19–26）
  fold: { ja: "たたむ", zh: "收起", en: "Collapse" },
  sugFollow: { ja: "要フォロー {n} 人", zh: "待跟进 {n} 人", en: "{n} to follow up" },
  sugTasks: { ja: "未完了のタスク {n} 件", zh: "未完成任务 {n} 件", en: "{n} open tasks" },
  sugTask1: { ja: "未完了のタスク {n} 件", zh: "未完成任务 {n} 件", en: "{n} open task" },
  sugEvents: { ja: "これから {n} 件", zh: "即将举行 {n} 场", en: "{n} upcoming" },
  history: { ja: "会話の履歴", zh: "对话记录", en: "Chat history" },
} satisfies Record<string, NsText>;

const GROUP_TX: Record<string, NsText> = {
  older: { ja: "それ以前", zh: "更早", en: "Earlier" },
  pinned: { ja: "ピン留め", zh: "置顶", en: "Pinned" },
  today: { ja: "今日", zh: "今天", en: "Today" },
  week: { ja: "今週", zh: "本周", en: "This week" },
};

/** 设计稿 SUG：4 个建议（图标 + 一句）；点了直接发 q（旧 iOrbit 同一组问题）。 */
export const IO_SUGGESTIONS: readonly { icon: string; label: NsText; q: NsText }[] = [
  { icon: "users", label: { ja: "今、誰に連絡すべき？", zh: "现在该联系谁？", en: "Who should I contact now?" }, q: { ja: "今、誰に連絡すべきか、理由と次の一歩を教えて。", zh: "现在该联系谁？告诉我原因和下一步。", en: "Who should I contact now? Tell me why and what to do next." } },
  { icon: "ticket", label: { ja: "参加する価値があるイベントは？", zh: "哪些活动值得参加？", en: "Which events are worth attending?" }, q: { ja: "参加する価値があるイベントを、理由とともに教えて。", zh: "推荐值得参加的活动并说明原因。", en: "Suggest events worth attending and explain why." } },
  { icon: "task", label: { ja: "関係の次の行動を整理して", zh: "帮我理清各段关系的下一步", en: "Sort out my next steps with people" }, q: { ja: "人脈との関係で次にすべきことを整理して。", zh: "整理人脉关系中接下来该做的事。", en: "Organize the next steps for my relationships." } },
  { icon: "flag", label: { ja: "新しいプランを考えたい", zh: "想做一个新计划", en: "Help me make a new plan" }, q: { ja: "新しい目標に向けたプランを考えるのを手伝って。", zh: "帮我为新目标制定计划。", en: "Help me plan for a new goal." } },
];
const CAN: readonly [string, NsText, NsText][] = [
  ["home", { ja: "ホーム", zh: "首页", en: "Home" }, { ja: "今日やること・判断待ちを整理します", zh: "整理今天要做的事和等你决定的事", en: "Sorts out today's to-dos and decisions" }],
  ["users", { ja: "人脈", zh: "人脉", en: "Network" }, { ja: "誰が何の力になれるかを答えます", zh: "告诉你谁能在什么事上帮到你", en: "Tells you who can help with what" }],
  ["ticket", { ja: "イベント", zh: "活动", en: "Events" }, { ja: "URL から行く価値を判定します", zh: "看链接判断值不值得去", en: "Judges from a link whether it's worth going" }],
  ["flag", { ja: "プラン", zh: "计划", en: "Plan" }, { ja: "話すべき人の整理と、方案の見直しを手伝います", zh: "帮你理清该找谁，并检查计划", en: "Helps you list who to talk to and review the plan" }],
];

const go = (fn?: () => void, disabled?: boolean) => (fn ? { role: "button" as const, tabIndex: disabled ? -1 : 0, "aria-disabled": disabled || undefined, onClick: disabled ? undefined : fn, onKeyDown: (e: React.KeyboardEvent) => { if (!disabled && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); fn(); } } } : {});

/* ── 输入条 ─────────────────────────────────────────────────────────── */

export interface NsComposer {
  secondary?: boolean;
  atLimit?: boolean;
  value: string;
  set(value: string, caret?: number): void;
  send(): void;
  /** 正在回答 / 页面文脈还没读到：不能发。 */
  disabled: boolean;
  inputRef: { current: HTMLTextAreaElement | null };
  onKeyDown?(e: React.KeyboardEvent<HTMLTextAreaElement>): boolean;
  /** ＋ = コンテキストを追加（@ 选记录，协议 3 才有）。 */
  plus?: { onClick(): void; expanded: boolean };
  /** 浏览器自带的语音输入（null = 还没检测，占位）。 */
  mic?: { supported: boolean | null; listening: boolean; toggle(): void };
  /** 记录选择器 / 已选记录（旧组件，NSW4 换新）。 */
  picker?: ReactNode;
  pickerMobile?: ReactNode;
  chips?: ReactNode;
  chipsMobile?: ReactNode;
  unavailable?: { busy?: boolean; retry(): void };
}

function ComposerInput({ c, placeholder }: { c: NsComposer; placeholder: string }) {
  // 电脑 / 手机两份 DOM 各有一个输入框：高度各自量；共用的 inputRef 指向看得见的那一个（聚焦、插入 @ 记录用）。
  const own = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = own.current;
    if (!el) return;
    if (el.offsetParent !== null) c.inputRef.current = el;
    // 12-05：从 1 行随内容长高，最多 6 行；再多就固定高度、框内滚动（照 Claude / ChatGPT）。
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || 20;
    const max = lh * 6 + (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    el.style.height = "0px"; el.style.height = `${Math.min(el.scrollHeight, max)}px`; el.style.overflowY = el.scrollHeight > max + 1 ? "auto" : "hidden";
  }, [c.value, c.inputRef]);
  return <textarea ref={own} onFocus={(e) => { c.inputRef.current = e.currentTarget; }} className="ta ns-ta" rows={1} aria-label={placeholder} placeholder={placeholder} value={c.value} disabled={c.disabled}
    onChange={(e) => c.set(e.target.value, e.target.selectionStart ?? e.target.value.length)}
    onKeyDown={(e) => {
      if (c.onKeyDown?.(e)) return;
      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); c.send(); }
    }} />;
}

/** 电脑 .cmpz（受信箱同一个 Composer）；手机 .mw-cmp。 */
/** fs = 手机全屏临时界面（画板 19–26）：发送 = 36 正圆，只有图标。 */
function Composer({ c, t, placeholder, mobile, fs = false }: { c: NsComposer; t: T; placeholder: NsText; mobile?: boolean; fs?: boolean }) {
  const ib = mobile ? "ib3" : "ib3 xs";
  const canSend = !c.disabled && Boolean(c.value.trim());
  return (
    <div className={`${mobile ? "mw-cmp" : "cmpz"}${(c.atLimit || c.unavailable) ? mobile ? " off" : " gl-off" : ""} ns-cmp${!mobile || fs ? " io-cmp" : ""}`}>
      {c.plus ? <span className={`${ib}${c.plus.expanded ? " on" : ""}`} title={t(IO_TX.addContext)} aria-label={t(IO_TX.addContext)} aria-expanded={c.plus.expanded} {...go(c.plus.onClick, c.disabled)}><I n="plus" /></span> : null}
      <ComposerInput c={c} placeholder={t(placeholder)} />
      {c.mic?.supported === null ? <span className={ib} aria-hidden style={{ visibility: "hidden" }}><I n="mic" /></span> : null}
      {c.mic?.supported ? <span className={`${ib}${c.mic.listening ? " on" : ""}`} title={t(c.mic.listening ? IO_TX.dictating : IO_TX.dictate)} aria-label={t(c.mic.listening ? IO_TX.dictating : IO_TX.dictate)} aria-pressed={c.mic.listening} {...go(c.mic.toggle, c.disabled)}><I n="mic" /></span> : null}
      {fs ? <span className="btn3 p snd" aria-label={t(IO_TX.ask)} data-orbit-agent-submit="true" {...go(c.send, !canSend)}><I n="send" /></span>
        : <span className={mobile && c.secondary ? "go" : "btn3 p"} aria-label={t(IO_TX.ask)} data-orbit-agent-submit="true" {...go(c.send, !canSend)}><I n="send" />{mobile && c.secondary ? null : t(IO_TX.ask)}</span>}
    </div>
  );
}

/* ── 建议叠放（iost）· 额度圈 ─────────────────────────────────────────── */

/** 四种建议卡（字段表顺序 1→4）：follow = IO_SUGGESTIONS[0]、tasks = [2]、events = [1]、plan = [3]。n = 说明里的计数（null = 读不到，说明不画）。 */
export type NsIOrbitSuggestKey = "follow" | "tasks" | "events" | "plan";
export interface NsIOrbitSuggestion { key: NsIOrbitSuggestKey; n: number | null }
const SUG_OF: Record<NsIOrbitSuggestKey, number> = { follow: 0, tasks: 2, events: 1, plan: 3 };
const sugNote = (s: NsIOrbitSuggestion, t: T): string | null => s.n === null || s.key === "plan" ? null
  : t(s.key === "follow" ? IO_TX.sugFollow : s.key === "events" ? IO_TX.sugEvents : s.n === 1 ? IO_TX.sugTask1 : IO_TX.sugTasks, { n: s.n });

const EASE_STD = "cubic-bezier(.2,0,0,1)";
/** 画板 5–12 / 19–26：≥2 收起（露 1 张 + 2 条边 + 「+N ⌄」），点开 = 列表 +「たたむ」；1 张 = 直接可点；0 张 = 不画。
 *  动效简单版（12-05 定）：展开 = 高度 200ms + 第 2 张起淡入；收起 = 反向；减少动效时不做动画。 */
function SuggestStack({ items, t, page, disabled, onPick, initialOpen = false }: { items: readonly NsIOrbitSuggestion[]; t: T; page: boolean; disabled: boolean; onPick(q: string): void; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  const n = items.length;
  const toggle = (next: boolean) => { from.current = ref.current?.getBoundingClientRect().height ?? null; setOpen(next); };
  useLayoutEffect(() => {
    const el = ref.current, h0 = from.current;
    from.current = null;
    if (!el || h0 === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof el.animate !== "function") return;
    const h1 = el.getBoundingClientRect().height;
    el.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 200, easing: EASE_STD });
    const rest = [...el.querySelectorAll<HTMLElement>(".sc:not(.t0), .hd")];
    for (const c of rest) c.animate(open ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 1 }], { duration: 200, easing: EASE_STD });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) toggle(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") toggle(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  if (!n) return null;
  const collapsed = n > 1 && !open;
  const cls = n === 1 ? "iost one" : open ? "iost exp" : `iost col n${Math.min(n, 3)}`;
  return (
    <div ref={ref} className={`${cls}${page ? " pg" : ""}`} data-n={n} {...(collapsed ? go(() => toggle(true)) : {})} aria-expanded={n > 1 ? open : undefined}>
      {n > 1 ? <div className="hd"><span className="btn3 xs" data-fold {...go(() => toggle(false))}>{t(IO_TX.fold)}<I n="down" /></span></div> : null}
      {items.map((s, k) => {
        const sug = IO_SUGGESTIONS[SUG_OF[s.key]]!;
        const note = sugNote(s, t);
        return (
          <div key={s.key} className={`sc${note ? "" : " s0"}${k === 0 ? " t0" : ` k${Math.min(k, 3)}`}`} {...(collapsed ? {} : go(() => onPick(t(sug.q)), disabled))}>
            <span className="ic"><I n={sug.icon} /></span>
            <span className="tx"><b>{t(sug.label)}</b>{note ? <span>{note}</span> : null}</span>
            <span className="r">{k === 0 && collapsed ? <>+{n - 1}<I n="down" /></> : <I n="right" />}</span>
          </div>
        );
      })}
    </div>
  );
}

/** 历史抽屉（画板 24）：从左滑出 220ms + 遮罩淡入，关闭反向（播完才卸载）；减少动效 / 一打开就是开着的（直开、门禁）不播。 */
function IofDrawer({ open, onClose, label, children }: { open: boolean; onClose(): void; label: string; children: ReactNode }) {
  const [shown, setShown] = useState(open);
  const first = useRef(open);
  const openRef = useRef(open);
  openRef.current = open;
  const ovl = useRef<HTMLDivElement>(null);
  const dr = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) setShown(true); }, [open]);
  useLayoutEffect(() => {
    if (!shown) return;
    if (first.current) { first.current = false; if (open) return; }
    const still = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = (el: HTMLElement | null, frames: Keyframe[]) => (!still && el && typeof el.animate === "function" ? el.animate(frames, { duration: 220, easing: EASE_STD, direction: open ? "normal" : "reverse", fill: "both" }) : null);
    const a = play(dr.current, [{ transform: "translateX(-100%)" }, { transform: "none" }]);
    play(ovl.current, [{ opacity: 0 }, { opacity: 1 }]);
    if (open) return;
    if (!a) { setShown(false); return; }
    const done = () => { if (!openRef.current) setShown(false); };
    a.finished.then(done, done);
  }, [open, shown]);
  if (!shown) return null;
  return <>
    <div ref={ovl} className="iof-ovl" aria-hidden="true" onClick={onClose} />
    <div ref={dr} className="iof-dr" role="dialog" aria-modal="true" aria-label={label}>{children}</div>
  </>;
}

/** 额度圈（画板 19）：数字 = 本月剩余次数；弧 = 剩余比例；剩 ≤ 10 次 = 警示色；点开 = 现有用量面板。3 位起加 d3/d4 缩字（frame.css）。 */
function QuotaRing({ left, total, t, onOpen, anchor }: { left: number; total: number; t: T; onOpen(): void; anchor: React.RefObject<HTMLSpanElement | null> }) {
  const r = 12.5, c = 2 * Math.PI * r, p = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  return (
    <span ref={anchor} className={`ib3 iof-ring${left <= 10 ? " low" : ""}${String(left).length > 2 ? ` d${Math.min(String(left).length, 4)}` : ""}`} title={t(IO_TX.leftMonth, { n: left })} aria-label={t(IO_TX.leftMonth, { n: left })} {...go(onOpen)}>
      <svg className="rg" viewBox="0 0 28 28" aria-hidden="true"><circle className="tr" cx="14" cy="14" r={r} /><circle className="ar" cx="14" cy="14" r={r} strokeDasharray={`${(c * p).toFixed(1)} ${c.toFixed(1)}`} /></svg>
      <b>{left}</b>
    </span>
  );
}

/* ── 回答 ───────────────────────────────────────────────────────────── */

const rich = (text: NsRich) => (typeof text === "string" ? text : text.map((seg, i) => (typeof seg === "string" ? <span key={i}>{seg}</span> : <b key={i}>{seg.b}</b>)));

function Btn({ b, t }: { b: NsBtn; t: T }) {
  return <span className={`btn3 xs${b.primary ? " p" : ""}`} {...go(b.onClick, b.disabled)}>{b.icon ? <I n={b.icon} /> : null}{t(b.label)}</span>;
}

function AttItem({ it, t, mobile = false, secondary = false }: { it: NsAttItem; t: T; mobile?: boolean; secondary?: boolean }) {
  return (
    <>
      <div className={`ati${it.go ? " go" : ""}`} {...(it.go ? go(it.go) : {})} data-orbit-answer-card={it.key}>
        {it.initial ? <Av cls={mobile && secondary ? "avM" : "avM xs"} t={it.initial} /> : null}
        <div className="tx"><b>{it.title}</b>{it.meta ? <span>{it.meta}</span> : null}</div>
        {it.add ? <Btn b={it.add} t={t} /> : null}
        {it.mark && !it.status ? <span className={`mk2 ${it.mark.kind}`}><I n={it.mark.icon} />{t(it.mark.label)}</span> : null}
        {it.status ? secondary ? <span className={mobile ? `mw-st ${it.status.kind === "offer" ? "acc" : "k"}` : `mk2 ${it.status.kind === "offer" ? "add" : "del"}`}>{mobile ? null : <I n={it.status.kind === "offer" ? "check" : "x"} />}{t(it.status.label)}</span> : <span className={`ptag ${it.status.kind}`}>{t(it.status.label)}</span> : null}
        {it.review?.map((b, i) => <Btn key={i} b={b} t={t} />)}
        {it.remove ? <span className="ib3 xs" title={t({ ja: "この項目を外す", zh: "去掉这一项", en: "Remove this item" })} aria-label={t({ ja: "この項目を外す", zh: "去掉这一项", en: "Remove this item" })} {...go(it.remove)}><I n="x" /></span> : null}
        {it.go ? <I n="right" /> : null}
      </div>
    </>
  );
}

/** AttachmentCard（.att）：头 / 身 / 脚。 */
export function Att({ a: given, t, m = false, secondary = false }: { a: NsAtt; t: T; m?: boolean; secondary?: boolean }) {
  const a = m && given.mobile ? { ...given, ...given.mobile } : given;
  const body = Boolean(a.banner || a.kv?.length || a.pl?.length || a.items?.length || a.draft);
  return (
    <>
      <div className={`att${a.dim ? " ns-dim" : ""}`} data-orbit-agent-card={a.key}>
        <div className="ah"><I n={a.icon} /><b>{t(a.title)}</b>{a.n ? <span className="n">{t(a.n)}</span> : null}<span className="sp" />{a.results ? <span className={m ? "mw-pips" : "gl3-pips"}>{a.results.map((done,i) => <i key={i} className={m ? done ? "on" : "" : done ? "d" : "x"} />)}</span> : null}{a.chip ? <span className={`ptag ${m && secondary && a.chip.kind === "offer" ? "goal" : a.chip.kind}`}>{t(a.chip.label)}</span> : null}</div>
        {body ? (
          <div className={`ab${a.draft ? " drf2" : ""}`}>
            {a.banner ? <p className="pl">{t(a.banner)}</p> : null}
            {a.kv?.map((row, i) => <div key={i} className="kvr"><span>{t(row.label)}</span><b>{row.value}</b></div>)}
            {a.pl?.map((line, i) => <p key={i} className="pl">{line}</p>)}
            {a.items?.map((it) => <AttItem key={it.key} it={it} t={t} mobile={m} secondary={secondary} />)}
            {a.draft ? <><b>{a.draft.subject}</b><p>{a.draft.body}</p></> : null}
          </div>
        ) : null}
        {a.more ? <div className="af"><span className="sp" /><Btn b={a.more} t={t} /></div> : null}
        {a.basis ? <div className={m ? "ab" : "ab gl-why"} data-orbit-agent-basis><div className={m ? "mw-line" : "sect"}>{t(IO2.basis)}</div>{a.basis.links.map((link, index) => <div key={index} className="ati go" {...go(link.go)}><span className={m ? "mw-ic" : "gl-ico"}><I n={link.icon} /></span><div className="tx"><b>{link.title}</b></div><I n="right" /></div>)}</div> : null}
      {a.foot ? (
          <div className="af">
            {a.foot.note !== undefined ? m && secondary && a.foot.noteIcon === "lock" ? <span className="nt" /> : <span className="nt">{a.foot.noteIcon === "lock" ? <I n="lock" /> : a.foot.noteIcon === "spin" ? <span className="spin s" /> : a.foot.noteIcon === "check" ? <I n="check" /> : null}{t(a.foot.note)}</span> : null}
            {a.foot.link ? <a className="lk2" {...go(a.foot.link.onClick)}>{t(a.foot.link.label)} <I n="right" /></a> : null}
            <span className="sp" />
            {a.foot.buttons.map((b, i) => <Btn key={i} b={b} t={t} />)}
          </div>
        ) : null}
      </div>
      {a.after ? <div className={`note2${a.after.tone === "bad" ? " ns-bad" : ""}`} role={a.after.tone === "bad" ? "alert" : "status"}>{t(a.after.text)}</div> : null}
    </>
  );
}

function CopyBtn({ text, t, secondary = false }: { text: string; t: T; secondary?: boolean }) {
  const [done, setDone] = useState(false);
  return <span className="ib3 xs" title={t(done ? IO_TX.copied : IO_TX.copy)} aria-label={t(done ? IO_TX.copied : IO_TX.copy)} {...go(() => { void navigator.clipboard?.writeText(text).then(() => { setDone(true); window.setTimeout(() => setDone(false), 1500); }).catch(() => undefined); })}>{secondary ? <IOrbitSecondaryIcon name="copy" /> : <I n="layers" />}</span>;
}

export function Part({ p, t, m = false, secondary = false }: { p: NsPart; t: T; m?: boolean; secondary?: boolean }) {
  const { language } = useOrbitLanguage();
  switch (p.t) {
    case "concl": return m && secondary ? <div className="mw-band"><p>{rich(p.text)}</p></div> : <div className="concl" data-orbit-answer-conclusion>{rich(p.text)}</div>;
    case "p": return m && secondary ? <div className="mw-md"><p>{p.text}</p></div> : <div className="concl">{p.text}</div>;
    case "pts": return <ul className="pts2">{p.items.map((item, i) => <li key={i}>{item.head ? <><b>{item.head}</b>{"　"}</> : null}{item.text}</li>)}</ul>;
    case "att": return <Att a={p.att} t={t} m={m} secondary={secondary} />;
    case "prog": return secondary && p.phase !== undefined ? m ? <div className="card mw-stack" role="status"><div className="mw-empty inl"><span className="mw-prog run"><i className="spin" /><span>{t(p.text)}</span></span>{p.stop ? <span className="btn3 xs" {...go(p.stop)}>{t(IO_TX.stop)}</span> : null}</div><div className="mw-stk">{[0,1,2].map(i => <i key={i} className={i < (p.phase ?? 0) ? "" : i === (p.phase ?? 0) ? "cur" : "e"} style={{ ...(i < (p.phase ?? 0) ? { ["--c" as string]: "var(--acc)" } : {}), width: "calc((100% - 4px) / 3)" }} />)}</div></div> : <div className="prog gl3-prog" role="status"><div className="gl3-pt"><div className="r"><span className="spin" /><span>{t(p.text)}</span><span className="sp" />{p.stop ? <span className="btn3 xs" {...go(p.stop)}>{t(IO_TX.stop)}</span> : null}</div><div className="gl3-ph">{[0,1,2].map(i => <i key={i} className={i < (p.phase ?? 0) ? "d" : i === (p.phase ?? 0) ? "n" : ""} />)}</div><span className="mut">{t(IO2.progressNote)}</span></div></div> : <div className="prog" role="status"><span className="spin" /><span>{t(p.text)}</span><span className="mut">{t(p.note)}</span><span className="sp" />{p.stop ? <span className="btn3 xs" {...go(p.stop)}>{t(IO_TX.stop)}</span> : null}</div>;
    case "clar": return (
      <div className="clar" data-orbit-agent-options>
        {p.question ? <div className="concl">{p.question}</div> : null}
        <div className="sugs l">{p.options.map((o) => <span key={o.key} className={`sug${o.on ? " on" : ""}`} aria-pressed={o.on} {...go(o.onClick, p.disabled)}>{o.label}</span>)}</div>
        {p.hint ? <div className="note2">{t(p.hint)}</div> : null}
      </div>
    );
    case "refs": if (m && secondary) return <div className="mw-line"><span className="mw-note">{p.text ? <I n="book" /> : null}<span>{p.go ? <a {...go(p.go)}>{p.text}</a> : p.text}</span>{p.chips?.map(chip => chip.go ? <a key={chip.key} className="lk2" {...go(chip.go)}>{chip.text}</a> : <span key={chip.key}>{chip.text}</span>)}</span><span className="sp" />{p.copy ? <CopyBtn text={p.copy} t={t} secondary={secondary} /> : null}</div>; return (
      <div className="refs2" data-orbit-agent-basis>
        {p.text ? <I n="book" /> : null}
        {p.text ? (p.go ? <a {...go(p.go)}>{p.text}</a> : secondary ? p.text : <span>{p.text}</span>) : null}
        {p.chips?.map((c) => (c.go ? <a key={c.key} className="lk2" {...go(c.go)}>{c.text}</a> : <span key={c.key}>{c.text}</span>))}
        <span className="sp" />{p.copy ? <CopyBtn text={p.copy} t={t} secondary={secondary} /> : null}
      </div>
    );
    case "line": return <div className={`note2${p.tone === "bad" ? " ns-bad" : ""}`} role={p.tone === "bad" ? "alert" : "status"}>{t(p.text)}</div>;
    case "el": return <>{p.node}</>;
    case "node": return <Orbit2026Scope language={language}>{p.node}</Orbit2026Scope>;
  }
}

function Turn({ turn, t, m = false, secondary = false }: { turn: NsTurn; t: T; m?: boolean; secondary?: boolean }) {
  if (m && secondary) {
    if (turn.who === "me") return <div className="msgs mw-msgs"><div className="bb me"><div className="bt">{turn.text}</div></div>{turn.queued ? <div className="note2" role="status"><I n="clock" />{t(turn.queued)}</div> : null}</div>;
    if (turn.parts.every(part => part.t === "p" || part.t === "pts")) return <div className="mw-md">{turn.parts.map((part,i) => part.t === "p" ? <p key={i}>{part.text}</p> : part.t === "pts" ? <ul key={i}>{part.items.map((item,j) => <li key={j}>{item.head ? <b>{item.head}</b> : null}{item.text}</li>)}</ul> : null)}</div>;
    return <>{turn.parts.map((part,i) => <Part key={i} p={part} t={t} m secondary />)}</>;
  }
  if (turn.who === "me") return <><div className="q" data-orbit-iorbit-message><div className="bt">{turn.text}</div></div>{turn.queued ? <div className="note2" role="status"><I n="clock" />{t(turn.queued)}</div> : null}</>;
  return <div className="ans" data-orbit-iorbit-message>{turn.parts.map((p, i) => <Part key={i} p={p} t={t} m={m} secondary={secondary} />)}</div>;
}

/* ── 会话列表 ───────────────────────────────────────────────────────── */

export interface NsConvMenu {
  pinned(id: string): boolean;
  togglePin(id: string): void;
  rename(id: string, title: string): void;
  copyLink(id: string): void;
  remove(id: string): void;
  groups: readonly { id: string; name: string }[];
  inGroup(id: string): boolean;
  moveTo(id: string, groupId: string | null): void;
}

export interface NsIOrbitActions {
  /** 手机全屏的 ×（示例数据 / 测试可替换）；不给 = 回到打开前那一页。 */
  closeFullScreen?(): void;
  secondary?: boolean;
  initialRowOverlay?: "menu" | "rename";
  initialRowId?: string;
  newChat(): void;
  pick(id: string): void;
  suggest(query: string): void;
  search: string;
  setSearch(value: string): void;
  more(): void;
  retryList(): void;
  menu: NsConvMenu | null;
  composer: NsComposer;
  context: { on: boolean; text: NsMsg; toggle(): void; error?: NsMsg | null } | null;
  /** Search prefill only; the owner retains the composer and context loader. */
  searchLanding?: { query: string; context: NsSearchLandingContext };
  toast: { text: NsMsg; undo?: () => void; tone?: "bad" } | null;
  /** 删除确认（旧 ConfirmDialog，NSW4 global-overlays 换新）。 */
  dialogs?: ReactNode;
  deleteConfirmation?: { id?: string; title: string; detail?: string; busy: boolean; confirm(): void; cancel(): void };
  mobileList: boolean;
  setMobileList(open: boolean): void;
}

/** 「名前を変更」：行内输入（Enter 保存 / Esc 取消）。 */
function RenameInput({ row, onDone, menu }: { row: NsConvRow; onDone(): void; menu: NsConvMenu }) {
  const t = useNsText();
  const [value, setValue] = useState(row.title);
  const edit = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { edit.current?.querySelector("input")?.select(); }, []);
  const save = () => { if (value.trim()) { menu.rename(row.id, value.trim()); onDone(); } };
  return <div ref={edit} className="gl-ren" onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") { e.stopPropagation(); onDone(); } }}>
    <NsInput value={value} onChange={setValue} label={t(IO_TX.rename)} autoFocus />
    <span className="btn3 xs p" {...go(save, !value.trim())}>{t(IO2.save)}</span>
  </div>;
}

function menuItems(row: NsConvRow, menu: NsConvMenu, t: T, rename: () => void): { key: string; label: string; icon: string; run(): void }[] {
  return [
    { icon: "pin", key: "pin", label: t(menu.pinned(row.id) ? IO_TX.unpin : IO_TX.pin), run: () => menu.togglePin(row.id) },
    { icon: "edit", key: "rename", label: t(IO_TX.rename), run: rename },
    { icon: "copy", key: "copy", label: t(IO_TX.copyLink), run: () => menu.copyLink(row.id) },
    ...menu.groups.map((g) => ({ icon: "folder", key: `g:${g.id}`, label: t(IO_TX.moveGroup, { group: g.name }), run: () => menu.moveTo(row.id, g.id) })),
    ...(menu.inGroup(row.id) ? [{ icon: "list", key: "ungroup", label: t(IO_TX.removeGroup), run: () => menu.moveTo(row.id, null) }] : []),
    { icon: "trash", key: "delete", label: t(IO_TX.delete), run: () => menu.remove(row.id) },
  ];
}

/** 电脑：行上右键 → .pop 菜单（global-overlays 稿的 .mi 行）。 */
function RowMenu({ row, anchor, menu, onClose, onRename, t }: { row: NsConvRow; anchor: React.RefObject<HTMLElement | null>; menu: NsConvMenu; onClose(): void; onRename(): void; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  usePlace(true, anchor, pop);
  useDismiss(true, onClose, [pop]);
  useEffect(() => {
    const node = pop.current;
    if (!node) return;
    const trigger = anchor.current;
    const ownerRow = trigger?.closest<HTMLElement>("[data-orbit-iorbit-history-row]");
    const items = () => Array.from(node.querySelectorAll<HTMLElement>('[role="menuitem"]'));
    items()[0]?.focus();
    const key = (event: globalThis.KeyboardEvent) => {
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLElement);
      const next = event.key === "ArrowDown" ? (index + 1) % list.length : event.key === "ArrowUp" ? (index - 1 + list.length) % list.length : event.key === "Home" ? 0 : event.key === "End" ? list.length - 1 : -1;
      if (next >= 0) { event.preventDefault(); list[next]?.focus(); }
      if (event.key === "Tab") onClose();
    };
    node.addEventListener("keydown", key);
    return () => { node.removeEventListener("keydown", key); (trigger?.isConnected ? trigger : ownerRow)?.focus(); };
  }, [anchor, onClose]);
  return (
    <><div className="ovl gl-clear ns-x-global" onClick={onClose} /><div className="pop ns-x-global" ref={pop} role="menu" aria-label={t(IO_TX.actions, { title: row.title })} style={{ width: 232 }}>
      <div className="mlab">{t(IO_TX.actions, { title: row.title })}</div>
      {menuItems(row, menu, t, onRename).map((m) => <Fragment key={m.key}>{m.key === "delete" ? <div className="sep" /> : null}<div className={`mi${m.key === "delete" ? " dng" : ""}`} {...go(() => { onClose(); m.run(); })} role="menuitem"><IOrbitSecondaryIcon name={m.icon} />{m.label}</div></Fragment>)}
    </div></>
  );
}

function ConvRowD({ row, act, t }: { row: NsConvRow; act: NsIOrbitActions; t: T }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [hover, setHover] = useState(false);
  const [menu, setMenu] = useState(act.initialRowOverlay === "menu" && act.initialRowId === row.id);
  const [renaming, setRenaming] = useState(act.initialRowOverlay === "rename" && act.initialRowId === row.id);
  if (renaming && act.menu) return <RenameInput row={row} menu={act.menu} onDone={() => setRenaming(false)} />;
  return (
    <>
      <div className={`cvr${menu || hover || row.id === act.deleteConfirmation?.id ? " gl-hov" : row.on ? " on" : ""}`} data-orbit-iorbit-history-row onFocus={() => setHover(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null) && !menu) setHover(false); }} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} {...go(() => act.pick(row.id))} aria-current={row.on || undefined}
        onContextMenu={act.menu ? (e) => { e.preventDefault(); setMenu(true); } : undefined}><span>{row.title}</span>{act.menu && (menu || hover) ? <span ref={ref} className="ib3 xs anc" aria-label={t(IO_TX.actions, { title: row.title })} {...go(() => setMenu(true))} onClick={(e) => { e.stopPropagation(); setMenu(true); }} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setMenu(true); } }}><I n="more" /></span> : <em>{row.stamp}</em>}</div>
      {menu && act.menu ? <RowMenu row={row} anchor={ref} menu={act.menu} t={t} onClose={() => setMenu(false)} onRename={() => setRenaming(true)} /> : null}
    </>
  );
}

/** 设计稿的搜索框是一段文字：文字照画，透明 input 盖在整个框上接收输入（product.css .ns-srch，同人脈 / Task 页）。 */
function SearchBox({ cls, value, placeholder, onChange, inputRef, children, wrapText }: { cls: string; value: string; placeholder: string; onChange: (v: string) => void; inputRef?: React.Ref<HTMLInputElement>; children?: ReactNode; wrapText?: boolean }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement & HTMLDivElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  const shown = value || placeholder;
  const inner = <>
    <I n="search" />
    {wrapText ? <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{shown}</span> : <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{shown}</span>}
    {children}
    <input ref={inputRef} className="ns-srch-in" type="text" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onChange(""); }} />
  </>;
  return wrapText ? <span className={`${cls} ns-srch`} ref={box}>{inner}</span> : <div className={`${cls} ns-srch`} ref={box}>{inner}</div>;
}

function ConvCard({ vm, act, t, searchRef }: { vm: NsIOrbitVM; act: NsIOrbitActions; t: T; searchRef: React.RefObject<HTMLInputElement | null> }) {
  return (
    <div className="card listcard conv" aria-label={t(IO_TX.list)}>
      <div className="ch"><b>{t(IO_TX.conv)}</b><span className="sp" /><span className="btn3 xs" {...go(act.newChat)}><I n="plus" />{t(IO_TX.newShort)}</span></div>
      {/* 读取中（还不知道有没有对话）：只留标题行，不先画搜索框和空列表（12-01：首次打开会先闪一个空的搜索框）。 */}
      {vm.noConversations ? <div className="none2 sm"><I n="sparkle" /><b>{t(IO_TX.noConv)}</b><span>{t(IO_TX.noConvLeft)}</span></div> : vm.listState === "loading" && !vm.groups.length ? <ConversationBones /> : <>
        <SearchBox cls="lsrch in" value={act.search} placeholder={t(IO_TX.search)} onChange={act.setSearch} inputRef={searchRef}><kbd>/</kbd></SearchBox>
        <div className="lbody scroll" style={{ maxHeight: "none" }}>
          {vm.listState === "error" ? <div className="note2 ns-bad" role="alert">{t(IO_TX.readFailed)}<span className="btn3 xs" {...go(act.retryList)}>{t(IO_TX.retry)}</span></div> : null}
          {vm.listState === "ready" && !vm.groups.length ? <div className="note2">{t(IO_TX.noMatch)}</div> : null}
          {vm.groups.map((g) => <div key={g.key} role="group" aria-label={t(GROUP_TX[g.key]!)}>
            <div className="grp3">{g.key === "pinned" ? <I n="pin" /> : null}{t(GROUP_TX[g.key]!)}</div>
            {g.rows.map((row) => <ConvRowD key={row.id} row={row} act={act} t={t} />)}
          </div>)}
        </div>
        {vm.hasMore ? <div className="morex"><span className="btn3 xs" {...go(act.more, vm.loadingMore)}>{t(vm.loadingMore ? IO_TX.loadingMore : IO_TX.more)}</span></div> : null}
      </>}
    </div>
  );
}

/** 12-01 new-user board: read-only projection of the settings sources. */
function InformationCard({ information, pending = false, mobile = false, t }: { information: NsIOrbitVM["information"]; pending?: boolean; mobile?: boolean; t: T }) {
  if (!pending && (!information || (!information.goal && !information.asks.length))) return null;
  const rows = [
    { key: "goal", label: IO_TX.currentGoal, value: information?.goal },
    { key: "asks", label: IO_TX.lookingFor, value: information?.asks.join(" · ") },
  ];
  return <div className="card" aria-busy={pending || undefined} data-ns-iorbit-information><div className="ch"><b>{t(IO_TX.information)}</b><span className="sp" /><Link prefetch href="/app/settings/iorbit">{t(IO_TX.settings)}<I n="right" /></Link></div>
    {rows.filter(row => pending || row.value).map(row => <div key={row.key} className={mobile ? "mw-kv" : "kv2"}>
      {mobile ? <span className="l">{t(row.label)}</span> : <div className="l"><span>{t(row.label)}</span></div>}<div className="v">{pending ? <NsBone w="90%" h="1em" /> : row.value}</div>
    </div>)}
  </div>;
}

/* ── 手机 ──────────────────────────────────────────────────────────── */

/** hl=false：新会话页「会話」卡里的摘要行不标当前会话（手机稿 ioHome 的 convRows(…, false)）。 */
function MobileRow({ row, act, t, groupKey, onMenu, hl = true }: { row: NsConvRow; act: NsIOrbitActions; t: T; groupKey: string; onMenu(row: NsConvRow): void; hl?: boolean }) {
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null; x: number; y: number; opened: boolean }>({ timer: null, x: 0, y: 0, opened: false });
  const clearPress = () => { if (press.current.timer) clearTimeout(press.current.timer); press.current.timer = null; };
  useEffect(() => clearPress, []);
  if (act.secondary && hl) return <div className={`mw-row rd${row.on ? " on" : ""}`} {...go(() => { if (!press.current.opened) act.pick(row.id); press.current.opened = false; })}
    onPointerDown={event => { if (!act.menu || event.pointerType === "mouse") return; clearPress(); press.current = { timer: setTimeout(() => { press.current.opened = true; onMenu(row); }, 550), x: event.clientX, y: event.clientY, opened: false }; }}
    onPointerMove={event => { if (Math.abs(event.clientX - press.current.x) + Math.abs(event.clientY - press.current.y) > 10) clearPress(); }}
    onPointerUp={clearPress} onPointerCancel={clearPress}
    onContextMenu={act.menu ? e => { e.preventDefault(); clearPress(); onMenu(row); } : undefined}><div className="m"><b>{row.title}</b></div><span /><span className="r"><span>{row.stamp}</span></span></div>;
  return (
    <div className={`mw-mi${hl && row.on ? " cur" : ""}`} {...go(() => act.pick(row.id))} aria-current={row.on || undefined} onContextMenu={act.menu ? (e) => { e.preventDefault(); onMenu(row); } : undefined}>
      {groupKey === "pinned" ? <I n="pin" /> : <span className="blank" />}<span>{row.title}</span><em>{row.stamp}</em>
    </div>
  );
}

/** 手机：长按 / 右键一行 → 底部面板（受信箱 種類 面板同一结构）。 */
function RowSheet({ row, menu, onClose, onRename, t, active }: { row: NsConvRow; menu: NsConvMenu; onClose(): void; onRename(): void; t: T; active: boolean }) {
  const items = menuItems(row, menu, t, onRename);
  return <NsSheet title={row.title} sub={row.menuStamp ?? row.stamp} onClose={onClose} scope="ns-x-mwg" manageFocus={active}>
    <div className="mw-ml">{items.filter(m => m.key !== "delete").map(m => <div key={m.key} className="mw-mi" {...go(() => { onClose(); m.run(); })}><IOrbitSecondaryIcon name={m.icon} /><span>{m.label}</span></div>)}</div>
    <div className="mw-sep full" /><div className="mw-ml">{items.filter(m => m.key === "delete").map(m => <div key={m.key} className="mw-mi" {...go(() => { onClose(); m.run(); })}><IOrbitSecondaryIcon name={m.icon} /><span>{m.label}</span></div>)}</div>
  </NsSheet>;
}

function RenameSheet({ row, menu, close, active }: { row: NsConvRow; menu: NsConvMenu; close(): void; active: boolean }) {
  const t = useNsText();
  const [value, setValue] = useState(row.title);
  const edit = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (!active) return; const input = edit.current?.querySelector("input"); input?.focus({ preventScroll: true }); input?.select(); }, [active]);
  const save = () => { if (value.trim()) { menu.rename(row.id, value.trim()); close(); } };
  return <NsSheet title={t(IO_TX.rename)} onClose={close} scope="ns-x-mwg" manageFocus={active}>
    <div ref={edit} className="mw-form" onKeyDown={e => { if(e.key === "Enter" && !e.nativeEvent.isComposing) save(); }}><div className="fld"><NsInput value={value} onChange={setValue} label={t(IO_TX.rename)} /></div></div>
    <div className="mw-btns w"><span className="btnS" {...go(close)}>{t(IO2.cancel)}</span><span className="btnP" {...go(save, !value.trim())}>{t(IO2.save)}</span></div>
  </NsSheet>;
}

function MoreSentinel({ onMore }: { onMore(): void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) onMore(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onMore]);
  return <div className="mw-sk" ref={ref}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>;
}

/* ── 页面 ──────────────────────────────────────────────────────────── */

function ConversationBones({ mobile = false }: { mobile?: boolean }) {
  return <div aria-busy="true" data-ns-iorbit-loading="conversations">{[0, 1, 2].map(key => mobile
    ? <div className="mw-sk" key={key}><NsBone w={32} h={32} r="50%" /><div><NsBone w="80%" h={12} /><NsBone w="60%" h={12} /></div><NsBone w={32} h={12} /></div>
    : <div className="cvr" key={key}><NsBone w="70%" h="1lh" /><em><NsBone w="3em" h="1lh" /></em></div>)}</div>;
}

/** Keep the new-chat skeleton in the ready presenter; only saved threads use U1. */
export function NsIOrbitLoading({ name = null, composer: liveComposer }: { name?: string | null; composer?: NsComposer } = {}) {
  const t = useNsText();
  const params = useSearchParams();
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const noop = () => undefined;
  const composer: NsComposer = { ...liveComposer, value: "", set: noop, send: noop, disabled: true, inputRef };
  if (!params?.get("c") && !params?.get("session")) {
    const vm: NsIOrbitVM = { name, inChat: false, chat: null, turns: [], groups: [], noConversations: true, listState: "loading", hasMore: false, usage: null, usagePending: true, latest: null };
    const act: NsIOrbitActions = { menu: null, composer, context: null, mobileList: false, search: "", setSearch: noop, setMobileList: noop, newChat: noop, suggest: noop, pick: noop, more: noop, retryList: noop, toast: null };
    return <NsIOrbitView vm={vm} act={act} initialLoading />;
  }
  const thread = <div className="thr2" data-ns-iorbit-loading="thread" aria-busy="true">
    <div className="q"><NsBone w="12em" h="1lh" /></div>
    <div className="ans"><div className="concl"><NsBone w="90%" h="1lh" /></div><div className="concl"><NsBone w="70%" h="1lh" /></div></div>
  </div>;
  const desktop = <>
    <div className="phd"><div className="r1"><h2>iOrbit</h2></div><div className="r2"><div className="hm"><b className="num"><NsBone w="2em" h="1lh" /></b><span className="u">{t(IO_TX.timesMonth)}</span><span className="pill flat"><NsBone w="7em" h="1lh" /></span></div></div></div>
    <div className="ptabs"><div className="cvt"><b><NsBone w="12em" h="1lh" /></b></div><span className="sp" /><div className="tb"><span className="btn3" {...go(noop, true)}><I n="plus" />{t(IO_TX.newChat)}</span></div></div>
    <div className="grid" data-ns-iorbit-loading="initial" aria-busy="true">
      <div className="col"><div className="card io">{thread}<div className="cbot ns-cbot"><Composer c={composer} t={t} placeholder={IO_TX.placeholder} /></div></div></div>
      <div className="col"><div className="card listcard conv"><div className="ch"><b>{t(IO_TX.conv)}</b><span className="sp" /><span className="btn3 xs" {...go(noop, true)}><I n="plus" />{t(IO_TX.newShort)}</span></div><ConversationBones /></div></div>
    </div>
  </>;
  const mobile = <>
    <div className="mw-top"><h2>iOrbit</h2></div>
    <div className="mw-nav"><div className="t"><b><NsBone w="12em" h="1lh" /></b><span><NsBone w="16em" h="1lh" /></span></div><span className="ib3" aria-label={t(IO_TX.list)} {...go(noop, true)}><I n="list" /></span><span className="ib3" aria-label={t(IO_TX.newChat)} {...go(noop, true)}><I n="plus" /></span></div>
    <div className="card io" data-ns-iorbit-loading="initial" aria-busy="true"><ConversationBones mobile /></div>
  </>;
  return <NsShell active="sparkle" rootClass="ns-x-mwi ns-x-global ns-x-mwg" mainStyle={{ ["--rcol" as string]: "340px" }} main={desktop} mobile={mobile}
    mobileOverlay={<div className="mw-dock"><Composer c={composer} t={t} placeholder={IO_TX.placeholder} mobile /></div>} />;
}

/** Invisible text reserves the same wrapping and chip width as the ready content. */
function LoadingText({ loading, children }: { loading: boolean; children: ReactNode }) {
  if (!loading) return <>{children}</>;
  return <span className={loadingStyles.slot} aria-hidden="true"><span className={loadingStyles.hidden}>{children}</span><span className={loadingStyles.bone}><NsBone w="100%" h="1em" /></span></span>;
}

export function NsIOrbitView({ vm: ownerVM, act: ownerAct, autoMore = true, initialLoading = false, informationPending = false }: { vm: NsIOrbitVM; act: NsIOrbitActions; autoMore?: boolean; initialLoading?: boolean; informationPending?: boolean }) {
  const searchEnabled = nsUsesNewPalette(useNsPages());
  // search is fixture-only in nsEnabledPages(): its server-provided key also
  // carries the nsDesignFixtureOn("search") decision on shared dev servers.
  const fixtureOn = nsDesignFixtureOn("search", { NODE_ENV: process.env.NODE_ENV, ORBIT_REDESIGN_MOCK: process.env.NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE ?? (searchEnabled ? "ns-search" : "") });
  const [searchFixture, setSearchFixture] = useState<{ vm: NsIOrbitVM; context: NsSearchLandingContext; query: string } | null>(null);
  const [fixtureValue, setFixtureValue] = useState("");
  const [fixtureContextOn, setFixtureContextOn] = useState(true);
  const [fixtureClosed, setFixtureClosed] = useState(false);
  useEffect(() => {
    if (!searchEnabled || !fixtureOn || new URLSearchParams(window.location.search).get("nsg") !== "prefill") return;
    let alive = true;
    void import("../../../../../shared/mock/ns-design/global-search-landing").then(({ nsGlobalSearchLandingFixture }) => nsGlobalSearchLandingFixture()).then((fixture) => {
      if (alive) { setSearchFixture(fixture); setFixtureValue(fixture.query); }
    });
    return () => { alive = false; };
  }, [searchEnabled, fixtureOn]);
  const fixture = searchEnabled && !fixtureClosed ? searchFixture : null;
  const vm = fixture?.vm ?? ownerVM;
  const baseAct: NsIOrbitActions = fixture ? {
    ...ownerAct,
    composer: { ...ownerAct.composer, value: fixtureValue, set: setFixtureValue },
    newChat: () => { setFixtureClosed(true); ownerAct.newChat(); },
    searchLanding: { query: fixture.query, context: { ...fixture.context, on: fixtureContextOn, toggle: () => setFixtureContextOn((on) => !on) } },
  } : ownerAct;
  const act = { ...baseAct, secondary: vm.secondary, composer: { ...baseAct.composer, secondary: Boolean(vm.secondary && vm.inChat) } };
  const t = useNsText();
  const [usageOpen, setUsageOpen] = useState(vm.fixtureOverlay === "quota");
  const mobileViewport = useMobile();
  const usageAnchor = useRef<HTMLSpanElement>(null);
  const ringAnchor = useRef<HTMLSpanElement>(null);
  const router = useRouter();
  /** × / 系统返回：回到打开前那一页（底栏 iOrbit 打开时记下来源，history.back() 让原页恢复滚动位置、不留多余记录）；直接打开的 = ホーム。 */
  const closeFullScreen = () => {
    if (act.closeFullScreen) { act.closeFullScreen(); return; }
    let from: string | null = null;
    try { from = window.sessionStorage.getItem(NS_IORBIT_FROM); window.sessionStorage.removeItem(NS_IORBIT_FROM); } catch { /* 存储不可用 = 回首页 */ }
    if (from && window.history.length > 1) router.back(); else router.push("/app/home");
  };
  useNsIOrbitSlideUp();
  const searchRef = useRef<HTMLInputElement>(null);
  const initialRow = vm.groups.flatMap(g => g.rows).find(row => row.id === act.initialRowId) ?? null;
  const [sheetRow, setSheetRow] = useState<NsConvRow | null>(act.initialRowOverlay === "menu" ? initialRow : null);
  const [renamingId, setRenamingId] = useState<string | null>(act.initialRowOverlay === "rename" ? act.initialRowId ?? null : null);
  const [shortcut, setShortcut] = useState("⌘K");
  useEffect(() => { if (!/Mac|iPhone|iPad/u.test(navigator.platform)) setShortcut("Ctrl K"); }, []);

  // 「/」= 会話を検索（设计稿 kbd）；输入框里不接管。
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || el?.closest("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // 新的一轮出现 / 回答出来时滚到最后（对标 ChatGPT / Claude：停在最新一轮）。
  const lastKey = vm.turns.length ? `${vm.turns.length}:${vm.turns[vm.turns.length - 1]!.who === "ai" ? (vm.turns[vm.turns.length - 1] as { parts: NsPart[] }).parts.length : 0}` : "";
  const thread = useRef<HTMLDivElement>(null);
  const mThread = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  useIofKeyboard(dockRef, !vm.inChat);
  useEffect(() => {
    if (!lastKey || (vm.secondary && !autoMore)) return;
    const el = window.matchMedia("(min-width: 1024px)").matches ? thread.current : vm.secondary ? document.querySelector(".ns-m .mw-v") : mThread.current;
    const last = el?.lastElementChild;
    if (last instanceof HTMLElement) last.scrollIntoView({ block: "end" });
  }, [lastKey, vm.secondary, autoMore]);

  const c = act.composer;
  const context = act.context ? (
    <div className="note2 ns-ctx" role="group" aria-label={t(IO_TX.pageContext)}>
      <span className={`sw${act.context.on ? " on" : ""}`} role="switch" aria-checked={act.context.on} aria-label={t(IO_TX.pageContext)} tabIndex={0} onClick={act.context.toggle} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act.context!.toggle(); } }}><i /></span>
      <span>{t(act.context.text)}</span>
      {act.context.error ? <span className="ns-bad" role="alert">{t(act.context.error)}</span> : null}
    </div>
  ) : null;
  const limitBanner = (mobile: boolean) => c.unavailable ? <div className={mobile ? "bnr" : "bnr gl-mute"} style={mobile ? undefined : { marginBottom: 8 }} role="alert"><IOrbitSecondaryIcon name="alert" /><div className={mobile ? "t2" : "gl-t2"}><b>{t(IO2.degradedTitle)}</b><span>{t(IO2.degradedNote)}</span></div><span className="btn3 xs" {...go(c.unavailable.retry, c.unavailable.busy)}>{t(IO_TX.retry)}</span></div> : c.atLimit ? <div className={mobile ? "bnr" : "bnr warn"} style={mobile ? undefined : { marginBottom: 8 }}><IOrbitSecondaryIcon name="alert" /><span>{t(IO2.limitNote)}</span></div> : null;
  const composerD = (ph: NsText) => <>{limitBanner(false)}{c.chips}<Composer c={c} t={t} placeholder={c.atLimit || c.unavailable ? IO_TX.placeholder : ph} /><div className="note2"><I n="lock" />{t(IO_TX.privacy)}</div>{context}</>;
  const usage = vm.usage;
  const usagePending = vm.usagePending === true;
  const fresh = vm.noConversations && !vm.inChat;
  const landing = searchEnabled && !vm.inChat ? act.searchLanding : null;
  const landingProps = landing ? { vm, act, context: landing.context, query: landing.query, text: IO_TX, suggestions: IO_SUGGESTIONS, capabilities: CAN,
    conversations: <ConvCard vm={vm} act={act} t={t} searchRef={searchRef} /> } : null;

  const header = (
    <div className="phd">
      <div className="r1"><h2>iOrbit</h2><span className="sp" /></div>
      <div className="r2">{usage || usagePending ? <div className="hm" aria-busy={usagePending || undefined}><b className="num" style={fresh ? { minWidth: "2ch" } : undefined}>{usagePending ? <NsBone w={fresh ? "2ch" : "2em"} h="1em" /> : usage!.used}</b><span className="u">{t(IO_TX.timesMonth)}</span><span ref={usageAnchor} className={`pill flat${usageOpen ? " anc" : ""}`} {...(vm.secondary ? go(() => setUsageOpen(true)) : {})}>{vm.secondary ? <i className={`gl-qd${c.atLimit ? " out" : ""}`} /> : null}{usagePending ? <NsBone w="7em" h="1lh" /> : c.atLimit ? t(IO2.limit) : t(IO_TX.leftMonth, { n: usage!.left })}</span></div> : null}
        {fresh || !vm.inChat ? null : <div className="ctx"><span className="lb">{t(IO_TX.latest)}</span><span>{vm.latest ? t(IO_TX.latestLine, { stamp: vm.latest.stamp, title: vm.latest.title }) : vm.listState === "loading" ? <NsBone w="12em" h="1lh" /> : t(IO_TX.noConv)}</span></div>}</div>
    </div>
  );
  // 12-05 画板 5–12：新会话页签行只剩「新しい会話」（副标题 / ⌘K / ＋新しい会話 都不画）。
  const cvt = vm.inChat && vm.chat ? <div className="cvt"><b>{vm.chat.title}</b>{vm.chat.sub ? <span>{t(vm.chat.sub)}</span> : null}</div> : <div className="cvt"><b>{t(IO_TX.newChat)}</b></div>;
  const greet = vm.name ? t(IO_TX.greetName, { name: vm.name }) : t(IO_TX.greet);
  const stack = (page: boolean) => vm.suggestions?.length ? <SuggestStack key={vm.suggestOpen ? "open" : "col"} items={vm.suggestions} t={t} page={page} disabled={c.disabled} onPick={act.suggest} initialOpen={vm.suggestOpen} /> : null;
  // 12-05 画板 5–12：首屏只剩 问候 → 输入框 → 建议叠放（介绍句 / できること / 下書き说明 都删）；内容从卡顶 120 开始（.iow）。
  const homeMain = (
    <div className="card io home iow">
      <div className="hello"><h3><LoadingText loading={initialLoading}>{greet}</LoadingText></h3></div>
      <div className="cbot top">{limitBanner(false)}{c.chips}<Composer c={c} t={t} placeholder={IO_TX.placeholder} />{context}</div>
      {stack(false)}
    </div>
  );
  const earlier = vm.earlier ? <div className={vm.secondary ? "gl-older" : "morex ns-earlier"}><Btn b={vm.earlier} t={t} /></div> : null;
  const chatMain = (
    <div className="card io" data-orbit-iorbit-thread>
      <div className="thr2" ref={thread}>{earlier}{vm.turns.map((turn) => <Turn key={turn.key} turn={turn} t={t} secondary={vm.secondary} />)}</div>
      <div className="cbot ns-cbot">{composerD(IO_TX.placeholderMore)}</div>
    </div>
  );
  const toast = (cls: string) => (act.toast ? <div className={`tst ${cls} ns-fixed`} role={act.toast.tone === "bad" ? "alert" : "status"}><I n={act.toast.tone === "bad" ? "x" : "check"} /><span>{t(act.toast.text)}</span>{act.toast.undo ? <span className="ta2" {...go(act.toast.undo)}>{t(IO_TX.undo)}</span> : null}</div> : null);

  const deletion = act.deleteConfirmation;
  const deleteOverlay = deletion ? <NsIOrbitDelete confirmation={deletion} mobile={mobileViewport} /> : null;
  const desktop = <>
    {header}
    <div className="ptabs">{cvt}<span className="sp" />{vm.inChat ? <div className="tb"><span className="kbh"><kbd>{shortcut}</kbd>{t(IO_TX.anywhere)}</span><span className="btn3" {...go(act.newChat)}><I n="plus" />{t(IO_TX.newChat)}</span></div> : null}</div>
    <div className={fresh ? "grid io0" : "grid"} data-ns-iorbit-loading={initialLoading ? "initial" : undefined} aria-busy={initialLoading || undefined}>
      <div className="col">{vm.inChat ? chatMain : homeMain}</div>
      <div className="col">{fresh ? <><div className="card listcard conv"><div className="ch"><b>{t(IO_TX.conv)}</b></div><p className="io0-empty">{initialLoading ? <NsBone w="6em" h="1em" /> : t(IO_TX.noneYet)}</p></div><InformationCard information={vm.information} pending={initialLoading || informationPending} t={t} /></> : <ConvCard vm={vm} act={act} t={t} searchRef={searchRef} />}</div>
    </div>
    {toast("")}
    {c.picker}
    {!mobileViewport ? deleteOverlay : null}
    {usageOpen && !mobileViewport ? <NsIOrbitUsage fixture={vm.quota} anchor={usageAnchor} close={() => setUsageOpen(false)} /> : null}
  </>;

  // ——— 手机 ———
  const mobileChatHeader = vm.mobileChat ?? vm.chat;
  const nav = vm.inChat && mobileChatHeader
    ? <div className="mw-nav"><div className="t"><b>{mobileChatHeader.title}</b>{mobileChatHeader.sub ? <span>{t(mobileChatHeader.sub)}</span> : null}</div><span className="ib3" aria-label={t(IO_TX.list)} {...go(() => act.setMobileList(true))}><I n="list" /></span><span className="ib3" aria-label={t(IO_TX.newChat)} {...go(act.newChat)}><I n="plus" /></span></div>
    : <div className="mw-nav"><div className="t"><b>{t(IO_TX.newChat)}</b><span>{t(IO_TX.subtitle)}</span></div><span className="ib3" aria-label={t(IO_TX.list)} {...go(() => act.setMobileList(true))}><I n="list" /></span></div>;
  const allRows = (vm.mobileGroups ?? vm.groups).flatMap((g) => g.rows.map((row) => ({ g: g.key, row })));
  const recent = allRows.filter((x) => x.g === "pinned" || x.g === "today");
  const homeRows = recent.length ? recent : allRows.slice(0, 3);
  const mobileHome = <>
    <div className="mw-top"><h2>iOrbit</h2></div>
    {fresh ? null : nav}
    {fresh ? (usagePending ? <div className="mw-sub"><NsBone w="12em" h="1lh" /></div> : usage ? <div className="mw-sub">{t(IO_TX.monthSummary, { used: usage.used, left: usage.left })}</div> : null) : usage || usagePending ? <div className="card mw-hero" aria-busy={usagePending || undefined}>
      <span className="l"><I n="sparkle" />{t(IO_TX.monthChats)}</span>
      <div className="v"><b>{usagePending ? <NsBone w="2em" h="1lh" /> : usage!.used}<small>{t(IO_TX.timesU)}</small></b><span className="d"><span className="pill flat">{usagePending ? <NsBone w="5em" h="1lh" /> : t(IO_TX.leftN, { n: usage!.left })}</span></span></div>
      <span className="mw-pb w mw-meter lv1" style={{ ["--p" as string]: `${usage?.pct ?? 0}%` }}>{usagePending ? <NsBone w="100%" h="100%" /> : <i />}</span>
    </div> : null}
    <div className="card mw-stack" data-ns-iorbit-loading={initialLoading ? "initial" : undefined} aria-busy={initialLoading || undefined}>
      <div className="mw-hello"><b><LoadingText loading={initialLoading}>{greet}</LoadingText></b>{fresh ? null : <span>{t(IO_TX.intro)}</span>}</div>
      {c.chips}
      <Composer c={c} t={t} placeholder={IO_TX.placeholder} mobile />
      {fresh ? null : context}
      <div>{IO_SUGGESTIONS.map((s) => <div key={s.icon} className="mw-q" {...go(() => act.suggest(t(s.q)), c.disabled)}><span className="qi"><I n={s.icon} /></span><span><LoadingText loading={initialLoading}>{t(s.label)}</LoadingText></span><I n="right" /></div>)}</div>
    </div>
    {fresh ? <InformationCard information={vm.information} pending={initialLoading || informationPending} mobile t={t} /> : <><div className="card"><div className="ch"><b>{t(IO_TX.can)}</b><span className="sp" /></div>
      <div className="mw-tiles c2">{CAN.map(([icon, label, detail]) => <div key={icon}><span className="ai"><I n={icon} /></span><b>{t(label)}</b><span>{t(detail)}</span></div>)}</div></div>
    <div className="card mw-list"><div className="ch"><b>{t(IO_TX.conv)}</b><span className="sp" />{vm.noConversations ? null : <a {...go(() => act.setMobileList(true))}>{t(IO_TX.all)}<I n="right" /></a>}</div>
      {vm.noConversations ? <div className="mw-empty"><span className="mw-ic"><I n="sparkle" /></span><b>{t(IO_TX.noConv)}</b><span>{t(IO_TX.noConvAbove)}</span></div>
        : vm.listState === "loading" && !homeRows.length ? <ConversationBones mobile /> : homeRows.map(({ g, row }) => <MobileRow key={row.id} row={row} act={act} t={t} groupKey={g} onMenu={setSheetRow} hl={false} />)}
    </div></>}
  </>;
  const mobileChat = <>
    <div className="mw-top"><h2>iOrbit</h2>{vm.secondary && usage ? <><span className="sp" /><span className={`mw-chip s${usageOpen ? " on" : ""}`} {...go(() => setUsageOpen(true))}><span className={`mw-st ${c.atLimit ? "k" : "acc"}`}>{c.atLimit ? t(IO2.limit) : usage ? t(IO_TX.leftMonth, { n: usage.left }) : ""}</span></span></> : null}</div>
    {nav}
    {vm.secondary ? <>{vm.earlier ? <div className="mw-line"><span className="sp" /><Btn b={vm.earlier} t={t} /><span className="sp" /></div> : null}{vm.turns.map(turn => <Turn key={turn.key} turn={turn} t={t} m secondary />)}</> : <div className="card io" data-orbit-iorbit-thread><div className="thr2" ref={mThread}>{earlier}{vm.turns.map((turn) => <Turn key={turn.key} turn={turn} t={t} m />)}</div></div>}
  </>;
  const mobileList = <>
    <div className="mw-nav"><span className="bk" {...go(() => act.setMobileList(false))}><I n="left" />{t(IO_TX.back)}</span>{vm.secondary ? <span className="sp" /> : <div className="t"><b>{t(IO_TX.conv)}</b></div>}<span className={vm.secondary ? "ib3" : "btn3"} aria-label={t(IO_TX.newChat)} {...go(act.newChat)}><I n="plus" />{vm.secondary ? null : t(IO_TX.newShort)}</span></div>
    {vm.secondary ? <div className="mw-top"><h2>{t(IO_TX.conv)}</h2></div> : null}
    <div className="mw-tool"><SearchBox cls="lsrch" wrapText value={act.search} placeholder={t(IO_TX.search)} onChange={act.setSearch} /></div>
    <div className="card mw-list">
      {vm.listState === "error" ? <div className="mw-p s ns-bad" role="alert">{t(IO_TX.readFailed)} <span className="btn3 xs" {...go(act.retryList)}>{t(IO_TX.retry)}</span></div> : null}
      {vm.listState === "ready" && !vm.groups.length ? <div className="mw-empty"><span className="mw-ic"><I n="sparkle" /></span><b>{t(act.search ? IO_TX.noMatch : IO_TX.noConv)}</b>{act.search ? null : <span>{t(IO_TX.noConvAbove)}</span>}</div> : null}
      {vm.listState === "loading" && !allRows.length ? <ConversationBones mobile /> : null}
      {allRows.map(({ g, row }, index) => <Fragment key={row.id}>{vm.secondary && (index === 0 || allRows[index - 1]?.g !== g) ? <div className="mw-grp">{t(GROUP_TX[g]!)}</div> : null}{(<MobileRow key={row.id} row={{ ...row, on: row.on || sheetRow?.id === row.id || renamingId === row.id || act.deleteConfirmation?.id === row.id }} act={act} t={t} groupKey={g} onMenu={setSheetRow} />)}</Fragment>)}
      {vm.secondary && (vm.hasMore || vm.loadingMore) ? <div className="mw-more"><span>{vm.historyCount ? t(vm.historyCount) : ""}</span><span className="btn3 xs" {...go(act.more, vm.loadingMore)}>{t(vm.loadingMore ? IO_TX.loadingMore : IO2.more)}</span></div> : vm.hasMore || vm.loadingMore ? (autoMore ? <MoreSentinel onMore={act.more} /> : <div className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>) : null}
    </div>
  </>;
  const renameRow = allRows.find(x => x.row.id === renamingId)?.row;
  const sheet = renameRow && act.menu ? <RenameSheet row={renameRow} menu={act.menu} active={mobileViewport} close={() => setRenamingId(null)} /> : sheetRow && act.menu ? <RowSheet row={sheetRow} menu={act.menu} t={t} active={mobileViewport} onClose={() => setSheetRow(null)} onRename={() => { setRenamingId(sheetRow.id); if (!act.mobileList) act.setMobileList(true); }} /> : null;
  const dock = vm.inChat && !act.mobileList ? <div className="mw-dock">{limitBanner(true)}{c.chipsMobile ?? c.chips}<Composer c={c} t={t} placeholder={c.atLimit || c.unavailable ? IO_TX.placeholder : IO_TX.placeholderMore} mobile />{context}</div> : null;
  const mobile = act.mobileList ? mobileList : vm.inChat ? mobileChat : mobileHome;

  // ——— 手机 · 全屏临时界面（12-05 晚定稿，inbox-iorbit-mobile.html 画板 19–26）———
  // 没有壳层行与底栏；顶栏 = 会話の履歴 · 会话名 · 额度圈 · ×；新会话 = 问候 + 叠放（顶栏下 180）；输入条贴底。
  // 搜索落地页与 iOrbit 二级画板示例（fixtureBoard）仍是各自画板的画法。
  const fs = !landingProps && vm.fixtureBoard === undefined;
  const fsTitle = vm.inChat && mobileChatHeader ? mobileChatHeader.title : t(IO_TX.newChat);
  const fsHead = (
    <div className="iof-hd">
      <span className="ib3" title={t(IO_TX.history)} aria-label={t(IO_TX.history)} aria-expanded={act.mobileList} {...go(() => act.setMobileList(true))}><I n="list" /></span>
      <span className="ttl">{fsTitle}</span>
      <span className="sp" />
      {usage ? <QuotaRing left={usage.left} total={usage.used + usage.left} t={t} onOpen={() => setUsageOpen(true)} anchor={ringAnchor} /> : null}
      <span className="ib3" title={t(IO_TX.close)} aria-label={t(IO_TX.close)} {...go(closeFullScreen)}><I n="x" /></span>
    </div>
  );
  const fsBody = vm.inChat ? <>{fsHead}{vm.secondary ? <>{vm.earlier ? <div className="mw-line"><span className="sp" /><Btn b={vm.earlier} t={t} /><span className="sp" /></div> : null}{vm.turns.map(turn => <Turn key={turn.key} turn={turn} t={t} m secondary />)}</>
    : <div className="card io" data-orbit-iorbit-thread><div className="thr2" ref={mThread}>{earlier}{vm.turns.map((turn) => <Turn key={turn.key} turn={turn} t={t} m />)}</div></div>}</>
    : <>{fsHead}<div className="iom-b" data-ns-iorbit-loading={initialLoading ? "initial" : undefined} aria-busy={initialLoading || undefined}><div className="iom-h"><LoadingText loading={initialLoading}>{greet}</LoadingText></div>{stack(true)}</div></>;
  const closeDrawer = () => act.setMobileList(false);
  const fsDrawer = (
    <IofDrawer open={act.mobileList} onClose={closeDrawer} label={t(IO_TX.history)}>
      <div className="dh"><b>{t(IO_TX.conv)}</b><span className="sp" /><span className="ib3" aria-label={t(IO_TX.close)} {...go(closeDrawer)}><I n="x" /></span></div>
      <SearchBox cls="lsrch" wrapText value={act.search} placeholder={t(IO_TX.search)} onChange={act.setSearch} />
      <div className="nw" {...go(() => { closeDrawer(); act.newChat(); })}><span className="ic"><I n="plus" /></span>{t(IO_TX.newChat)}</div>
      <div className="gl">
        {vm.listState === "error" ? <div className="mw-p s ns-bad" role="alert">{t(IO_TX.readFailed)} <span className="btn3 xs" {...go(act.retryList)}>{t(IO_TX.retry)}</span></div> : null}
        {vm.listState === "ready" && !vm.groups.length ? <div className="gt">{t(act.search ? IO_TX.noMatch : IO_TX.noConv)}</div> : null}
        {vm.listState === "loading" && !vm.groups.length ? <ConversationBones mobile /> : null}
        {vm.groups.map((g) => <Fragment key={g.key}><div className="gt">{t(GROUP_TX[g.key]!)}</div>{g.rows.map((row) => (
          <div key={row.id} className={`rw${row.on ? " cur" : ""}`} aria-current={row.on || undefined} {...go(() => act.pick(row.id))} onContextMenu={act.menu ? (e) => { e.preventDefault(); setSheetRow(row); } : undefined}><span>{row.title}</span><em>{row.stamp}</em></div>
        ))}</Fragment>)}
        {vm.hasMore || vm.loadingMore ? (autoMore ? <MoreSentinel onMore={act.more} /> : null) : null}
      </div>
    </IofDrawer>
  );
  const fsDock = <div ref={dockRef} className="mw-dock lo">{limitBanner(true)}{c.chipsMobile ?? c.chips}<Composer c={c} t={t} placeholder={c.atLimit || c.unavailable ? IO_TX.placeholder : vm.inChat ? IO_TX.placeholderMore : IO_TX.placeholder} mobile fs />{context}</div>;
  if (fs) {
    return (
      <>
        <NsShell active="sparkle" mobileBare mobileClass="iof" mobileStyle={vm.inChat ? { gridTemplateRows: "auto auto" } : undefined}
          rootClass={`ns-x-mwi ns-x-iost ns-x-iof${fresh ? " ns-x-iorbit" : ""}${vm.secondary ? " ns-x-global ns-x-mwg" : ""}`} mainStyle={{ ["--rcol" as string]: "340px" }}
          main={desktop} mobile={fsBody}
          mobileOverlay={<>{fsDock}{fsDrawer}{usageOpen && mobileViewport ? <NsIOrbitUsage fixture={vm.quota} anchor={ringAnchor} close={() => setUsageOpen(false)} /> : null}{mobileViewport ? c.pickerMobile ?? c.picker : null}{sheet}{mobileViewport ? deleteOverlay : null}{toast("mw-tst")}</>} />
        {act.dialogs}
      </>
    );
  }
  return (
    <>
      <NsShell active="sparkle" rootClass={`${landingProps ? "ns-x-mwi ns-x-global ns-x-mwg" : fresh ? "ns-x-mwi ns-x-iorbit" : vm.secondary ? "ns-x-mwi ns-x-global ns-x-mwg" : "ns-x-mwi"} ns-x-iost`} mainStyle={{ ["--rcol" as string]: "340px" }}
        main={landingProps ? <><NsSearchIOrbitLandingDesktop {...landingProps} />{act.context?.error ? context : null}{toast("")}</> : desktop}
        mobile={landingProps && !act.mobileList ? <NsSearchIOrbitLandingMobile {...landingProps} /> : mobile} mobileTop={!act.mobileList}
        mobileOverlay={<>{usageOpen && mobileViewport ? <NsIOrbitUsage fixture={vm.quota} anchor={usageAnchor} close={() => setUsageOpen(false)} /> : null}{landingProps && !act.mobileList ? <><NsSearchIOrbitLandingDock {...landingProps} />{act.context?.error ? context : null}</> : dock}{mobileViewport && !act.mobileList ? c.pickerMobile ?? c.picker : null}{sheet}{mobileViewport ? deleteOverlay : null}{toast("mw-tst")}</>} />
      {act.dialogs}
    </>
  );
}

/** Only the existing history mutation owner deletes; this component renders its pending object. */
export function NsIOrbitDelete({ confirmation: c, mobile }: { confirmation: NonNullable<NsIOrbitActions["deleteConfirmation"]>; mobile: boolean }) {
  const t = useNsText();
  const icon = <span className={mobile ? "mw-ic" : "gl-dic"}><IOrbitSecondaryIcon name="trash" /></span>;
  const object = <div className={mobile ? "mw-obj" : "gl3-obj"}><span className={mobile ? "mw-ic acc" : "gl-ico acc"}><I n="sparkle" /></span><div className={mobile ? "m" : "tx"}><b>{c.title}</b>{c.detail ? <span>{c.detail}</span> : null}</div>{mobile ? <span /> : null}</div>;
  const buttons = <><span className={mobile ? "btnS" : "btn3"} {...go(c.cancel, c.busy)}>{t(IO2.cancel)}</span><span className={mobile ? "btnP" : "btn3 p dng"} {...go(c.confirm, c.busy)}>{t(IO2.deleteConfirm)}</span></>;
  return mobile ? <NsSheet title={t(IO2.deleteTitle)} headerStart={icon} onClose={c.cancel} busy={c.busy} scope="ns-x-mwg" manageFocus>{object}<p className="mw-p">{t(IO2.deleteNote)}</p><div className="mw-btns w">{buttons}</div></NsSheet>
    : <NsModal size="s" title={t(IO2.deleteTitle)} headerStart={icon} onClose={c.cancel} busy={c.busy} scope="ns-x-global" foot={<><span className="sp" />{buttons}</>}>{object}<p className="gl-p">{t(IO2.deleteNote)}</p></NsModal>;
}
