"use client";

// 人物ページ 的「その他の操作」与它下面的浮层（NSW4-A）。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html：B2 菜单（.pop.nw2-at-more）· B3 連絡先を編集（抽屉 480）· B9 共有する項目（mdl s）
//     · B10 つながりを解除（mdl）· B11 削除（mdl s）
//   手机 network-detail-mobile.html：B2 底部面板 · B3 整页 · B9 / B10 / B11 底部面板
// 逻辑沿用现有组件：orbit-2026/network/ContactEditDrawer（PATCH …/fields 改姓名·会社·役職·メール·電話，PATCH /api/contacts/:id 改業界·役職層·段階·地域；
//   タグ 同一个 PATCH 的 tags）、ContactDrawer 的 InviteShareModal / InviteUnlinkModal（PUT …/share、POST …/unlink）、删除 = DELETE（软删，
//   回到人脈后 Toast「元に戻す」= POST …/restore）。
// 「本人の情報と違います（本人：…）」+「本人の値に戻す」：招待でつながった人、你改过且因此停止同步的字段，原值取改动记录 fieldHistory 里
//   你那次修改之前的值（＝本人的值）；「戻す」= 把输入框填回那个值（保存后才写）。設計稿里没有接口的部分不画：業界・役職層 的「役職から推定」来源标、出会った場所 的编辑（只读）。
import { useCallback, useMemo, useState, type ReactNode } from "react";

import { SENIORITY_LEVELS } from "../../../../../shared/compute/seniority-group";
import { meetingNoteValue } from "../../../../../shared/compute/contact-source-chip";
import { INDUSTRY_CATALOG, listSecondaryIndustries } from "../../../../../shared/domain/industries";
import type { IndustryIdCode } from "../../../../../shared/contract/industries";
import type { InviteConnectionView, InviteSharedFieldKey } from "../../../../../shared/contract/invite-codes";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useNetworkT, type DrawerContact } from "../../orbit-2026/network/ContactDrawer";
import { networkApi } from "../../orbit-2026/network/network-api";
import { NETWORK_CITY_KEYS, tokyoMonthDay, type NetworkCityKey } from "../../orbit-2026/network/network-model";
import { I, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { J, NsDrawer, NsInput, NsMObj, NsMObjP, NsModal, NsObj, NsSelect, NsSheet, go, nsFullPage, off, type NsLayers } from "./ns-overlay";
import { OX } from "./overlay-copy";

export type NsContactOverlay = "edit" | "share" | "unlink" | "delete" | null;
type Src = "self" | "me" | "est" | "ev";
type Field = "displayName" | "organization" | "role" | "email" | "phone";
const SRC: Record<Src, [string, NsText]> = { self: ["user", OX.srcSelf], me: ["pen", OX.srcMe], est: ["target", OX.srcEst], ev: ["ticket", OX.srcEvent] };
const SHARE_KEYS: readonly InviteSharedFieldKey[] = ["organization", "email", "phone", "offering", "seeking"];
const GROUPS = [["c_level", "editSeniorityDecision"], ["manager", "editSeniorityManager"], ["individual_contributor", "editSeniorityStaff"]] as const;
/** 编辑抽屉的字段 ↔ 招待連携 的共享键（本人入力 / 同期停止 的判断）。 */
const SHARE_OF: Partial<Record<Field | "region", InviteSharedFieldKey>> = { organization: "organization", role: "organization", email: "email", phone: "phone" };

/** 人物ページ 的这个人（浮层顶部对象预览与确认文字用）。 */
export interface NsContactRef { id: string; name: string; initial: string; orgShort: string; interactions: number; memos: number }

/** 门禁 / 预览：设计稿画板的状态（不读接口、不写）。 */
export interface NsContactOverlayFixture {
  open: Exclude<NsContactOverlay, null>;
  contact: DrawerContact; connection: InviteConnectionView | null;
  /** 只示例数据：设计稿画的来源标（真实数据按 本人入力 / 同期停止 / 改过的记录算） */
  src?: Partial<Record<Field | "industry" | "region" | "met", Src>>;
  industryText?: string; metText?: string; objSub?: string; updated?: string; seniorityHint?: boolean; linkedOn?: string;
}

export function useNsContactOverlays(input: {
  person: NsContactRef; contact: DrawerContact | null; connection: InviteConnectionView | null; fixture?: NsContactOverlayFixture;
  say: (m: NsMsg) => void; onChanged: () => void; onDeleted: () => void;
}) {
  const { person, fixture } = input;
  const contact = fixture?.contact ?? input.contact;
  const connection = fixture ? fixture.connection : input.connection;
  const t = useNsText();
  const nt = useNetworkT();
  const language = useOrbitLanguage().language as OrbitLanguage;
  const [open, setOpen] = useState<NsContactOverlay>(fixture?.open ?? null);
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => { if (!busy) setOpen(null); }, [busy]);

  /* ——— 編集 ——— */
  const initial = useMemo(() => (contact ? {
    displayName: contact.displayName, organization: contact.organization, role: contact.role, email: contact.primaryEmail, phone: contact.primaryPhone,
    primaryIndustryId: contact.primaryIndustryId ?? "", secondaryIndustryId: contact.secondaryIndustryId ?? "", seniorityLevel: contact.seniorityLevel ?? "",
    status: contact.status === "nurture" ? "nurture" : "active", city: contact.region?.city ?? "", tags: contact.tags,
  } : null), [contact]);
  const [draft, setDraft] = useState(initial);
  const [tagInput, setTagInput] = useState<string | null>(null);
  const [keep, setKeep] = useState(true);
  const [shareKeys, setShareKeys] = useState<InviteSharedFieldKey[]>([]);
  const start = (o: Exclude<NsContactOverlay, null>) => {
    setDraft(initial); setTagInput(null); setKeep(true); setShareKeys(connection ? [...connection.sharedByMe] : []); setBusy(false); setOpen(o);
  };
  // 示例数据：打开即在画板状态（首次渲染时 draft 还没初始化）。
  const d = draft ?? initial;
  if (fixture && open && !draft && initial) setDraft(initial);
  if (fixture && open === "share" && !shareKeys.length && connection?.sharedByMe.length) setShareKeys([...connection.sharedByMe]);

  const paused = new Set<string>(connection ? (connection.pausedFields as readonly string[]) : []);
  const lastSource = (fields: string[]) => contact ? [...contact.fieldHistory].reverse().find((h) => fields.includes(h.field))?.source ?? "" : "";
  const srcOf = (field: Field | "industry" | "region" | "met"): Src | null => {
    if (fixture) return fixture.src?.[field] ?? null;
    const share = SHARE_OF[field as Field];
    if (connection && share && (connection.sharedByPeer as readonly string[]).includes(share)) return paused.has(share) ? "me" : "self";
    if (field !== "industry" && field !== "region" && field !== "met" && lastSource([field]) === "manual") return "me";
    return null;
  };

  const save = async () => {
    if (!contact || !d || !initial) return;
    if (fixture) { setOpen(null); return; }
    setBusy(true);
    const values: Record<string, string | null> = {};
    for (const key of ["displayName", "organization", "role", "email", "phone"] as const) {
      if (d[key].trim() !== initial[key].trim()) values[key] = d[key].trim() || (key === "displayName" ? d[key] : null);
    }
    const patch: Record<string, unknown> = {};
    if (d.primaryIndustryId !== initial.primaryIndustryId || d.secondaryIndustryId !== initial.secondaryIndustryId) { patch.primaryIndustryId = d.primaryIndustryId || null; patch.secondaryIndustryId = d.secondaryIndustryId || null; }
    if (d.seniorityLevel !== initial.seniorityLevel) patch.seniorityLevel = d.seniorityLevel || null;
    if (d.status !== initial.status) patch.status = d.status;
    if (d.city !== initial.city) patch.region = d.city ? { countryCode: contact.region?.countryCode ?? "JP", city: d.city } : null;
    if (d.tags.join("\u0000") !== initial.tags.join("\u0000")) patch.tags = d.tags;
    const results = await Promise.all([
      Object.keys(values).length ? networkApi.updateFields(contact.id, values) : Promise.resolve({ ok: true as const }),
      Object.keys(patch).length ? networkApi.updateDetail(contact.id, patch) : Promise.resolve({ ok: true as const }),
    ]);
    setBusy(false);
    if (results.every((r) => r.ok)) { setOpen(null); input.say(OX.saved); input.onChanged(); } else input.say(OX.saveFailed);
  };
  const saveShare = async () => {
    if (!connection) return;
    if (fixture) { setOpen(null); return; }
    setBusy(true);
    const r = await networkApi.updateShare(connection.contactId, shareKeys);
    setBusy(false);
    if (r.ok) { setOpen(null); input.say(nt("shareSaved")); input.onChanged(); } else input.say(nt("shareFailed"));
  };
  const unlink = async () => {
    if (fixture) { setOpen(null); return; }
    setBusy(true);
    const r = await networkApi.unlink(person.id, keep);
    setBusy(false);
    if (r.ok) { setOpen(null); input.say(nt("unlinkDone")); if (keep) input.onChanged(); else input.onDeleted(); } else input.say(nt("unlinkFailed"));
  };
  const remove = async () => {
    if (fixture) { setOpen(null); return; }
    setBusy(true);
    const r = await networkApi.remove(person.id);
    setBusy(false);
    if (r.ok) { setOpen(null); input.onDeleted(); } else input.say(nt("deleteFailed"));
  };

  const layers = (mobile: boolean): NsLayers => {
    if (!open) return {};
    const sheetOrModal = (o: { title: string; sub?: string; size: "" | "s"; body: ReactNode; mBody: ReactNode; ok: ReactNode; okM: ReactNode; note?: string; onOk: () => void }) => {
      if (!mobile) return { desktop: <NsModal size={o.size} title={o.title} sub={o.sub} onClose={close} busy={busy} foot={<>{o.note ? <span className="nt">{o.note}</span> : null}<span className="sp" /><span className="btn3" {...go(close, busy)}>{t(OX.cancel)}</span>{o.ok}</>}>{o.body}</NsModal> };
      return { mobileOverlay: <NsSheet title={o.title} sub={o.sub} onClose={close} busy={busy} note={o.note} btns={<><span className="btnS" {...go(close, busy)}>{t(OX.cancel)}</span>{o.okM}</>}>{o.mBody}</NsSheet> };
    };
    const linkedSub = connection ? t(OX.invitePeerOn, { date: fixture?.linkedOn ?? tokyoMonthDay(connection.connectedAt) }) : "";
    const ia = t(OX.interactions, { n: person.interactions });

    if (open === "share" && connection) {
      const row = (label: string, on: boolean, toggle: (() => void) | null, value?: string, k?: string) => mobile
        ? <div key={k ?? label} className={`mw-pick${on ? " on" : ""}`} {...(toggle ? { role: "checkbox", "aria-checked": on, tabIndex: 0, onClick: toggle } : {})}><span className={`opt cb${on ? " on" : ""}`}><i>{on ? <I n="check" /> : null}</i></span><div className="m"><span>{label}</span></div>{value ? <span className="v">{value}</span> : <span />}</div>
        : <div key={k ?? label} className={`opt cb${on ? " on" : ""}`} {...(toggle ? { role: "checkbox", "aria-checked": on, tabIndex: 0, onClick: toggle } : {})}><i>{on ? <I n="check" /> : null}</i>{label}{value ? <span>{value}</span> : null}</div>;
      const rows = [row(t(OX.shareName), true, null, t(OX.shareAlways), "name"), ...SHARE_KEYS.map((k) => { const on = shareKeys.includes(k); return row(nt(`shareKey_${k}` as "shareKey_email"), on, () => setShareKeys((cur) => (on ? cur.filter((x) => x !== k) : [...cur, k])), undefined, k); })];
      return sheetOrModal({ title: t(OX.shareTitle), sub: t(OX.shareSub), size: "s", note: t(OX.shareNote), onOk: () => void saveShare(),
        body: <><NsObj initial={person.initial} name={person.name} sub={linkedSub} />{rows}</>, mBody: <><NsMObj initial={person.initial} name={person.name} sub={linkedSub} /><div>{rows}</div></>,
        ok: <span className="btn3 p" style={off(busy)} {...go(() => void saveShare(), busy)}>{t(OX.save)}</span>, okM: <span className="btnP" style={off(busy)} {...go(() => void saveShare(), busy)}>{t(OX.save)}</span> });
    }
    if (open === "unlink") {
      const tips = [nt("unlinkEffect1"), nt("unlinkEffect2"), nt("unlinkEffect3")];
      const keepRow = mobile
        ? <div className={`mw-pick${keep ? " on" : ""}`} role="checkbox" aria-checked={keep} tabIndex={0} onClick={() => setKeep(!keep)}><span className={`opt cb${keep ? " on" : ""}`}><i>{keep ? <I n="check" /> : null}</i></span><div className="m"><span>{nt("unlinkKeep")}</span></div><span /></div>
        : <div className={`opt cb${keep ? " on" : ""}`} role="checkbox" aria-checked={keep} tabIndex={0} onClick={() => setKeep(!keep)}><i>{keep ? <I n="check" /> : null}</i>{nt("unlinkKeep")}</div>;
      return sheetOrModal({ title: t(OX.unlinkTitle), size: "", onOk: () => void unlink(),
        body: <><NsObj initial={person.initial} name={person.name} sub={linkedSub} right={<span className="nw2-s">{ia}</span>} /><div className="nw2-tips">{tips.map((x, k) => <div key={k} className="nw2-tip"><i>{k + 1}</i><span style={{ margin: "3px 0 0" }}>{x}</span></div>)}</div>{keepRow}</>,
        mBody: <><NsMObj initial={person.initial} name={person.name} sub={linkedSub} right={ia} /><div className="mw-ul n">{tips.map((x, k) => <div key={k}><i>{k + 1}</i><div>{x}</div></div>)}</div>{keepRow}</>,
        ok: <span className="btn3 p dng" style={off(busy)} {...go(() => void unlink(), busy)}>{nt("unlinkConfirm")}</span>, okM: <span className="btnP" style={off(busy)} {...go(() => void unlink(), busy)}>{nt("unlinkConfirm")}</span> });
    }
    if (open === "delete") {
      const text = nt("deleteBody", { interactions: person.interactions, memos: person.memos });
      return sheetOrModal({ title: t(OX.deleteTitle), size: "s", onOk: () => void remove(),
        body: <><NsObj initial={person.initial} name={person.name} sub={person.orgShort} /><p className="nw2-p">{text}</p></>,
        mBody: <><NsMObj initial={person.initial} name={person.name} sub={person.orgShort} /><p className="mw-p">{text}</p></>,
        ok: <span className="btn3 p dng" style={off(busy)} {...go(() => void remove(), busy)}>{nt("deleteConfirm")}</span>, okM: <span className="btnP" style={off(busy)} {...go(() => void remove(), busy)}>{nt("deleteConfirm")}</span> });
    }
    if (open !== "edit" || !contact || !d) return {};

    /* ——— 連絡先を編集 ——— */
    const set = (patch: Partial<NonNullable<typeof d>>) => setDraft({ ...d, ...patch });
    const updated = fixture?.updated ?? (contact.updatedAt ? tokyoMonthDay(contact.updatedAt) : "");
    const objSub = fixture?.objSub ?? [[contact.organization, contact.role].filter(Boolean).join(" · "), connection ? t(OX.invitePeer) : ""].filter(Boolean).join(" · ");
    const srcTag = (s: Src | null) => s ? <span className={mobile ? `mw-src${s === "me" ? " own" : ""}` : `nw3-src${s === "me" ? " me" : ""}`} style={mobile ? { marginLeft: "auto" } : undefined}><I n={SRC[s][0]} />{t(SRC[s][1])}</span> : null;
    const field = (label: NsText, src: Src | null, control: ReactNode, after?: ReactNode, key?: string) => <div key={key} className={mobile ? "fld" : `fld${src ? " nw3-fs" : " nw3-fs"}`}><label>{t(label)}{srcTag(src)}</label>{control}{after}</div>;
    const peerValue = (key: Field): string | null => {
      const share = SHARE_OF[key];
      if (!connection || !share || !paused.has(share)) return null;
      const entry = [...contact.fieldHistory].reverse().find((h) => h.field === key && h.source === "manual");
      return entry?.previous?.trim() ? entry.previous.trim() : null;
    };
    const text = (key: Field, label: NsText, type = "text") => {
      const peer = peerValue(key);
      const differs = peer !== null && peer !== d[key].trim();
      const after = differs ? <><span className="hint">{t(OX.peerDiffers, { value: peer })}</span>{mobile
        ? <div className="mw-btns"><span className="btn3 xs" {...go(() => set({ [key]: peer }), busy)}><J n="undo" />{t(OX.peerRevert)}</span></div>
        : <span className="nw2-row"><span className="btn3 xs" {...go(() => set({ [key]: peer }), busy)}><J n="undo" />{t(OX.peerRevert)}</span></span>}</> : undefined;
      return field(label, srcOf(key), <NsInput type={type} label={t(label)} value={d[key]} disabled={busy} onChange={(v) => set({ [key]: v })} />, after, key);
    };
    const indLabel = (id: string) => { const [p, sub] = id.split("."); const parent = INDUSTRY_CATALOG.find((x) => x.id === p); if (!parent) return ""; if (!sub) return parent.labels[language]; return listSecondaryIndustries(p as IndustryIdCode).find((x) => x.id === id)?.labels[language] ?? parent.labels[language]; };
    const indText = fixture?.industryText ?? ([indLabel(d.secondaryIndustryId || d.primaryIndustryId), (() => { const g = GROUPS.find(([lv]) => lv === d.seniorityLevel); return g ? nt(g[1]) : d.seniorityLevel; })()].filter(Boolean).join(" · ") || t(OX.unset));
    const subs = d.primaryIndustryId ? listSecondaryIndustries(d.primaryIndustryId as IndustryIdCode) : [];
    const indSelect = <NsSelect text={indText} value="" label={t(OX.industrySeniority)} disabled={busy} onChange={(v) => {
      if (v.startsWith("i:")) { const id = v.slice(2); const parent = id.includes(".") ? id.split(".")[0]! : id; set({ primaryIndustryId: parent, secondaryIndustryId: id.includes(".") ? id : "" }); }
      else if (v.startsWith("s:")) set({ seniorityLevel: v.slice(2) });
    }}><option value="" disabled hidden>{indText}</option>
      <optgroup label={t(OX.industry)}><option value="i:">{t(OX.unset)}</option>{INDUSTRY_CATALOG.map((x) => <option key={x.id} value={`i:${x.id}`}>{x.labels[language]}</option>)}{subs.map((x) => <option key={x.id} value={`i:${x.id}`}>{`${indLabel(d.primaryIndustryId)} › ${x.labels[language]}`}</option>)}</optgroup>
      <optgroup label={t(OX.seniority)}><option value="s:">{t(OX.unset)}</option>{GROUPS.map(([lv, key]) => <option key={lv} value={`s:${lv}`}>{nt(key)}</option>)}{d.seniorityLevel && !GROUPS.some(([lv]) => lv === d.seniorityLevel) && (SENIORITY_LEVELS as readonly string[]).includes(d.seniorityLevel) ? <option value={`s:${d.seniorityLevel}`}>{d.seniorityLevel}</option> : null}</optgroup>
    </NsSelect>;
    const stage = <NsSelect text={nt(d.status === "nurture" ? "stageNurture" : "stageActive")} value={d.status} label={t(OX.stage)} disabled={busy} onChange={(v) => set({ status: v })}><option value="active">{nt("stageActive")}</option><option value="nurture">{nt("stageNurture")}</option></NsSelect>;
    const cityName = (city: string) => ((NETWORK_CITY_KEYS as readonly string[]).includes(city) ? nt(`city${city}` as `city${NetworkCityKey}`) : city);
    const region = <NsSelect text={d.city ? cityName(d.city) : t(OX.unset)} placeholder={!d.city} value={d.city} label={t(OX.region)} disabled={busy} onChange={(v) => set({ city: v })}><option value="">{t(OX.unset)}</option>{NETWORK_CITY_KEYS.map((k) => <option key={k} value={k}>{cityName(k)}</option>)}{d.city && !(NETWORK_CITY_KEYS as readonly string[]).includes(d.city) ? <option value={d.city}>{d.city}</option> : null}</NsSelect>;
    const metValue = fixture?.metText ?? meetingNoteValue(contact.cardNotes ?? null);
    // 出会った場所：没有编辑接口（加人时记下），只读显示。
    const met = metValue ? field(OX.met, srcOf("met"), <div className="inp">{metValue}</div>) : null;
    const seniorityHint = (fixture ? fixture.seniorityHint : false) ? <span className="hint">{t(OX.seniorityHint)}</span> : null;
    const addTag = () => { const v = (tagInput ?? "").trim(); if (v && !d.tags.includes(v)) set({ tags: [...d.tags, v] }); setTagInput(null); };
    const chipCls = mobile ? "mw-chip" : "nw2-chip";
    const tags = <>{d.tags.map((tag) => <span key={tag} className={chipCls}>{tag}<span role="button" tabIndex={0} aria-label={`× ${tag}`} style={{ display: "inline-flex" }} onClick={() => set({ tags: d.tags.filter((x) => x !== tag) })}><I n="x" /></span></span>)}
      {tagInput === null ? <span className={`${chipCls} more`} {...go(() => setTagInput(""), busy)}><I n="plus" />{t(OX.tagAdd)}</span>
        : <input className="ns-tagin" autoFocus aria-label={t(OX.tagNew)} placeholder={t(OX.tagNew)} value={tagInput} maxLength={40} onChange={(e) => setTagInput(e.target.value)} onBlur={addTag} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } if (e.key === "Escape") { e.stopPropagation(); setTagInput(null); } }} />}</>;
    const banner = connection && connection.pausedFields.length ? (mobile
      ? <div className="bnr warn"><I n="lock" /><div className="t2"><b>{t(OX.syncStop)}</b><span>{t(OX.syncStopWhy)}</span></div></div>
      : <div className="bnr warn"><I n="lock" /><span>{t(OX.syncStop)} · <span className="sub">{t(OX.syncStopWhy)}</span></span></div>) : null;
    const delRow = (cls: string) => <span className={cls} style={off(busy)} {...go(() => start("delete"), busy)}><J n="trash" />{t(OX.deleteContact)}</span>;
    const updatedText = updated ? t(OX.updated, { date: updated }) : undefined;
    const saveLabel = t(busy ? OX.saving : OX.save);

    if (!mobile) {
      const sh = (title: NsText, desc?: NsText | null) => <div className="nw3-sh"><b>{t(title)}</b>{desc ? <span>{t(desc)}</span> : null}</div>;
      const body = (
        <>
          <NsObj initial={person.initial} name={d.displayName || person.name} sub={objSub} />
          {banner}
          {sh(OX.secBasic, connection ? OX.secBasicSelf : null)}
          {text("displayName", OX.name)}
          <div className="frow">{text("organization", OX.company)}{text("role", OX.role)}</div>
          {sh(OX.secClass, OX.secClassWhy)}
          {field(OX.industrySeniority, fixture ? srcOf("industry") : null, indSelect, seniorityHint)}
          <div className="frow"><div className="fld"><label>{t(OX.stage)}</label>{stage}</div>{field(OX.region, srcOf("region"), region)}</div>
          {met}
          {sh(OX.secContact, OX.secContactWhy)}
          <div className="frow">{text("email", OX.email, "email")}{text("phone", OX.phone, "tel")}</div>
          {sh(OX.secTags)}
          <div className="nw2-chips">{tags}</div>
          <div className="nw2-row" style={{ marginTop: 6 }}>{delRow("btn3 nw2-del")}</div>
        </>
      );
      return { desktop: <NsDrawer title={t(OX.editTitle)} sub={updatedText} onClose={close} busy={busy} foot={<><span className="sp" /><span className="btn3" {...go(close, busy)}>{t(OX.cancel)}</span><span className="btn3 p" style={off(busy)} {...go(() => void save(), busy)}>{saveLabel}</span></>}>{body}</NsDrawer> };
    }
    const sec = (title: NsText, desc: NsText | null, inner: ReactNode) => <div className="card"><div className="mw-form"><div className="mw-fsec"><b>{t(title)}</b>{desc ? <span>{t(desc)}</span> : null}</div>{inner}</div></div>;
    const mBody = (
      <>
        <NsMObjP initial={person.initial} name={d.displayName || person.name} sub={objSub} />
        {banner}
        {sec(OX.secBasic, connection ? OX.secBasicSelf : null, <>{text("displayName", OX.name)}{text("organization", OX.company)}{text("role", OX.role)}</>)}
        {sec(OX.secClass, OX.secClassWhy, <>{field(OX.industrySeniority, fixture ? srcOf("industry") : null, indSelect, seniorityHint)}<div className="frow"><div className="fld"><label>{t(OX.stage)}</label>{stage}</div>{field(OX.region, srcOf("region"), region)}</div>{met}</>)}
        {sec(OX.secContact, OX.secContactWhy, <>{text("email", OX.email, "email")}{text("phone", OX.phone, "tel")}</>)}
        {sec(OX.secTags, null, <div className="mw-choice">{tags}</div>)}
        <div className="mw-btns">{delRow("btnS")}</div>
      </>
    );
    return { mobilePage: nsFullPage({ title: t(OX.editTitle), sub: updatedText, body: mBody, onBack: close, backLabel: t(OX.back),
      btns: <><span className="btnS" {...go(close, busy)}>{t(OX.cancel)}</span><span className="btnP" style={off(busy)} {...go(() => void save(), busy)}>{saveLabel}</span></> }) };
  };

  return { open, start, layers };
}
