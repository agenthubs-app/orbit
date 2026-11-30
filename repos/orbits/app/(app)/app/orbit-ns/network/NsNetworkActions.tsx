"use client";

// 人脈 / 人物ページ / ホーム 共用的浮层（NSW4-A 起全部是新样式，network-detail 稿）：
//   連絡する（+ 候補の時間を選ぶ）= overlays/NsReachOverlay · 招待コード / 交換用 QR = overlays/NsInviteOverlay · 交流を記録 = NsContactLogModal
//   · Toast（复制 / 送信 / 削除後「元に戻す」）。
// 状态都在这里；电脑弹窗与手机整页通过 NsLayersProvider 交给 NsShell 放进对应画框（手机整页打开时代替页面内容）。
import { Fragment, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { useNetworkT } from "../../orbit-2026/network/ContactDrawer";
import { networkApi } from "../../orbit-2026/network/network-api";
import type { NsMsg } from "../ns-ui";
import { NsLayersProvider, NsToast, useMobile, type NsLayers } from "../overlays/ns-overlay";
import { useNsInviteSession, type NsInviteFixture } from "../overlays/NsInviteOverlay";
import { useNsReachSession, type NsReachFixture } from "../overlays/NsReachOverlay";
import { useNsContactLogSession, type NsLogContact, type NsLogFixture } from "./NsContactLogModal";
import { sayNsManualDone, stashNsManualDone, takeNsManualDone, useNsManualSession, type NsManualFixture } from "../add/NsManualAdd";
import { AD } from "../add/add-copy";
import { useNsText } from "../ns-ui";
import { useRouter } from "next/navigation";
import { useOrbitLanguage } from "../../orbit-language-context";

export interface NsNetworkActionsApi {
  reach: (contactId: string, name: string) => void;
  invite: () => void;
  /** 交流を記録：contact 已知 = 跳过选人。onSaved = 保存后（列表 / 时间线重读）。 */
  log: (contact?: NsLogContact, onSaved?: () => void) => void;
  /** 一句 Toast（2 秒；有 undo = 带「元に戻す」，5 秒）。 */
  say: (m: NsMsg, undo?: { label: string; run: () => void }) => void;
  /** 手入力で追加（NSW4-C）：抽屉 / 手机整页。 */
  manual: () => void;
}
const noop = () => undefined;
const Ctx = createContext<NsNetworkActionsApi>({ reach: noop, invite: noop, log: noop, say: noop, manual: noop });
export const useNsNetworkActions = () => useContext(Ctx);

/** 人物ページ删除后回到人脈：人脈页读到这条就出「{name}さんを削除しました · 元に戻す」（本标签页，一次）。 */
const DELETED_KEY = "orbit.ns.contactDeleted";
export function stashNsDeleted(contact: { id: string; name: string }) {
  try { window.sessionStorage.setItem(DELETED_KEY, JSON.stringify(contact)); } catch { /* 存不了就不提示撤销 */ }
}
function takeNsDeleted(): { id: string; name: string } | null {
  try {
    const raw = window.sessionStorage.getItem(DELETED_KEY);
    window.sessionStorage.removeItem(DELETED_KEY);
    const v = raw ? (JSON.parse(raw) as { id?: unknown; name?: unknown }) : null;
    return v && typeof v.id === "string" && typeof v.name === "string" ? { id: v.id, name: v.name } : null;
  } catch { return null; }
}

/** 门禁 / 预览：打开即在某个浮层（设计稿示例数据）。 */
export type NsActionsFixture = { reach?: NsReachFixture; invite?: NsInviteFixture; log?: NsLogFixture; manual?: NsManualFixture; toast?: { msg: NsMsg; undo?: string } };

/**
 * onRestored：人脈页传入（删除后「元に戻す」成功 → 重读名单）。takeDeleted：人脈页 = true（接人物ページ删除后的撤销提示）。
 * startManual / startInvite：/app/contacts/new?add=manual|invite 打开即在手入力 / 招待コード（手入力关闭回 /app/contacts）。
 */
export function NsNetworkActions({ children, fixture, takeDeleted = false, onRestored, startManual = false, startInvite = false }: { children: ReactNode; fixture?: NsActionsFixture; takeDeleted?: boolean; onRestored?: () => void; startManual?: boolean; startInvite?: boolean }) {
  const mobile = useMobile();
  const t = useNetworkT();
  const [toast, setToast] = useState<{ msg: NsMsg; undo?: { label: string; run: () => void } } | null>(fixture?.toast ? { msg: fixture.toast.msg, ...(fixture.toast.undo ? { undo: { label: fixture.toast.undo, run: noop } } : {}) } : null);
  const timer = useRef<number | undefined>(undefined);
  const say = useCallback((msg: NsMsg, undo?: { label: string; run: () => void }) => {
    window.clearTimeout(timer.current);
    setToast({ msg, ...(undo ? { undo } : {}) });
    timer.current = window.setTimeout(() => setToast(null), undo ? 5000 : 2000);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const reach = useNsReachSession(say);
  const invite = useNsInviteSession(say);
  const log = useNsContactLogSession();
  const router = useRouter();
  const { preserveHref } = useOrbitLanguage();
  const fromAddRoute = useRef(startManual || Boolean(fixture?.manual));
  const manual = useNsManualSession({
    onSaved: (id, done) => { stashNsManualDone(id, done); router.push(preserveHref(`/app/contacts/${encodeURIComponent(id)}`)); },
    onClose: () => { if (fromAddRoute.current) { fromAddRoute.current = false; router.replace(preserveHref("/app/contacts")); } },
  });

  // 示例数据：打开即在设计稿画的那一块。
  useEffect(() => {
    if (fixture?.reach) reach.startFixture(fixture.reach);
    if (fixture?.invite) invite.start(fixture.invite);
    if (fixture?.log) log.start({ fixture: fixture.log });
    if (fixture?.manual) manual.start(fixture.manual);
    else if (startManual) manual.start();
    if (startInvite && !fixture?.invite) invite.start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 手入力で追加 保存后跳到这里（人物ページ）：「追加しました · 元に戻す」（撤销成功 → 回人脈）。
  const nt = useNsText();
  useEffect(() => {
    const done = takeNsManualDone();
    if (done) sayNsManualDone(say, done, nt(AD.undo), () => { if (window.location.pathname.startsWith(`/app/contacts/${done.contactId}`)) router.push(preserveHref("/app/contacts")); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // 人物ページ删除后：撤销提示（restore 成功 → 重读名单）。
  const restoredRef = useRef(onRestored);
  restoredRef.current = onRestored;
  useEffect(() => {
    if (!takeDeleted) return;
    const gone = takeNsDeleted();
    if (!gone) return;
    say(t("deleteDone", { name: gone.name }), { label: t("deleteUndo"), run: () => {
      setToast(null);
      void networkApi.restore(gone.id).then((r) => { say(r.ok ? t("deleteRestored") : t("deleteFailed")); if (r.ok) restoredRef.current?.(); });
    } });
  }, [takeDeleted]); // eslint-disable-line react-hooks/exhaustive-deps

  const api = useMemo<NsNetworkActionsApi>(() => ({
    reach: reach.start,
    invite: () => invite.start(),
    log: (contact, onSaved) => log.start({ ...(contact ? { contact } : {}), onSaved: () => { say(t("logSaved")); onSaved?.(); } }),
    say,
    manual: () => manual.start(),
  }), [reach.start, invite.start, log.start, manual.start, say, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const parts: NsLayers[] = [log.open ? log.layers(mobile) : {}, reach.open ? reach.layers(mobile) : {}, invite.open ? invite.layers(mobile) : {}, manual.open ? manual.layers(mobile) : {}];
  const toastNode = (m: boolean) => (toast ? <NsToast msg={toast.msg} mobile={m} undo={toast.undo?.run} undoLabel={toast.undo?.label} /> : null);
  const layers: NsLayers = {
    desktop: <>{parts.map((p, k) => <Fragment key={k}>{p.desktop}</Fragment>)}{mobile ? null : toastNode(false)}</>,
    mobilePage: parts.find((p) => p.mobilePage)?.mobilePage ?? null,
    mobileOverlay: <>{parts.map((p, k) => <Fragment key={k}>{p.mobileOverlay}</Fragment>)}{mobile ? toastNode(true) : null}</>,
  };
  return <Ctx.Provider value={api}><NsLayersProvider value={layers}>{children}</NsLayersProvider></Ctx.Provider>;
}
