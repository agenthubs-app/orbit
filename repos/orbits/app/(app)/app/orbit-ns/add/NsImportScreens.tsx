"use client";

// 取り込み（/app/contacts/new/import?method= · /app/contacts/new/import/<批次>）· 新风格 NSW4-C。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html D9「LinkedIn から取り込む · ファイルを選ぶ（1 / 4）」/ D10「列の対応を確認（2 / 4）」/ D11「まとめて確認（3 / 4）」
//   手机 network-detail-mobile.html 同名画板（流程页：不画壳层与胶囊；D10 / D11 底部操作条）。
// LinkedIn / CSV / 連絡先（vCard）同一版式（D9 右列「同一版式」）；イベントから 仍走旧页面（还没有新设计）。
// 数据与动作与旧页 ImportScreens 相同：import-api（上传 / 读行 / 改列对应 / 决定 + 提交，合并逐条确认）+ import-model（分组、默认选择、提交计划）。
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type ReactNode } from "react";

import type { ContactImportBatchView, ContactImportMappableField, ContactImportRowView } from "../../../../../shared/contract/contact-import";
import { appendWebGuideReturnTo, type WebGuideReturnTo } from "../../../../../features/guide/return-to";
import { ImportApiError, allRows, commitImport, importApi, newKey, prepareImportFile } from "../../orbit-2026/add/import/import-api";
import { commitPlan, defaultMergeChoice, differingFields, exceptionCount, fieldExample, fieldFill, importSourceOf, isBlocked, isProbablyMoved, mappingColumns, remap, serverSkipped, splitImportRows, type ImportIssueGroup, type ImportSource } from "../../orbit-2026/add/import/import-model";
import { LINKEDIN_EXPORT_URL } from "../../orbit-2026/add/import/ImportViews";
import { addImportCopy as c } from "../../orbit-2026/copy/add-import";
import { addBatchCopy } from "../../orbit-2026/copy/add";
import { useOrbitLanguage } from "../../orbit-language-context";
import { MetaCell } from "../analysis/NsAnalysisScreen";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import { go, off, J, NsSelect } from "../overlays/ns-overlay";
import { AD } from "./add-copy";
import { Back, BackM, DotsD, DotsM, H, Hb, Hd3, HdM, Sbars, Stp, StpM, Tips, TipsM, TopM, WithDots, md, type Num } from "./add-parts";

export const NS_IMPORT_HREF = "/app/contacts/new/import";
export type NsImportMethod = "linkedin" | "contacts" | "csv";

const SOURCE_NAME: Record<ImportSource, NsText | string> = { linkedin: "LinkedIn", csv: "CSV", vcard: c.sourceVcard, event: c.sourceEvent };
const nameOf = (t: NsTextFn, s: ImportSource) => { const v = SOURCE_NAME[s]; return typeof v === "string" ? v : t(v); };
const TITLE: Record<ImportSource, NsText> = { linkedin: c.linkedinTitle, csv: c.csvTitle, vcard: c.vcardTitle, event: c.eventTitle };
const FIELDS: readonly ContactImportMappableField[] = ["name", "firstName", "lastName", "organization", "role", "email", "phone", "location", "country", "linkedinUrl", "connectedOn", "notes"];
const FIELD_LABEL: Record<ContactImportMappableField, NsText> = { name: c.fieldName, firstName: c.fieldFirstName, lastName: c.fieldLastName, organization: c.fieldOrganization, role: c.fieldRole, email: c.fieldEmail, phone: c.fieldPhone, location: c.fieldLocation, country: c.fieldCountry, linkedinUrl: c.fieldLinkedinUrl, connectedOn: c.fieldConnectedOn, notes: c.fieldNotes };
const GROUP_LABEL: Record<ImportIssueGroup, NsText> = { email: c.issueEmail, truncated: c.issueTruncated, country: c.issueCountry, inFile: c.issueInFile, blocked: c.issueBlocked };
const MATCH: Record<string, NsText> = { email: addBatchCopy.matchedEmail, phone: addBatchCopy.matchedPhone, name_organization: addBatchCopy.matchedNameOrg, name: addBatchCopy.matchedName };

const shellOf = (main: ReactNode, mobile: ReactNode, bar?: ReactNode) =>
  <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mainStyle={{ "--rcol": "340px" } as CSSProperties} mobileBare main={main} mobile={mobile} mobileOverlay={bar} />;

function useNav(returnTo: WebGuideReturnTo | null) {
  const { preserveHref } = useOrbitLanguage();
  const router = useRouter();
  return (href: string) => router.push(preserveHref(href.startsWith(NS_IMPORT_HREF) ? appendWebGuideReturnTo(href, returnTo) : href));
}
export const nsImportBatchHref = (id: string, step?: "review") => `${NS_IMPORT_HREF}/${encodeURIComponent(id)}${step ? "?step=review" : ""}`;

function rejectMessage(error: unknown): NsMsg {
  const reason = error instanceof ImportApiError ? error.reason : null;
  if (reason === "too_large") return c.errTooLarge;
  if (reason === "too_many_rows") return c.errTooMany;
  if (reason === "empty" || reason === "NOTHING_TO_IMPORT") return c.errEmpty;
  if (reason === "undecodable") return c.errUndecodable;
  if (reason === "not_vcard") return c.errNotVcard;
  if (error instanceof ImportApiError && error.status === 503) return c.errUnavailable;
  return c.errGeneric;
}

/** D9：ファイルを選ぶ（1 / 4）。选好文件 → 上传建批次 → 自动进入 2 / 4（vCard 没有列对应，直接 3 / 4）。 */
export function NsImportStartScreen({ method, returnTo = null, fixture = false }: { method: NsImportMethod; returnTo?: WebGuideReturnTo | null; fixture?: boolean }) {
  const t = useNsText();
  const nav = useNav(returnTo);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<NsMsg | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const source: ImportSource = method === "contacts" ? "vcard" : method;
  const steps: [string, string][] = method === "linkedin" ? [[t(c.linkedinStep1), t(c.linkedinStep1Ill)], [t(c.linkedinStep2), t(c.linkedinStep2Ill)], [t(c.linkedinStep3), t(c.linkedinStep3Note)]]
    : method === "contacts" ? [[t(c.vcardStep1), t(c.vcardStep1Ill)], [t(c.vcardStep2), t(c.vcardStep2Ill)], [t(c.vcardStep3), t(c.vcardStep3Note)]]
      : [[t(c.csvStep1), t(c.csvStep1Ill)], [t(c.csvStep2), t(c.csvStep2Ill)], [t(c.csvStep3), t(c.csvStep3Note)]];
  const [drop, dropM, hint, hintM, about, aboutBody] = method === "linkedin" ? [c.linkedinDrop, AD.dropLinkedInM, c.linkedinDropHint, AD.orClick, c.linkedinRailTitle, c.linkedinRailBody]
    : method === "contacts" ? [c.vcardDrop, c.vcardDrop, c.vcardDropHint, c.vcardDropHint, c.vcardRailTitle, c.vcardRailBody] : [c.csvDrop, c.csvDrop, c.csvDropHint, c.csvDropHint, c.csvRailTitle, c.csvRailBody];
  const onFiles = async (files: FileList | File[] | null) => {
    const picked = Array.from(files ?? [])[0];
    if (!picked || reading || fixture) return;
    setError(null); setReading(true);
    try {
      const prepared = await prepareImportFile(picked, method === "contacts" ? "vcard" : "csv");
      if (prepared.ok === false) { setError(prepared.reason === "zipNoCsv" ? c.errZipNoCsv : prepared.reason === "zipBroken" ? c.errZipBroken : { t: c.errWrongType, p: { kinds: method === "contacts" ? ".vcf" : method === "linkedin" ? "CSV / ZIP" : "CSV" } }); return; }
      const { batch } = await importApi.upload(prepared.blob, prepared.name, prepared.kind, newKey());
      nav(nsImportBatchHref(batch.id, method === "contacts" ? "review" : undefined));
    } catch (e) { setError(rejectMessage(e)); } finally { setReading(false); }
  };
  const choose = () => input.current?.click();
  const dropProps = { onDragOver: (e: DragEvent) => { e.preventDefault(); setDragging(true); }, onDragLeave: () => setDragging(false), onDrop: (e: DragEvent) => { e.preventDefault(); setDragging(false); void onFiles(e.dataTransfer.files); } };
  const openLinkedIn = method === "linkedin" ? () => window.open(LINKEDIN_EXPORT_URL, "_blank", "noopener,noreferrer") : null;
  const fileInput = <input ref={input} className="ns-sr" type="file" accept={method === "contacts" ? ".vcf,.vcard,text/vcard" : method === "linkedin" ? ".csv,.zip,text/csv,application/zip" : ".csv,text/csv"} tabIndex={-1} aria-hidden onChange={(e) => { void onFiles(e.target.files); e.target.value = ""; }} />;
  const err = (m: boolean) => (error ? <p className={m ? "mw-p s" : "nw2-s"} role="alert">{t(error)}</p> : null);
  const back = returnTo ?? "/app/contacts/new/scan";
  const btn = <span className="btn3 p" {...go(choose, reading)} style={off(reading)}>{t(reading ? AD.fileReading : AD.choose)}</span>;
  const level = <WithDots text={t(AD.meetLevel)} dots={<DotsD n={2} />} />;
  const main = <>
    <Back href={back} label={t(AD.network)} /><H title={t(TITLE[source])} right={<Stp cur={0} />} />
    <div className="nw2-grid">
      <div className="col">
        <div className="card"><div className="ch"><b>{t(AD.exportSteps)}</b><span className="sp" />{openLinkedIn ? <span className="btn3 xs" {...go(openLinkedIn)}><J n="open" />{t(AD.openLinkedIn)}</span> : null}</div><Tips items={steps} /></div>
        <div className="card"><div className={`drop${dragging ? " on" : ""}`} style={{ padding: "48px 20px" }} {...(fixture ? {} : dropProps)}><J n="upload" /><b>{t(drop)}</b><span>{t(hint)}</span>{btn}</div>{err(false)}</div>
      </div>
      <div className="col"><div className="card"><div className="ch"><b>{t(about)}</b><span className="sp" /></div><p className="nw2-s">{t(aboutBody)}</p><div className="nw2-note" style={{ marginTop: 12 }}><I n="bulb" /><span>{level}</span></div></div></div>
    </div>{fileInput}
  </>;
  const mobile = <>
    <BackM href={back} label={t(AD.network)} /><TopM title={t(TITLE[source])} />
    <StpM cur={0} />
    <div className="card"><div className="ch"><b>{t(AD.exportSteps)}</b><span className="sp" />{openLinkedIn ? <span className="btn3 xs" {...go(openLinkedIn)}><J n="open" />{t(AD.openLinkedIn)}</span> : null}</div><TipsM items={steps} /></div>
    <div className="card"><div className="drop"><J n="upload" /><b>{t(dropM)}</b><span>{t(hintM)}</span>{btn}</div>{err(true)}</div>
    <div className="card"><div className="ch"><b>{t(about)}</b><span className="sp" /></div><div className="mw-stack"><p className="mw-p s">{t(aboutBody)}</p><div className="mw-note fill"><I n="bulb" /><span><WithDots text={t(AD.meetLevel)} dots={<DotsM n={2} />} /></span></div></div></div>{fileInput}
  </>;
  return shellOf(main, mobile);
}

// ---------- 批次页（列の対応 / まとめて確認 / 完成）的视图数据 ----------
export interface NsMapVM { source: ImportSource; fileName: string; rowCount: number; cols: { index: number; header: string; field: ContactImportMappableField | null; example: string; sparse: string | null }[]; preview: { initial: string; name: string; sub: string; date: string }[]; exceptions: number }
export interface NsDupRow { id: string; initial: string; name: string; existing: string; diff: NsMsg; old: string; next: string; match: NsMsg; checked: boolean; locked: boolean }
export interface NsReviewVM {
  source: ImportSource; rowCount: number;
  tiles: { dup: { n: number; sub: NsMsg }; check: { n: number; sub: NsMsg }; asIs: { n: number; sub: NsMsg } };
  autoMerged: number; dups: NsDupRow[];
  checks: { seq: number; name: string; label: NsMsg; skipped: boolean; locked: boolean }[];
  asIsRows: { name: string; sub: string }[];
  add: number; merge: number; density: [number, number, number]; emails: number | null;
}
export type NsImportData =
  | { phase: "loading" } | { phase: "missing" | "expired" | "cancelled" } | { phase: "error"; retry: () => void }
  | { phase: "mapping"; vm: NsMapVM; batchId: string } | { phase: "review"; vm: NsReviewVM; batchId: string; mappingBack: boolean }
  | { phase: "done"; source: ImportSource; fileName: string; counts: { created: number; merged: number; skipped: number } };

export interface NsImportHandlers {
  remap?: (column: number, field: ContactImportMappableField | null) => void;
  toggleDup?: (id: string) => void;
  separate?: () => void;
  mergeSelected?: () => void;
  toggleSkip?: (seq: number) => void;
  commit?: () => void;
  busy?: boolean;
  /** 提交失败的一句。 */
  error?: NsMsg | null;
}

export function NsImportBatchScreen({ data, handlers = {}, returnTo = null, fixture = false }: { data: NsImportData; handlers?: NsImportHandlers; returnTo?: WebGuideReturnTo | null; fixture?: boolean }) {
  const t = useNsText();
  const nav = useNav(returnTo);
  const [tile, setTile] = useState<"dup" | "check" | "asIs">("dup");
  const busy = Boolean(handlers.busy);
  const later = () => nav(returnTo ?? "/app/contacts");
  const toNetwork = () => nav("/app/contacts");

  if (data.phase === "loading") return shellOf(<Back href={NS_IMPORT_HREF} label={t(AD.backBtn)} />, <BackM href={NS_IMPORT_HREF} label={t(AD.backBtn)} />);
  if (data.phase === "missing" || data.phase === "expired" || data.phase === "cancelled" || data.phase === "error") {
    const title = data.phase === "expired" ? AD.importExpired : data.phase === "cancelled" ? AD.importCancelled : data.phase === "error" ? AD.loadFailed : AD.importMissing;
    const act = data.phase === "error" ? data.retry : () => nav("/app/contacts/new/scan");
    const label = t(data.phase === "error" ? AD.retryLoad : AD.importMore);
    return shellOf(
      <><Back href="/app/contacts" label={t(AD.network)} /><H title={t(c.reviewTitle)} /><div className="nw2-grid one"><div className="card nw2-empty" role="alert"><div className="none2"><I n={data.phase === "error" ? "refresh" : "clock"} /><b>{t(title)}</b>{data.phase === "error" ? null : <span>{t(AD.importErrBody)}</span>}<span className="btn3 p" {...go(act)}>{label}</span></div></div></div></>,
      <><BackM href="/app/contacts" label={t(AD.network)} /><TopM title={t(c.reviewTitle)} /><div className="card mw-empty" role="alert"><span className="mw-ic"><I n={data.phase === "error" ? "refresh" : "clock"} /></span><b>{t(title)}</b>{data.phase === "error" ? null : <span>{t(AD.importErrBody)}</span>}<span className="btnP" {...go(act)}>{label}</span></div></>,
    );
  }
  if (data.phase === "done") {
    const added = data.counts.created + data.counts.merged;
    const nums: Num[] = [{ label: t(AD.newAdded), value: String(data.counts.created), unit: t(AD.peopleUnit) }, { label: t(AD.merged), value: String(data.counts.merged), unit: t(AD.peopleUnit) }, { label: t(AD.skippedN), value: String(data.counts.skipped), unit: t(AD.itemsUnit) }];
    const sub = t(AD.importDoneSub, { source: nameOf(t, data.source), file: data.fileName });
    const tag = <span className="ptag offer">{t(AD.done)}</span>;
    return shellOf(
      <><Back href="/app/contacts" label={t(AD.network)} /><Hd3 title={t(AD.doneTitle, { n: added })} tag={tag} sub={sub} nums={nums} />
        <div className="nw2-grid one"><div className="card"><div className="ch"><b>{t(AD.nextTitle)}</b><span className="sp" /></div><p className="nw2-s">{t(AD.previewNote)}</p>
          <div className="nw2-acts"><span className="sp" /><span className="btn3" {...go(() => nav("/app/contacts/new/scan"))}>{t(AD.importMore)}</span><span className="btn3 p" {...go(toNetwork)}>{t(AD.viewNetwork)}</span></div></div></div></>,
      <><BackM href="/app/contacts" label={t(AD.network)} /><HdM title={t(AD.doneTitleM, { n: added })} tag={tag} when={sub} nums={nums} /><div className="card"><div className="ch"><b>{t(AD.nextTitle)}</b><span className="sp" /></div><p className="mw-p s">{t(AD.previewNote)}</p></div></>,
      <div className="mw-actbar"><div className="bts"><span className="btnS" {...go(() => nav("/app/contacts/new/scan"))}>{t(AD.importMore)}</span><span className="btnP" {...go(toNetwork)}>{t(AD.viewNetwork)}</span></div></div>,
    );
  }
  if (data.phase === "mapping") {
    const vm = data.vm;
    const title = t(TITLE[vm.source]);
    const methodHref = `${NS_IMPORT_HREF}?method=${vm.source === "linkedin" ? "linkedin" : "csv"}`;
    const sub = t(AD.mapSub, { source: nameOf(t, vm.source), file: vm.fileName, n: vm.rowCount.toLocaleString() });
    const next = () => nav(nsImportBatchHref(data.batchId, "review"));
    const sel = (col: NsMapVM["cols"][number]) => {
      const text = col.field ? t(FIELD_LABEL[col.field]) : t(AD.unused);
      return fixture || !handlers.remap ? <div className={`sel${col.field ? "" : " ph"}`}>{text}<I n="down" /></div>
        : <NsSelect text={text} value={col.field ?? ""} placeholder={!col.field} disabled={busy} onChange={(v) => handlers.remap!(col.index, (v || null) as ContactImportMappableField | null)} label={t(c.fieldFor, { column: col.header })}><option value="">{t(AD.unused)}</option>{FIELDS.map((f) => <option key={f} value={f}>{t(FIELD_LABEL[f])}</option>)}</NsSelect>;
    };
    const ex = (col: NsMapVM["cols"][number]) => (col.sparse ? <><em>{t(AD.sparse)}</em>{col.sparse}</> : col.example || (col.field ? "" : t(AD.empty)));
    const meta = (p: NsMapVM["preview"][number]) => <MetaCell icon="link" label={nameOf(t, vm.source)} sub={p.date} />;
    const toReview = t(AD.toReviewN, { n: vm.exceptions });
    const main = <>
      <Back href={methodHref} label={title} /><H title={t(c.mapTitle)} sub={sub} right={<Stp cur={1} />} />
      <div className="nw2-grid">
        <div className="col"><div className="card"><div className="ch"><b>{t(AD.mapCard)}</b><span className="sp" /><span>{t(AD.mapAuto)}</span></div>
          <div className="nw2-map"><span className="hd">{t(AD.colCsv)}</span><span className="hd" /><span className="hd">{t(AD.colOrbit)}</span><span className="hd">{t(AD.colEx)}</span>
            {vm.cols.map((col) => [<span key={`${col.index}c`} className="cl">{col.header}</span>, <span key={`${col.index}a`} className="ar"><I n="right" /></span>, <span key={`${col.index}f`} className="fx">{sel(col)}</span>, <span key={`${col.index}e`} className="ex">{ex(col)}</span>])}</div>
          <div className="nw2-acts"><span className="sp" /><span className="btn3" {...go(() => nav(methodHref))}>{t(AD.backBtn)}</span><span className="btn3 p" {...go(next, busy)} style={off(busy)}>{toReview}</span></div></div></div>
        <div className="col"><div className="card"><div className="ch"><b>{t(AD.preview)}</b><span className="sp" /></div>
          <p className="nw2-s"><WithDots text={t(AD.previewLead)} dots={<DotsD n={1} />} /></p>
          <div className="lbody" style={{ marginTop: 6 }}>{vm.preview.map((p, k) => <div key={k} className="crow cmp"><div className="nm"><span className="avM">{p.initial}</span><div style={{ minWidth: 0 }}><b>{p.name}<DotsD n={1} /></b><span>{p.sub}</span></div></div>{meta(p)}</div>)}</div>
          <p className="nw2-s" style={{ marginTop: 10 }}>{t(AD.previewNote)}</p></div></div>
      </div>
    </>;
    const mobile = <>
      <BackM href={methodHref} label={title} /><TopM title={t(c.mapTitle)} sub={sub} /><StpM cur={1} />
      <div className="card mw-stack l"><div className="mw-fsec"><b>{t(AD.mapCard)}</b><span>{t(AD.mapAuto)}</span></div>
        <div className="mwn2-map">{vm.cols.map((col) => <div key={col.index}><span className="cl">{col.header}</span><I n="right" />{sel(col)}<span className="ex"><WithDots text={t(AD.exM)} dots={ex(col)} /></span></div>)}</div></div>
      <div className="card mw-list"><div className="ch"><b>{t(AD.preview)}</b><span className="sp" /></div>
        <p className="mw-p s"><WithDots text={t(AD.previewLead)} dots={<DotsM n={1} />} /></p>
        {vm.preview.map((p, k) => <div key={k} className="mw-row"><span className="avM m">{p.initial}</span><div className="m"><b>{p.name}</b><div className="s"><span>{p.sub}</span></div></div><span className="r"><b>{p.date}</b><span>{nameOf(t, vm.source)}</span></span></div>)}
        <p className="mw-p s">{t(AD.previewNote)}</p></div>
    </>;
    const bar = <div className="mw-actbar"><div className="bts auto"><span className="btnS" {...go(() => nav(methodHref))}>{t(AD.backBtn)}</span><span className="btnP" {...go(next, busy)} style={off(busy)}>{toReview}</span></div></div>;
    return shellOf(main, mobile, bar);
  }

  // まとめて確認（3 / 4）
  if (data.phase !== "review") return null;
  const vm = data.vm;
  const title = t(TITLE[vm.source]);
  const backHref = data.mappingBack ? nsImportBatchHref(data.batchId) : `${NS_IMPORT_HREF}?method=${vm.source === "vcard" ? "contacts" : vm.source === "linkedin" ? "linkedin" : "csv"}`;
  const sub = t(AD.reviewSub, { source: nameOf(t, vm.source), n: vm.rowCount.toLocaleString() });
  const commitLabel = vm.merge ? t(AD.commit, { a: vm.add, m: vm.merge }) : t(AD.commitAdd, { a: vm.add });
  const commit = () => handlers.commit?.();
  const checkedN = vm.dups.filter((d) => d.checked && !d.locked).length;
  const mergeLabel = t(AD.mergeSelected, { n: vm.dups.filter((d) => d.checked).length });
  const note = [t(AD.laterFill)];
  if (vm.emails !== null) note.unshift(t(AD.emailsOnly, { n: vm.emails }));
  const rows: [string, number][] = [[t(AD.d3), vm.density[0]], [t(AD.d2), vm.density[1]], [t(AD.d1), vm.density[2]]];
  const tiles = ([["dup", AD.tDup, "var(--ink)"], ["check", AD.tCheck, "var(--ink)"], ["asIs", AD.tAsIs, "var(--acc)"]] as const);
  const dupHead = t(AD.dupCard, { n: vm.tiles.dup.n });
  const dupNote = vm.autoMerged ? t(AD.dupAutoNote, { n: vm.autoMerged }) : "";
  const listCard = (m: boolean): ReactNode => {
    if (tile === "check") return m
      ? <div className="card mw-list"><div className="ch"><b>{t(AD.checkCard, { n: vm.checks.length })}</b><span className="sp" /></div>{vm.checks.map((r) => <div key={r.seq} className="mw-row"><span className="avM m">{r.name.trim()[0] ?? "?"}</span><div className="m"><b>{r.name}</b><div className="s"><span className="ptag ask">{t(r.label)}</span></div></div><span className="r">{r.locked ? null : <span className="btn3 xs" {...go(() => handlers.toggleSkip?.(r.seq))}>{t(r.skipped ? AD.keepRow : AD.leaveRow)}</span>}</span></div>)}</div>
      : <div className="card"><div className="ch"><b>{t(AD.checkCard, { n: vm.checks.length })}</b><span className="sp" /></div><div className="lbody">{vm.checks.map((r) => <div key={r.seq} className="crow cmp" style={r.skipped ? { opacity: 0.5 } : undefined}><div className="nm"><span className="avM">{r.name.trim()[0] ?? "?"}</span><div style={{ minWidth: 0 }}><b>{r.name}</b><div className="sub2"><span className="ptag ask">{t(r.label)}</span></div></div></div>{r.locked ? <span /> : <span className="act on"><span className="btn3 xs" {...go(() => handlers.toggleSkip?.(r.seq))}>{t(r.skipped ? AD.keepRow : AD.leaveRow)}</span></span>}</div>)}</div></div>;
    if (tile === "asIs") return m
      ? <div className="card mw-list"><div className="ch"><b>{t(AD.asIsCard, { n: vm.tiles.asIs.n })}</b><span className="sp" /></div>{vm.asIsRows.map((r, k) => <div key={k} className="mw-row"><span className="avM m">{r.name.trim()[0] ?? "?"}</span><div className="m"><b>{r.name}</b><div className="s"><span>{r.sub}</span></div></div><span /></div>)}</div>
      : <div className="card"><div className="ch"><b>{t(AD.asIsCard, { n: vm.tiles.asIs.n })}</b><span className="sp" /></div><div className="lbody">{vm.asIsRows.map((r, k) => <div key={k} className="crow cmp"><div className="nm"><span className="avM">{r.name.trim()[0] ?? "?"}</span><div style={{ minWidth: 0 }}><b>{r.name}</b><span>{r.sub}</span></div></div></div>)}</div></div>;
    const acts = m
      ? <div className="mw-btns"><span className="btnS" {...go(() => handlers.separate?.(), !checkedN)}>{t(AD.addSeparate)}</span><span className="btnS" {...go(() => handlers.mergeSelected?.())}><J n="merge" />{mergeLabel}</span></div>
      : <div className="nw2-acts"><span className="sp" /><span className="btn3" {...go(() => handlers.separate?.(), !checkedN)}>{t(AD.addSeparate)}</span><span className="btn3" {...go(() => handlers.mergeSelected?.())}><J n="merge" />{mergeLabel}</span></div>;
    return m
      ? <div className="card mw-list"><div className="ch"><b>{dupHead}</b><span className="sp" /></div>{dupNote ? <p className="mw-p s">{dupNote}</p> : null}
        {vm.dups.map((d) => <div key={d.id} className="mw-row al ws" {...(d.locked ? {} : go(() => handlers.toggleDup?.(d.id)))}><span className="avM m">{d.initial}</span><div className="m"><b>{d.name} <span>{d.existing}</span></b><div className="s"><span className="ptag ask">{t(d.diff)}</span><s style={{ color: "var(--ink-3)" }}>{d.old}</s><I n="right" /><b style={{ color: "var(--ink)" }}>{d.next}</b><span>· {t(d.match)}</span></div></div><span className={`ck${d.checked ? " on" : ""}`}>{d.checked ? <I n="check" /> : null}</span></div>)}
        {vm.dups.length ? acts : null}</div>
      : <div className="card"><div className="ch"><b>{dupHead}</b><span className="sp" />{dupNote ? <span>{dupNote}</span> : null}</div>
        <div className="thead nw2-ck"><span /><span>{t(AD.incoming, { source: nameOf(t, vm.source) })}</span><span>{t(AD.diff)}</span><span /></div>
        <div className="lbody">{vm.dups.map((d) => <div key={d.id} className="crow nw2-ck"><span className={`opt cb${d.checked ? " on" : ""}`} {...(d.locked ? { "aria-disabled": true } : go(() => handlers.toggleDup?.(d.id)))}><i>{d.checked ? <I n="check" /> : null}</i></span><div className="nm"><span className="avM">{d.initial}</span><div style={{ minWidth: 0 }}><b>{d.name}</b><span>{d.existing}</span></div></div><div className="nw2-df"><span className="ptag ask">{t(d.diff)}</span><s>{d.old}</s><I n="right" /><b>{d.next}</b></div><span className="nw2-sd">{t(d.match)}</span></div>)}</div>
        {vm.dups.length ? acts : null}</div>;
  };
  const main = <>
    <Back href={backHref} label={title} /><H title={t(c.reviewTitle)} sub={sub} right={<Stp cur={2} />} />
    <div className="nw2-grid">
      <div className="col">
        <div className="nw2-tiles">{tiles.map(([k, label, color]) => <div key={k} className={`nw2-tile${tile === k ? " on" : ""}`} style={{ "--c": color } as CSSProperties} {...go(() => setTile(k))}><span className="k">{t(label)}</span><b>{vm.tiles[k].n}<small>{t(AD.itemsUnit)}</small></b><span>{t(vm.tiles[k].sub)}</span></div>)}</div>
        {listCard(false)}
        {handlers.error ? <p className="nw2-s" role="alert">{t(handlers.error)}</p> : null}
        <div className="nw2-acts"><span className="sp" /><span className="btn3" {...go(later)}>{t(AD.later)}</span><span className="btn3 p" {...go(commit, busy || !(vm.add + vm.merge))} style={off(busy)} data-review-add-all="">{commitLabel}</span></div>
      </div>
      <div className="col"><div className="card"><div className="ch"><b>{t(AD.density)}</b><span className="sp" /></div><Sbars rows={rows} /><div className="nw2-note" style={{ marginTop: 12 }}><I n="mail" /><span>{note.join(" · ")}</span></div></div></div>
    </div>
  </>;
  const mobile = <>
    <BackM href={backHref} label={title} /><TopM title={t(c.reviewTitle)} sub={sub} /><StpM cur={2} />
    <div className="mw-mini">{tiles.map(([k, label, color]) => <div key={k} className={tile === k ? "on" : ""} {...go(() => setTile(k))}><span className="l dot" style={{ "--c": color } as CSSProperties}>{t(label)}</span><b>{vm.tiles[k].n}<small>{t(AD.itemsUnit)}</small></b><span className="s">{t(vm.tiles[k].sub)}</span></div>)}</div>
    {listCard(true)}
    {handlers.error ? <p className="mw-p s" role="alert">{t(handlers.error)}</p> : null}
    <div className="card"><div className="ch"><b>{t(AD.density)}</b><span className="sp" /></div><div className="mw-stack"><Hb rows={rows} /><div className="mw-note fill"><I n="mail" /><span>{note.join(" · ")}</span></div></div></div>
  </>;
  const bar = <div className="mw-actbar"><div className="bts auto"><span className="btnS" {...go(later)}>{t(AD.later)}</span><span className="btnP" {...go(commit, busy || !(vm.add + vm.merge))} style={off(busy)}>{commitLabel}</span></div></div>;
  return shellOf(main, mobile, bar);
}

// ---------- 真实批次：读取 / 改列对应 / 提交（同旧 ImportBatchClient） ----------
type Loaded = { phase: "loading" } | { phase: "missing" | "expired" | "cancelled" } | { phase: "error" } | { phase: "ready"; batch: ContactImportBatchView; rows: ContactImportRowView[] };

/** 名字的第一个字（头像）。 */
const initialOf = (s: string) => s.trim()[0] ?? "?";
/** connectedOn（如「21 Jun 2026」）→ M/D。 */
function dayOf(s: string): string { const d = Date.parse(s); return Number.isFinite(d) ? md(new Date(d).toISOString()) : ""; }

export function NsImportBatchClient({ batchId, step, returnTo = null }: { batchId: string; step: "mapping" | "review"; returnTo?: WebGuideReturnTo | null }) {
  const t = useNsText();
  const [data, setData] = useState<Loaded>({ phase: "loading" });
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<Record<number, boolean>>({});
  const [skipped, setSkipped] = useState<Set<number>>(new Set());
  const [commitError, setCommitError] = useState(false);
  const intent = useRef(newKey());
  const load = async () => {
    try {
      const { batch } = await importApi.get(batchId);
      if (batch.status === "expired") return setData({ phase: "expired" });
      if (batch.status === "cancelled") return setData({ phase: "cancelled" });
      const rows = batch.status === "completed" ? [] : await allRows(batchId);
      setChoice(defaultMergeChoice(splitImportRows(rows).duplicates));
      setSkipped(serverSkipped(rows));
      setData({ phase: "ready", batch, rows });
    } catch (e) {
      setData(e instanceof ImportApiError && e.status === 404 ? { phase: "missing" } : { phase: "error" });
    }
  };
  useEffect(() => { void load(); }, [batchId]); // eslint-disable-line react-hooks/exhaustive-deps

  const view = useMemo<NsImportData>(() => {
    if (data.phase === "error") return { phase: "error", retry: () => { setData({ phase: "loading" }); void load(); } };
    if (data.phase !== "ready") return data;
    const { batch, rows } = data;
    const source = importSourceOf(batch.format);
    if (batch.status === "completed" || batch.status === "committing") return { phase: "done", source, fileName: batch.fileName, counts: { created: batch.counts.created, merged: batch.counts.merged, skipped: batch.counts.skipped + batch.counts.failed } };
    const split = splitImportRows(rows);
    if (step === "mapping" && batch.kind === "csv") {
      const first = rows[0];
      return { phase: "mapping", batchId: batch.id, vm: {
        source, fileName: batch.fileName, rowCount: batch.rowCount, exceptions: exceptionCount(split),
        cols: mappingColumns(batch).map((col) => { const fill = col.field ? fieldFill(rows, col.field) : null; return { index: col.index, header: col.header, field: col.field, example: col.field ? fieldExample(first, col.field) : "", sparse: fill?.sparse ? t(AD.sparseOf, { total: fill.total.toLocaleString(), n: fill.filled }) : null }; }),
        preview: rows.filter((r) => r.fields.displayName).slice(0, 2).map((r) => ({ initial: initialOf(r.fields.displayName), name: r.fields.displayName, sub: [r.fields.organization, r.fields.role].filter(Boolean).join(" · "), date: dayOf(r.fields.connectedOn) })),
      } };
    }
    const dupOf = (r: ContactImportRowView, auto: boolean): NsDupRow => {
      const cand = r.candidate;
      const moved = isProbablyMoved(r);
      const f = moved ? "organization" : differingFields(r)[0] ?? null;
      const diff: NsMsg = moved ? c.diffMoved : f === "displayName" ? c.diffName : f === "organization" ? c.diffOrganization : f === "role" ? c.diffRole : c.diffSame;
      return {
        id: String(r.seq), initial: initialOf(r.fields.displayName), name: r.fields.displayName || t(c.noName),
        existing: cand?.organization ? t(AD.existing, { org: cand.organization }) : t(AD.existingOnly),
        diff, old: f && cand ? cand[f] : "", next: f ? r.fields[f] : "", match: MATCH[cand?.matchedOn?.[0] ?? ""] ?? addBatchCopy.matchedNameOrg,
        checked: auto || Boolean(choice[r.seq]), locked: auto,
      };
    };
    const left = (r: ContactImportRowView) => isBlocked(r) || r.inFileDuplicateOf !== null || skipped.has(r.seq);
    const groupRows = split.groups.flatMap((g) => g.rows.map((r) => ({ r, g: g.group })));
    const creates = [...split.asIs, ...groupRows.map((x) => x.r), ...split.duplicates.filter((r) => !choice[r.seq])].filter((r) => !left(r));
    const merges = split.autoMerged.length + split.duplicates.filter((r) => choice[r.seq] && !left(r)).length;
    const density: [number, number, number] = [0, creates.filter((r) => r.fields.email || r.fields.phone).length, creates.filter((r) => !(r.fields.email || r.fields.phone)).length];
    const labels = [...new Set(split.groups.map((g) => t(GROUP_LABEL[g.group])))];
    return { phase: "review", batchId: batch.id, mappingBack: batch.kind === "csv", vm: {
      source, rowCount: batch.rowCount,
      tiles: {
        dup: { n: split.duplicates.length + split.autoMerged.length, sub: { t: AD.tDupSub, p: { n: split.autoMerged.length } } },
        check: { n: groupRows.length, sub: labels.length ? { t: AD.tCheckSub, p: { labels: labels.join(t(c.listSep)) } } : AD.tCheckNone },
        asIs: { n: split.asIs.length, sub: AD.tAsIsSub },
      },
      autoMerged: split.autoMerged.length,
      dups: [...split.autoMerged.filter((r) => r.candidate).map((r) => dupOf(r, true)), ...split.duplicates.map((r) => dupOf(r, false))],
      checks: groupRows.map(({ r, g }) => ({ seq: r.seq, name: r.fields.displayName || t(c.noName), label: GROUP_LABEL[g], skipped: left(r), locked: g === "blocked" || g === "inFile" })),
      asIsRows: split.asIs.slice(0, 50).map((r) => ({ name: r.fields.displayName || t(c.noName), sub: [r.fields.organization, r.fields.role].filter(Boolean).join(" · ") })),
      add: creates.length, merge: merges, density, emails: source === "linkedin" ? rows.filter((r) => r.fields.email).length : null,
    } };
  }, [data, step, choice, skipped, t]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = data.phase === "ready" ? data : null;
  const dupSeqs = ready ? splitImportRows(ready.rows).duplicates.map((r) => r.seq) : [];
  const handlers: NsImportHandlers = {
    busy,
    error: commitError ? c.addFailed : null,
    remap: (column, field) => {
      if (!ready?.batch.mapping) return;
      setBusy(true);
      void importApi.remap(batchId, remap(ready.batch.mapping, column, field)).then(async ({ batch }) => { const rows = await allRows(batchId); setData({ phase: "ready", batch, rows }); }).catch(() => undefined).finally(() => setBusy(false));
    },
    toggleDup: (id) => setChoice((cur) => ({ ...cur, [Number(id)]: !cur[Number(id)] })),
    separate: () => setChoice((cur) => { const n = { ...cur }; for (const s of dupSeqs) if (n[s]) n[s] = false; return n; }),
    mergeSelected: () => setChoice((cur) => ({ ...cur })),
    toggleSkip: (seq) => setSkipped((cur) => { const n = new Set(cur); if (n.has(seq)) n.delete(seq); else n.add(seq); return n; }),
    commit: () => {
      if (!ready || busy) return;
      setBusy(true); setCommitError(false);
      const plan = commitPlan(ready.rows, choice, skipped);
      void commitImport(batchId, intent.current, plan.decisions, plan.mergeConfirmations)
        .then((batch) => { setData({ phase: "ready", batch, rows: [] }); window.scrollTo({ top: 0 }); })
        .catch(() => { setCommitError(true); void load(); })
        .finally(() => setBusy(false));
    },
  };
  return <NsImportBatchScreen data={view} handlers={handlers} returnTo={returnTo} />;
}

