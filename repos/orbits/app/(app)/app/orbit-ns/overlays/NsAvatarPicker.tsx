"use client";

// プロフィール画像を選ぶ（第一期：8 人像 × 8 底色；WEB-1TO1-PLAN §11.x）。
// DOM 照设计稿 new-style/shell-polish_2026-11-30/avatar-picker.html 的 body(mobile)：电脑 = 弹窗 .dlg（480），< 1024 = 底部抽屉 .sheet；
// 「写真をアップロード」一行不做（照片是之后的阶段，2026-11-30 用户定）。保存 = PUT /api/profile { avatar }，本人头像先换（乐观），失败撤回 + Toast。
// 入口：設定 › プロフィール（NsAvatarEntry）、引导「基本情報」一步（NsAvatarEntry，名字还没存时连名字一起存）。
import "./avatar-picker.css";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

import { PROFILE_AVATAR_STYLES } from "../../../../../shared/api-schema/profile-account";
import type { ProfileAvatarContract } from "../../../../../shared/contract/profile";
import { NS_FONT_CLASSES } from "../fonts";
import { NS_AV_BG } from "../kit/avatars.generated";
import { NS_ICONS } from "../kit/icons.generated";
import { nsAvatarIndex, nsAvatarPick, nsHuman, useNsSelfAvatar, useNsSelfAvatarOverride, useNsSelfSeed } from "../ns-avatar";
import { useOrbitLanguage } from "../../orbit-language-context";
import { nsText, type NsMsg, type NsText, type NsVars } from "../ns-text";

/** 同 ns-ui 的 useNsText（这里不引 ns-ui：旧样式页面用这个浮层时不带上新风格页面的整套样式）。 */
function useNsText() {
  const language = useOrbitLanguage().language;
  return useCallback((m: NsMsg, vars?: NsVars) => nsText(m, language, vars), [language]);
}

const AX = {
  title: { ja: "プロフィール画像", zh: "头像", en: "Profile picture" },
  where: { ja: "名刺交換・人脈に表示されます", zh: "会显示在名片交换和人脉里", en: "Shown in card exchanges and networks" },
  art: { ja: "イラスト", zh: "插画", en: "Illustration" },
  bg: { ja: "背景色", zh: "背景色", en: "Background" },
  cancel: { ja: "キャンセル", zh: "取消", en: "Cancel" },
  save: { ja: "保存", zh: "保存", en: "Save" },
  close: { ja: "閉じる", zh: "关闭", en: "Close" },
  saved: { ja: "プロフィール画像を変更しました", zh: "头像已更换", en: "Profile picture updated" },
  failed: { ja: "保存できませんでした。もう一度お試しください", zh: "没能保存，请再试一次", en: "Couldn't save. Please try again." },
  needName: { ja: "先にお名前を入力してください", zh: "请先填写姓名", en: "Enter your name first" },
  change: { ja: "変更", zh: "修改", en: "Edit" },
  pick: { ja: "人像 {n}", zh: "人像 {n}", en: "Portrait {n}" },
  color: { ja: "背景色 {n}", zh: "背景色 {n}", en: "Background {n}" },
} satisfies Record<string, NsText>;

const X_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const CHECK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const ALERT_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 20.5 19h-17Z"/><path d="M12 10v4M12 16.8v.2"/></svg>';

/** 可点的 span（设计稿用 span 画按钮）：Enter / 空格同点击。 */
const press = (fn: () => void, label?: string) => ({
  role: "button" as const, tabIndex: 0, ...(label ? { "aria-label": label } : {}), onClick: fn,
  onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } },
});

/** < 1024 = 手机稿（与新风格画框同一断点）。 */
function useMobile(): boolean {
  const [m, setM] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const q = window.matchMedia("(max-width: 1023.98px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}

/** 本人现在显示的那张（选过的；没选过 = 按用户 ID 挑的）→ [人像, 底色]。 */
function useSelfFace(initial: string): [number, number] {
  const avatar = useNsSelfAvatar();
  const seed = useNsSelfSeed();
  return avatar ? nsAvatarIndex(avatar) : nsAvatarPick(initial, "avM self", seed, false);
}

async function putAvatar(body: Record<string, unknown>): Promise<boolean> {
  try {
    const response = await fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
    const envelope = (await response.json().catch(() => null)) as { success?: boolean } | null;
    return response.ok && envelope?.success === true;
  } catch { return false; }
}

/** 本人头像的人像小圆（旧样式页面里用：className 给尺寸，人像铺满）。没登录（测试、静态渲染）= 按首字挑，不读资料。 */
export function NsSelfAvatarFace({ className = "", initial }: { className?: string; initial: string }) {
  const seed = useNsSelfSeed();
  return seed ? <SelfFaceLive className={className} initial={initial} /> : <Face className={className} initial={initial} ib={nsAvatarPick(initial, "avM self", null, false)} />;
}
function SelfFaceLive({ className, initial }: { className: string; initial: string }) {
  return <Face className={className} initial={initial} ib={useSelfFace(initial)} />;
}
function Face({ className, initial, ib: [i, b] }: { className: string; initial: string; ib: [number, number] }) {
  return <span className={`ns-avface ${className}`.trim()} title={initial} aria-hidden="true" dangerouslySetInnerHTML={{ __html: nsHuman(i, b) }} />;
}

type Toast = { kind: "ok" | "bad"; msg: NsText } | null;

/**
 * 选头像浮层。name = 预览里的名字；fallbackName = 资料还没有名字时（引导第①步）连同头像一起存的名字。
 * 浮层挂到 body（自带字体变量，不进 .ns-root / .m3：kit 的同名组件类不会套上来），旧样式页与新风格页都能用。
 */
export function NsAvatarPicker(props: { open: boolean; name: string; fallbackName?: string; onClose: () => void; onToast: (toast: Toast) => void }) {
  return props.open && typeof document !== "undefined" ? <PickerOpen {...props} /> : null;
}

function PickerOpen({ name, fallbackName, onClose, onToast }: { name: string; fallbackName?: string; onClose: () => void; onToast: (toast: Toast) => void }) {
  const t = useNsText();
  const mobile = useMobile();
  const initial = [...name.trim()][0] ?? "·";
  const current = useSelfFace(initial);
  const override = useNsSelfAvatarOverride();
  // 每次打开从现在的头像开始（打开时才挂载）。
  const [[a, b], setPick] = useState<[number, number]>(current);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  const save = async () => {
    const avatar: ProfileAvatarContract = { kind: "portrait", style: PROFILE_AVATAR_STYLES[a] ?? "m1", bg: b };
    override(avatar);
    onClose();
    const fallback = fallbackName?.trim();
    const ok = (await putAvatar({ avatar })) || (fallback ? await putAvatar({ avatar, displayName: fallback }) : false);
    if (!ok) override(undefined);
    onToast(ok ? { kind: "ok", msg: AX.saved } : { kind: "bad", msg: fallbackName !== undefined && !fallback ? AX.needName : AX.failed });
  };

  const body = <>
    {mobile ? <div className="grab" /> : null}
    <div className="hd"><h2>{t(AX.title)}</h2>{mobile ? null : <span className="x" {...press(onClose, t(AX.close))} dangerouslySetInnerHTML={{ __html: X_SVG }} />}</div>
    <div className="pv"><span className="big" dangerouslySetInnerHTML={{ __html: nsHuman(a, b) }} /><div><b>{name.trim() || "·"}</b><span>{t(AX.where)}</span></div></div>
    <div className="sec">{t(AX.art)}</div>
    <div className="grid" role="radiogroup" aria-label={t(AX.art)}>{PROFILE_AVATAR_STYLES.map((style, i) => (
      <span key={style} className={`opt${i === a ? " on" : ""}`} data-a={i} role="radio" aria-checked={i === a} aria-label={t(AX.pick, { n: i + 1 })} tabIndex={0}
        onClick={() => setPick([i, b])} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick([i, b]); } }}
        dangerouslySetInnerHTML={{ __html: nsHuman(i, b) }} />
    ))}</div>
    <div className="sec">{t(AX.bg)}</div>
    <div className="sw" role="radiogroup" aria-label={t(AX.bg)}>{NS_AV_BG.map((color, i) => (
      <i key={color} data-b={i} className={i === b ? "on" : ""} style={{ background: color }} role="radio" aria-checked={i === b} aria-label={t(AX.color, { n: i + 1 })} tabIndex={0}
        onClick={() => setPick([a, i])} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick([a, i]); } }} />
    ))}</div>
    <div className="ft"><span className="btn lift-sm" {...press(onClose)}>{t(AX.cancel)}</span><span className="btn p" data-avp-save="" {...press(() => void save())}>{t(AX.save)}</span></div>
  </>;

  return createPortal(
    <div className={`${NS_FONT_CLASSES} ns-avp-root`} data-ns-avatar-picker="">
      <div className={`ns-avp${mobile ? " m" : ""}`}>
        <div className="avp-dim" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
          <div className={mobile ? "sheet lift" : "dlg lift"} role="dialog" aria-modal="true" aria-label={t(AX.title)}>{body}</div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** 保存结果的 Toast（窗口底部，2.4 秒）。 */
function NsAvatarToast({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const t = useNsText();
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDone, 2400);
    return () => window.clearTimeout(timer);
  }, [toast, onDone]);
  if (!toast || typeof document === "undefined") return null;
  return createPortal(
    <div className={`${NS_FONT_CLASSES} ns-avp-tst-root`}>
      <div className={`ns-avp-tst${toast.kind === "bad" ? " bad" : ""}`} role="status"><span dangerouslySetInnerHTML={{ __html: toast.kind === "ok" ? CHECK_SVG : ALERT_SVG }} style={{ display: "contents" }} /><span>{t(toast.msg)}</span></div>
    </div>,
    document.body,
  );
}

/**
 * 入口一行（旧样式页面：設定 › プロフィール、引导「基本情報」）：本人现在的人像 +「プロフィール画像 · 変更」，点开选头像浮层。
 * fallbackName：引导里还没存名字时，和头像一起存的名字（传了就表示这是引导）。
 */
export function NsAvatarEntry({ name, fallbackName, className }: { name: string; fallbackName?: string; className?: string }) {
  const t = useNsText();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const initial = [...name.trim()][0] ?? "·";
  return <>
    <button type="button" className={`ns-avp-entry${className ? ` ${className}` : ""}`} data-ns-avatar-entry="" onClick={() => setOpen(true)}>
      <NsSelfAvatarFace initial={initial} />
      <span><b>{t(AX.title)}</b><span className="l">{t(AX.change)}</span></span>
    </button>
    <NsAvatarPicker open={open} name={name} fallbackName={fallbackName} onClose={() => setOpen(false)} onToast={setToast} />
    <NsAvatarToast toast={toast} onDone={clearToast} />
  </>;
}

/** 設定 › プロフィール「名前・会社・役職」第二行的 XS「変更」（settings 稿 12-01 avRow）：点开选头像浮层；toast 同 NsAvatarEntry。 */
export function NsAvatarChangeButton({ name }: { name: string }) {
  const t = useNsText();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const clearToast = useCallback(() => setToast(null), []);
  return <>
    <span className="btn3 xs" role="button" tabIndex={0} data-ns-avatar-entry="" onClick={() => setOpen(true)} onKeyDown={(e) => { if (e.key === "Enter") setOpen(true); }}><svg className="i" viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: NS_ICONS.pen ?? "" }} />{t(AX.change)}</span>
    <NsAvatarPicker open={open} name={name} onClose={() => setOpen(false)} onToast={setToast} />
    <NsAvatarToast toast={toast} onDone={clearToast} />
  </>;
}

/** 「プロフィール画像」的标签文字（設定 › プロフィール 那一行用）。 */
export const NS_AVATAR_ROW_LABEL = AX.title;

