"use client";

// 招待コード（交換用 QR 同一个）· NSW4-A。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html D12「招待コード · 弹窗（交換用 QR）」：QR + 代码 + リンク / 有効期限 / 使える人数 → 相手に届くあなたの情報（对象预览 + 项目 chip）
//     → メッセージの下書き（语气分段 + 草稿 + LINE で開く / 下書きをコピー）；脚 無効にする / リンクをコピー
//   手机 network-detail-mobile.html 同名整页：.mw-qrw + .mw-big + .mw-kv · 「届く項目」一句 · .mw-draft；底部操作条
// 逻辑沿用 orbit-2026/add/invite/InviteCodeModal（invite-api / invite-model：读当前码 + 我的资料、没有码时一键生成、改共享项目
//   = 同一个码换项目、無効にする（确认）、同じ人かも 的 統合する / 別の人）。Orbit 不代发：草稿只复制或交给 LINE 自己发。
import { useCallback, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";

import type { InviteCodeContract, InviteCodeHistoryItem, InviteSharedFieldKey, InviteSharedFields } from "../../../../../shared/contract/invite-codes";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { inviteMessageText, type InviteMessageTone } from "../../../../../shared/compute/invite-message-templates";
import { useOrbitLanguage } from "../../orbit-language-context";
import { inviteSenderCopy as c } from "../../orbit-2026/copy/invite";
import { createInviteCode, dismissInviteMerge, mergeInviteConnection, readCurrentInviteCode, readInviteHistory, readMyProfile, revokeInviteCode, updateCurrentInviteShare } from "../../orbit-2026/add/invite/invite-api";
import { INVITE_KEY_COPY, inviteDate, inviteDefaultKeys, inviteFieldsFromProfile, inviteKeysWithValues, inviteLinkLabel, newInviteKey, orderedInviteKeys } from "../../orbit-2026/add/invite/invite-model";
import { initials } from "../../orbit-2026/ui/Basics";
import { useNsSelfSeed } from "../ns-avatar";
import { I, NS_LIST_SEP, useNsText, type NsMsg } from "../ns-ui";
import { J, NsModal, NsMObj, NsObj, go, nsCopy, nsFullPage, off, type NsLayers } from "./ns-overlay";
import { OX } from "./overlay-copy";

const TONES: readonly [InviteMessageTone, keyof typeof OX][] = [["polite", "tonePolite"], ["casual", "toneCasual"], ["english", "toneEnglish"]];
const CONTENT_KEYS: readonly InviteSharedFieldKey[] = ["organization", "offering", "seeking"];
const CONTACT_KEYS: readonly InviteSharedFieldKey[] = ["email", "phone"];

/** 二维码模块（行 × 列）。真实数据 = 链接的 QR（qrcode-generator，纠错 M；设计稿中间不放标志）。 */
export function nsInviteQr(text: string): boolean[][] {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, col) => qr.isDark(r, col)));
}

/** 门禁 / 预览：设计稿画板的完整状态（不读接口）。 */
export interface NsInviteFixture { current: InviteCodeContract; profile: InviteSharedFields; qr: boolean[][]; draft: string; expires: string }

type Phase = "loading" | "ready" | "failed";
type Notice = "profile" | "sample" | null;

export interface NsInviteSession { start: (fixture?: NsInviteFixture) => void; open: boolean; layers: (mobile: boolean) => NsLayers }

export function useNsInviteSession(say: (m: NsMsg) => void): NsInviteSession {
  const t = useNsText();
  const selfSeed = useNsSelfSeed();
  const language = useOrbitLanguage().language as OrbitLanguage;
  const [open, setOpen] = useState(false);
  const [fixture, setFixture] = useState<NsInviteFixture | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [current, setCurrent] = useState<InviteCodeContract | null>(null);
  const [profile, setProfile] = useState<InviteSharedFields | null>(null);
  const [history, setHistory] = useState<InviteCodeHistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [editing, setEditing] = useState(false);
  const [draftKeys, setDraftKeys] = useState<InviteSharedFieldKey[]>([]);
  const [tone, setTone] = useState<InviteMessageTone>("polite");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const createKey = useRef<string | null>(null);
  const shareKey = useRef<string | null>(null);
  const decideKeys = useRef(new Map<string, string>());

  const loadHistory = useCallback(async () => { const r = await readInviteHistory(); setHistory(r.ok ? [...r.data.items] : []); }, []);
  const load = useCallback(async () => {
    setPhase("loading"); setNotice(null);
    const [code, me] = await Promise.all([readCurrentInviteCode(), readMyProfile()]);
    if (!code.ok) { setPhase("failed"); return; }
    setCurrent(code.data); setProfile(me.ok ? inviteFieldsFromProfile(me.data.profile) : null); setPhase("ready");
    void loadHistory();
  }, [loadHistory]);

  const start = useCallback((fx?: NsInviteFixture) => {
    setOpen(true); setEditing(false); setConfirmRevoke(false); setTone("polite"); setBusy(false);
    if (fx) { setFixture(fx); setCurrent(fx.current); setProfile(fx.profile); setHistory([]); setPhase("ready"); return; }
    setFixture(null); void load();
  }, [load]);
  const close = useCallback(() => { if (!busy) { setOpen(false); setConfirmRevoke(false); } }, [busy]);

  const available = useMemo(() => inviteKeysWithValues(profile), [profile]);
  const keys = useMemo(() => (current ? inviteKeysWithValues(current.shared) : []), [current]);
  const fail = (reason: string | null, fallback: NsMsg) => { if (reason === "PROFILE_REQUIRED") setNotice("profile"); else if (reason === "SAMPLE_READ_ONLY") setNotice("sample"); else say(fallback); };
  const create = async () => {
    if (fixture) return;
    setBusy(true); setNotice(null);
    createKey.current ??= newInviteKey("invite-create");
    const r = await createInviteCode({ displayName: profile?.displayName ?? "", idempotencyKey: createKey.current, sharedKeys: orderedInviteKeys(inviteDefaultKeys(available)) });
    setBusy(false); createKey.current = null;
    if (r.ok === true) { setCurrent(r.data); void loadHistory(); return; }
    fail(r.reason, c.createFailed);
  };
  const applyShare = async () => {
    if (fixture) { setEditing(false); return; }
    setBusy(true); setNotice(null);
    shareKey.current ??= newInviteKey("invite-share");
    const r = await updateCurrentInviteShare({ idempotencyKey: shareKey.current, sharedKeys: orderedInviteKeys(draftKeys) });
    setBusy(false); shareKey.current = null;
    if (r.ok === true) { setCurrent(r.data); setEditing(false); say(c.shareSaved); return; }
    fail(r.reason, c.shareFailed);
  };
  const revoke = async () => {
    setConfirmRevoke(false);
    if (!current || fixture) return;
    setBusy(true);
    const r = await revokeInviteCode(current.code);
    setBusy(false);
    if (!r.ok) { say(c.revokeFailed); return; }
    setCurrent(null); say(c.revoked); void loadHistory();
  };
  const decide = async (contactId: string, choice: "merge" | "dismiss") => {
    const slot = `${choice}:${contactId}`;
    const key = decideKeys.current.get(slot) ?? newInviteKey(`invite-${choice}`);
    decideKeys.current.set(slot, key);
    setDeciding(contactId);
    const r = choice === "merge" ? await mergeInviteConnection(contactId, key) : await dismissInviteMerge(contactId, key);
    if (r.ok === true) { decideKeys.current.delete(slot); await loadHistory(); } else say(OX.saveFailed);
    setDeciding(null);
  };
  const copy = async (text: string, done: NsMsg) => say((await nsCopy(text)) ? done : OX.copyFailed);

  const layers = (mobile: boolean): NsLayers => {
    if (!open) return {};
    const title = t(OX.inviteTitle), sub = t(OX.inviteSub);
    const draft = current ? (fixture && tone === "polite" ? fixture.draft : inviteMessageText({ language, link: current.link, name: profile?.displayName ?? "", tone, until: inviteDate(current.expiresAt, tone === "english" ? "en" : language) })) : "";
    const qr = current ? (fixture?.qr ?? nsInviteQr(current.link)) : [];
    const expires = current ? (fixture?.expires ?? inviteDate(current.expiresAt, language)) : "";
    const left = current ? Math.max(0, current.maxUses - current.usedCount) : 0;
    const me = profile ?? current?.shared ?? null;
    const meSub = me ? [me.organization, me.role].filter(Boolean).join(" · ") : "";
    const meName = me?.displayName ?? "";
    const offKeys = available.filter((k) => CONTACT_KEYS.includes(k) && !keys.includes(k));
    const shown = [...CONTENT_KEYS, ...CONTACT_KEYS].filter((k) => keys.includes(k));
    const lineHref = draft ? `https://line.me/R/share?text=${encodeURIComponent(draft)}` : null;
    const segTone = <span className="seg3">{TONES.map(([k, label]) => <span key={k} className={tone === k ? "on" : ""} role="radio" aria-checked={tone === k} tabIndex={0} onClick={() => setTone(k)}>{t(OX[label] as NsMsg)}</span>)}</span>;
    const editChips = (cls: "nw2-chip" | "mw-chip") => <>{available.map((k) => { const on = draftKeys.includes(k); return <span key={k} className={`${cls}${on ? " on" : ""}`} role="checkbox" aria-checked={on} tabIndex={0} onClick={() => setDraftKeys((cur) => orderedInviteKeys(on ? cur.filter((x) => x !== k) : [...cur, k]))}>{on ? <I n="check" /> : null}{t(INVITE_KEY_COPY[k])}</span>; })}</>;
    const editBtns = (cls: string, pcls: string) => <><span className={cls} {...go(() => setEditing(false), busy)}>{t(OX.cancel)}</span><span className={pcls} style={off(busy)} {...go(() => void applyShare(), busy)}>{t(OX.shareApply)}</span></>;
    const startEdit = () => { setDraftKeys(keys); setEditing(true); };
    const noticeLine = notice ? <span className="emsg" role="alert">{t(notice === "profile" ? c.profileRequired : c.sampleReadOnly)}{notice === "profile" ? <> <a href="/app/profile">{t(c.profileLink)}</a></> : null}</span> : null;
    const merges = history.flatMap((item) => item.joined.filter((p) => p.mergeSuggestion).map((p) => ({ id: p.contactId, name: p.displayName, maybe: p.mergeSuggestion!.displayName })));
    const qrNode = (cls: string, style?: React.CSSProperties) => <div className={cls} style={style} role="img" aria-label={t(c.qrAlt)}>{qr.flatMap((row, r) => row.map((on, k) => <i key={`${r}-${k}`} className={on ? "on" : undefined} />))}</div>;
    const confirm = confirmRevoke ? <NsModal size="s" title={t(OX.revokeTitle)} onClose={() => setConfirmRevoke(false)} foot={<><span className="sp" /><span className="btn3" {...go(() => setConfirmRevoke(false))}>{t(OX.cancel)}</span><span className="btn3 p dng" {...go(() => void revoke())}>{t(OX.revoke)}</span></>}><p className="nw2-p">{t(OX.revokeBody)}</p></NsModal> : null;

    if (phase !== "ready" || !current) {
      const inner = phase === "loading" ? <div aria-busy="true" style={{ minHeight: 200 }} />
        : phase === "failed" ? <div className="nw2-row"><span className="nw2-s"><J n="alert" />{t(OX.inviteLoadFailed)}</span><span className="sp" /><span className="btn3" {...go(() => void load())}>{t(OX.retry)}</span></div>
        : <div className="nw2-sec"><span className="sect">{t(OX.inviteNone)}</span><p className="nw2-s">{t(OX.inviteNoneBody)}</p>{noticeLine}<div className="nw2-row"><span className="btn3 p" style={off(busy)} {...go(() => void create(), busy)}>{t(OX.inviteCreate)}</span></div></div>;
      if (!mobile) return { desktop: <NsModal title={title} sub={sub} onClose={close} busy={busy} foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(OX.cancel)}</span></>}>{inner}</NsModal> };
      return { mobilePage: nsFullPage({ title, sub, body: <div className="card">{inner}</div>, onBack: close, backLabel: t(OX.back), btns: <span className="btnS" {...go(close)}>{t(OX.close)}</span> }) };
    }

    const mergeRows = (rowCls: string) => merges.length ? merges.map((m) => <div key={m.id} className={rowCls}><span className="nw2-s">{m.name} · {t(c.mergeMaybe, { name: m.maybe })}</span><span className="sp" />
      <span className="btn3 xs" style={off(deciding !== null)} {...go(() => void decide(m.id, "dismiss"), deciding !== null)}>{t(c.mergeReject)}</span><span className="btn3 xs p" style={off(deciding !== null)} {...go(() => void decide(m.id, "merge"), deciding !== null)}>{t(c.mergeAccept)}</span></div>) : null;

    if (!mobile) {
      const body = (
        <>
          <div className="nw2-iv">{qrNode("nw2-qr", qr.length === 25 ? undefined : { gridTemplateColumns: `repeat(${qr.length}, 1fr)` })}<div>
            <div className="nw2-code">{current.code}</div>
            <div className="nw2-kv" style={{ marginTop: 8 }}><span>{t(OX.inviteLink)}</span><span>{inviteLinkLabel(current.link)}</span><span className="btn3 xs" {...go(() => void copy(current.link, c.linkCopied))}>{t(OX.reachCopy)}</span></div>
            <div className="nw2-kv"><span>{t(OX.inviteExpires)}</span><span>{t(OX.inviteUntil, { date: expires })}</span><span /></div>
            <div className="nw2-kv"><span>{t(OX.inviteUses)}</span><span>{t(OX.inviteLeft, { left, max: current.maxUses })}</span><span /></div>
          </div></div>
          <div className="nw2-sec"><div className="nw2-row"><span className="sect">{t(OX.inviteMine)}</span><span className="sp" />{editing ? editBtns("btn3 xs", "btn3 xs p") : <span className="btn3 xs" {...go(startEdit)}>{t(OX.inviteChange)}</span>}</div>
            <NsObj initial={initials(meName) || "·"} name={meName} sub={meSub} self seed={selfSeed} />
            {editing ? <div className="nw2-chips">{editChips("nw2-chip")}</div>
              : <div className="nw2-pts"><span className="chipS">{t(c.keyName)}</span>{shown.map((k) => <span key={k} className="chipS">{t(INVITE_KEY_COPY[k])}</span>)}{offKeys.map((k) => <span key={k} className="chipS">{t(OX.inviteOff, { label: t(INVITE_KEY_COPY[k]) })}</span>)}</div>}
            {noticeLine}</div>
          <div className="nw2-sec"><div className="nw2-row"><span className="sect">{t(OX.inviteDraft)}</span><span className="sp" />{segTone}</div>
            <div className="nw2-draft">{draft}</div>
            <div className="nw2-acts">{lineHref ? <a className="btn3" href={lineHref} target="_blank" rel="noopener noreferrer"><I n="lineapp" />{t(OX.openLine)}</a> : null}<span className="btn3" {...go(() => void copy(draft, c.draftCopied))}><J n="copy" />{t(OX.copyDraft)}</span></div></div>
          {mergeRows("nw2-row")}
        </>
      );
      const foot = <><span className="nt" title={t(c.noSendShort)}><I n="lock" /></span><span className="sp" /><span className="btn3 nw2-del" style={off(busy)} {...go(() => setConfirmRevoke(true), busy)}>{t(OX.revoke)}</span><span className="btn3 p" {...go(() => void copy(current.link, c.linkCopied))}><J n="copy" />{t(OX.copyLink)}</span></>;
      return { desktop: <>{<NsModal title={title} sub={sub} onClose={close} busy={busy} foot={foot}>{body}</NsModal>}{confirm}</> };
    }

    const sep = t(NS_LIST_SEP) === "、" ? " · " : " · ";
    const items = [t(c.keyName), ...shown.map((k) => t(INVITE_KEY_COPY[k]))].join(sep);
    const offText = offKeys.length ? t({ ja: "（{list}は届きません）", zh: "（不会收到{list}）", en: " ({list} not shared)" }, { list: offKeys.map((k) => t(INVITE_KEY_COPY[k])).join(sep) }) : "";
    const mBody = (
      <>
        <div className="card mw-stack"><div className="mw-qrw lr">{qrNode("mw-qr s", { ["--g" as string]: qr.length } as React.CSSProperties)}<div className="tx"><div className="mw-big m"><b>{current.code}</b></div>
          <div className="mw-kv s"><span className="l">{t(OX.inviteExpires)}</span><div className="v">{t(OX.inviteUntil, { date: expires })}</div></div><div className="mw-kv s"><span className="l">{t(OX.inviteUses)}</span><div className="v">{t(OX.inviteLeft, { left, max: current.maxUses })}</div></div></div></div>
          <div className="mw-kv s"><span className="l">{t(OX.inviteLink)}</span><div className="v">{inviteLinkLabel(current.link)}</div><span className="btn3 xs" {...go(() => void copy(current.link, c.linkCopied))}>{t(OX.reachCopy)}</span></div></div>
        <div className="card"><div className="ch"><b>{t(OX.inviteMine)}</b><span className="sp" />{editing ? editBtns("btn3 xs", "btn3 xs p") : <span className="btn3 xs" {...go(startEdit)}>{t(OX.inviteChange)}</span>}</div>
          <div className="mw-stack"><NsMObj initial={initials(meName) || "·"} name={meName} sub={meSub} self seed={selfSeed} />
            {editing ? <div className="mw-choice">{editChips("mw-chip")}</div> : <p className="mw-p s">{t({ ja: "届く項目：{list}", zh: "会收到：{list}", en: "Shared: {list}" }, { list: items })}{offText}</p>}
            {noticeLine}</div></div>
        <div className="card"><div className="ch"><b>{t(OX.inviteDraft)}</b><span className="sp" />{segTone}</div>
          <div className="mw-draft">{draft}</div>
          <div className="mw-btns">{lineHref ? <a className="btnS" href={lineHref} target="_blank" rel="noopener noreferrer"><I n="lineapp" />{t(OX.openLine)}</a> : null}<span className="btnS" {...go(() => void copy(draft, c.draftCopied))}><J n="copy" />{t(OX.copyDraft)}</span></div></div>
        {merges.length ? <div className="card">{mergeRows("mw-line")}</div> : null}
      </>
    );
    return { mobilePage: nsFullPage({ title, sub, body: mBody, onBack: close, backLabel: t(OX.back),
      btns: <><span className="btnS" style={off(busy)} {...go(() => setConfirmRevoke(true), busy)}>{t(OX.revoke)}</span><span className="btnP" {...go(() => void copy(current.link, c.linkCopied))}><J n="copy" />{t(OX.copyLink)}</span></> }),
      mobileOverlay: confirmRevoke ? <NsMobileConfirm onCancel={() => setConfirmRevoke(false)} onOk={() => void revoke()} /> : null };
  };

  return { start, open, layers };
}

function NsMobileConfirm({ onCancel, onOk }: { onCancel: () => void; onOk: () => void }) {
  const t = useNsText();
  return (
    <>
      <div className="mw-ovl" onClick={onCancel} />
      <div className="mw-sheet ns-x-mwn2" role="dialog" aria-modal="true" aria-label={t(OX.revokeTitle)}>
        <span className="gr" /><div className="sh"><b>{t(OX.revokeTitle)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(OX.close)} {...go(onCancel)}><I n="x" /></span></div>
        <p className="mw-p">{t(OX.revokeBody)}</p>
        <div className="mw-btns w" style={{ marginTop: 4 }}><span className="btnS" {...go(onCancel)}>{t(OX.cancel)}</span><span className="btnP" {...go(onOk)}>{t(OX.revoke)}</span></div>
      </div>
    </>
  );
}
