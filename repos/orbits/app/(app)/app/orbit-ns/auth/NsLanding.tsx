"use client";

// 新风格 · 落地页（NSW4-auth · 电脑 auth-onboarding-new-style.html #1 landing()；手机 auth-host-mobile.html 1 landing(true)）。
// DOM 照抄设计稿模板：顶栏 .au-top（手机 .mw-brand）+ Hero + 使い方 + イベント + 末尾 CTA。
// Hero 的产品画面 / 浮卡 / 使い方 小图是设计稿固定插图（示例人名照画，不接数据）；イベント两卡 = readLandingEvents() 的真实活动。
// 认证弹窗（NsAuthModal）与邮件确认页（NsVerifyEmail）共用这里的画框 NsAuthFrame 与品牌标。
import "../kit/ns-ext-auth.css";
import "../kit/ns-ext-network.css";
import "../kit/ns-mobile-ext-mwh.css";

import { signIn } from "next-auth/react";
import type { CSSProperties, ReactNode } from "react";

import { profileContinuationPath } from "../../profile/profile-onboarding-navigation";
import { NS_FONT_CLASSES } from "../fonts";
import { NS_LOGO_GLYPH } from "../kit/avatars.generated";
import { Av } from "../ns-avatar";
import { I, NS_DEFAULT_ACCENT, useNsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { AU } from "./auth-copy";
import type { NsLandingEventCard } from "./auth-vm";

export const AUTH_LOGIN_HREF = "/app/account/login";
export const AUTH_SIGNUP_HREF = "/app/account/signup";
const HELP_HREF = "/help";

/** Google 彩色 G 标（设计稿 G；电脑稿不带宽高，由 CSS 定 16，手机稿带 16）。品牌规范：颜色只在这个小标上。 */
const G_PATHS = '<path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"/>';
export function GMark({ m = false }: { m?: boolean }) {
  return m
    ? <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" dangerouslySetInnerHTML={{ __html: G_PATHS }} />
    : <svg viewBox="0 0 18 18" aria-hidden="true" dangerouslySetInnerHTML={{ __html: G_PATHS }} />;
}

/** 品牌标：电脑 `.au-lg` / 手机 `.mw-brand .lg`，ns.js 换成白色轨道标（.g + GLYPH）。 */
export function Brand({ m = false }: { m?: boolean }) {
  return m
    ? <span className="lg g" dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} />
    : <><span className="au-lg g" dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} /><b>Orbit</b></>;
}

/** Google 登录 / 注册（与旧落地页同一入口：回来后先走资料续接）。 */
export function googleFromLanding() {
  void signIn("google", { callbackUrl: profileContinuationPath("/app/home") });
}

/**
 * 认证区的画框：设计稿 `.m3 norail refined f1 au-f au-full`（电脑）/ `.m3 norail refined f1 mw`（手机），两份 DOM 按 1024 断点只显示一份（frame.css）。
 * 根上带 ns-x-auth / ns-x-network / ns-x-mwh（kit 扩展样式的作用域）。
 * mobileLocked：手机底部面板打开时，下面的落地页只画第一屏（设计稿画框 mw-fix = 一屏高），页面不滚。
 */
export function NsAuthFrame({ desktop, mobile, mobileLocked = false }: { desktop: ReactNode; mobile: ReactNode; mobileLocked?: boolean }) {
  const lock: CSSProperties | undefined = mobileLocked ? { height: "100dvh", minHeight: 0, overflow: "hidden" } : undefined;
  return (
    <div className={`ns-root ${NS_FONT_CLASSES} ns-x-auth ns-x-network ns-x-mwh`}>
      <div className="m3 norail refined f1 au-f au-full dkB dkB2 ns-d" data-accent={NS_DEFAULT_ACCENT}>{desktop}</div>
      <div className="m3 norail refined f1 mw dkB dkB2 ns-m" data-accent={NS_DEFAULT_ACCENT} style={lock}>{mobile}</div>
    </div>
  );
}

/* ---------- 电脑 ---------- */

function MiniApp() {
  const t = useNsText();
  const rows = [[AU.avIto, AU.tr1, AU.tr1s, AU.tgThanks, "plain"], [AU.avTakahashi, AU.tr2, AU.tr2s, AU.tgPlan, "goal"], [AU.avChen, AU.tr3, AU.tr3s, AU.tgAgain, "plain"]] as const;
  return (
    <div className="card au2-win">
      <aside className="au2-rail"><span className="au-lg g" dangerouslySetInnerHTML={{ __html: NS_LOGO_GLYPH }} />{["home", "users", "sparkle", "calendar", "task"].map((n, k) => <i key={n} className={k ? "" : "on"}><I n={n} /></i>)}</aside>
      <div className="au2-body">
        <div className="au2-hi"><b>{t(AU.hi)}</b><span>{t(AU.hiSub)}</span></div>
        {rows.map(([a, tt, s, g, k], i) => <div key={i} className={`au2-tr ${i ? "" : "on"}`}><span className="ck" /><div className="m"><b>{t(tt)}</b><span>{t(s)}</span></div><span className={`ptag ${k}`}>{t(g)}</span><Av cls="avM xs" t={t(a)} /></div>)}
      </div>
    </div>
  );
}

function FloatScan() {
  const t = useNsText();
  return (
    <div className="card au2-f1">
      <div className="ch"><b>{t(AU.scanTitle)}</b><span className="sp" /></div>
      {([[AU.avYamaguchi, AU.yamaguchi, AU.yamaguchiCo], [AU.avMorita, AU.morita, AU.moritaCo]] as const).map(([a, n, c], i) => <div key={i} className="au-pr"><Av cls="avM m" t={t(a)} /><div><b>{t(n)}</b><span>{t(c)}</span></div><span className="ptag goal">{t(AU.tgPlan)}</span></div>)}
      <span className="au2-m">{t(AU.scanFit)}</span>
    </div>
  );
}

function FloatDraft() {
  const t = useNsText();
  return <div className="card au2-f2"><div className="au2-dh"><I n="mail" /><b>{t(AU.draftTitle)}</b></div><p>{t(AU.draftBody)}</p><span className="au2-m"><I n="lock" />{t(AU.youSend)}</span></div>;
}

const NEEDS = [[AU.needVc, 5, 5], [AU.needBuyer, 1, 3], [AU.needMfg, 1, 2]] as const;

function Step({ n, title, body, ill }: { n: number; title: string; body: string; ill: ReactNode }) {
  return <div className="au2-st"><div className="au2-ill">{ill}</div><span className="n num">{n}</span><b>{title}</b><p>{body}</p></div>;
}

function eventHref(card: NsLandingEventCard) {
  return card.id ? `/app/events/${encodeURIComponent(card.id)}` : null;
}

function DeskEvent({ card }: { card: NsLandingEventCard }) {
  const t = useNsText();
  const href = eventHref(card);
  return (
    <div className="card au2-ec" {...(href ? go(() => { window.location.href = href; }) : {})}>
      <div className="cv" style={card.img ? { backgroundImage: `url('${card.img}')` } : undefined}><span className="dtc"><small>{t(card.month)}</small><b>{card.day}</b></span></div>
      <div className="b"><b>{card.title}</b><span><I n="users" />{t(card.line)}</span></div>
    </div>
  );
}

/** 电脑落地页（设计稿 landing()）：顶栏 + 主区。 */
export function LandingDesk({ events, googleEnabled }: { events: readonly NsLandingEventCard[]; googleEnabled: boolean }) {
  const t = useNsText();
  return (
    <>
      <header className="au-top"><Brand /><nav className="au-nav"><a href="#ns-how">{t(AU.features)}</a><a href={HELP_HREF}>{t(AU.help)}</a></nav><span className="sp" /><a className="btn3" href={AUTH_LOGIN_HREF}>{t(AU.login)}</a><a className="btn3 p" href={AUTH_SIGNUP_HREF}>{t(AU.startFree)}</a></header>
      <section className="main3 au2-page"><div className="au-wrap w1180">
        <div className="au2-hero">
          <div className="au2-copy">
            <span className="au2-eye"><I n="card" />{t(AU.eye)}</span>
            <div className="au-h1">{t(AU.h1)}</div>
            <p className="au2-lede">{t(AU.lede)}</p>
            <div className="au-cta">{googleEnabled ? <span className="btnS" {...go(googleFromLanding)}><GMark />{t(AU.google)}</span> : null}<a className="btnP" href={AUTH_SIGNUP_HREF}>{t(AU.startFree)}</a></div>
            <div className="au-fine">{t(AU.heroFine)}</div>
          </div>
          <div className="au2-stage"><MiniApp /><FloatScan /><FloatDraft /></div>
        </div>
        <div className="au2-sec" id="ns-how"><span className="au2-k">{t(AU.howK)}</span><h2 className="au2-h2">{t(AU.howH)}</h2></div>
        <div className="au2-steps">
          <Step n={1} title={t(AU.s1)} body={t(AU.s1p)} ill={<div className="au2-cards">{[0, 1, 2].map((k) => <span key={k} className={`nw2-ph c${k}`} />)}<span className="au2-cnt num">12<small>{t(AU.cardsUnit)}</small></span></div>} />
          <Step n={2} title={t(AU.s2)} body={t(AU.s2p)} ill={<div className="au2-need">{NEEDS.map(([label, h, w], i) => <div key={i}><span>{t(label)}</span><i>{Array.from({ length: w }, (_, k) => <u key={k} className={k < h ? "on" : ""} />)}</i><em className="num">{h}/{w}</em></div>)}</div>} />
          <Step n={3} title={t(AU.s3)} body={t(AU.s3p)} ill={<div className="au2-act"><div className="au2-tr on"><span className="ck" /><div className="m"><b>{t(AU.actRow)}</b><span>{t(AU.draftReady)}</span></div></div><div className="au2-btns"><span className="btn3 xs">{t(AU.later)}</span><span className="btn3 xs p">{t(AU.openDraft)}</span></div></div>} />
        </div>
        <div className="au2-evs">
          <div className="au2-evt"><span className="au2-k">{t(AU.evK)}</span><h2 className="au2-h2">{t(AU.evH)}</h2><p className="au2-lede">{t(AU.evP)}</p></div>
          {events.map((card, i) => <DeskEvent key={card.id ?? i} card={card} />)}
        </div>
        <div className="card au2-end"><div><b>{t(AU.endH)}</b><span>{t(AU.endS)}</span></div><span className="sp" />{googleEnabled ? <span className="btnS" {...go(googleFromLanding)}><GMark />{t(AU.google)}</span> : null}<a className="btnP" href={AUTH_SIGNUP_HREF}>{t(AU.startFree)}</a></div>
      </div></section>
    </>
  );
}

/* ---------- 手机 ---------- */

const SHOT_ROWS = [[AU.tr1, AU.tr1s, AU.tgThanks, "plain", AU.dToday], [AU.tr2, AU.planGoal, AU.tgPlan, "goal", "10/20"], [AU.tr3, AU.tr3s, AU.tgAgain, "plain", AU.dWeek]] as const;

function MobEvent({ card }: { card: NsLandingEventCard }) {
  const t = useNsText();
  const href = eventHref(card);
  return (
    <div className="mw-ev" {...(href ? go(() => { window.location.href = href; }) : {})}>
      <div className="cv" style={card.img ? { backgroundImage: `url('${card.img}')` } : undefined}><span className="dtc"><small>{t(card.month)}</small><b>{card.day}</b></span></div>
      <div className="b"><b>{card.title}</b><span>{t(card.line)}</span></div>
    </div>
  );
}

/** 手机落地页（设计稿 landing(full)）：full = 整页；false = 只到第一屏（底部面板打开时垫在下面）。 */
export function LandingMob({ events, googleEnabled, full }: { events: readonly NsLandingEventCard[]; googleEnabled: boolean; full: boolean }) {
  const t = useNsText();
  const google = googleEnabled ? <span className="btnS" {...go(googleFromLanding)}><GMark m />{t(AU.google)}</span> : null;
  return (
    <div className="mw-v">
      <div className="mw-brand"><Brand m />Orbit<span className="sp" /><a className="btn3 xs" href={AUTH_LOGIN_HREF}>{t(AU.login)}</a><a className="btn3 xs p" href={AUTH_SIGNUP_HREF}>{t(AU.startFree)}</a></div>
      <div className="mw-hello">
        <div className="mw-k">{t(AU.eye)}</div>
        <h1 className="mwh-h1">{t(AU.h1)}</h1>
        <span>{t(AU.lede)}</span>
      </div>
      <div className="mw-btns w">{google}<a className="btnP" href={AUTH_SIGNUP_HREF}>{t(AU.startFree)}</a></div>
      <div className="mw-note"><span>{t(AU.heroFine)}</span></div>
      <div className="card mw-list">
        <div className="ch"><b>{t(AU.today)}</b><span className="cnt3">3</span><span className="sp" /><span className="ptag goal">{t(AU.planStep3)}</span></div>
        {SHOT_ROWS.map(([tt, m, g, k, d], i) => <div key={i} className="mw-row t"><span className="ck" /><div className="m"><b>{t(tt)}</b><div className="s"><span className={`ptag ${k}`}>{t(g)}</span><span>{t(m)}</span></div></div><span className="r one"><span>{t(d)}</span></span></div>)}
      </div>
      {full ? <>
        <div className="mw-hello" id="ns-how-m"><div className="mw-k">{t(AU.howK)}</div><b>{t(AU.howH)}</b></div>
        <div className="card"><div className="mwh-stps">
          <div><div className="tx"><b><i>1</i>{t(AU.s1)}</b><span>{t(AU.s1p)}</span></div><div className="fg"><div className="mw-line"><span className="ill stack"><i /></span><div className="mw-big m"><b>12</b><small>{t(AU.cardsUnit)}</small></div></div></div></div>
          <div><div className="tx"><b><i>2</i>{t(AU.s2)}</b><span>{t(AU.s2p)}</span></div><div className="fg"><div className="mwh-need">{NEEDS.map(([label, h, w], i) => <div key={i}><span>{t(label)}</span><em>{h}/{w}</em><i>{Array.from({ length: w }, (_, k) => <u key={k} className={k < h ? "on" : ""} />)}</i></div>)}</div></div></div>
          <div><div className="tx"><b><i>3</i>{t(AU.s3)}</b><span>{t(AU.s3pM)}</span></div><div className="fg"><div className="mw-stack s"><div className="mw-chk"><div><i /><span>{t(AU.actRow)}</span></div></div><div className="mw-btns"><span className="btn3 xs p">{t(AU.openDraft)}</span></div></div></div></div>
        </div></div>
        <div className="mw-hello"><div className="mw-k">{t(AU.evK)}</div><b>{t(AU.evH)}</b><span>{t(AU.evP)}</span></div>
        {events.length ? <div className="mw-hs">{events.map((card, i) => <MobEvent key={card.id ?? i} card={card} />)}</div> : null}
        <div className="card"><div className="mw-band"><p><b>{t(AU.endH)}</b></p><span className="w">{t(AU.endS)}</span></div><div className="mw-btns w">{google}<a className="btnP" href={AUTH_SIGNUP_HREF}>{t(AU.startFree)}</a></div></div>
        <div className="mw-foot"><a href="#ns-how-m">{t(AU.features)}</a>·<a href={HELP_HREF}>{t(AU.help)}</a></div>
      </> : null}
    </div>
  );
}

/** 落地页（/ 与 /app，未登录）。 */
export function NsLanding({ events, googleEnabled }: { events: readonly NsLandingEventCard[]; googleEnabled: boolean }) {
  return <NsAuthFrame desktop={<LandingDesk events={events} googleEnabled={googleEnabled} />} mobile={<LandingMob events={events} googleEnabled={googleEnabled} full />} />;
}
