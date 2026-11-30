"use client";

// 新风格 · 邮件确认链接的落地页 /verify-email（NSW4-auth · 电脑 auth-onboarding-new-style.html #12–#14 verifyPage()；手机 auth-host-mobile.html 12–14）。
// 电脑 = 顶栏只有标志 + 一张 .card.au-sheet（440）状态卡；手机 = .mw-brand + .card > .mw-done。
// 读取与旧页 orbit-2026/email-verification/VerifyEmailPage.tsx 相同：token 只从 # 片段读、读完立即从地址栏抹掉、
// POST /api/auth/email-verification/confirm（credentials: omit，不读会话、不登录）；outcome = expired → 期限切れ，失败 → 読み込めない（可重试）；
// 没有 token → 期限切れ。旧页没有导出可复用的 hook，这里照抄那段读取（行为不变）。
import { useCallback, useEffect, useRef, useState } from "react";

import type { EmailVerificationConfirmResult } from "../../../../../shared/contract/email-verification";
import { I, useNsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { AU } from "./auth-copy";
import type { NsVerifyState } from "./auth-vm";
import { AUTH_LOGIN_HREF, Brand, NsAuthFrame } from "./NsLanding";

function useVerifyEmail(fixture: NsVerifyState | null): { view: NsVerifyState; retry: () => void } {
  const [view, setView] = useState<NsVerifyState>(fixture ?? "checking");
  const token = useRef<string | null>(null);
  const started = useRef(false);

  const confirm = useCallback(async () => {
    setView("checking");
    try {
      const response = await fetch("/api/auth/email-verification/confirm", { body: JSON.stringify({ token: token.current }), credentials: "omit", headers: { "content-type": "application/json" }, method: "POST" });
      const body = await response.json().catch(() => null) as { success?: boolean; data?: EmailVerificationConfirmResult } | null;
      if (!response.ok || !body?.success || !body.data) { setView("fail"); return; }
      setView(body.data.outcome === "expired" ? "expired" : "done");
    } catch {
      setView("fail");
    }
  }, []);

  useEffect(() => {
    if (fixture || started.current) return;
    started.current = true;
    token.current = new URLSearchParams(window.location.hash.slice(1)).get("token");
    // token 不留在地址栏和历史记录里；刷新后最坏显示「期限切れ」。
    if (token.current) window.history.replaceState(null, "", window.location.pathname + window.location.search);
    if (token.current) void confirm(); else setView("expired");
  }, [confirm, fixture]);

  return { view, retry: () => { if (!fixture) void confirm(); } };
}

const SHEET = {
  checking: { icon: "refresh", tone: "mut", title: AU.checking, sub: null },
  done: { icon: "check", tone: "ok", title: AU.vDoneT, sub: AU.vDoneS },
  expired: { icon: "clock", tone: "warn", title: AU.vExpT, sub: AU.vExpS },
  fail: { icon: "refresh", tone: "mut", title: AU.vFailT, sub: AU.vFailS },
} as const;

export function NsVerifyEmail({ fixture = null }: { fixture?: NsVerifyState | null }) {
  const t = useNsText();
  const { view, retry } = useVerifyEmail(fixture);
  const s = SHEET[view];
  const toLogin = () => { window.location.href = AUTH_LOGIN_HREF; };
  const deskFoot = view === "expired" ? <><span className="sp" /><span className="btn3 p" {...go(toLogin)}>{t(AU.login)}</span></>
    : view === "fail" ? <><span className="sp" /><span className="btn3 p" {...go(retry)}>{t(AU.retry)}</span></> : null;
  const mobActs = view === "expired" ? <span className="btnP" {...go(toLogin)}>{t(AU.login)}</span>
    : view === "fail" ? <span className="btnP" {...go(retry)}>{t(AU.retry)}</span> : null;
  return (
    <NsAuthFrame
      desktop={<>
        <header className="au-top"><Brand /></header>
        <section className="main3">
          <div className="card au-sheet" aria-live="polite" data-verify-email={view}>
            <div className="mh"><i className={`au-ic ${s.tone}`}><I n={s.icon} /></i><div className="t"><b>{t(s.title)}</b>{s.sub ? <span>{t(s.sub)}</span> : null}</div></div>
            {deskFoot ? <div className="mf">{deskFoot}</div> : null}
          </div>
        </section>
      </>}
      mobile={<div className="mw-v">
        <div className="mw-brand"><Brand m />Orbit<span className="sp" /></div>
        <div className="card"><div className={`mw-done${view === "done" ? "" : " mut"}`} aria-live="polite"><i><I n={s.icon} /></i><b>{t(s.title)}</b><span>{s.sub ? t(s.sub) : ""}</span>{mobActs ? <div className="mw-btns w">{mobActs}</div> : null}</div></div>
      </div>}
    />
  );
}
