"use client";

// 受信箱 一级页 · 新风格（NSW3 P5）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/inbox-new-style-proposal.html 的 build(mode) / thread / bubble / appt / N / notifRight
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/inbox-iorbit-mobile.html 的 ibxMsg / ibxThread / ibxNotif(sheet) / ibxFresh
// 数据与读写见 inbox-live.ts；iOrbit 确认卡 / 外部提议 / 定期タスク结果的详情、「別の時間を提案」弹窗沿用旧组件（NSW4 换新）。
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import "../kit/ns-ext-empty0.css";
import "../kit/ns-ext-global.css";
import "../kit/ns-mobile-ext-mwg.css";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { Orbit2026Scope } from "../../orbit-2026/ui";
import { AgentEntryDetail } from "../../inbox/agent-inbox-entries";
import { ExternalProposalPane, isExternalProposal } from "../../inbox/external-proposal-entry";
import { filterMessageCards } from "../../inbox/bounded-contact-messages-view-model";
import { NsBone } from "../ns-loading";
import { NsCountSkeleton } from "../ns-count-skeleton";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import { useDismiss, usePlace } from "../network/NsNetworkFilters";
import { NsAppointmentCard, NsAptView } from "./NsAppointmentCard";
import { useNsInboxLive, type NsInboxLive } from "./inbox-live";
import type { NsInboxTab, NsInboxVM, NsNotifFilter, NsNotifRow, NsThreadRow, NsThreadView } from "./inbox-vm";
import { Av } from "../ns-avatar";
import { NsModal, NsSheet, useMobile } from "../overlays/ns-overlay";
import { N2 } from "./inbox-2-copy";
import { useInboxSourceUnavailable } from "./inbox-source-live";
import { inboxOriginalTargetHref } from "./inbox-source-reader";
import { NsInboxPreferences } from "./NsInboxPreferences";
import { NsInboxSourceScreen } from "./NsInboxSourceScreen";
import type { inboxSecondaryFixture } from "./inbox-secondary-fixture";
import type { NsNotificationsFixture } from "../settings/prefs/NsNotificationsScreen";
import { N2B } from "./inbox-secondary-copy";

type T = NsTextFn;

// ——— 文字（ja = 设计稿原文；zh / en = kit/i18n/inbox-new-style-proposal.json · 旧受信箱同一句）———
const TX = {
  title: { ja: "受信箱", zh: "收件箱", en: "Inbox" },
  unreadU: { ja: "件 未読", zh: " 条未读", en: " unread" },
  weekN: { ja: "今週 {n} 件", zh: "本周 {n} 条", en: "{n} this week" },
  latest: { ja: "最新", zh: "最新", en: "Latest" },
  notYet: { ja: "まだ届いていません", zh: "还没有收到", en: "Nothing yet" },
  msg: { ja: "メッセージ", zh: "消息", en: "Messages" },
  notif: { ja: "通知", zh: "通知", en: "Notifications" },
  searchThreads: { ja: "スレッドを検索", zh: "搜索会话", en: "Search threads" },
  about: { ja: "メッセージについて", zh: "关于消息", en: "About messages" },
  about1: { ja: "Orbit でつながった人とだけやり取りします", zh: "只和在 Orbit 上建立联系的人往来", en: "Only with people you are connected to on Orbit" },
  about2: { ja: "返信は相手に届きます。書きかけは下書きに保存できます", zh: "回复会直接发给对方，没写完可以存成草稿", en: "Replies go to them; save a draft if you're not done" },
  about3: { ja: "通知はスレッドごとに切り替えられます（右上のベル）", zh: "每个会话可以单独开关通知（右上角的铃铛）", en: "Turn notifications on or off per thread (the bell, top right)" },
  kindIs: { ja: "種類：{v}", zh: "类型：{v}", en: "Type: {v}" },
  kind: { ja: "種類", zh: "类型", en: "Type" },
  markAll: { ja: "すべて既読", zh: "全部已读", en: "Mark all read" },
  ofThreads: { ja: " / {n} スレッド", zh: " / {n} 个会话", en: " / {n} threads" },
  ofItems: { ja: " / {n} 件", zh: " / {n} 条", en: " / {n}" },
  profile: { ja: "人物ページ", zh: "人物页", en: "Profile" },
  bellOn: { ja: "この相手の通知（オン）", zh: "此会话的通知（开）", en: "Notifications for this thread (on)" },
  bellOff: { ja: "この相手の通知（オフ）", zh: "此会话的通知（关）", en: "Notifications for this thread (off)" },
  replyTo: { ja: "{name}さんに返信", zh: "回复{name}", en: "Reply to {name}" },
  saveDraft: { ja: "下書きを保存", zh: "保存草稿", en: "Save draft" },
  saving: { ja: "保存中…", zh: "保存中…", en: "Saving…" },
  send: { ja: "送信", zh: "发送", en: "Send" },
  sendingNow: { ja: "送信中…", zh: "发送中…", en: "Sending…" },
  retrySend: { ja: "送信を再試行", zh: "重试发送", en: "Retry send" },
  draftSaved: { ja: "下書きを保存しました。自分だけに表示されます。", zh: "草稿已保存，只有你能看到。", en: "Draft saved. Only you can see it." },
  draftFailed: { ja: "下書きを保存できませんでした。再試行してください。", zh: "草稿没有保存，请重试。", en: "Draft was not saved. Try again." },
  offline: { ja: "オフラインのため送信できません。内容はそのまま残っています。", zh: "离线时不能发送，内容已保留。", en: "You're offline. Your reply is kept." },
  sendFailed: { ja: "送信を確認できませんでした。内容は残っています。再試行しても二重には送られません。", zh: "没有确认送达，内容已保留；重试不会重复发送。", en: "Not confirmed as sent. Your reply is kept; retrying won't send it twice." },
  earlierMsgs: { ja: "過去のメッセージ", zh: "更早的消息", en: "Earlier messages" },
  latestMsgs: { ja: "最新のメッセージに戻る", zh: "返回最新消息", en: "Latest messages" },
  noMatch: { ja: "該当するスレッドはありません", zh: "没有符合条件的会话", en: "No matching threads" },
  emptyTitle: { ja: "メッセージはまだありません", zh: "暂无消息", en: "No messages yet" },
  emptyLine: { ja: "Orbit でつながった人から届いたメッセージが、ここに並びます。", zh: "在 Orbit 上建立联系的人发来的消息会出现在这里。", en: "Messages from people you are connected to on Orbit appear here." },
  openNetwork: { ja: "人脈を開く", zh: "打开人脉", en: "Open network" },
  scan: { ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" },
  sample: { ja: "サンプル", zh: "示例", en: "Sample" },
  sampleName: { ja: "相手の名前", zh: "对方姓名", en: "Their name" },
  sampleLast: { ja: "届いたメッセージの最後の一文", zh: "收到消息的最后一句", en: "Last line of the message" },
  yesterday: { ja: "昨日", zh: "昨天", en: "Yesterday" },
  mUnread: { ja: "未読 ", zh: "未读 ", en: "Unread " },
  mUnreadU: { ja: " 件", zh: " 条", en: "" },
  mWeek: { ja: " · 今週 {n} 件", zh: " · 本周 {n} 条", en: " · {n} this week" },
  mNone: { ja: "未読はありません", zh: "没有未读", en: "Nothing unread" },
  waiting: { ja: "確認待ち", zh: "待确认", en: "Pending" },
  nCount: { ja: "{n} 件", zh: "{n} 条", en: "{n}" },
  review: { ja: "確認する", zh: "查看", en: "Review" },
  skip: { ja: "見送る", zh: "跳过", en: "Skip" },
  detail: { ja: "通知の詳細", zh: "通知详情", en: "Notification details" },
  why: { ja: "理由", zh: "原因", en: "Why" },
  source: { ja: "この通知のもと", zh: "通知来源", en: "Source" },
  status: { ja: "通知の状態", zh: "通知状态", en: "Notification status" },
  settings: { ja: "通知の設定", zh: "通知设置", en: "Notification settings" },
  push: { ja: "今日のプッシュ", zh: "今日推送", en: "Push today" },
  capNote: { ja: "上限を超えた分は受信箱にだけ届きます", zh: "超出上限的只发到收件箱", en: "Anything over the limit goes to your inbox only" },
  quiet: { ja: "静かな時間帯", zh: "免打扰时段", en: "Quiet hours" },
  weekBreak: { ja: "今週の内訳", zh: "本周明细", en: "This week by type" },
  noNotifs: { ja: "通知はまだありません", zh: "还没有通知", en: "No notifications yet" },
  noKind: { ja: "この種類の通知はありません", zh: "没有这类通知", en: "No notifications of this type" },
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
  back: { ja: "受信箱", zh: "收件箱", en: "Inbox" },
} satisfies Record<string, NsText>;
const KINDS: readonly [NsNotifFilter, NsText][] = [
  ["all", { ja: "すべて", zh: "全部", en: "All" }], ["secretary", { ja: "秘書", zh: "助手", en: "Assistant" }], ["reminder", { ja: "リマインダー", zh: "提醒", en: "Reminder" }],
  ["suggestion", { ja: "提案", zh: "建议", en: "Suggestion" }], ["update", { ja: "更新", zh: "更新", en: "Update" }], ["history", { ja: "履歴", zh: "记录", en: "History" }],
];
const WEEK_KINDS: readonly ["reminder" | "suggestion" | "update" | "history", string, NsText][] = [
  ["reminder", "todo", { ja: "リマインダー", zh: "提醒", en: "Reminder" }], ["suggestion", "goal", { ja: "提案", zh: "建议", en: "Suggestion" }],
  ["update", "plain", { ja: "更新", zh: "更新", en: "Update" }], ["history", "plain", { ja: "履歴", zh: "记录", en: "History" }],
];
const MOBILE_STEP = 8;

const go = (fn: () => void) => ({ role: "button" as const, tabIndex: 0, onClick: fn, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter") fn(); } });
const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };

/** 设计稿的搜索框是一段文字：文字照画，透明 input 盖在整个框上接收输入（product.css .ns-srch，同人脈 / Task 页）。 */
function SearchBox({ cls, value, placeholder, onChange, inputRef, children }: { cls: string; value: string; placeholder: string; onChange: (v: string) => void; inputRef?: React.Ref<HTMLInputElement>; children?: ReactNode }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  const shown = value || placeholder;
  return (
    <span className={`${cls} ns-srch`} ref={box}>
      <I n="search" />
      <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{shown}</span>
      {children}
      <input ref={inputRef} className="ns-srch-in" type="text" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onChange(""); }} />
    </span>
  );
}

/** 回复框：设计稿 .ta 一行；产品 = 同类名 textarea，随内容长高（最多 6 行）。 */
function ReplyBox({ value, placeholder, onChange, disabled }: { value: string; placeholder: string; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (!el) return; el.style.height = "0px"; el.style.height = `${Math.min(el.scrollHeight, 120)}px`; el.style.overflowY = el.scrollHeight > 120 ? "auto" : "hidden"; }, [value]);
  return <textarea ref={ref} className="ta ns-ta" rows={1} aria-label={placeholder} placeholder={placeholder} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
}

/** 演示数据（门禁）传 fixture；否则读现有接口（inbox-live.ts）。 */
export function NsInboxScreen({ fixture, fixtureTab = "msg", sheet, mobileThread = false }: { fixture?: NsInboxVM; fixtureTab?: NsInboxTab; sheet?: "kind" | "det"; mobileThread?: boolean }) {
  const params = useSearchParams();
  const { language } = useOrbitLanguage();
  const state = params?.get("nsfx")?.replace(/^n2-/, "") ?? "";
  const n2 = params?.get("nsfx")?.startsWith("n2-") && ["few", "source-error", "thread-notifications", "about", "kind", "proposal", "source", "preferences"].includes(state) && fixture?.designOnly;
  const [n2Fixture, setN2Fixture] = useState<({ state: string } & Awaited<ReturnType<typeof inboxSecondaryFixture>>) | null>(null);
  useEffect(() => {
    if (!n2 || !fixture) return;
    let active = true;
    void import("./inbox-secondary-fixture").then(({ inboxSecondaryFixture }) => inboxSecondaryFixture(fixture, state, language as OrbitLanguage)).then(value => { if (active) setN2Fixture({ state, ...value }); });
    return () => { active = false; };
  }, [n2, fixture, state, language]);
  if (n2 && n2Fixture?.state !== state) return <NsInboxLoading initialTab={state === "about" || state === "thread-notifications" ? "msg" : "notif"} />;
  // Clear an existing design fixture without introducing sample data into the live branch.
  const emptyFixture: NsInboxVM | undefined = fixture && params?.get("nsfx") === "notif0" ? {
    ...fixture, unread: 0, week: 0, latest: null, counts: { msg: 0, notif: 0 }, fresh: true,
    threads: [], threadTotal: 0, threadsMore: false, selectedThread: null, thread: null,
    notifs: [], notifTotal: 0, notifsMore: false, decisions: [], selectedNotif: null, detail: null,
    status: fixture.status ? { ...fixture.status, push: fixture.status.push ? { ...fixture.status.push, used: 0 } : null,
      week: fixture.status.week ? { reminder: 0, suggestion: 0, update: 0, history: 0 } : null } : null,
  } : undefined;
  if (n2 && state === "source" && n2Fixture?.source) return <NsInboxSourceScreen fixture={n2Fixture.source} />;
  if (!fixture && params?.get("source")) return <NsInboxSourceScreen notificationId={params.get("source")!} />;
  if (fixture) return <NsInboxView preferencesFixture={n2Fixture?.preferences} key={n2 ? state : "inbox"} vm={emptyFixture ?? (n2 ? n2Fixture!.vm : fixture)} live={null} initialTab={n2 ? state === "about" || state === "thread-notifications" ? "msg" : "notif" : fixtureTab} initialSheet={sheet ?? null} initialThread={mobileThread || Boolean(n2 && state === "thread-notifications")} n2State={n2 ? state : undefined} />;
  return <NsInboxLiveScreen />;
}

function NsInboxLiveScreen() {
  const router = useRouter();
  // 别的页面「メールを下書き」带来的新会话草稿（sessionStorage，inbox-bridge）：新风格还没有发起新会话的画板 → 交给旧页面（?compose=1，ns-routes nsKeepsOld）。
  useEffect(() => { try { if (sessionStorage.getItem("orbit:inbox:pending-compose")) router.replace("/app/inbox?compose=1"); } catch { /* 没有存储 = 没有草稿 */ } }, [router]);
  const live = useNsInboxLive();
  (require("../../../../rum/content-ready") as typeof import("../../../../rum/content-ready")).useContentReady("/app/inbox", live.vm && (live.tab !== "notif" || live.vm.notifTotal !== null || live.vm.notifsMore) && (!live.vm.selectedThread || live.vm.thread) ? live.vm : null);
  return <NsInboxView vm={live.vm ?? PENDING_INBOX} loading={!live.vm} live={live} initialTab={live.tab} initialSheet={null} initialThread={Boolean(live.vm?.selectedThread) && hasThreadParam()} />;
}
const hasThreadParam = () => { try { return new URLSearchParams(window.location.search).has("thread"); } catch { return false; } };

interface Toast { text: NsMsg }

function NsInboxView({ vm, live, loading = false, initialTab, initialSheet, initialThread, n2State, preferencesFixture }: { preferencesFixture?: NsNotificationsFixture; n2State?: string; vm: NsInboxVM; live: NsInboxLive | null; loading?: boolean; initialTab: NsInboxTab; initialSheet: "kind" | "det" | null; initialThread: boolean }) {
  const router = useRouter();
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const t = useNsText();
  const [localTab, setLocalTab] = useState<NsInboxTab>(initialTab);
  const tab = live ? live.tab : localTab;
  const setTab = (next: NsInboxTab) => { if (live) live.setTab(next); else setLocalTab(next); };
  const notif = tab === "notif";
  // A filtered zero must keep its picker, so the user can return to all types.
  const noNotifs = vm.notifTotal === 0 && !vm.notifs.length && !vm.decisions.length && !vm.notifsMore && (!live || live.filter === "all");
  const emptyNotif = notif && noNotifs;
  const [search, setSearch] = useState("");
  const [threadPage, setThreadPage] = useState(1);
  const [notifPage, setNotifPage] = useState(1);
  const [mobileShown, setMobileShown] = useState(MOBILE_STEP);
  const [sheet, setSheet] = useState<"kind" | "det" | null>(n2State === "kind" ? "kind" : initialSheet);
  const [mobileOpen, setMobileOpen] = useState(initialThread);
  const [kindMenu, setKindMenu] = useState(n2State === "kind");
  const [preferencesOpen, setPreferencesOpen] = useState(n2State === "preferences");
  const [fixtureFilter, setFixtureFilter] = useState<NsNotifFilter>("all");
  const [aboutOpen, setAboutOpen] = useState(n2State === "about");
  const [threadNotifications, setThreadNotifications] = useState(n2State === "thread-notifications");
  const [fixtureMuted, setFixtureMuted] = useState(false);
  const mobile = useMobile();
  const bellAnchor = useRef<HTMLSpanElement>(null);
  const [sourceAttempt, setSourceAttempt] = useState(0);
  useEffect(() => { if (vm.detail?.fullPage || vm.detail?.object) setSheet(null); }, [vm.detail?.id, vm.detail?.fullPage, vm.detail?.object]);
  const sourceUnavailable = useInboxSourceUnavailable(live && vm.detail ? live.raw(vm.detail.id) : null, sourceAttempt) || Boolean(vm.detail?.sourceUnavailable);
  const detailAction = (id: string, key: string) => {
    if (live?.busy) return;
    if (sourceUnavailable && key === "open" && live) {
      const record = live.raw(id), href = record ? inboxOriginalTargetHref(record) : null;
      if (href) router.push(href);
      return;
    }
    if (key === "open" && live) {
      const record = live.raw(id);
      if (record?.sources.some(s => s.objectId === "discovery")) { router.push(`/app/inbox?source=${encodeURIComponent(id)}`); return; }
    }
    live?.act(id, key);
  };
  const [toast, setToast] = useState<Toast | null>(null);
  const kindBtn = useRef<HTMLSpanElement>(null);
  const aboutBtn = useRef<HTMLAnchorElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((text: NsMsg) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ text });
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) window.clearTimeout(toastTimer.current); }, []);
  useEffect(() => { setThreadPage(1); }, [search]);
  useEffect(() => { setNotifPage(1); }, [live?.filter]);

  // 读写的结果 → Toast（设计稿没有画提示行；同 Task 页的 .tst）
  const liveError = live?.error ?? null;
  useEffect(() => { if (liveError) { showToast(liveError); live?.clearError(); } }, [liveError]); // eslint-disable-line react-hooks/exhaustive-deps
  const draftState = live?.draftState;
  useEffect(() => { if (draftState === "saved") showToast(TX.draftSaved); else if (draftState === "error") showToast(TX.draftFailed); }, [draftState, showToast]);
  const sendError = live?.sendError;
  useEffect(() => { if (sendError) showToast(sendError === "offline" ? TX.offline : TX.sendFailed); }, [sendError, showToast]);

  // 「/」= 搜索（设计稿 kbd，メッセージ页签）
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || el?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "/" && !notif) { e.preventDefault(); searchInput.current?.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [notif]);

  // 手机整页对话：进 = pushState（返回键回到列表），退 = history.back
  useEffect(() => {
    const pop = () => { if (!new URLSearchParams(window.location.search).has("thread")) setMobileOpen(false); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  const openThread = (id: string, mobile: boolean) => {
    if (loading) return;
    live?.pickThread(id);
    if (!mobile) return;
    setMobileOpen(true);
    if (live) { const url = new URL(window.location.href); url.searchParams.set("thread", id); window.history.pushState(window.history.state, "", url); }
  };
  const closeThread = () => {
    if (live && new URLSearchParams(window.location.search).has("thread")) { window.history.back(); return; }
    setMobileOpen(false);
  };

  const nav = (href: string) => () => { if (live) router.push(href); };
  const kindLabel = KINDS.find(([k]) => k === (live?.filter ?? fixtureFilter))![1];

  // ——— 对话列表 / 翻页 ———
  const threadRows: NsThreadRow[] = live && search.trim() ? (() => { const keep = new Set(filterMessageCards(vm.threads.map((r) => ({ id: r.id, name: r.name, preview: r.preview, unread: r.unread, updatedAt: "" })), search).map((c) => c.id)); return vm.threads.filter((r) => keep.has(r.id)); })() : vm.threads;
  const threadTotal = search.trim() ? threadRows.length : vm.threadTotal;
  const tPages = Math.max(1, Math.ceil((threadTotal ?? threadRows.length + 1) / 10));
  useEffect(() => { if (live && vm.threadsMore && !search.trim() && vm.threads.length < threadPage * 10) live.loadMoreThreads(); }, [live, vm.threadsMore, vm.threads.length, threadPage, search]);
  const tShown = threadRows.slice((threadPage - 1) * 10, threadPage * 10);
  const tFrom = threadRows.length ? (threadPage - 1) * 10 + 1 : 0;
  const tTo = (threadPage - 1) * 10 + tShown.length;
  const nSize = vm.notifPageSize;
  const nPages = Math.max(1, Math.ceil((vm.notifTotal ?? vm.notifs.length + 1) / nSize));
  useEffect(() => { if (live && vm.notifsMore && vm.notifs.length < notifPage * nSize) live.loadMoreNotifs(); }, [live, vm.notifsMore, vm.notifs.length, notifPage, nSize]);
  const nShown = vm.notifs.slice((notifPage - 1) * nSize, notifPage * nSize);
  const nFrom = vm.notifs.length ? (notifPage - 1) * nSize + 1 : 0;
  const nTo = (notifPage - 1) * nSize + nShown.length;
  const totalText = (total: number | null, loaded: number) => (total === null ? `${loaded}+` : total);
  const pager = (from: number, to: number, of: NsText, total: number | null, loaded: number, page: number, pages: number, setPage: (n: number) => void) => (
    <div className="pager"><span className="pcnt"><b className="num">{from}–{to}</b>{t(of, { n: totalText(total, loaded) })}</span><span className="sp" />
      <span className="pg"><span className="nav" role="button" tabIndex={0} aria-label="‹" onClick={() => page > 1 && setPage(page - 1)}><I n="left" /></span>
        {Array.from({ length: pages }, (_, k) => k + 1).filter((n) => pages <= 7 || n === 1 || n === pages || Math.abs(n - page) <= 1).map((n) => <span key={n} className={n === page ? "on" : ""} role="button" tabIndex={0} onClick={() => setPage(n)}>{n}</span>)}
        <span className="nav" role="button" tabIndex={0} aria-label="›" onClick={() => page < pages && setPage(page + 1)}><I n="right" /></span></span></div>
  );

  // ——— 电脑 · メッセージ ———
  const thread = (r: NsThreadRow) => (
    <div key={r.id} className={`crow cmp thr${r.id === vm.selectedThread ? " on" : ""}`} {...go(() => openThread(r.id, false))}>
      <div className="nm">{loading ? <NsBone w="var(--av-m)" h="var(--av-m)" r="50%" /> : <Av cls="avM" t={r.initial} seed={r.id} />}<div style={{ minWidth: 0 }}><b>{loading ? <NsBone w="7em" h="1em" /> : r.name}</b><div className="sub2"><span className="mm">{loading ? <NsBone w="12em" h="1em" /> : r.preview}</span></div></div></div>
      <div className="tm"><span>{loading ? <NsBone w={32} h={12} /> : t(r.time)}</span>{r.unread ? <i className="ub">{r.unread}</i> : null}</div>
    </div>
  );
  const bell = (cls: string) => <span ref={mobile === (cls === "ib3") ? bellAnchor : undefined} className={`${cls}${threadNotifications ? cls === "ib3" ? " on" : " gl-on anc" : ""}`} role="button" tabIndex={0} aria-pressed={live?.muted === false} title={t(live?.muted ? TX.bellOff : TX.bellOn)} aria-label={t(live?.muted ? TX.bellOff : TX.bellOn)} style={live?.muted ? { opacity: 0.45 } : undefined} aria-haspopup="dialog" aria-expanded={threadNotifications} onClick={() => setThreadNotifications(v => !v)}><I n="bell" /></span>;
  const messages = (th: NsThreadView, mobile: boolean) => (
    <div className={mobile ? "msgs mw-msgs" : "msgs"}>
      {th.older && !th.history ? <div className="dd"><span {...go(() => live?.olderMessages())}>{t(TX.earlierMsgs)}</span></div> : null}
      {th.history ? <div className="dd"><span {...go(() => live?.latestMessages())}>{t(TX.latestMsgs)}</span></div> : null}
      {th.days.map((d) => [
        <div key={`d:${d.key}`} className="dd"><span>{t(d.label)}</span></div>,
        ...d.items.flatMap((b) => [
          b.text.trim() ? <div key={b.id} className={`bb ${b.me ? "me" : ""}`}><div className="bt">{b.text}</div><div className="bm">{b.time}</div></div> : null,
          b.appointmentId ? <NsAppointmentCard key={`a:${b.id}`} appointmentId={b.appointmentId} mobile={mobile} /> : null,
        ]),
      ])}
      {th.aptFixture ? <NsAptView meta={th.aptFixture.meta} slots={th.aptFixture.slots} on={th.aptFixture.on} mobile={mobile} onPick={() => undefined} onCounter={() => undefined} /> : null}
    </div>
  );
  const replyPh = vm.thread ? t(TX.replyTo, { name: vm.thread.name }) : "";
  const sendLabel = live?.sending ? TX.sendingNow : live?.sendError === "failed" ? TX.retrySend : TX.send;
  const canSend = Boolean(live && live.body.trim() && !live.sending);
  const msgMain = vm.fresh ? (
    <div className="card ibx empty"><div className="none2"><I n="msg" /><b>{t(TX.emptyTitle)}</b><span>{t(TX.emptyLine)}</span><span className="btn3 p" {...go(nav("/app/contacts"))}>{t(TX.openNetwork)}</span></div></div>
  ) : (
    <div className="card ibx">
      <div className="tl">
        <div className="lbody scroll">{tShown.length ? tShown.map(thread) : search.trim() ? <div className="few">{t(TX.noMatch)}</div> : null}</div>
        {pager(tFrom, tTo, TX.ofThreads, threadTotal, threadRows.length, threadPage, tPages, setThreadPage)}
      </div>
      <div className="cv2">
        {vm.thread ? <>
          <div className="ch cvh"><Av cls="avM" t={vm.thread.initial} seed={vm.thread.id} /><div className="who2"><b>{vm.thread.name}</b>{vm.thread.org ? <span>{vm.thread.org}</span> : null}</div>{vm.thread.tags.map((g, k) => <span key={k} className={`ptag ${g.kind}`}>{t(g.text)}</span>)}<span className="sp" />{vm.thread.profileHref ? <a {...go(nav(vm.thread.profileHref))}>{t(TX.profile)} <I n="right" /></a> : null}{bell("ib3 xs")}</div>
          {messages(vm.thread, false)}
          <div className="cmpz">{live ? <ReplyBox value={live.body} placeholder={replyPh} onChange={live.setBody} disabled={live.sending} /> : <div className="ta">{replyPh}</div>}
            <span className="btn3 xs" role="button" tabIndex={0} aria-disabled={!live || live.draftSaving || live.sending} onClick={() => live?.saveDraft()}>{t(live?.draftSaving ? TX.saving : TX.saveDraft)}</span>
            <span className="btn3 p" role="button" tabIndex={0} aria-disabled={live ? !canSend : undefined} onClick={() => { if (canSend) live!.send(); }} data-inbox-send=""><I n="send" />{t(sendLabel)}</span></div>
        </> : null}
      </div>
    </div>
  );

  // ——— 电脑 · 通知 ———
  const N = (r: NsNotifRow) => (
    <div key={r.id} className={`crow cmp nrow${r.id === vm.selectedNotif ? " on" : ""}`} {...go(() => live?.pickNotif(r.id, true))}>
      <div className="nm"><span className="nic"><I n={r.icon} /></span><div style={{ minWidth: 0 }}><b>{r.title}</b><div className="sub2"><span className={`ptag ${r.kc}`}>{t(r.kind)}</span><span className="mm">{r.sub}</span></div></div></div>
      <div className="tm"><span>{loading ? <NsBone w={32} h={12} /> : t(r.time)}</span><i className={`ud${r.unread ? "" : " off"}`} />{r.act ? <span className="act"><span className="btn3" role="button" tabIndex={0} onClick={stop(() => detailAction(r.id, r.act!.key))}>{t(r.act.label)}</span></span> : null}</div>
    </div>
  );
  const grouped = (rows: NsNotifRow[]) => {
    const out: ReactNode[] = [];
    let prev: NsMsg | null = null;
    for (const r of rows) { if (r.group !== prev) { out.push(<div key={`g:${t(r.group)}:${r.id}`} className="grp3">{t(r.group)}</div>); prev = r.group; } out.push(N(r)); }
    return out;
  };
  const decisionsDesk = loading || vm.decisions.length ? <>
    <div className="ch"><b>{t(TX.waiting)}</b><span className="cnt3"><NsCountSkeleton loading={loading} sample="00">{vm.decisions.length}</NsCountSkeleton></span><span className="sp" /></div>
    {loading ? <div className="dec" aria-busy="true"><span className="src"><I n="sparkle" /><NsBone w="6em" h={10} /></span><b><NsBone w="80%" h={12} /></b><p><NsBone w="60%" h={10} /></p><div className="acts"><span className="btn3 p"><NsBone w={72} h={12} /></span><span className="btn3"><NsBone w={40} h={12} /></span></div></div> : vm.decisions.map((d) => <div key={d.id} className="dec"><span className="src"><I n="sparkle" />{t(d.src)}</span><b>{d.title}</b>{d.sub ? <p>{d.sub}</p> : null}<div className="acts"><span className="btn3 p" {...go(() => live?.review(d.id))}>{t(TX.review)}</span>{d.canSkip ? <span className="btn3" {...go(() => live?.skip(d.id))}>{t(TX.skip)}</span> : null}</div></div>)}
  </> : null;
  const notifEmpty = <div className={noNotifs ? "em0-none" : "none2"}><I n="bell" /><b>{t(live && live.filter !== "all" ? TX.noKind : TX.noNotifs)}</b></div>;
  const few = vm.notifTotal !== null && vm.notifTotal > 0 && vm.notifTotal <= 2 && !vm.notifsMore && !vm.decisions.length;
  const notifMain = (
    <div className="card listcard">
      {decisionsDesk}
      {vm.notifs.length ? <>
        <div className={few ? "lbody" : "lbody scroll"} style={few ? undefined : { marginTop: 6, maxHeight: 436 }}>{grouped(nShown)}</div>
        {few ? <div className="few"><I n="bell" /><span>{t(N2.few)}</span></div> : pager(nFrom, nTo, TX.ofItems, vm.notifTotal, vm.notifs.length, notifPage, nPages, setNotifPage)}
      </> : vm.decisions.length ? null : notifEmpty}
    </div>
  );
  const legacyDetail = (id: string) => {
    const n = live?.raw(id);
    if (!n || !live) return null;
    return <Orbit2026Scope language={lang}>{isExternalProposal(n) ? <ExternalProposalPane notification={n} /> : <AgentEntryDetail key={n.id} n={n} now={live.now} timeZone={live.timeZone} onSelectCard={(actionId) => { const m = live.raw(id); if (m && m.target.id === actionId) live.pickNotif(m.id, true); }} onChanged={live.refreshNotifs} />}</Orbit2026Scope>;
  };
  const d = vm.detail;
  const st = vm.status;
  const hasWeek = Boolean(st?.week && Object.values(st.week).some((n) => n > 0));
  const notifRight = <>
    {d ? <div className="card ndt">
      <div className="ch"><b>{t(TX.detail)}</b><span className="sp" /><span className={`ptag ${d.kc}`}>{t(d.kind)}</span></div>
      {d.legacy ? legacyDetail(d.id) : <>
        <div className="tt2">{d.title}</div>
        {sourceUnavailable ? <div className="bnr bad"><SourceAlert /><span>{t(N2.sourceFailed)}</span><span className="sp" /><span className="btn3 xs" {...go(() => { setSourceAttempt(v => v + 1); live?.refreshNotifs(); })}>{t(N2.retry)}</span></div> : null}
        {d.object ? <div className="gl3-obj"><Av cls="avM" t={d.object.initial} /><div className="tx"><b>{d.object.name}</b>{d.object.org ? <span>{d.object.org}</span> : null}</div></div> : null}
        {d.reason ? <div className="kv2" style={sourceUnavailable ? { marginTop: 10 } : undefined}><div className="l"><span>{t(TX.why)}</span></div><div className="v">{d.reason}</div></div> : null}
        {d.source && !sourceUnavailable ? <div className="kv2"><div className="l"><span>{t(TX.source)}</span></div><div className="v"><I n={d.source.icon} />{" "}{t(d.source.text)}</div></div> : null}
        {d.draft ? <div className="kv2"><div className="l"><span>{t(N2B.draft)}</span></div><div className="v">{d.draft}</div></div> : null}
        {d.sourceHref ? <a {...go(nav(d.sourceHref))}>{t(N2B.original)} ›</a> : null}
        {d.buttons.length ? <div className="acts2">{d.buttons.map((b) => <span key={b.key} className={`btn3${b.primary ? " p" : ""}`} role="button" tabIndex={0} aria-disabled={live?.busy} onClick={() => { detailAction(d.id, b.key); }}>{t(b.label)}</span>)}</div> : null}
      </>}
    </div> : few ? <div className="card gl-mid" style={{ minHeight: 220 }}><div className="none2"><I n="inbox" /><span>{t(N2.choose)}</span></div></div> : null}
    {st && (st.push || st.quiet || hasWeek) ? <div className="card nst">
      <div className="ch"><b>{t(TX.status)}</b><span className="sp" /><a {...go(() => setPreferencesOpen(true))}>{t(TX.settings)} <I n="right" /></a></div>
      {st.push ? <div className="kv2"><div className="l"><span>{t(TX.push)}</span><span className="num2"><b>{st.push.used}</b> / {st.push.cap}</span></div><div className="bar2"><i style={{ width: `${Math.round(Math.min(1, st.push.used / st.push.cap) * 100)}%` }} /></div><div className="v sub">{t(TX.capNote)}</div></div> : null}
      {st.quiet ? <div className="kv2"><div className="l"><span>{t(TX.quiet)}</span><span className={`sw${st.quiet.on ? " on" : ""}`} role="switch" aria-checked={st.quiet.on} aria-label={t(TX.quiet)} tabIndex={0} onClick={() => live?.setQuiet(!st.quiet!.on)}><i /></span></div><div className="v">{t(st.quiet.text)}</div></div> : null}
      {hasWeek ? <div className="kv2"><div className="l"><span>{t(N2.week)}</span></div>
        <div className="brk">{WEEK_KINDS.map(([k, dot, label]) => <span key={k}><i className={`d ${dot}`} />{t(label)}<b>{st.week![k]}</b></span>)}</div></div> : null}
    </div> : null}
  </>;

  // Count chips use the kit's single-digit tier in both loading and ready states.
  const tabsSeg = (
    <span className="seg3" role="tablist">
      <span className={notif ? "" : "on"} role="tab" aria-selected={!notif} {...go(() => setTab("msg"))}>{t(TX.msg)} <i><NsCountSkeleton loading={loading}>{vm.counts.msg}</NsCountSkeleton></i></span>
      <span className={notif ? "on" : ""} role="tab" aria-selected={notif} {...go(() => setTab("notif"))}>{t(TX.notif)} <i><NsCountSkeleton loading={loading}>{vm.counts.notif}</NsCountSkeleton></i></span>
    </span>
  );
  const tools = notif
    ? noNotifs ? null : <div className="tb"><span className="srcs"><span ref={kindBtn} className={kindMenu ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={kindMenu} onClick={() => setKindMenu(!kindMenu)}>{t(TX.kindIs, { v: t(kindLabel) })}<I n="down" /></span></span><span className="fbtn" role="button" tabIndex={0} aria-disabled={live?.busy} onClick={() => live?.markAll()}><I n="check" />{t(TX.markAll)}</span></div>
    : <div className="tb"><SearchBox cls="lsrch" value={search} placeholder={t(TX.searchThreads)} onChange={setSearch} inputRef={searchInput}><kbd>/</kbd></SearchBox><a className="gl-about" ref={aboutBtn} role="button" tabIndex={0} aria-expanded={aboutOpen} onClick={() => setAboutOpen(!aboutOpen)}>{t(TX.about)} <I n="right" /></a></div>;
  const freshMsg = vm.fresh && !notif;
  const desktop = (
    <>
      <div className="phd">
        <div className="r1"><h2>{t(TX.title)}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num" data-ns-loading-key="inbox-unread" data-ns-loading-type="number">{loading ? <span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>00</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span> : vm.unread}</b><span className="u">{t(TX.unreadU)}</span>{loading || !emptyNotif && vm.week !== null ? <span className="pill flat"><NsCountSkeleton loading={loading} sample={t(TX.weekN, { n: "00" })}>{t(TX.weekN, { n: vm.week ?? 0 })}</NsCountSkeleton></span> : null}</div>
          {emptyNotif ? null : <div className="ctx"><span className="lb">{t(TX.latest)}</span><span>{loading ? <NsBone w="12em" h="1em" /> : vm.latest ? t(vm.latest) : t(TX.notYet)}</span></div>}</div>
      </div>
      <div className="ptabs">{tabsSeg}<span className="sp" />{freshMsg ? null : tools}</div>
      <div className={`grid${emptyNotif ? " em0 ns-x-empty0" : ""}`}>
        {notif ? <><div className="col">{notifMain}</div><div className="col">{notifRight}</div></> : <div className="col wide">{msgMain}</div>}
      </div>
      <NsKindMenu counts={vm.notificationUnreadByKind} open={kindMenu && notif && !mobile} onClose={() => setKindMenu(false)} anchor={kindBtn} value={live?.filter ?? fixtureFilter} onChange={(v) => { if(live) live.setFilter(v); else setFixtureFilter(v); setKindMenu(false); }} t={t} />
      <NsAbout open={aboutOpen && !notif && !mobile} onClose={() => setAboutOpen(false)} t={t} />
      {threadNotifications && !notif && !mobile && vm.thread ? <ThreadNotifications thread={vm.thread} anchor={bellAnchor} onClose={() => setThreadNotifications(false)} muted={live ? live.muted : fixtureMuted} busy={Boolean(live?.busy)} toggle={() => live ? live.toggleMute() : setFixtureMuted(v => !v)} /> : null}
      {preferencesOpen && !mobile ? <NsInboxPreferences mobile={false} onClose={() => setPreferencesOpen(false)} fixture={preferencesFixture} /> : null}
      {toast ? <div className="tst ns-fixed" role="status"><I n="check" /><span>{t(toast.text)}</span></div> : null}
    </>
  );

  // ——— 手机 ———
  // Page DOM follows inbox-iorbit-mobile.html; global-overlays backdrops are illustrative.
  const mobileSub = <div className="mw-sub">{loading || vm.unread ? <>{t(TX.mUnread)}<b data-ns-loading-key="inbox-unread" data-ns-loading-type="number">{loading ? <span style={{ position: "relative" }}><span aria-hidden="true" style={{ visibility: "hidden" }}>00</span><span style={{ position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span> : vm.unread}</b>{t(TX.mUnreadU)}{!emptyNotif && vm.week !== null ? t(TX.mWeek, { n: vm.week }) : null}</> : t(TX.mNone)}</div>;
  const mobileTabs = <div className="mw-tabs">{tabsSeg}</div>;
  const mThread = (r: { id: string; initial: string; name: string; preview: string; time: NsMsg; unread: number }, onClick?: () => void) => (
    <div key={r.id} className="mw-row" {...(onClick ? go(onClick) : {})}>{loading ? <NsBone w="var(--av-m)" h="var(--av-m)" r="50%" /> : <Av cls="avM m" t={r.initial} seed={r.id} />}<div className="m"><b>{loading ? <NsBone w="7em" h="1em" /> : r.name}</b><div className="s"><span>{loading ? <NsBone w="12em" h="1em" /> : r.preview}</span></div></div><span className="r">{r.unread ? <><b>{loading ? <NsBone w={32} h={12} /> : t(r.time)}</b><span className="ub">{r.unread}</span></> : <span>{loading ? <NsBone w={32} h={12} /> : t(r.time)}</span>}</span></div>
  );
  const mRows = threadRows.slice(0, mobileShown);
  const mMore = threadRows.length > mobileShown || (vm.threadsMore && !search.trim());
  const mobileMsg = vm.fresh ? (
    <div className="card mw-list">
      <div className="mw-smph"><span className="ptag">{t(TX.sample)}</span></div>
      <div className="mw-smp">{([["s1", "10:42"], ["s2", TX.yesterday], ["s3", "11/26"]] as const).map(([id, time]) => mThread({ id, initial: "", name: t(TX.sampleName), preview: t(TX.sampleLast), time, unread: 0 }))}</div>
      <div className="mw-empty l"><b>{t(TX.emptyTitle)}</b><span>{t(TX.emptyLine)}</span>
        <div className="mw-btns"><span className="btnS" {...go(nav("/app/contacts/new/scan"))}><I n="scan" />{t(TX.scan)}</span><span className="btnP" {...go(nav("/app/contacts"))}>{t(TX.openNetwork)}</span></div></div>
    </div>
  ) : <>
    <div className="mw-tool"><SearchBox cls="lsrch" value={search} placeholder={t(TX.searchThreads)} onChange={setSearch} /></div>
    <div className="card mw-list">
      {mRows.map((r) => mThread(r, () => openThread(r.id, true)))}
      {!mRows.length && search.trim() ? <div className="mw-empty"><b>{t(TX.noMatch)}</b></div> : null}
      {mMore ? <MoreRow onVisible={() => { if (!live) return; if (threadRows.length > mobileShown) setMobileShown((n) => n + MOBILE_STEP); else live?.loadMoreThreads(); }} /> : null}
    </div>
  </>;
  const mN = (r: NsNotifRow) => (
    <div key={r.id} className="mw-row" {...go(() => { live?.pickNotif(r.id, true); setSheet("det"); })}><span className="mw-ic"><I n={r.icon} /></span><div className="m"><b>{r.title}</b><div className="s"><span className={`ptag ${r.kc}`}>{t(r.kind)}</span><span>{r.sub}</span></div></div><span className="r"><span>{loading ? <NsBone w={32} h={12} /> : t(r.time)}</span>{r.unread ? <i className="ud" /> : null}</span></div>
  );
  const [mNotifShown, setMNotifShown] = useState(20);
  const mNotifRows = vm.notifs.slice(0, mNotifShown);
  const mobileNotif = <>
    {noNotifs ? null : <div className={few ? "mw-line" : "mw-tool"}><span className={few ? `mw-chip${sheet === "kind" ? " on" : ""}` : `btn3${sheet === "kind" ? " anc" : ""}`} {...go(() => setSheet("kind"))}>{t(TX.kindIs, { v: t(kindLabel) })}<I n="down" /></span><span className="sp" /><span className="btn3" {...go(() => live?.markAll())}><I n="check" />{t(TX.markAll)}</span></div>}
    {loading || vm.decisions.length ? <>
      <div className="mw-sec"><b>{t(TX.waiting)}</b><span><NsCountSkeleton loading={loading} sample={t(TX.nCount, { n: "00" })}>{t(TX.nCount, { n: vm.decisions.length })}</NsCountSkeleton></span></div>
      {loading ? <div className="card mw-nudge" aria-busy="true"><h4><NsBone w="80%" h={18} /></h4><p className="mw-p s"><NsBone w="60%" h={12} /></p><div className="ft"><span className="sp" /><span className="btn3 xs"><NsBone w={40} h={12} /></span><span className="btn3 xs p"><NsBone w={72} h={12} /></span></div></div> : vm.decisions.map((dd) => <div key={dd.id} className="card mw-nudge"><h4>{dd.title}</h4><p className="mw-p s">{t(dd.mobileSrc)}</p><div className="ft"><span className="sp" />{dd.canSkip ? <span className="btn3 xs" {...go(() => live?.skip(dd.id))}>{t(TX.skip)}</span> : null}<span className="btn3 xs p" {...go(() => { live?.review(dd.id); setSheet("det"); })}>{t(TX.review)}</span></div></div>)}
    </> : null}
    <div className="card mw-list">
      {mNotifRows.map(mN)}
      {few ? <div className="mw-note"><I n="bell" /><span>{t(N2.few)}</span></div> : null}
      {!vm.notifs.length ? <div className="mw-empty"><span className="mw-ic"><I n="bell" /></span><b>{t(live && live.filter !== "all" ? TX.noKind : TX.noNotifs)}</b></div> : null}
      {vm.notifs.length > mNotifShown || vm.notifsMore ? <MoreRow onVisible={() => { if (!live) return; if (vm.notifs.length > mNotifShown) setMNotifShown((n) => n + 20); else live?.loadMoreNotifs(); }} /> : null}
    </div>
  </>;
  const mobileList = <>
    <div className="mw-top"><h2>{t(TX.title)}</h2></div>
    {mobileSub}
    {mobileTabs}
    {notif ? mobileNotif : mobileMsg}
  </>;

  const closeSheet = () => setSheet(null);
  const sheetEl = sheet === "kind" && notif ? (
    <Sheet title={TX.kind} onClose={closeSheet} t={t}>
      <div className="mw-ml">{KINDS.map(([k, l]) => { const on = (live?.filter ?? fixtureFilter) === k; return <div key={k} className={`mw-mi${on ? " on" : ""}`} role="menuitemradio" aria-checked={on} tabIndex={0} onClick={() => { if(live) live.setFilter(k); else setFixtureFilter(k); closeSheet(); }}>{vm.notificationUnreadByKind ? <>{on ? <I n="check" /> : <span className="blank" />}<span>{t(l)}</span><em>{vm.notificationUnreadByKind[k]}</em></> : <><span>{t(l)}</span>{on ? <em><I n="check" /></em> : null}</>}</div>; })}</div>
    </Sheet>
  ) : sheet === "det" && notif && d ? (
    <Sheet title={TX.detail} onClose={closeSheet} t={t}>
      <div className="mw-line"><span className="mw-ic"><I n={d.icon} /></span><b>{d.title}</b></div>
      {d.legacy ? legacyDetail(d.id) : <>
        <div>
          <div className="mw-kv"><span className="l">{t(TX.kind)}</span><div className="v"><span className={`ptag ${d.kc}`}>{t(d.kind)}</span></div></div>
          {d.reason ? <div className="mw-kv t"><span className="l">{t(TX.why)}</span><div className="v">{d.reason}</div></div> : null}
          {d.source ? <div className="mw-kv t"><span className="l">{t(TX.source)}</span><div className="v"><I n={d.source.icon} />{t(d.source.text)}</div></div> : null}
        </div>
        {d.buttons.length ? <div className="mw-stack s">
          {d.buttons.some((b) => !b.primary) ? <div className="ft">{d.buttons.filter((b) => !b.primary).map((b) => <span key={b.key} className="btnS" role="button" tabIndex={0} onClick={() => { detailAction(d.id, b.key); }}>{t(b.label)}</span>)}</div> : null}
          {d.buttons.some((b) => b.primary) ? <div className="ft">{d.buttons.filter((b) => b.primary).map((b) => <span key={b.key} className="btnP" role="button" tabIndex={0} onClick={() => { detailAction(d.id, b.key); }}>{t(b.label)}</span>)}</div> : null}
        </div> : null}
      </>}
    </Sheet>
  ) : null;
  const threadSheet = threadNotifications && !notif && mobile && vm.thread ? <NsSheet scope="ns-x-mwg" title={t(N2.threadTitle)} onClose={() => setThreadNotifications(false)}><div className="mw-obj"><Av cls="avM" t={vm.thread.initial} seed={vm.thread.id} /><div className="m"><b>{vm.thread.name}</b><span>{vm.thread.org}</span></div></div><div className="mw-sw"><div className="m"><b>{t(N2.threadTitle)}</b></div><span className={`sw${(live ? live.muted === false : !fixtureMuted) ? " on" : ""}`} aria-checked={live ? live.muted === false : !fixtureMuted} aria-label={t(N2.threadTitle)} aria-disabled={Boolean(live?.busy) || Boolean(live && live.muted === null)} {...go(() => { if (live) { if (!live.busy && live.muted !== null) live.toggleMute(); } else setFixtureMuted(v => !v); })} role="switch"><i /></span></div><p className="mw-p s">{t(N2.threadNote)}</p></NsSheet> : null;
  const aboutSheet = aboutOpen && !notif && mobile ? <NsSheet scope="ns-x-mwg" title={t(TX.about)} sub={t(N2.aboutSub)} onClose={() => setAboutOpen(false)} ><AboutLines mobile t={t} /><div className="mw-btns w"><span className="btnP" {...go(() => setAboutOpen(false))}>{t(N2.gotIt)}</span></div></NsSheet> : null;
  const sourcePage = notif && d && (sourceUnavailable || d.fullPage) ? { body: <><div className="mw-nav"><span className="bk" {...go(() => { live?.pickNotif(null, false); setSheet(null); })}><I n="left" />{t(TX.back)}</span></div><div className="mw-line"><span className={`ptag ${d.kc}`}>{t(d.kind)}</span></div><div className="mw-hello"><b>{d.title}</b></div>{d.object ? <div className="card mw-list"><div className="mw-row"><Av cls="avM m" t={d.object.initial} /><div className="m"><b>{d.object.name}</b>{d.object.org ? <div className="s"><span>{d.object.org}</span></div> : null}</div><span className="r" /></div></div> : null}{sourceUnavailable ? <div className="bnr"><SourceAlert /><span>{t(N2.sourceFailed)}</span><span className="btn3 xs" {...go(() => { setSourceAttempt(v => v + 1); live?.refreshNotifs(); })}>{t(N2.retry)}</span></div> : null}<div className="card"><div className="mw-kv st"><span className="l">{t(TX.why)}</span><span className="r" /><div className="v">{d.reason}</div></div>{d.source ? <div className="mw-kv st"><span className="l">{t(TX.source)}</span><span className="r">{d.sourceHref ? <a {...go(nav(d.sourceHref))}>{t(N2B.original)} ›</a> : null}</span><div className="v"><I n={d.source.icon} />{t(d.source.text)}</div></div> : null}{d.draft ? <div className="mw-kv st"><span className="l">{t(N2B.draft)}</span><span className="r" /><div className="v">{d.draft}</div></div> : null}</div></>, bar: <div className="mw-actbar"><div className="bts">{[...d.buttons].sort((a, b) => Number(a.primary) - Number(b.primary) || (a.key === "dismiss" ? -1 : b.key === "dismiss" ? 1 : 0)).map(b => <span key={b.key} className={b.primary ? "btnP" : "btnS"} {...go(() => { detailAction(d.id, b.key); })}>{t(b.label)}</span>)}</div></div> } : null;
  const mobileToast = toast ? <div className="tst mw-tst ns-fixed" role="status"><I n="check" /><span>{t(toast.text)}</span></div> : null;

  // 手机整页对话（画板 2）
  if (mobileOpen && !notif) {
    const th = vm.thread;
    const facts = th && (th.tags.length || th.facts.length || th.profileHref);
    const page = <>
      <div className="mw-nav"><span className="bk" {...go(closeThread)}><I n="left" />{t(TX.back)}</span>{th ? <div className="who"><Av cls="avM" t={th.initial} seed={th.id} /><div><b>{th.name}</b>{th.org ? <span>{th.org}</span> : null}</div></div> : <div className="who" />}{bell("ib3")}</div>
      {th && facts ? <div className="card">
        {th.tags.length ? <div className="mw-line">{th.tags.map((g, k) => <span key={k} className={`ptag ${g.kind}`}>{t(g.text)}</span>)}</div> : null}
        {th.facts.map((f, k) => <div key={k} className="mw-kv"><span className="l">{t(f.label)}</span><div className="v">{f.value}</div></div>)}
        {th.profileHref ? <div className="mw-line"><span className="sp" /><a {...go(nav(th.profileHref))}>{t(TX.profile)} <I n="right" /></a></div> : null}
      </div> : null}
      {th ? messages(th, true) : null}
    </>;
    const actbar = <div className="mw-actbar"><div className={`mw-cmp${live?.body ? " ty" : ""}`}>{live ? <ReplyBox value={live.body} placeholder={replyPh} onChange={live.setBody} disabled={live.sending} /> : <span className="ta">{replyPh}</span>}</div>
      <div className="bts"><span className="btnS" role="button" tabIndex={0} aria-disabled={!live || live.draftSaving} onClick={() => live?.saveDraft()}>{t(live?.draftSaving ? TX.saving : TX.saveDraft)}</span><span className="btnP" role="button" tabIndex={0} aria-disabled={live ? !canSend : undefined} onClick={() => { if (canSend) live!.send(); }}><I n="send" />{t(sendLabel)}</span></div></div>;
    return <NsShell rootClass="ns-x-global ns-x-mwg" active="inbox" mainStyle={{ ["--rcol" as string]: "0px" }} main={desktop} mobile={page} mobileBare mobileOverlay={<>{actbar}{threadSheet}{mobileToast}</>} />;
  }
  return <NsShell rootClass="ns-x-global ns-x-mwg" active="inbox" mainStyle={{ ["--rcol" as string]: notif ? "340px" : "0px" }} main={desktop} mobile={mobileList} layers={preferencesOpen && mobile ? { mobilePage: {body:<NsInboxPreferences mobile onClose={() => setPreferencesOpen(false)} fixture={preferencesFixture} />} } : sourcePage ? { mobilePage: sourcePage } : undefined} mobileOverlay={<>{sheetEl}{aboutSheet}{mobileToast}</>} />;
}

/** 手机名单最后的骨架行（设计稿 .mw-sk）：滑到这里自动读下一批（同 Task / 人脈页）。 */
function MoreRow({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onVisible);
  cb.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) cb.current(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div className="mw-sk" ref={ref}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>;
}

/** 电脑 · 種類 下拉：.pop 菜单（global-overlays 稿的 .mi 行，选中 = .on；同 Task 页）。 */
function NsKindMenu({ open, onClose, anchor, value, onChange, t, counts }: { counts?: NsInboxVM["notificationUnreadByKind"]; open: boolean; onClose: () => void; anchor: React.RefObject<HTMLElement | null>; value: NsNotifFilter; onChange: (v: NsNotifFilter) => void; t: T }) {
  const pop = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const p=pop.current,a=anchor.current;if(!p||!a)return;
      const o=(p.offsetParent??document.body).getBoundingClientRect(),r=a.getBoundingClientRect();
      let top=r.bottom-o.top+4;
      const next=a.closest(".ptabs")?.nextElementSibling;
      if(next){const nt=next.getBoundingClientRect().top;if(nt-r.bottom>=0&&nt-r.bottom<=40)top=nt-o.top;}
      p.style.right="auto";p.style.bottom="auto";p.style.left=`${Math.round(r.left-o.left)}px`;p.style.top=`${Math.round(top)}px`;
    };
    place();window.addEventListener("resize",place);return()=>window.removeEventListener("resize",place);
  },[open,anchor,pop]);
  useDismiss(open, onClose, [pop, anchor]);
  if (!open) return null;
  return (
    <><div className="ovl gl-clear" onClick={onClose} /><div className="pop" ref={pop} role="menu" data-align="left" style={{ width: 220 }}>
      {KINDS.map(([k, l]) => <div key={k} className={`mi${value === k ? " on" : ""}`} role="menuitemradio" aria-checked={value === k} tabIndex={0} onClick={() => onChange(k)}>{value === k ? <I n="check" /> : <svg className="i" viewBox="0 0 24 24" />}{t(l)}{counts ? <em>{counts[k]}</em> : null}</div>)}
    </div></>
  );
}

/** Exact global-overlays JP.alert glyph (the shared network alert has different paths). */
function SourceAlert() {
  return <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4Z" /><path d="M12 10v4.5M12 17.3v.2" /></svg>;
}

/** N2 information modal / mobile sheet share the same three explanations. */
function AboutLines({ mobile = false, t }: { mobile?: boolean; t: T }) {
  const lines = [["users", N2.people, N2.peopleSub], ["send", N2.reply, N2.replySub], ["bell", N2.thread, N2.threadSub]] as const;
  return mobile ? <div className="mw-ml">{lines.map(([icon, title, sub]) => <div key={icon} className="mw-li do"><span className="mw-ic"><I n={icon} /></span><div className="m"><b>{t(title)}</b><span>{t(sub)}</span></div><span /></div>)}</div> : <>{lines.map(([icon, title, sub]) => <div className="gl-li" key={icon}><span className="gl-ico"><I n={icon} /></span><div><b>{t(title)}</b><span>{t(sub)}</span></div></div>)}</>;
}

function NsAbout({ open, onClose, t }: { open: boolean; onClose: () => void; t: T }) {
  if (!open) return null;
  return <NsModal scope="ns-x-global" size="s" title={t(TX.about)} sub={t(N2.aboutSub)} onClose={onClose} foot={<><span className="sp" /><span className="btn3 p" {...go(onClose)}>{t(N2.gotIt)}</span></>}><AboutLines t={t} /></NsModal>;
}

function ThreadNotifications({ thread, anchor, onClose, muted, busy, toggle }: { thread: NsThreadView; anchor: React.RefObject<HTMLElement | null>; onClose: () => void; muted: boolean | null; busy: boolean; toggle: () => void }) {
  const t = useNsText(), pop = useRef<HTMLDivElement>(null);
  usePlace(true, anchor, pop);
  useDismiss(true, onClose, [pop, anchor]);
  return <><div className="ovl gl-clear" onClick={onClose} /><div ref={pop} className="pop gl-tpop" role="dialog" aria-label={t(N2.threadTitle)}><div className="gl3-obj"><Av cls="avM" t={thread.initial} seed={thread.id} /><div className="tx"><b>{thread.name}</b><span>{thread.org}</span></div></div><div className="r"><I n="bell" /><span>{t(N2.threadTitle)}</span><span className="sp" /><span className={`sw${muted === false ? " on" : ""}`} aria-checked={muted === false} aria-label={t(N2.threadTitle)} aria-disabled={busy || muted === null} {...go(() => { if (!busy && muted !== null) toggle(); })} role="switch"><i /></span></div><p>{t(N2.threadNote)}</p></div></>;
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);
}

/** 手机底部面板（设计稿 .mw-ovl + .mw-sheet；种类 / 通知の詳細 都不放底部按钮行）。 */
function Sheet({ title, onClose, children, t }: { title: NsText; onClose: () => void; children: ReactNode; t: T }) {
  useEscape(onClose);
  return <>
    <div className="mw-ovl" onClick={onClose} />
    <div className="mw-sheet" role="dialog" aria-label={t(title)}><span className="gr" /><div className="sh"><b>{t(title)}</b><span className="sp" /><span className="ib3 xs" role="button" tabIndex={0} aria-label={t(TX.close)} onClick={onClose}><I n="x" /></span></div>{children}</div>
  </>;
}


const PENDING_INBOX: NsInboxVM = {
  designOnly: false, unread: 0, week: null, latest: null, counts: { msg: 0, notif: 0 }, fresh: false,
  threads: Array.from({ length: 3 }, (_, i): NsThreadRow => ({ id: `ns-loading:${i}`, initial: "", tone: "mc1", name: "", preview: "", time: "", unread: 0 })),
  threadTotal: null, threadsMore: false, selectedThread: null, thread: null, notifs: [], notifTotal: null, notifsMore: false,
  notifPageSize: 10, decisions: [], selectedNotif: null, detail: null, status: null,
};
export function NsInboxLoading({ initialTab }: { initialTab?: NsInboxTab } = {}) {
  const params = useSearchParams();
  const tab = initialTab ?? (params?.get("tab") === "notifications" ? "notif" : "msg");
  return <NsInboxView vm={PENDING_INBOX} loading live={null} initialTab={tab} initialSheet={null} initialThread={false} />;
}
