"use client";

// 新风格 · 认证弹窗（NSW4-auth · 电脑 auth-onboarding-new-style.html #2–#11；手机 auth-host-mobile.html 2–11）。
// 落地页在下、弹窗在上（设计稿 landing() + loginM / registerM / … ）：电脑 = .ovl > .mdl.s（440）；手机 = 底部面板 SHEET()（.mw-ovl + .mw-sheet）。
// 四个路由（/app/account/login | signup | forgot-password | reset-password）各是同一个弹窗的一种视图；
// 行为全部沿用旧弹窗的 hook：useAccountAuth（登录 / 注册 / 找回、next 回跳、Google）、useAuthSubmit（本地校验与按钮文案）、
// usePasswordReset（token、两次一致、过期 / 已用）、auth-model（文案、路由、校验）。界面只换 DOM。
import "./auth.css";

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import type { SignInNote } from "../../../../api/_shared/mcp-access";
import { useOrbitLanguage } from "../../orbit-language-context";
import { getOrbitAccountAuthViewModel } from "../../orbit-account-auth-route-view-model";
import { AUTH_PASSWORD_MAX_LENGTH, useAuthSubmit } from "../../orbit-2026/auth-public/auth-form";
import { AUTH_BUTTON_LABELS, AUTH_ERROR_COPY, AUTH_PASSWORD_MIN_LENGTH, authRoutePath, trimPastedPassword, validateResetPair } from "../../orbit-2026/auth-public/auth-model";
import { navigate, reportRegisterOpened, useAccountAuth, type AccountAuthSession } from "../../orbit-2026/auth-public/use-account-auth";
import { usePasswordReset } from "../../orbit-2026/auth-public/use-password-reset";
import { agentConnectionsWords } from "../../orbit-2026/copy/agent-connections";
import { emailVerificationCopy } from "../../orbit-2026/copy/email-verification";
import { I, useNsText } from "../ns-ui";
import { go, off, useEscape, useMobile } from "../overlays/ns-overlay";
import { AU } from "./auth-copy";
import type { NsAuthFixture, NsAuthView, NsLandingEventCard } from "./auth-vm";
import { GMark, LandingDesk, LandingMob, NsAuthFrame } from "./NsLanding";

/* ---------- 弹窗外框 ---------- */

/** 一屏弹窗：头（图标? + ‹ 返回? + 标题 + 一句 + ×?）/ 身 / 脚；电脑与手机各画一份 DOM。 */
interface Panel {
  title: string;
  sub?: string;
  /** 头部图标（电脑 .au-ic，手机 .mw-ic）；tone = 电脑图标色，mMut = 手机灰色图标（否则主色）。 */
  icon?: string;
  tone?: "" | "ok" | "bad" | "warn" | "mut";
  mMut?: boolean;
  back?: { label: string; onClick: () => void };
  /** false = 没有 ×，点遮罩 / Esc 也不关（確認メール送信：只能「わかりました」）。 */
  closable: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  body?: (m: boolean) => ReactNode;
  foot: (m: boolean, submit: () => void) => ReactNode;
}

/** 弹窗打开时：焦点放到弹窗本身（不抢到第一个按钮上画焦点框）、Tab 在弹窗里循环、关闭后焦点还回去。 */
function useDialogFocus() {
  const ref = useRef<HTMLFormElement | null>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    return () => { before?.focus?.({ preventScroll: true }); };
  }, []);
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Tab" || !ref.current) return;
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>('a[href], input:not([disabled]), [tabindex="0"]')).filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0]!, last = items[items.length - 1]!;
    if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }, []);
  return { ref, onKeyDown };
}

const noSubmit = (event: FormEvent<HTMLFormElement>) => event.preventDefault();

function DeskPanel({ p, onClose }: { p: Panel; onClose: () => void }) {
  const t = useNsText();
  const { ref, onKeyDown } = useDialogFocus();
  useEscape(p.closable, onClose);
  const pressed = useRef(false);
  const submit = () => ref.current?.requestSubmit();
  const body = p.body?.(false);
  return (
    <div className="ovl ns-fixed" onMouseDown={(e: MouseEvent) => { pressed.current = e.target === e.currentTarget; }} onClick={(e: MouseEvent) => { if (p.closable && pressed.current && e.target === e.currentTarget) onClose(); pressed.current = false; }}>
      <form ref={ref} className="mdl s" role="dialog" aria-modal="true" aria-label={p.title} tabIndex={-1} style={{ outline: "none" }} method="post" noValidate onSubmit={p.onSubmit ?? noSubmit} onKeyDown={onKeyDown}>
        <div className="mh">{p.icon ? <i className={`au-ic ${p.tone ?? ""}`}><I n={p.icon} /></i> : null}<div className="t">{p.back ? <span className="back" {...go(p.back.onClick)}><I n="left" />{p.back.label}</span> : null}<b>{p.title}</b>{p.sub ? <span>{p.sub}</span> : null}</div>{p.closable ? <a className="ib3 xs" aria-label={t(AU.close)} {...go(onClose)}><I n="x" /></a> : null}</div>
        {body ? <div className="mb">{body}</div> : null}
        <div className="mf">{p.foot(false, submit)}</div>
        {p.onSubmit ? <button type="submit" className="ns-sr" tabIndex={-1} aria-hidden="true" /> : null}
      </form>
    </div>
  );
}

function SheetPanel({ p, onClose }: { p: Panel; onClose: () => void }) {
  const t = useNsText();
  const { ref, onKeyDown } = useDialogFocus();
  useEscape(p.closable, onClose);
  const submit = () => ref.current?.requestSubmit();
  return (
    <>
      <div className="mw-ovl" onClick={() => { if (p.closable) onClose(); }} />
      <form ref={ref} className="mw-sheet" role="dialog" aria-modal="true" aria-label={p.title} tabIndex={-1} style={{ outline: "none" }} method="post" noValidate onSubmit={p.onSubmit ?? noSubmit} onKeyDown={onKeyDown}>
        <span className="gr" />
        {p.back ? <div className="mw-nav"><span className="bk" {...go(p.back.onClick)}><I n="left" />{p.back.label}</span></div> : null}
        <div className="sh">{p.icon ? <span className={`mw-ic${p.mMut ? "" : " acc"}`}><I n={p.icon} /></span> : null}<b>{p.title}</b><span className="sp" />{p.closable ? <span className="ib3 xs" aria-label={t(AU.close)} {...go(onClose)}><I n="x" /></span> : null}</div>
        {p.sub ? <p className="mw-p s">{p.sub}</p> : null}
        {p.body?.(true)}
        <div className="ft">{p.foot(true, submit)}</div>
        {p.onSubmit ? <button type="submit" className="ns-sr" tabIndex={-1} aria-hidden="true" /> : null}
      </form>
    </>
  );
}

export interface NsAuthBase {
  defaultNext: string;
  oauthProviders: readonly string[];
  events: readonly NsLandingEventCard[];
  /** 关闭去哪（未登录四态回落地页）。 */
  closeHref: string;
  fixture: NsAuthFixture | null;
}

/** 落地页在下、弹窗在上；手机打开底部面板时落地页只画第一屏。 */
function AuthScreen({ base, panel }: { base: NsAuthBase; panel: Panel }) {
  const mobile = useMobile();
  const google = base.oauthProviders.includes("google");
  const onClose = () => navigate(base.closeHref);
  return (
    <NsAuthFrame
      desktop={<><LandingDesk events={base.events} googleEnabled={google} />{mobile ? null : <DeskPanel p={panel} onClose={onClose} />}</>}
      mobile={<><LandingMob events={base.events} googleEnabled={google} full={!mobile} />{mobile ? <SheetPanel p={panel} onClose={onClose} /> : null}</>}
      mobileLocked={mobile}
    />
  );
}

/* ---------- 表单零件（设计稿 fld() / inp() / pw()） ---------- */

function Field({ id, label, right, hint, err, children }: { id: string; label: string; right?: ReactNode; hint?: string; err?: string; children: ReactNode }) {
  return <div className="fld"><label htmlFor={id}>{label}{right}</label>{children}{hint ? <span className="hint">{hint}</span> : null}{err ? <span className="emsg" role="alert">{err}</span> : null}</div>;
}

/**
 * 输入框：设计稿 .inp 是一行字（占位 = .ph；密码 = ●），产品在上面盖一个透明 input 接收输入（product.css .ns-srch，同 NsInput）。
 * 密码框右侧「表示」切换明文（ns-raise 浮在 input 之上）。focus 类 = 真实焦点，或示例数据指定的那一格（设计稿画了焦点框）。
 */
function Inp({ id, value, onChange, password = false, shown = false, onToggle, placeholder, err = false, focus = false, disabled = false, autoComplete, name, inputMode, onPaste }: {
  id: string; value: string; onChange: (v: string) => void; password?: boolean; shown?: boolean; onToggle?: () => void; placeholder: string;
  err?: boolean; focus?: boolean; disabled?: boolean; autoComplete: string; name?: string; inputMode?: "email"; onPaste?: (event: ClipboardEvent<HTMLInputElement>) => void;
}) {
  const t = useNsText();
  const [focused, setFocused] = useState(false);
  const text = value ? (password && !shown ? "•".repeat(value.length) : value) : placeholder;
  return (
    <div className={`inp ns-srch${value ? "" : " ph"}${err ? " err" : ""}${focused || focus ? " focus" : ""}`} style={{ ["--ns-srch-x" as string]: "12px" }}>
      <span className="ns-inp-tx ns-au-tx">{text}</span>
      {password ? <span className="btn3 xs ns-raise" aria-pressed={shown} {...go(() => onToggle?.())}>{t(shown ? AU.hide : AU.show)}</span> : null}
      <input
        className="ns-srch-in ns-au-in" id={id} name={name} type={password ? (shown ? "text" : "password") : "email"} inputMode={inputMode} autoComplete={autoComplete}
        value={value} disabled={disabled} aria-invalid={err || undefined} maxLength={password ? AUTH_PASSWORD_MAX_LENGTH : undefined} minLength={password ? AUTH_PASSWORD_MIN_LENGTH : undefined}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={(e) => onChange(e.target.value)} onPaste={onPaste}
      />
    </div>
  );
}

/** 横幅：表单级错误（.bnr.bad）/ 提示（.bnr）。电脑稿图标后直接是字，手机稿包一层 span。 */
function Bnr({ m, bad = false, icon, text, role }: { m: boolean; bad?: boolean; icon: string; text: ReactNode; role?: "alert" | "status" | "note" }) {
  return <div className={`bnr${bad ? " bad" : ""}`} role={role}><I n={icon} />{m ? <span>{text}</span> : text}</div>;
}

/** 「続けると、利用規約とプライバシーポリシーに同意したことになります。」（Google 按钮下；同意版本随账号记录）。 */
function Consent({ m }: { m: boolean }) {
  const t = useNsText();
  const parts = t(emailVerificationCopy.googleTerms).split(/(\{terms\}|\{privacy\})/u).map((part, i) => part === "{terms}"
    ? <a key={i} className={m ? undefined : "au-a u"} href="/terms" target="_blank" rel="noopener noreferrer">{t(emailVerificationCopy.terms)}</a>
    : part === "{privacy}" ? <a key={i} className={m ? undefined : "au-a u"} href="/privacy" target="_blank" rel="noopener noreferrer">{t(emailVerificationCopy.privacy)}</a> : part);
  return m ? <div className="mw-note"><span>{parts}</span></div> : <div className="au-fine">{parts}</div>;
}

/** Google 整行（电脑 .au-sso）/ 手机 .mw-btns > .btnS。 */
function GoogleRow({ m, label, onClick }: { m: boolean; label: string; onClick: () => void }) {
  return m
    ? <><div className="mw-btns w"><span className="btnS" {...go(onClick)}><GMark m />{label}</span></div><Consent m /></>
    : <div className="au-stk"><div className="au-sso" {...go(onClick)}><GMark />{label}</div><Consent m={false} /></div>;
}

/** 唯一主按钮：电脑 .btn3.p / 手机 .btnP（撑满）。 */
function Primary({ m, label, onClick, busy = false, disabled = false }: { m: boolean; label: string; onClick: () => void; busy?: boolean; /** 水合前：不可点，样式不变。 */ disabled?: boolean }) {
  return <span className={m ? "btnP" : "btn3 p"} aria-busy={busy || undefined} style={off(busy)} {...go(onClick, busy || disabled)}>{label}</span>;
}

/** 弹窗里的邮件预览（设计稿 mailPv：宛先 / 件名 / 本文要点 / 链接 / 有效期）。 */
function MailPreview({ m, email, subj, line, url, note }: { m: boolean; email: string; subj: string; line: string; url: string; note: string }) {
  const t = useNsText();
  return m
    ? <div className="mw-draft s"><div className="mw-kv s"><span className="l">{t(AU.to)}</span><div className="v">{email}</div></div><div className="mw-kv s"><span className="l">{t(AU.subject)}</span><div className="v b">{subj}</div></div><div className="mw-pvc"><p>{line}</p><div className="mw-ctx"><I n="link" /><span>{url}</span></div><p className="mw-p s">{note}</p></div></div>
    : <div className="au3-mail"><div className="mk"><span>{t(AU.to)}</span><em>{email}</em></div><div className="mk"><span>{t(AU.subject)}</span><b>{subj}</b></div><div className="mbd"><span>{line}</span><span className="mlk"><I n="link" />{url}</span><span className="mnt">{note}</span></div></div>;
}

/** 邮件链接显示用的主机名（真实 = 当前站点；示例 = 设计稿 orbit.app）。只在用户提交之后 / 示例数据下渲染，不会出现在服务端首帧。 */
function mailHost(fixture: NsAuthFixture | null) {
  return fixture ? fixture.host : typeof window === "undefined" ? "" : window.location.host;
}

/** 水合前不可提交（否则浏览器原生提交会把密码带进请求）：与旧弹窗同一处理。 */
function useReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready;
}

/** 示例数据：挂载后把预填的值写进真实 hook 的状态（之后照常可输入）。 */
function useSeed(fixture: NsAuthFixture | null, apply: (fx: NsAuthFixture) => void) {
  const once = useRef(false);
  useEffect(() => {
    if (!fixture || once.current) return;
    once.current = true;
    apply(fixture);
  }, [fixture, apply]);
}

function seedSession(session: AccountAuthSession) {
  return (fx: NsAuthFixture) => { session.setEmail(fx.email); session.setPassword(fx.password); };
}

/** 登录屏粘贴密码：只裁掉粘贴文本的首尾空白（从邮件复制初始密码时常带），手打的不动。 */
function trimPaste(session: AccountAuthSession) {
  return (event: ClipboardEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const result = trimPastedPassword(input.value, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, event.clipboardData.getData("text"), AUTH_PASSWORD_MAX_LENGTH);
    if (!result) return;
    event.preventDefault();
    session.setPassword(result.value);
    window.requestAnimationFrame(() => { try { input.setSelectionRange(result.caret, result.caret); } catch { /* detached */ } });
  };
}

const EMAIL_ID = "au-email";
const PASSWORD_ID = "au-password";
const NEW_PASSWORD_ID = "au-new-password";
const CONFIRM_ID = "au-confirm-password";
const EMAIL_PLACEHOLDER = "you@company.com";
const PASSWORD_PLACEHOLDER = "••••••••";

/* ---------- ログイン（#2 / #3） ---------- */

function LoginView({ base, signInNote }: { base: NsAuthBase; signInNote: SignInNote | null }) {
  const t = useNsText();
  const { language } = useOrbitLanguage();
  const fx = base.fixture;
  const session = useAccountAuth({ ...getOrbitAccountAuthViewModel("login"), defaultNext: base.defaultNext });
  useSeed(fx, useCallback(seedSession(session), []));
  const { localError, localField, label, onSubmit } = useAuthSubmit(session, "login");
  const ready = useReady();
  const next = session.query.next;
  const google = base.oauthProviders.includes("google");
  // 表单级错误（密码不对 / 限流 / 网络）= 顶部横幅；格式错误 = 字段下红字。
  const banner = fx?.state === "bad" ? t(AUTH_ERROR_COPY.loginFailed) : localError ? "" : session.error;
  const emailErr = localField === "email" ? localError : "";
  const pwErr = localField === "password" ? localError : "";
  const words = agentConnectionsWords(language);
  const note = signInNote ? (signInNote.kind === "connect" ? `${words("signInConnect", { client: signInNote.clientName })} · ${words("signInConnectLine")}` : `${words("signInProposal")} · ${words("signInProposalLine")}`) : "";
  const panel: Panel = {
    title: t(AU.loginT), sub: t(AU.loginS), closable: true,
    onSubmit: (event) => { void onSubmit(event); },
    body: (m) => <>
      {banner ? <Bnr m={m} bad icon="x" text={banner} role="alert" /> : null}
      {note ? <Bnr m={m} icon="link" text={note} role="note" /> : null}
      {session.message ? <Bnr m={m} icon="mail" text={session.message} role="status" /> : null}
      {google ? <GoogleRow m={m} label={t(AU.googleLogin)} onClick={session.onGoogleSignIn} /> : null}
      {google ? <div className={m ? "mw-or" : "au-or"}>{t(AU.orEmail)}</div> : null}
      <Field id={EMAIL_ID} label={t(AU.email)} err={emailErr}><Inp id={EMAIL_ID} name="email" autoComplete="username" inputMode="email" value={session.email} onChange={session.setEmail} placeholder={EMAIL_PLACEHOLDER} err={Boolean(emailErr)} disabled={!ready} /></Field>
      <Field id={PASSWORD_ID} label={t(AU.password)} err={pwErr} right={<a className={m ? undefined : "au-a"} href={authRoutePath("forgot", next)}>{t(AU.forgotQ)}</a>}>
        <Inp id={PASSWORD_ID} name="password" autoComplete="current-password" password shown={session.showPassword} onToggle={() => session.setShowPassword((v) => !v)} value={session.password} onChange={session.setPassword} placeholder={PASSWORD_PLACEHOLDER} err={Boolean(pwErr || banner)} disabled={!ready} onPaste={trimPaste(session)} />
      </Field>
      {m ? <div className="mw-note"><span>{t(AU.noAccount)} <a href={authRoutePath("register", next)}>{t(AU.signup)}</a></span></div> : null}
    </>,
    foot: (m, submit) => m
      ? <Primary m label={label} onClick={submit} busy={session.submitting} disabled={!ready} />
      : <><span className="nt">{t(AU.noAccount)} <a className="au-a s" href={authRoutePath("register", next)}>{t(AU.signup)}</a></span><span className="sp" /><Primary m={false} label={label} onClick={submit} busy={session.submitting} disabled={!ready} /></>,
  };
  return <AuthScreen base={base} panel={panel} />;
}

/* ---------- 新規登録（#4 / #5 / #6） ---------- */

function RegisterView({ base }: { base: NsAuthBase }) {
  const t = useNsText();
  const fx = base.fixture;
  const session = useAccountAuth({ ...getOrbitAccountAuthViewModel("signup"), defaultNext: base.defaultNext });
  useSeed(fx, useCallback(seedSession(session), []));
  const [agreed, setAgreed] = useState(Boolean(fx));
  const [consentMissing, setConsentMissing] = useState(false);
  const { localError, localField, label, onSubmit } = useAuthSubmit(session, "register", undefined, () => { setConsentMissing(!agreed); return agreed; });
  const ready = useReady();
  useEffect(() => { if (!fx) reportRegisterOpened(); }, [fx]);
  const next = session.query.next;
  const google = base.oauthProviders.includes("google");
  const taken = fx?.state === "taken" || session.emailTaken;
  const takenMsg = fx?.state === "taken" ? t(AUTH_ERROR_COPY.emailTaken) : session.emailTaken ? session.error : "";
  const emailErr = takenMsg || (localField === "email" ? localError : "");
  const pwErr = localField === "password" ? localError : "";
  const banner = taken || localError ? "" : session.error;
  const longEnough = session.password.length >= AUTH_PASSWORD_MIN_LENGTH;
  const toggle = () => { setAgreed((v) => { if (!v) setConsentMissing(false); return !v; }); };
  const stop = (event: MouseEvent) => event.stopPropagation();
  const mailSent = fx?.state === "sent" ? { email: fx.email, proceed: () => undefined } : session.mailSent;

  if (mailSent) {
    const url = `${mailHost(fx)}${fx ? fx.verifyPath : "/verify-email#token=…"}`;
    return <AuthScreen base={base} panel={{
      title: t(AU.mailSentT), sub: t(AU.mailSentS), icon: "mail", closable: false,
      body: (m) => <MailPreview m={m} email={mailSent.email} subj={t(AU.verifySubj)} line={t(AU.verifyLine)} url={url} note={t(AU.verifyNote)} />,
      foot: (m) => m ? <Primary m label={t(AU.gotIt)} onClick={mailSent.proceed} /> : <><span className="sp" /><Primary m={false} label={t(AU.gotIt)} onClick={mailSent.proceed} /></>,
    }} />;
  }

  const terms = (m: boolean) => t(AU.agree).split(/(\{terms\}|\{privacy\})/u).map((part, i) => part === "{terms}"
    ? <a key={i} className={m ? undefined : "au-a u"} href="/terms" target="_blank" rel="noopener noreferrer" onClick={stop}>{t(emailVerificationCopy.terms)}</a>
    : part === "{privacy}" ? <a key={i} className={m ? undefined : "au-a u"} href="/privacy" target="_blank" rel="noopener noreferrer" onClick={stop}>{t(emailVerificationCopy.privacy)}</a> : part);
  const box = { role: "checkbox" as const, "aria-checked": agreed, tabIndex: 0, onClick: toggle, onKeyDown: (e: KeyboardEvent) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); } } };
  const missing = consentMissing ? <div className="fld"><span className="emsg" role="alert">{t(AUTH_ERROR_COPY.consentRequired)}</span></div> : null;
  const recover = (m: boolean) => taken ? <div className={m ? "mw-btns" : "au-row au-up"}><span className="btn3 xs" {...go(() => navigate(authRoutePath("forgot", next)))}>{t(AU.resetPw)}</span><span className="btn3 xs" {...go(() => navigate(authRoutePath("login", next)))}>{t(AU.toLogin)}</span></div> : null;
  const email = <Field id={EMAIL_ID} label={t(AU.email)} err={emailErr}><Inp id={EMAIL_ID} name="email" autoComplete="email" inputMode="email" value={session.email} onChange={session.setEmail} placeholder={EMAIL_PLACEHOLDER} err={Boolean(emailErr)} disabled={!ready} /></Field>;
  const pw = <Field id={PASSWORD_ID} label={t(AU.password)} err={pwErr}><Inp id={PASSWORD_ID} name="password" autoComplete="new-password" password shown={session.showPassword} onToggle={() => session.setShowPassword((v) => !v)} value={session.password} onChange={session.setPassword} placeholder={PASSWORD_PLACEHOLDER} err={Boolean(pwErr)} focus={Boolean(fx && fx.focus === "password" && !taken)} disabled={!ready} /></Field>;

  const panel: Panel = {
    title: t(AU.registerT), sub: t(AU.registerS), closable: true,
    onSubmit: (event) => { void onSubmit(event); },
    body: (m) => m ? <>
      {banner ? <Bnr m bad icon="x" text={banner} role="alert" /> : null}
      {google ? <GoogleRow m label={t(AU.googleRegister)} onClick={session.onGoogleSignIn} /> : null}
      {google ? <div className="mw-or">{t(AU.orEmail)}</div> : null}
      {email}{recover(true)}
      {pw}<div className={`mw-note${longEnough ? " acc" : ""}`}><I n="check" /><span>{t(AU.min8)}</span></div>
      <span className={`opt cb${agreed ? " on" : ""}`} {...box}><i><I n="check" /></i>{t(AU.agreePlain)}</span>
      {missing}
      <div className="mw-note"><span>{t(AU.haveAccount)} <a href={authRoutePath("login", next)}>{t(AU.login)}</a></span></div>
    </> : <>
      {banner ? <Bnr m={false} bad icon="x" text={banner} role="alert" /> : null}
      {google ? <GoogleRow m={false} label={t(AU.googleRegister)} onClick={session.onGoogleSignIn} /> : null}
      {google ? <div className="au-or">{t(AU.orEmail)}</div> : null}
      {email}{recover(false)}
      <div className="au-stk">{pw}<div className={`au-req${longEnough ? " ok" : ""}`}><I n="check" />{t(AU.min8)}</div></div>
      <div className={`opt cb${agreed ? " on" : ""}`} {...box}><i><I n="check" /></i><em className="au-ot">{terms(false)}</em></div>
      {missing}
    </>,
    foot: (m, submit) => m
      ? <Primary m label={label} onClick={submit} busy={session.submitting} disabled={!ready} />
      : <><span className="nt">{t(AU.haveAccount)} <a className="au-a s" href={authRoutePath("login", next)}>{t(AU.login)}</a></span><span className="sp" /><Primary m={false} label={label} onClick={submit} busy={session.submitting} disabled={!ready} /></>,
  };
  return <AuthScreen base={base} panel={panel} />;
}

/* ---------- パスワードの再設定 申請 / 受付（#7 / #8） ---------- */

function ForgotView({ base }: { base: NsAuthBase }) {
  const t = useNsText();
  const fx = base.fixture;
  const session = useAccountAuth({ ...getOrbitAccountAuthViewModel("forgot"), defaultNext: base.defaultNext });
  useSeed(fx, useCallback(seedSession(session), []));
  const { localError, label, onSubmit } = useAuthSubmit(session, "forgot");
  const next = session.query.next;
  const google = base.oauthProviders.includes("google");
  const toLogin = () => navigate(authRoutePath("login", next));

  if (fx?.state === "forgotSent" || session.resetSent) {
    const url = `${mailHost(fx)}${fx ? fx.resetPath : "/app/account/reset-password#token=…"}`;
    return <AuthScreen base={base} panel={{
      title: t(AU.acceptedT), sub: t(AU.acceptedS), icon: "mail", closable: true,
      body: (m) => <MailPreview m={m} email={session.email} subj={t(AU.resetSubj)} line={t(AU.resetLine)} url={url} note={t(AU.resetNote)} />,
      foot: (m) => m ? <Primary m label={t(AU.backToLogin)} onClick={toLogin} /> : <><span className="sp" /><Primary m={false} label={t(AU.backToLogin)} onClick={toLogin} /></>,
    }} />;
  }

  const banner = localError ? "" : session.error;
  const sendLabel = session.submitting ? label : t(AU.sendReset);
  const panel: Panel = {
    title: t(AU.forgotT), sub: t(AU.forgotS), closable: true, back: { label: t(AU.backToLogin), onClick: toLogin },
    onSubmit: (event) => { void onSubmit(event); },
    body: (m) => <>
      {banner ? <Bnr m={m} bad icon="x" text={banner} role="alert" /> : null}
      <Field id={EMAIL_ID} label={t(AU.email)} err={localError}><Inp id={EMAIL_ID} name="email" autoComplete="email" inputMode="email" value={session.email} onChange={session.setEmail} placeholder={EMAIL_PLACEHOLDER} err={Boolean(localError)} focus={fx?.focus === "email"} /></Field>
      {google ? (m
        ? <div className="mw-line"><span>{t(AU.googleSigned)}</span><span className="sp" /><span className="btn3 xs" {...go(session.onGoogleSignIn)}><GMark m />{t(AU.googleLogin)}</span></div>
        : <div className="au-row"><span className="au-fine">{t(AU.googleSigned)}</span><span className="btn3 xs" {...go(session.onGoogleSignIn)}><GMark />{t(AU.googleLogin)}</span></div>) : null}
    </>,
    foot: (m, submit) => m ? <Primary m label={sendLabel} onClick={submit} busy={session.submitting} /> : <><span className="sp" /><Primary m={false} label={sendLabel} onClick={submit} busy={session.submitting} /></>,
  };
  return <AuthScreen base={base} panel={panel} />;
}

/* ---------- 新しいパスワード / 更新完了 / リンク無効（#9 / #10 / #11） ---------- */

function ResetView({ base }: { base: NsAuthBase }) {
  const t = useNsText();
  const { t: tc } = useOrbitLanguage();
  const fx = base.fixture;
  const session = usePasswordReset();
  useSeed(fx, useCallback((f: NsAuthFixture) => { session.setPassword(f.password); session.setConfirmation(f.confirmation); }, []));
  const [local, setLocal] = useState<{ field: "password" | "confirmation"; msg: string } | null>(null);
  const [shown, setShown] = useState({ password: false, confirmation: false });
  // done 先于「链接无效」：hook 成功后清空 token（同旧弹窗）。
  const state = fx ? fx.state : session.done ? "resetDone" : session.ready && !session.tokenValid ? "invalid" : "default";
  const toLogin = () => navigate(authRoutePath("login", session.next));
  const toForgot = () => navigate(authRoutePath("forgot", session.next));

  if (state === "resetDone") return <AuthScreen base={base} panel={{
    title: t(AU.doneT), sub: t(AU.doneS), icon: "check", tone: "ok", closable: true,
    foot: (m) => m ? <Primary m label={t(AU.loginNew)} onClick={toLogin} /> : <><span className="sp" /><Primary m={false} label={t(AU.loginNew)} onClick={toLogin} /></>,
  }} />;
  if (state === "invalid") return <AuthScreen base={base} panel={{
    title: t(AU.badT), sub: t(AU.badS), icon: "link", tone: "bad", mMut: true, closable: true,
    foot: (m) => m
      ? <><span className="btnS" {...go(toLogin)}>{t(AU.backToLogin)}</span><span className="btnP" {...go(toForgot)}>{t(AU.requestReset)}</span></>
      : <><span className="sp" /><span className="btn3" {...go(toLogin)}>{t(AU.backToLogin)}</span><span className="btn3 p" {...go(toForgot)}>{t(AU.requestReset)}</span></>,
  }} />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateResetPair(session.password, session.confirmation);
    if (problem) { setLocal({ field: problem === AUTH_ERROR_COPY.passwordMismatch ? "confirmation" : "password", msg: tc(problem) }); return; }
    setLocal(null);
    await session.submit(event);
  }
  const mismatch = fx ? t(AUTH_ERROR_COPY.passwordMismatch) : "";
  const pwErr = local?.field === "password" ? local.msg : "";
  const confirmErr = local?.field === "confirmation" ? local.msg : mismatch;
  const label = session.busy ? tc(AUTH_BUTTON_LABELS.reset.loading) : t(AU.changeAndLogin);
  const panel: Panel = {
    title: t(AU.newPwT), sub: t(AU.newPwS), closable: true,
    onSubmit: (event) => { void onSubmit(event); },
    body: (m) => <>
      {session.error && !local ? <Bnr m={m} bad icon="x" text={session.error} role="alert" /> : null}
      <Field id={NEW_PASSWORD_ID} label={t(AU.newPwT)} hint={pwErr ? undefined : t(AU.min8)} err={pwErr}><Inp id={NEW_PASSWORD_ID} autoComplete="new-password" password shown={shown.password} onToggle={() => setShown((s) => ({ ...s, password: !s.password }))} value={session.password} onChange={session.setPassword} placeholder={PASSWORD_PLACEHOLDER} err={Boolean(pwErr)} focus={fx?.focus === "newPassword"} disabled={!session.ready} /></Field>
      <Field id={CONFIRM_ID} label={t(AU.again)} err={confirmErr}><Inp id={CONFIRM_ID} autoComplete="new-password" password shown={shown.confirmation} onToggle={() => setShown((s) => ({ ...s, confirmation: !s.confirmation }))} value={session.confirmation} onChange={session.setConfirmation} placeholder={PASSWORD_PLACEHOLDER} err={Boolean(confirmErr)} disabled={!session.ready} /></Field>
    </>,
    foot: (m, submit) => m ? <Primary m label={label} onClick={submit} busy={session.busy} disabled={!session.ready} /> : <><span className="sp" /><Primary m={false} label={label} onClick={submit} busy={session.busy} disabled={!session.ready} /></>,
  };
  return <AuthScreen base={base} panel={panel} />;
}

/** 认证弹窗页（落地页 + 弹窗）。view = 路由（login / register / forgot / reset）。 */
export function NsAuthModal({ view, defaultNext = "/app/home", oauthProviders = [], signInNote = null, events, fixture = null, closeHref = "/" }: {
  view: NsAuthView; defaultNext?: string; oauthProviders?: readonly string[]; signInNote?: SignInNote | null; events: readonly NsLandingEventCard[]; fixture?: NsAuthFixture | null; closeHref?: string;
}) {
  const base: NsAuthBase = { defaultNext, oauthProviders: fixture ? (fixture.googleEnabled ? ["google"] : []) : oauthProviders, events, closeHref, fixture };
  if (view === "register") return <RegisterView base={base} />;
  if (view === "forgot") return <ForgotView base={base} />;
  if (view === "reset") return <ResetView base={base} />;
  return <LoginView base={base} signInNote={signInNote} />;
}
