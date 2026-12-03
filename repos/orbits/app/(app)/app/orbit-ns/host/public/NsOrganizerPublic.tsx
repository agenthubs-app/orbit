"use client";

// 主催者の公開ページ（/o/<slug>，NSW4-H · H6）1:1。DOM 照抄设计稿：
//   电脑 auth-onboarding-new-style.html E（orgPage / followLoginM / reportM / orgMissing，#27–#32，画框 .m3.au-f.au-full，样式 ns-ext-auth.css）
//   手机 auth-host-mobile.html F（orgPage / followLoginS / reportS / orgMissing，28–33，样式 ns-mobile.css + ns-mobile-ext-mwh.css）
// 页面在 /app 之外（不在 (app)/app layout 下）：没有外壳，自己挂语言 provider、头像模式与画框（同 NsRoot，画框另加 au-f au-full）。
// 行为同旧页 orbit-2026/host/OrganizerPublic.tsx：未登录可看；フォロー = POST / DELETE /api/organizers/<key>/follow（未登录 → 登录面板，
// Google / メール，回来 ?follow=1 自动关注一次）；共有 = 复制链接（手机有系统分享就用）；通報 = 复制本页 URL（还没有站内表单）。
import "../../kit/ns-ext-auth.css";
import "../../kit/ns-mobile-ext-mwh.css";

import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { OrbitLanguageProvider } from "../../../orbit-language-context";
import { followOrganizer } from "../../../orbit-2026/host/host-api";
import { NsAuthFrame } from "../../auth/NsLanding";
import { NS_LOGO_GLYPH } from "../../kit/avatars.generated";
import { Av, NsAvatarMode } from "../../ns-avatar";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { NsToast, go, nsCopy, off, useEscape, useMobile } from "../../overlays/ns-overlay";
import { PB } from "./public-copy";
import { orgAuthHref, orgReturnPath, type NsOrgPast, type NsOrgPublicVM, type NsOrgUpcoming } from "./public-vm";

const G_PATHS = '<path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>';
/** 电脑 PAST 预览 6 场（「すべて見る」展开全部）；手机先 4 场，滑到底再加 4 场（设计稿末尾一行骨架 .mw-sk）。 */
const DESK_PAST = 6;
const MOBILE_PAGE = 4;

const fmt = (n: number) => n.toLocaleString("ja-JP");
const bg = (url: string | null): CSSProperties | undefined => (url ? { backgroundImage: `url('${url}')` } : undefined);

/** 画框（同 NsRoot：电脑 ≥1024 / 手机 <1024 两份 DOM）；电脑画框另带 au-f au-full（ns-ext-auth 的「无左栏」画框），扩展样式作用域 ns-x-auth / ns-x-mwh。 */
function PubRoot({ desktop, mobile, mobileLocked = false }: { desktop: ReactNode; mobile: ReactNode; mobileLocked?: boolean }) {
  return <NsAuthFrame desktop={desktop} mobile={mobile} mobileLocked={mobileLocked} />;
}

function Logo({ cls }: { cls: string }) {
  const router = useRouter();
  return <span className={cls} aria-label="Orbit" {...go(() => router.push("/"))} dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} />;
}

function Providers({ language, designAvatars, children }: { language: OrbitLanguage; designAvatars: boolean; children: ReactNode }) {
  return <OrbitLanguageProvider initialLanguage={language}><NsAvatarMode design={designAvatars}>{children}</NsAvatarMode></OrbitLanguageProvider>;
}

export interface NsOrganizerPublicProps {
  vm: NsOrgPublicVM;
  language: OrbitLanguage;
  signedIn: boolean;
  googleEnabled: boolean;
  autoFollow?: boolean;
  /** 本机设计稿示例数据模式：头像按设计稿规则。 */
  designAvatars?: boolean;
  /** 示例数据：一打开就显示的浮层 + 对象预览里的地址（不发请求、不自动加载）。 */
  fixture?: { overlay: "follow" | "report" | null; urlLabel: string } | null;
}

export function NsOrganizerPublic(props: NsOrganizerPublicProps) {
  return <Providers language={props.language} designAvatars={Boolean(props.designAvatars)}><Inner {...props} /></Providers>;
}

function Inner({ vm, signedIn, googleEnabled, autoFollow = false, fixture = null }: NsOrganizerPublicProps) {
  const t = useNsText();
  const mobile = useMobile();
  const router = useRouter();
  const nav = (href: string) => () => router.push(href);
  const [following, setFollowing] = useState(vm.following);
  const [followers, setFollowers] = useState(vm.stats.followers);
  const [busy, setBusy] = useState(false);
  const followingRequest = useRef(false);
  const autoFollowStarted = useRef(false);
  const [overlay, setOverlay] = useState<"follow" | "report" | null>(fixture?.overlay ?? null);
  const [expanded, setExpanded] = useState(false);
  const [shown, setShown] = useState(MOBILE_PAGE);
  const [toast, setToast] = useState<NsMsg | null>(null);
  const [host, setHost] = useState("");
  useEffect(() => { setHost(window.location.host); }, []);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 2400); return () => window.clearTimeout(id); }, [toast]);
  const close = useCallback(() => setOverlay(null), []);
  useEscape(overlay !== null, close, busy);

  const toggle = async (next: boolean) => {
    if (followingRequest.current) return;
    if (fixture) { setFollowing(next); setFollowers((v) => Math.max(0, v + (next ? 1 : -1))); return; }
    followingRequest.current = true;
    setBusy(true);
    try {
      const res = await followOrganizer(vm.organizerKey, next);
      if (!res.ok) { setToast(PB.followError); return; }
      setFollowing(next);
      setFollowers((v) => Math.max(0, v + (next ? 1 : -1)));
      setToast(next ? PB.followed : PB.unfollowed);
    } catch {
      setToast(PB.followError);
    } finally {
      followingRequest.current = false;
      setBusy(false);
    }
  };
  // 登录回来（?follow=1）：自动关注一次，然后把参数去掉（同旧页）。
  useEffect(() => {
    if (!autoFollow || !signedIn || vm.following || fixture || autoFollowStarted.current) return;
    autoFollowStarted.current = true;
    void toggle(true);
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const follow = () => { if (!signedIn) { setOverlay("follow"); return; } void toggle(!following); };
  const share = (item: NsOrgUpcoming) => {
    if (fixture) return;
    const url = new URL(item.href, window.location.origin).toString();
    if (mobile && typeof navigator.share === "function") { void navigator.share({ title: item.title, url }).catch(() => undefined); return; }
    void nsCopy(url).then((ok) => setToast(ok ? PB.shared : PB.copyFailed));
  };
  const copyPage = () => {
    if (fixture) { close(); return; }
    void nsCopy(window.location.href).then((ok) => { setToast(ok ? PB.copied : PB.copyFailed); if (ok) close(); });
  };
  const google = () => { if (!fixture) void signIn("google", { callbackUrl: orgReturnPath(vm.slug, true) }); };
  const email = () => { if (!fixture) router.push(orgAuthHref("login", vm.slug)); };

  // 手机「過去のイベント」：滑到末尾的骨架行进入视口就再显示 4 场（示例数据不自动加载，保持画板原样）。
  const sk = useRef<HTMLDivElement>(null);
  const moreMobile = shown < vm.past.length;
  useEffect(() => {
    const el = sk.current;
    if (!el || fixture || !moreMobile || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setShown((n) => n + MOBILE_PAGE); });
    io.observe(el);
    return () => io.disconnect();
  }, [fixture, moreMobile, shown]);

  const urlLabel = fixture?.urlLabel ?? `${host}/o/${vm.slug}`;
  const objSub = { j: [PB.host, urlLabel] } as const;
  const loginHref = orgAuthHref("login", vm.slug, false);
  const signupHref = orgAuthHref("signup", vm.slug, false);
  const upcoming = vm.upcoming;
  const pastDesk = expanded ? vm.past : vm.past.slice(0, DESK_PAST);
  const seeAll = !expanded && vm.pastTotal > DESK_PAST;
  const meta = (e: NsOrgUpcoming) => [e.when ? t(e.when) : "", e.venue ?? "", t(e.fee)].filter(Boolean).join(" · ");
  const consent = (link: string) => <>{t(PB.consentA)}<a className={link || undefined} href="/terms" target="_blank" rel="noopener noreferrer">{t(PB.terms)}</a>{t(PB.and)}<a className={link || undefined} href="/privacy" target="_blank" rel="noopener noreferrer">{t(PB.privacy)}</a>{t(PB.consentB)}</>;
  const followBtn = following
    ? <span className="btnS" aria-pressed="true" style={off(busy)} {...go(follow, busy)}><I n="check" />{t(PB.following)}</span>
    : <span className="btnP" aria-pressed="false" style={off(busy)} {...go(follow, busy)}><I n="plus" />{t(PB.follow)}</span>;
  const nums = (
    <><div><span>{t(PB.held)}</span><b>{fmt(vm.stats.held)}<small>{t(PB.heldUnit)}</small></b></div><div><span>{t(PB.attendees)}</span><b>{fmt(vm.stats.attendees)}<small>{t(PB.peopleUnit)}</small></b></div><div><span>{t(PB.followers)}</span><b>{fmt(followers)}</b></div></>
  );
  const dtc = (e: NsOrgUpcoming) => <span className="dtc"><small>{t(e.month)}</small><b>{e.day}</b></span>;

  // ---------- 电脑 ----------
  const evNext = (e: NsOrgUpcoming) => (
    <div className="card au3-nx"><div className="cv" style={bg(e.cover)}>{dtc(e)}</div><div className="bd"><span className="k">{t(PB.next)}</span><b>{e.title}</b>
      <div className="au3-fx">{e.when ? <div><I n="clock" />{t(e.when)}</div> : null}{e.venue ? <div><I n="pin" />{e.venue}</div> : null}<div><I n="ticket" />{t(e.fee)}</div></div>
      <div className="au-evf"><span className="au-fine">{e.seat ? t(e.seat) : ""}</span><span className="sp" /><span className="btn3" {...go(() => share(e))}><I n="share" />{t(PB.share)}</span><Link prefetch className="btn3 p" href={e.href}>{t(PB.detail)}</Link></div></div></div>
  );
  const evSmall = (e: NsOrgUpcoming) => (
    <div key={e.id} className="card au3-sm"><div className="cv" style={bg(e.cover)}>{dtc(e)}</div><div className="bd"><b>{e.title}</b><span>{meta(e)}</span>
      <div className="au-evf"><span className="au-fine">{e.seat ? t(e.seat) : ""}</span><span className="sp" /><span className="btn3 xs" {...go(() => share(e))}><I n="share" />{t(PB.share)}</span><Link prefetch className="btn3 xs p" href={e.href}>{t(PB.detail)}</Link></div></div></div>
  );
  const pastDeskRow = (p: NsOrgPast) => <div key={p.id} className="au-past" {...go(nav(p.href))}><span className="th" style={bg(p.cover)} /><div><b>{p.title}</b><span>{p.line ? t(p.line) : ""}</span></div></div>;
  const obj = <div className="au3-obj"><Av cls="avM" t={vm.initial} seed={vm.seed} /><div><b>{vm.name}</b><span>{t(objSub)}</span></div></div>;
  const backdrop = (e: React.MouseEvent) => { if (e.target === e.currentTarget && !busy) close(); };
  const deskOverlay = overlay === "follow" ? (
    <div className="ovl ns-fixed" onClick={backdrop}><div className="mdl s" role="dialog" aria-modal="true" aria-label={t(PB.loginTitle)}>
      <div className="mh"><i className="au-ic"><I n="bell" /></i><div className="t"><b>{t(PB.loginTitle)}</b><span>{t(PB.loginSub)}</span></div><a className="ib3 xs" aria-label={t(PB.close)} {...go(close)}><I n="x" /></a></div>
      <div className="mb">{obj}{googleEnabled ? <div className="au-stk"><div className="au-sso" {...go(google)}><svg viewBox="0 0 18 18" aria-hidden="true" dangerouslySetInnerHTML={{ __html: G_PATHS }} />{t(PB.google)}</div><div className="au-fine">{consent("au-a u")}</div></div> : null}<div className="au-sso" {...go(email)}><I n="mail" />{t(PB.email)}</div></div>
      <div className="mf"><span className="nt">{t(PB.loginNote)}</span><span className="sp" /><span className="btn3" {...go(close)}>{t(PB.cancel)}</span></div>
    </div></div>
  ) : overlay === "report" ? (
    <div className="ovl ns-fixed" onClick={backdrop}><div className="mdl s" role="dialog" aria-modal="true" aria-label={t(PB.reportTitle)}>
      <div className="mh"><div className="t"><b>{t(PB.reportTitle)}</b><span>{t(PB.reportSub)}</span></div><a className="ib3 xs" aria-label={t(PB.close)} {...go(close)}><I n="x" /></a></div>
      <div className="mb">{obj}<p className="au-p">{t(PB.reportBody)}</p></div>
      <div className="mf"><span className="sp" /><span className="btn3" {...go(close)}>{t(PB.cancel)}</span><span className="btn3 p" {...go(copyPage)}>{t(PB.copyUrl)}</span></div>
    </div></div>
  ) : null;

  const desktop = (
    <>
      <header className="au-top"><Logo cls="au-lg g" /><b>Orbit</b><span className="sp" />{signedIn ? <Link prefetch className="btn3" href="/app/home">{t(PB.openApp)}</Link> : <><Link prefetch className="btn3" href={loginHref}>{t(PB.login)}</Link><Link prefetch className="btn3 p" href={signupHref}>{t(PB.start)}</Link></>}</header>
      <section className="main3"><div className="au-wrap">
        <div className="card au3-hc"><Av cls="avM l" t={vm.initial} seed={vm.seed} /><div className="id"><span className="k">{t(PB.host)}</span><h2>{vm.name}</h2>{vm.bio ? <p>{vm.bio}</p> : null}</div>
          <div className="au-fol">{followBtn}</div>
          <div className="nums">{nums}</div></div>
        <div className="au-sh"><b>{t(PB.upcoming)}</b></div>
        {upcoming.length
          ? <div className={`au3-up${upcoming.length === 1 ? " one" : ""}`}>{evNext(upcoming[0]!)}{upcoming.length > 1 ? <div className="rc">{upcoming.slice(1).map(evSmall)}</div> : null}</div>
          : <div className="card"><div className="au-none"><span className="au-ic mut"><I n="calendar" /></span><div><b>{t(PB.noneTitle)}</b><span>{t(PB.noneSub)}</span></div></div><div className="au-ghosts"><div className="au-ghost">{t(PB.ghost1)}</div><div className="au-ghost">{t(PB.ghost2)}</div></div></div>}
        {vm.past.length ? <><div className="au-sh"><b>{t(PB.past)}</b></div><div className="card"><div className="au-pasts">{pastDesk.map(pastDeskRow)}</div>{seeAll ? <div className="au-cf"><span className="sp" /><span className="btn3" {...go(() => setExpanded(true))}>{t(PB.seeAll)}</span></div> : null}</div></> : null}
        <div className="au-foot">{t(PB.footer)}<span className="btn3 xs" {...go(() => setOverlay("report"))}>{t(PB.report)}</span></div>
      </div></section>
      {mobile ? null : deskOverlay}
      {!mobile && toast ? <NsToast msg={toast} mobile={false} /> : null}
    </>
  );

  // ---------- 手机 ----------
  const evNextM = (e: NsOrgUpcoming) => (
    <div className="card mw-cover"><div className="cv" style={bg(e.cover)}>{dtc(e)}</div><div className="bd"><span className="mw-k">{t(PB.next)}</span><b>{e.title}</b>
      <div className="mw-fx">{e.when ? <span><I n="clock" />{t(e.when)}</span> : null}{e.venue ? <span><I n="pin" />{e.venue}</span> : null}<span><I n="ticket" />{t(e.fee)}</span></div>
      <div className="mw-btns"><span className="nt">{e.seat ? t(e.seat) : ""}</span><span className="btnS" {...go(() => share(e))}><I n="share" />{t(PB.share)}</span><Link prefetch className="btnP" href={e.href}>{t(PB.detail)}</Link></div></div></div>
  );
  const evSmallM = (e: NsOrgUpcoming) => (
    <div key={e.id} className="mw-ev" {...go(nav(e.href))}><div className="cv" style={bg(e.cover)}>{dtc(e)}</div><div className="b"><b>{e.title}</b><span>{meta(e)}</span>{e.seat ? <em>{t(e.seat)}</em> : null}</div></div>
  );
  const pastMRow = (p: NsOrgPast) => <div key={p.id} className="mw-row" {...go(nav(p.href))}><span className="mw-th s" style={bg(p.cover)} /><div className="m"><b>{p.title}</b><div className="s"><span>{p.line ? t(p.line) : ""}</span></div></div></div>;
  const mObj = <div className="mw-obj"><Av cls="avM" t={vm.initial} seed={vm.seed} /><div className="m"><b>{vm.name}</b><span>{t(objSub)}</span></div></div>;
  const mOverlay = overlay === "follow" ? (
    <>
      <div className="mw-ovl" onClick={() => !busy && close()} />
      <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(PB.loginTitle)}><span className="gr" />
        <div className="sh"><span className="mw-ic acc"><I n="bell" /></span><b>{t(PB.loginTitle)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(PB.close)} {...go(close)}><I n="x" /></span></div>
        <p className="mw-p s">{t(PB.loginSub)}</p>{mObj}
        {googleEnabled ? <><div className="mw-btns w"><span className="btnS" {...go(google)}><svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" dangerouslySetInnerHTML={{ __html: G_PATHS }} />{t(PB.google)}</span></div><div className="mw-note"><span>{consent("")}</span></div></> : null}
        <div className="mw-btns w"><span className="btnS" {...go(email)}><I n="mail" />{t(PB.email)}</span></div><div className="mw-note"><span>{t(PB.loginNote)}</span></div>
        <div className="ft"><span className="btnS" {...go(close)}>{t(PB.cancel)}</span></div></div>
    </>
  ) : overlay === "report" ? (
    <>
      <div className="mw-ovl" onClick={() => !busy && close()} />
      <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(PB.reportTitle)}><span className="gr" />
        <div className="sh"><b>{t(PB.reportTitle)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(PB.close)} {...go(close)}><I n="x" /></span></div>
        <p className="mw-p s">{t(PB.reportSub)}</p>{mObj}<p className="mw-p">{t(PB.reportBody)}</p>
        <div className="ft"><span className="btnS" {...go(close)}>{t(PB.cancel)}</span><span className="btnP" {...go(copyPage)}>{t(PB.copyUrl)}</span></div></div>
    </>
  ) : null;

  const mobileView = (
    <>
      <div className="mw-v">
        <div className="mw-brand"><Logo cls="lg g" />Orbit<span className="sp" />{signedIn ? <Link prefetch className="btn3 xs" href="/app/home">{t(PB.openApp)}</Link> : <><Link prefetch className="btn3 xs" href={loginHref}>{t(PB.login)}</Link><Link prefetch className="btn3 xs p" href={signupHref}>{t(PB.start)}</Link></>}</div>
        <div className="card mw-hd"><Av cls="avM" t={vm.initial} seed={vm.seed} /><div className="id"><span className="mw-k">{t(PB.host)}</span><div className="t"><h3>{vm.name}</h3></div></div>
          {vm.bio ? <div className="sub">{vm.bio}</div> : null}
          <div className="mw-nums" style={{ ["--n" as string]: 3 } as CSSProperties}>{nums}</div>
          <div className="mw-btns w">{followBtn}</div></div>
        <div className="mw-sec"><b>{t(PB.upcoming)}</b>{upcoming.length > 1 ? <span>{t({ t: PB.count, p: { n: upcoming.length } })}</span> : null}</div>
        {upcoming.length
          ? <>{evNextM(upcoming[0]!)}{upcoming.length > 1 ? <div className="mw-hs">{upcoming.slice(1).map(evSmallM)}</div> : null}</>
          : <div className="card mw-stack"><div className="mw-empty"><span className="mw-ic"><I n="calendar" /></span><b>{t(PB.noneTitle)}</b><span>{t(PB.noneSub)}</span></div><div className="mw-note fill"><span>{t(PB.ghost1)}</span></div><div className="mw-note fill"><span>{t(PB.ghost2)}</span></div></div>}
        {vm.past.length ? <><div className="mw-sec"><b>{t(PB.past)}</b></div><div className="card mw-list">{vm.past.slice(0, shown).map(pastMRow)}{moreMobile ? <div className="mw-sk" ref={sk} aria-hidden="true"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div> : null}</div></> : null}
        <div className="mw-foot">{t(PB.footer)}<span className="btn3 xs" {...go(() => setOverlay("report"))}>{t(PB.report)}</span></div>
      </div>
      {mobile ? mOverlay : null}
      {mobile && toast ? <NsToast msg={toast} mobile /> : null}
    </>
  );

  return <PubRoot desktop={desktop} mobile={mobileView} mobileLocked={overlay !== null} />;
}

/** 公開ページが見つからない（不存在 / 非公开）：电脑 = 顶栏 + 状态卡（.card.au-sheet）；手机 = 品牌行 + 状态卡（.mw-done.mut）。 */
export function NsOrganizerMissing({ language, designAvatars = false }: { language: OrbitLanguage; designAvatars?: boolean }) {
  return <Providers language={language} designAvatars={designAvatars}><Missing /></Providers>;
}

function Missing() {
  const t = useNsText();
  return (
    <PubRoot
      desktop={<><header className="au-top"><Logo cls="au-lg g" /><b>Orbit</b></header><section className="main3"><div className="card au-sheet"><div className="mh"><i className="au-ic mut"><I n="link" /></i><div className="t"><b>{t(PB.missingTitle)}</b><span>{t(PB.missingSub)}</span></div></div><div className="mf"><span className="sp" /><Link prefetch className="btn3 p" href="/">{t(PB.home)}</Link></div></div></section></>}
      mobile={<div className="mw-v"><div className="mw-brand"><Logo cls="lg g" />Orbit<span className="sp" /></div><div className="card"><div className="mw-done mut"><i><I n="link" /></i><b>{t(PB.missingTitle)}</b><span>{t(PB.missingSub)}</span><div className="mw-btns w"><Link prefetch className="btnP" href="/">{t(PB.home)}</Link></div></div></div></div>}
    />
  );
}
