"use client";

/**
 * 老用户登录后确认一次匹配资料（match-fields-proposal B7 · Web 宽 560）：压在当前页上，没有关闭键、点背景不关、
 * 没有「以后再说」（11-28 已定 5）。逐行看值、「推断」与依据；点一行原位展开编辑控件，改完收起、「推断」消失。
 * 空项填完才能确认；确认 = 保存这几项 = 全部变已确认（已定 6），以后不再出现。
 *
 * 由 GET /api/profile 的 onboarding.matchFields.status === "pending" 触发（与原来的引导门禁分开：门禁没过的人先走引导）。
 */
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";

import type { ProfilePayload } from "../../../../../features/profile/contract";
import type { ProfileMatchFieldsContract } from "../../../../../shared/contract/profile";
import { useOrbitLanguage } from "../../orbit-language-context";
import { Button, Icon, Modal, Orbit2026Scope } from "../ui";
import { FIELD_LABEL, MatchFieldsEditor, type MatchT } from "./MatchFieldsEditor";
import { fill, matchCopy } from "./match-fields-copy";
import { saveMatchFields } from "./match-fields-client";
import {
  STORED_FIELD,
  editMatch,
  fieldValueText,
  inferredOf,
  matchDraftOf,
  matchUpdateOf,
  missingMatchFields,
  visibleMatchFields,
  type MatchFieldKey,
  type MatchLang,
} from "./match-fields-model";
import s from "./MatchFields.module.css";
import { NsMatchFieldsConfirmPortal } from "../../orbit-ns/global/NsMatchFieldsConfirm";
import { nsPageFor } from "../../orbit-ns/ns-routes";

const SINGLE: readonly MatchFieldKey[] = ["identity", "sellsTo"];

export function MatchFieldsConfirmDialog({ fields, lang, onDone, t, updatedAt }: { fields: ProfileMatchFieldsContract | undefined; lang: MatchLang; onDone: (payload: ProfilePayload) => void; t: MatchT; updatedAt: string | null }) {
  const [state, setState] = useState(() => ({ draft: matchDraftOf(fields), inferred: inferredOf(fields) }));
  const [open, setOpen] = useState<MatchFieldKey | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const { draft, inferred } = state;
  const missing = missingMatchFields(draft);
  const shown = attempted ? missing : [];
  const join = (labels: string[]) => labels.join(lang === "en" ? ", " : "、");

  async function confirm() {
    if (saving) return;
    if (missing.length) { setAttempted(true); setOpen(null); return; }
    setSaving(true);
    setFailed(false);
    try {
      onDone(await saveMatchFields(matchUpdateOf(draft), updatedAt));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const header = <>
    <h2 className={s.ct} data-match-confirm-title="">{t(matchCopy.confirmTitle)}</h2>
    <p className={s.csub}>{t(matchCopy.confirmWhy)}</p>
  </>;
  return (
    // 不能跳过：没有 ✕，点背景不关，Esc 也不关（onClose 什么都不做）。
    <Modal open onClose={() => undefined} title={t(matchCopy.confirmTitle)} header={header} size={560} form closable={false} closeOnScrim={false}>
      <div className={s.clist} data-match-confirm="">
        {visibleMatchFields(draft).map((key) => {
          const value = fieldValueText(key, draft, lang);
          const why = inferred[STORED_FIELD[key]];
          const error = shown.includes(key);
          return (
            <div key={key} className={`${s.cwrap} ${error ? s.cerr : ""}`} data-match-row={key}>
              <button type="button" className={s.crow} aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}>
                <span className={s.grow}>
                  <small>{t(FIELD_LABEL[key])}{why !== undefined ? <span className={s.inf}>{t(matchCopy.inferred)}</span> : null}</small>
                  {value ? <b>{value}</b> : <b className={s.ph}>{t(matchCopy.empty)}</b>}
                  {why ? <span className={s.basis}>{fill(t(matchCopy.basis), { t: why })}</span> : null}
                  {error && key !== "customers" ? <span className={s.cmsg}>{t({ business: matchCopy.errBusiness, identity: matchCopy.errIdentity, investIndustries: matchCopy.errInvestIndustries, investStages: matchCopy.errInvestStages, sellsTo: matchCopy.errSellsTo }[key])}</span> : null}
                </span>
                <Icon name={open === key ? "down" : "right"} size={16} />
              </button>
              {open === key ? (
                <div className={s.cedit}>
                  <MatchFieldsEditor draft={draft} inferred={inferred} lang={lang} t={t} idPrefix="mfc" only={key}
                    onChange={(patch) => { setState(editMatch(draft, inferred, patch)); if (SINGLE.includes(key)) setOpen(null); }} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div className={s.macts}>
        {attempted && missing.length ? <span className={s.miss} role="alert"><Icon name="flag" size={16} />{fill(t(matchCopy.missing), { list: join(missing.map((key) => t(FIELD_LABEL[key]))), n: missing.length })}</span> : null}
        {failed ? <span className={s.miss} role="alert">{t(matchCopy.saveError)}</span> : null}
        <Button label={t(matchCopy.confirm)} variant="primary" className={s.ok} loading={saving} onClick={() => void confirm()} data-match-confirm-ok="" />
      </div>
    </Modal>
  );
}

// 受付端末、登录框、管理台、引导本身不弹。
const HIDDEN = [/^\/app\/profile\/(onboarding|continue)(\/|$)/u, /^\/app\/account(\/|$)/u, /^\/app\/admin(\/|$)/u, /^\/app\/login-admin(\/|$)/u, /^\/app\/events\/[^/]+\/operations\/check-in(\/|$)/u];
export const showsMatchConfirm = (pathname: string) => pathname.startsWith("/app") && !HIDDEN.some((pattern) => pattern.test(pathname));
const DONE_KEY = (userId: string) => `orbit.match-fields.confirmed:${userId}`;

/** 挂在 /app 的 layout 上：每次整页载入读一次资料（本机确认过就不再读）。 */
export function MatchFieldsConfirmHost({ nsPages = [] }: { nsPages?: readonly string[] }) {
  const { language } = useOrbitLanguage();
  const pathname = usePathname() ?? "";
  const { data: session, status } = useSession();
  const userId = session?.user?.id ?? null;
  const [payload, setPayload] = useState<ProfilePayload | null>(null);
  const allowed = showsMatchConfirm(pathname);
  useEffect(() => {
    if (status !== "authenticated" || !userId || !allowed || payload) return;
    try { if (window.localStorage.getItem(DONE_KEY(userId))) return; } catch { /* 存储被禁：照常读 */ }
    let alive = true;
    void fetch("/api/profile", { cache: "no-store", headers: { accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((envelope: { success?: boolean; data?: ProfilePayload } | null) => {
        const data = envelope?.success ? envelope.data : undefined;
        if (!alive || !data?.profile || !data.onboarding) return;
        if (data.onboarding.matchFields?.status === "complete") { try { window.localStorage.setItem(DONE_KEY(userId), "1"); } catch { /* 同上 */ } return; }
        // 引导门禁没过的人先走引导（引导第①步里就有这五项）。
        if (data.onboarding.status === "complete" && data.onboarding.matchFields?.status === "pending") setPayload(data);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [status, userId, allowed, payload]);
  if (!payload?.profile || !allowed) return null;
  const t: MatchT = (copy) => copy[language];
  // Only a route whose new-style key is enabled gets the new presenter. The old dialog stays intact.
  if (nsPageFor(pathname, nsPages, typeof window === "undefined" ? null : new URLSearchParams(window.location.search))) {
    return <NsMatchFieldsConfirmPortal fields={payload.profile.matchFields} lang={language} t={t} updatedAt={payload.profile.updatedAt ?? null}
      person={{ name: payload.profile.displayName, sub: [payload.profile.organization, payload.profile.role].filter(Boolean).join(" · "), seed: userId ? `user:${userId}` : null, avatar: payload.profile.avatar }}
      onDone={() => { try { if (userId) window.localStorage.setItem(DONE_KEY(userId), "1"); } catch { /* 同上 */ } setPayload(null); }} />;
  }
  return (
    <Orbit2026Scope language={language}>
      <MatchFieldsConfirmDialog fields={payload.profile.matchFields} lang={language} t={t} updatedAt={payload.profile.updatedAt ?? null}
        onDone={() => { try { if (userId) window.localStorage.setItem(DONE_KEY(userId), "1"); } catch { /* 同上 */ } setPayload(null); }} />
    </Orbit2026Scope>
  );
}
