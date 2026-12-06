"use client";

// 12-06 · 会った人を人脈に追加（events-detail 稿 #43–#47 / 手机 #51–#55；12-06 二改：Web 不自动弹窗）。
//   电脑：ふりかえり 主栏第一张卡（推荐默认勾 / 没推荐 = 同じテーブル）+「参加者から選ぶ」对话框（#44；業界 弹层 #45）+ 完成态（#47）；
//   手机：同一张卡 + 整页「参加者から選ぶ」（#52）+ 絞り込み 底部面板（#53）+ 完成态（#55）。
// 写入：复用单人追加接口 POST /api/contact-drafts/event-attendees/import（逐个调用，不另造写入路径）。
// 名单：卡里 = 会場の記録接口的 context（recommendations / rounds）；对话框 = 同一接口的服务端分页（q / shared / wanted）。
// 業界（AE-WEB2）：会場の記録接口给每人公開プロフィールの業界 + 计数（industries）；全员未填 = null，「業界」按钮不画。
// 名单排序（服务端）：おすすめ → 会いたい人 → 同席 → 名前順。
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { z } from "zod";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { RecordRosterPerson, RecordRosterResult } from "../../../../../../features/events/journey/venue-record-reader";
import { FRESH, markAllAnswersStale } from "../../../orbit-last-answer";
import { eventsCall } from "../../../orbit-2026/events/events-api";
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { go, off, useEscape, type NsLayers } from "../../overlays/ns-overlay";
import { useNsNetworkActions } from "../../network/NsNetworkActions";
import { Ch, Hd4 } from "../detail/ev-parts";
import { RX } from "../venue/record-copy";
import { VX } from "../venue/venue-copy";
import { recordRosterSchema, useNsVenueAnswer, type NsVenueResponse } from "../venue/venue-live";
import { AX } from "./after-copy";
import type { NsAddPerson, NsAddTag, NsAfterAdd, NsAfterAddDone } from "./after-vm";

type T = NsTextFn;
type Chip = "rec" | "same" | "wanted" | "sel";
const PAGE = 10;
const addResult = z.object({ contactId: z.string().min(1), attendeeId: z.string().min(1) });
const TAG: Record<NsAddTag, [string, NsMsg]> = { rec: ["plain", AX.tagRec], wanted: ["goal", AX.tagWanted], same: ["plain", AX.tagSame] };
const ORDER: NsAddTag[] = ["rec", "wanted", "same"];

// ——— 真实数据：会場の記録接口 → 卡里的名单 ———
const joinRounds = (rounds: number[], lang: OrbitLanguage) => rounds.join(lang === "en" ? "–" : "・");
function personOf(p: RecordRosterPerson, data: NsVenueResponse, lang: OrbitLanguage, why = ""): NsAddPerson {
  const shared = (data.rounds ?? []).filter((r) => r.tablemates.some((m) => m.attendeeId === p.attendeeId)).map((r) => r.round);
  const table = p.tables?.[0]?.table ?? null;
  const where: NsMsg | null = shared.length ? { t: shared.length > 1 ? RX.sharedRounds : RX.shared, p: { r: joinRounds(shared, lang) } } : table ? { t: VX.tableN, p: { n: table } } : null;
  const tags: NsAddTag[] = [];
  if (p.recommended) tags.push("rec");
  if (p.wanted) tags.push("wanted");
  if (shared.length || p.shared) tags.push("same");
  return {
    id: p.attendeeId, a: p.initial, seed: `attendee:${p.attendeeId}`, name: p.name,
    sub: [p.org, p.role].filter(Boolean).join(" · "), subM: p.org ?? p.role ?? "",
    why, where, tags, industry: p.industry ?? null,
    known: Boolean(p.contactId) || p.relation === "known" || p.relation === "exchanged", contactId: p.contactId ?? null,
  };
}
export function nsAfterAddFromVenue(data: NsVenueResponse, lang: OrbitLanguage): NsAfterAdd | null {
  const roster = data.recordRoster;
  if (!roster) return null;
  const ctx = new Map(roster.context.map((p) => [p.attendeeId, p]));
  const recs = data.recommendations.flatMap((r) => { const p = ctx.get(r.attendeeId); return p ? [personOf({ ...p, recommended: true }, data, lang, r.why ?? "")] : []; });
  const mateIds = [...new Set((data.rounds ?? []).flatMap((r) => r.tablemates.map((m) => m.attendeeId)))];
  const mates = mateIds.flatMap((id) => { const p = ctx.get(id); return p ? [personOf(p, data, lang)] : []; }).map((p) => ({ ...p, tags: p.tags.filter((k) => k !== "rec") }));
  const source = recs.length ? "recs" as const : "same" as const;
  return {
    source, list: source === "recs" ? recs : mates, total: roster.attendeeTotal,
    counts: { rec: recs.length, same: roster.counts.met, wanted: roster.counts.wantedTotal },
    industries: roster.industries?.length ? roster.industries : null, pending: recs.filter((p) => !p.known),
  };
}
/** 真实数据：读会場の記録（活动结束 + 本人报名才有；其他情况接口 404 → null，卡不画）。 */
export function useNsAfterAdd(eventId: string, language: OrbitLanguage, enabled = true) {
  const answer = useNsVenueAnswer(enabled ? eventId : "", language);
  const add = useMemo(() => (enabled && answer.data ? nsAfterAddFromVenue(answer.data, language) : null), [answer.data, language, enabled]);
  return { add, reload: answer.reload, title: answer.data?.title ?? null };
}

/** 卡是否要画：名单里还有不在人脈的人；没有推荐且没有同席 = 也画（一句 + 只留「参加者から選ぶ」）。 */
export const nsAddCardShows = (add: NsAfterAdd | null | undefined) => Boolean(add && (add.list.some((p) => !p.known) || (add.source === "same" && !add.list.length)));

// ——— 状态：勾选（跨卡 / 对话框 / 翻页保留）、写入、完成 ———
export interface NsAddApi {
  sel: Map<string, NsAddPerson>;
  toggle: (p: NsAddPerson) => void;
  busy: boolean;
  done: (NsAfterAddDone & { failed: NsAddPerson[] }) | null;
  submit: () => void;
  retry: () => void;
  pick: "closed" | "open";
  openPick: () => void;
  closePick: () => void;
}
/** 默认勾选：名单里不在人脈的人；设计稿示例可指定勾几个（从名单 + 参加者池里按顺序取）。 */
function seedOf(add: NsAfterAdd): Map<string, NsAddPerson> {
  const on = add.fixture?.selected !== undefined ? [...add.list, ...add.fixture.pool].filter((p, i, all) => !p.known && all.findIndex((q) => q.id === p.id) === i).slice(0, add.fixture.selected) : add.list.filter((p) => !p.known);
  return new Map(on.map((p) => [p.id, p]));
}
export function useNsAddState({ eventId, add, design, onError }: { eventId: string; add: NsAfterAdd | null | undefined; design: boolean; onError: (m: NsMsg) => void }): NsAddApi {
  // Seed in the initializer when data is already here (fixtures / cached answer) so the first paint is already checked.
  const [sel, setSel] = useState<Map<string, NsAddPerson>>(() => add ? seedOf(add) : new Map());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<NsAddApi["done"]>(add?.fixture?.done ? { ...add.fixture.done, failed: [] } : null);
  const [pick, setPick] = useState<"closed" | "open">(add?.fixture?.open ? "open" : "closed");
  const seeded = useRef(Boolean(add));
  useEffect(() => {
    if (!add || seeded.current) return;
    seeded.current = true;
    setSel(seedOf(add));
  }, [add]);
  const toggle = useCallback((p: NsAddPerson) => { if (p.known) return; setSel((cur) => { const next = new Map(cur); if (next.has(p.id)) next.delete(p.id); else next.set(p.id, p); return next; }); }, []);
  const order = useCallback((people: NsAddPerson[]) => {
    const rank = new Map((add?.list ?? []).map((p, i) => [p.id, i]));
    return [...people].sort((a, b) => (rank.get(a.id) ?? 1e6) - (rank.get(b.id) ?? 1e6));
  }, [add]);
  const run = useCallback(async (people: NsAddPerson[]) => {
    if (!people.length || busy) return;
    setBusy(true);
    const ok: NsAddPerson[] = [], failed: NsAddPerson[] = [];
    if (design) ok.push(...people);
    else for (const p of people) {
      try {
        const r = await eventsCall("/api/contact-drafts/event-attendees/import", { method: "POST", body: JSON.stringify({ eventId, attendeeId: p.id }) }, addResult);
        if (r.ok && r.data.attendeeId === p.id) ok.push({ ...p, known: true, contactId: r.data.contactId }); else failed.push(p);
      } catch { failed.push(p); }
    }
    setBusy(false);
    if (!ok.length) { onError(AX.error); return; }
    if (!design) markAllAnswersStale();
    setPick("closed");
    setSel(new Map(failed.map((p) => [p.id, p])));
    setDone((cur) => { const all = order([...(cur?.people ?? []), ...ok]); return { n: all.length, people: all, failed }; });
  }, [busy, design, eventId, onError, order]);
  return {
    sel, toggle, busy, done,
    submit: () => void run([...sel.values()]),
    retry: () => void run(done?.failed ?? []),
    pick, openPick: () => setPick("open"), closePick: () => setPick("closed"),
  };
}

// ——— 小件 ———
const Cb = ({ on, dis = false }: { on: boolean; dis?: boolean }) => <span className={`opt cb ${on ? "on" : ""}${dis ? " dis" : ""}`}><i>{on ? <I n="check" /> : null}</i></span>;
const tagsOf = (p: NsAddPerson, mobile: boolean) => { const ordered = ORDER.filter((k) => p.tags.includes(k)); return mobile ? (p.tagsM ?? ordered.slice(0, 2)) : ordered; };
const TagsD = ({ p, t, mobile = false }: { p: NsAddPerson; t: T; mobile?: boolean }) => <>{tagsOf(p, mobile).map((k) => <span key={k} className={`ptag ${TAG[k][0]}`}>{t(TAG[k][1])}</span>)}</>;
const rowKeys = (fn: () => void, disabled: boolean) => ({ role: "checkbox" as const, tabIndex: disabled ? -1 : 0, onClick: disabled ? undefined : fn, onKeyDown: (e: React.KeyboardEvent) => { if (!disabled && (e.key === " " || e.key === "Enter")) { e.preventDefault(); fn(); } } });
const names = (people: readonly NsAddPerson[], n: number, t: T) => people.slice(0, n).map((p) => p.name).join(t(AX.nameSep));
const namesMore = (people: readonly NsAddPerson[], n: number, t: T, total = people.length) => total > n ? t(AX.namesMore, { names: names(people, n, t), n: total - n }) : names(people, n, t);

/** 电脑 RR7（推荐行）/ AR7（参加者行）。 */
function RowD({ p, api, t, kind }: { p: NsAddPerson; api: NsAddApi; t: T; kind: "rec" | "all" }) {
  const on = !p.known && api.sel.has(p.id);
  return (
    <div className={`ev7-r ${p.known ? "off" : ""}`} aria-checked={on} aria-disabled={p.known || undefined} aria-label={p.name} {...rowKeys(() => api.toggle(p), p.known)}>
      <Cb on={on} /><Av cls="avM m" t={p.a} seed={p.seed} />
      <div className="m"><div className="r1"><b>{p.name}</b><span>{p.sub}</span></div>{kind === "rec" ? (p.why ? <div className="r2"><span>{p.why}</span></div> : null) : <div className="r2"><TagsD p={p} t={t} />{p.industry ? <span>{p.industry}</span> : null}</div>}</div>
      <span className="e">{p.known ? <span className="ev2v-ok"><I n="check" />{t(AX.inNetwork)}</span> : kind === "rec" && p.where ? t(p.where) : ""}</span>
    </div>
  );
}
/** 手机 PR7。 */
function RowM({ p, api, t, kind }: { p: NsAddPerson; api: NsAddApi; t: T; kind: "rec" | "all" }) {
  const on = !p.known && api.sel.has(p.id);
  return (
    <div className={`mw-row pk al ${p.known ? "off" : ""}`} aria-checked={on} aria-disabled={p.known || undefined} aria-label={p.name} {...rowKeys(() => api.toggle(p), p.known)}>
      <span className={`ck ${on ? "on" : ""}`}>{on ? <I n="check" /> : null}</span><Av cls="avM m" t={p.a} seed={p.seed} />
      <div className="m"><b>{p.name} <span>{p.subM}</span></b><div className="s">{kind === "rec" ? <span>{p.whyM ?? p.why}</span> : <><TagsD p={p} t={t} mobile />{p.industry ? <span>{p.industry}</span> : null}</>}</div></div>
      <span className="r">{p.known ? <span className="mw-st acc">{t(AX.inNetwork)}</span> : null}</span>
    </div>
  );
}

// ——— 卡（#43 / #46 / #47；手机 #51 / #54 / #55）———
export function NsAddCard({ add, api, t, mobile }: { add: NsAfterAdd; api: NsAddApi; t: T; mobile: boolean }) {
  const actions = useNsNetworkActions();
  const n = api.sel.size;
  const addBtn = (cls: string) => <span className={cls} style={off(!n || api.busy)} {...go(api.submit, !n || api.busy)}>{t(AX.addN, { n })}</span>;
  const cnt = add.list.length ? t(add.source === "recs" ? AX.recsN : AX.sameN, { n: add.list.length }) : "";
  if (api.done) {
    const d = api.done, top = d.people.slice(0, 3);
    const log = (p: NsAddPerson) => { if (p.contactId) actions.log({ id: p.contactId, name: p.name, sub: p.sub }); };
    const reach = (p: NsAddPerson) => { if (p.contactId) actions.reach(p.contactId, p.name); };
    const failed = d.failed.length ? <p className="ev2-note">{t(AX.partial, { n: d.failed.length })} <span className="btn3 xs" {...go(api.retry, api.busy)}>{t(AX.retry)}</span></p> : null;
    if (mobile) return (
      <div className="card mw-list"><Ch title={t(AX.addTitle)} />
        <div className="mwe7-ok"><i><I n="check" /></i><b>{t(AX.doneN, { n: d.n })}</b><div><span className="mw-avs">{d.people.slice(0, 5).map((p) => <Av key={p.id} cls="avM" t={p.a} seed={p.seed} />)}</span><span>{namesMore(d.people, 3, t, d.n)}</span></div></div>
        {failed}
        <div className="mw-grp">{t(AX.keepUp)}</div>
        {top.map((p) => <div key={p.id} className="mw-row"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name}</b><div className="s"><span>{p.subM}</span></div></div><span className="r acts2"><span className="btn3 xs" {...go(() => log(p))}>{t(AX.logTouch)}</span><span className="btn3 xs" {...go(() => reach(p))}>{t(AX.reach)}</span></span></div>)}
        <div className="mw-btns"><Link className="btnS" href="/app/contacts">{t(AX.seeNetwork)}</Link></div>
      </div>
    );
    return (
      <div className="card ev7-cd"><Ch title={t(AX.addTitle)} />
        <div className="ev7-ok"><i><I n="check" /></i><b>{t(AX.doneN, { n: d.n })}</b><div><span className="avs2">{d.people.slice(0, 7).map((p) => <Av key={p.id} cls="avM" t={p.a} seed={p.seed} />)}</span><span>{namesMore(d.people, 4, t, d.n)}</span></div></div>
        {failed}
        <div className="sect">{t(AX.keepUp)}</div>
        <div className="ev7-l">{top.map((p) => <div key={p.id} className="ev7-r nc"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><div className="r1"><b>{p.name}</b><span>{p.sub}</span></div></div><span className="ev7-a"><span className="btn3 xs" {...go(() => log(p))}>{t(AX.logTouch)}</span><span className="btn3 xs" {...go(() => reach(p))}><I n="send" />{t(AX.reach)}</span></span></div>)}</div>
        <div className="ev7-cf"><span className="sp" /><Link className="btn3" href="/app/contacts">{t(AX.seeNetwork)}</Link></div>
      </div>
    );
  }
  const kind = add.source === "recs" ? "rec" as const : "all" as const;
  const empty = !add.list.length;
  if (mobile) return (
    <div className="card mw-list"><Ch title={t(AX.addTitle)} right={cnt ? <span>{cnt}</span> : undefined} />
      <div className="mw-note"><span>{t(AX.addSub)}</span></div>
      {empty ? <div className="mw-note"><span>{t(AX.noSame)}</span></div> : add.list.map((p) => <RowM key={p.id} p={p} api={api} t={t} kind={kind} />)}
      <div className="mw-btns"><span className="btnS" {...go(api.openPick)}>{t(AX.fromAttendees)}</span>{empty ? null : addBtn("btnP")}</div>
    </div>
  );
  return (
    <div className="card ev7-cd"><Ch title={t(AX.addTitle)} right={cnt ? <span>{cnt}</span> : undefined} />
      <p className="ev7-sub">{t(AX.addSub)}</p>
      {empty ? <p className="ev2-note">{t(AX.noSame)}</p> : <div className="ev7-l">{add.list.map((p) => <RowD key={p.id} p={p} api={api} t={t} kind={kind} />)}</div>}
      <div className="ev7-cf"><span className="btn3" {...go(api.openPick)}>{t(AX.fromAttendees)}</span><span className="sp" />{empty ? null : addBtn("btn3 p")}</div>
    </div>
  );
}

/** ふりかえり（少量）右栏入口卡「人脈に追加」（#20 BULK5 / 手机 #23 BULK）：推荐都在人脈 = 不画。 */
export function NsAddEntry({ add, api, t, mobile }: { add: NsAfterAdd; api: NsAddApi; t: T; mobile: boolean }) {
  const pend = add.pending;
  if (!pend.length || api.done) return null;
  const avs = pend.slice(0, 3);
  if (mobile) return (
    <div className="card mw-list"><Ch title={t(AX.entryK)} right={<span>{t(AX.entryRecsM, { n: pend.length })}</span>} />
      <div className="mw-row"><span className="mw-avs">{avs.map((p) => <Av key={p.id} cls="avM" t={p.a} seed={p.seed} />)}</span><div className="m"><div className="s"><span>{names(pend, 3, t)}</span></div></div><span className="r"><span className="btn3 xs" {...go(api.openPick)}>{t(AX.choose)}</span></span></div>
    </div>
  );
  return (
    <div className="card"><Hd4 k={t(AX.entryK)} c={t(AX.entryRecs, { n: pend.length })} /><div className="ev2-gap s" />
      <div className="ev5-who"><span className="avs2">{avs.map((p) => <Av key={p.id} cls="avM" t={p.a} seed={p.seed} />)}</span><span>{names(pend, 3, t)}</span><span className="sp" style={{ flex: 1 }} /><span className="btn3 xs" {...go(api.openPick)}>{t(AX.choose)}</span></div>
    </div>
  );
}

// ——— 参加者から選ぶ：名单（示例数据一页 / 真实数据服务端分页）———
interface PickList { rows: NsAddPerson[]; total: number; pages: number; loading: boolean; failed: boolean; reload: () => void; more: boolean }
function rosterPerson(p: RecordRosterPerson): NsAddPerson {
  const tags: NsAddTag[] = [];
  if (p.recommended) tags.push("rec");
  if (p.wanted) tags.push("wanted");
  if (p.shared) tags.push("same");
  return { id: p.attendeeId, a: p.initial, seed: `attendee:${p.attendeeId}`, name: p.name, sub: [p.org, p.role].filter(Boolean).join(" · "), subM: p.org ?? p.role ?? "", why: "", where: null, tags, industry: p.industry ?? null, known: Boolean(p.contactId), contactId: p.contactId ?? null };
}
const clientSide = (chips: ReadonlySet<Chip>) => chips.has("rec") || chips.has("sel");
function localFilter(people: NsAddPerson[], chips: ReadonlySet<Chip>, q: string, sel: ReadonlyMap<string, NsAddPerson>, inds: ReadonlySet<string> = NO_INDS) {
  const needle = q.trim().toLowerCase();
  return people.filter((p) => (!chips.has("rec") || p.tags.includes("rec")) && (!chips.has("same") || p.tags.includes("same")) && (!chips.has("wanted") || p.tags.includes("wanted")) && (!chips.has("sel") || sel.has(p.id)) && (!inds.size || (p.industry !== null && inds.has(p.industry))) && (!needle || `${p.name} ${p.sub}`.toLowerCase().includes(needle)));
}
const NO_INDS: ReadonlySet<string> = new Set();
function rosterParams(chips: ReadonlySet<Chip>, q: string, page: number, limit = PAGE, inds: ReadonlySet<string> = NO_INDS) {
  const params = new URLSearchParams({ cursor: String((page - 1) * PAGE), limit: String(limit), q, shared: chips.has("same") ? "1" : "0", wanted: chips.has("wanted") ? "1" : "0", outside: "0" });
  if (inds.size) params.set("industry", [...inds].sort().join("\n"));
  return params;
}
function usePickList({ eventId, add, chips, inds, q, page, sel, design, active, append }: { eventId: string; add: NsAfterAdd; chips: ReadonlySet<Chip>; inds: ReadonlySet<string>; q: string; page: number; sel: ReadonlyMap<string, NsAddPerson>; design: boolean; active: boolean; append: boolean }): PickList {
  const local = design || clientSide(chips);
  const params = rosterParams(chips, q, page, PAGE, inds);
  const key = `events:after-pick:${eventId}:${params}:${active && !local ? "on" : "off"}`;
  const answer = useJourneyAnswer<RecordRosterResult | null>(key, async () => {
    if (!active || local) return { ok: true as const, data: null };
    return eventsCall(`/api/events/${encodeURIComponent(eventId)}/attendees/record?${params}`, undefined, recordRosterSchema);
  }, FRESH.list);
  const [acc, setAcc] = useState<{ key: string; rows: NsAddPerson[] }>({ key: "", rows: [] });
  const baseKey = `${chips.size}:${[...chips].join(",")}:${[...inds].sort().join(",")}:${q}`;
  const remote = answer.data && answer.data.offset === (page - 1) * PAGE ? answer.data.people.map(rosterPerson) : null;
  useEffect(() => {
    if (!append || !remote) return;
    setAcc((cur) => ({ key: baseKey, rows: page === 1 || cur.key !== baseKey ? remote : [...new Map([...cur.rows, ...remote].map((p) => [p.id, p])).values()] }));
  }, [append, remote, baseKey, page]); // eslint-disable-line react-hooks/exhaustive-deps
  if (design) {
    const pool = add.fixture?.pool ?? [];
    const same = add.fixture?.filter === "same" && !append;
    const rows = same ? pool.filter((p) => p.tags.includes("same")) : pool;
    const total = same ? rows.length : add.total;
    return { rows, total, pages: same ? 1 : add.fixture?.pages ?? Math.max(1, Math.ceil(total / PAGE)), loading: false, failed: false, reload: () => undefined, more: false };
  }
  if (local) {
    const pool = [...new Map([...add.list, ...(chips.has("rec") ? [] : [...sel.values()])].map((p) => [p.id, p])).values()];
    const all = localFilter(chips.has("sel") ? [...new Map([...pool, ...sel.values()].map((p) => [p.id, p])).values()] : pool, chips, q, sel, inds);
    const pages = Math.max(1, Math.ceil(all.length / PAGE));
    return { rows: append ? all.slice(0, page * PAGE) : all.slice((page - 1) * PAGE, page * PAGE), total: all.length, pages, loading: false, failed: false, reload: () => undefined, more: page < pages };
  }
  const total = answer.data?.total ?? 0;
  const rows = append ? (acc.key === baseKey ? acc.rows : remote ?? []) : remote ?? [];
  return { rows, total, pages: Math.max(1, Math.ceil(total / PAGE)), loading: !remote && !answer.failure, failed: Boolean(answer.failure), reload: () => void answer.reload(), more: Boolean(answer.data?.nextCursor) };
}
/** 「N人を表示」：暂存筛选下的人数（服务端筛选 = limit 1 只取 total；客户端筛选 = 本地数）。 */
function useStagedCount({ eventId, add, chips, inds, q, sel, design, active }: { eventId: string; add: NsAfterAdd; chips: ReadonlySet<Chip>; inds: ReadonlySet<string>; q: string; sel: ReadonlyMap<string, NsAddPerson>; design: boolean; active: boolean }): number | null {
  const local = design || clientSide(chips);
  const params = rosterParams(chips, q, 1, 1, inds);
  const answer = useJourneyAnswer<RecordRosterResult | null>(`events:after-pick-count:${eventId}:${params}:${active && !local ? "on" : "off"}`, async () => {
    if (!active || local) return { ok: true as const, data: null };
    return eventsCall(`/api/events/${encodeURIComponent(eventId)}/attendees/record?${params}`, undefined, recordRosterSchema);
  }, FRESH.list);
  if (design) return null;
  if (local) return localFilter([...new Map([...add.list, ...sel.values()].map((p) => [p.id, p])).values()], chips, q, sel, inds).length;
  return answer.data?.total ?? null;
}

const SKEL_M = <div className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>;

/** 参加者から選ぶ：电脑对话框（#44 / #45）或手机整页（#52）+ 絞り込み 面板（#53）。返回 NsLayers 的一部分。 */
export function useNsAddPick({ eventId, eventTitle, add, api, t, mobile, design }: { eventId: string; eventTitle: string; add: NsAfterAdd | null | undefined; api: NsAddApi; t: T; mobile: boolean; design: boolean }): NsLayers {
  const open = Boolean(add) && api.pick === "open";
  const fx = add?.fixture;
  const [q, setQ] = useState("");
  const [chips, setChips] = useState<Set<Chip>>(new Set(fx?.filter === "same" ? ["same"] : []));
  const [page, setPage] = useState(1);
  const [pop, setPop] = useState<{ left: number; top: number } | null>(fx?.open === "industry" && !mobile ? { left: -1, top: 200 } : null);
  const [sheet, setSheet] = useState<boolean>(fx?.open === "industry" && mobile);
  const [staged, setStaged] = useState<Set<Chip>>(new Set(fx?.open === "industry" ? ["same"] : []));
  // 業界（真实数据）：已应用 / 弹层与面板里暂存的选择。示例数据 #45 / #53 的勾选由 fixture 决定，不走这里。
  const [inds, setInds] = useState<Set<string>>(new Set());
  const [stagedInds, setStagedInds] = useState<Set<string>>(new Set());
  const sentinel = useRef<HTMLDivElement>(null);
  // 示例数据 #45 / #53：業界 弹层（电脑）/ 絞り込み 面板（手机）打开着；useMobile 首帧是电脑，换端时跟着切。
  useEffect(() => { if (fx?.open !== "industry") return; setSheet(mobile); setPop(mobile ? null : { left: -1, top: 200 }); }, [mobile, fx?.open]);
  useEscape(open && !mobile && !pop, api.closePick, api.busy);
  useEscape(Boolean(pop), () => setPop(null));
  const list = usePickList({ eventId, add: add ?? EMPTY_ADD, chips, inds, q, page, sel: api.sel, design, active: open, append: mobile });
  const stagedN = useStagedCount({ eventId, add: add ?? EMPTY_ADD, chips: sheet ? staged : chips, inds: stagedInds, q, sel: api.sel, design, active: open && (sheet || Boolean(pop)) });
  useEffect(() => {
    if (!open || !mobile || design || !sentinel.current || !list.more || list.loading) return;
    const o = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setPage((p) => p + 1); });
    o.observe(sentinel.current);
    return () => o.disconnect();
  }, [open, mobile, design, list.more, list.loading, list.rows.length]);
  if (!open || !add) return {};
  const n = api.sel.size;
  const toggleChip = (c: Chip) => { setChips((cur) => { const next = new Set(cur); if (next.has(c)) next.delete(c); else next.add(c); return next; }); setPage(1); };
  const stageInd = (label: string) => setStagedInds((cur) => { const next = new Set(cur); if (next.has(label)) next.delete(label); else next.add(label); return next; });
  const indOn = (label: string) => design ? Boolean(fx?.open === "industry" && ["SaaS", "EC・物流"].includes(label)) : stagedInds.has(label);
  const chipList: [Chip, NsMsg, number][] = ([["rec", AX.tagRec, add.counts.rec], ["same", AX.fSame, add.counts.same], ["wanted", AX.tagWanted, add.counts.wanted], ["sel", AX.fSel, n]] as [Chip, NsMsg, number][]).filter(([c, , cnt]) => c === "sel" || cnt > 0);
  const sub = t(AX.pickSub, { title: eventTitle, n: add.total });
  const search = (m: boolean) => design
    ? <span className="lsrch"><I n="search" /><span>{t(AX.search)}</span></span>
    : <span className="lsrch ns-srch"><I n="search" /><span>{q || t(AX.search)}</span>{m ? null : null}<input className="ns-srch-in" aria-label={t(AX.search)} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></span>;
  const addBtn = (cls: string) => <span className={cls} style={off(!n || api.busy)} {...go(api.submit, !n || api.busy)}>{t(AX.addN, { n })}</span>;
  const noRows = !list.rows.length && !list.loading ? <p className="ev2-note">{t(add.total ? AX.noMatch : AX.noOthers)}</p> : null;
  const retry = list.failed ? <span className="btn3" {...go(list.reload)}>{t(AX.retry)}</span> : null;

  if (mobile) {
    const nf = design ? 0 : chips.size + inds.size;
    const body = (
      <>
        <div className="mw-nav"><span className="bk" {...go(api.closePick)}><I n="left" />{t(AX.title)}</span><span className="sp" /></div>
        <div className="mw-top"><h2>{t(AX.fromAttendees)}</h2><span className="sp" /></div><div className="mw-sub">{sub}</div>
        <div className="mw-tool">{search(true)}<span className={`ib3${sheet ? " anc" : ""}`} aria-label={t(AX.filters)} {...go(() => { setStaged(new Set(chips)); setStagedInds(new Set(inds)); setSheet(true); })}><I n="sliders" />{nf ? <span className="n">{nf}</span> : null}</span></div>
        <div className="card mw-list">{list.rows.map((p) => <RowM key={p.id} p={p} api={api} t={t} kind="all" />)}{noRows}{retry}{design || list.loading || list.more ? SKEL_M : null}<div ref={sentinel} /></div>
      </>
    );
    const bar = <div className="mw-actbar"><div className="nt">{t(AX.fSel)} <b>{n}</b> {t(AX.selUnit)}</div><div className="bts">{addBtn("btnP")}</div></div>;
    const stage = (c: Chip) => setStaged((cur) => { const next = new Set(cur); if (next.has(c)) next.delete(c); else next.add(c); return next; });
    const oc = (key: string, label: string, cnt: number, on: boolean, fn?: () => void) => <span key={key} className={`mw-chip ${on ? "on" : ""}`} {...(fn ? go(fn) : {})}>{on ? <I n="check" /> : null}{label} <em>{cnt}</em></span>;
    const showN = design ? 2 : stagedN;
    const sheetNode = sheet ? (
      <>
        <div className="mw-ovl" onClick={() => setSheet(false)} />
        <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={t(AX.filters)}><span className="gr" />
          <div className="sh"><b>{t(AX.filters)}</b><span className="sp" /><span className="ib3 xs" aria-label={t(AX.close)} {...go(() => setSheet(false))}><I n="x" /></span></div>
          <div><div className="mw-grp">{t(AX.show)}</div><div className="mw-choice">{chipList.map(([c, l, cnt]) => oc(c, t(l), cnt, staged.has(c), () => stage(c)))}</div></div>
          {add.industries ? <div><div className="mw-grp">{t(AX.industry)}</div><div className="mw-choice">{add.industries.map((it) => oc(it.label, it.label, it.n, indOn(it.label), design ? undefined : () => stageInd(it.label)))}</div></div> : null}
          <div className="mw-btns w"><span className="btnS" {...go(() => { setStaged(new Set()); setStagedInds(new Set()); })}>{t(AX.clear)}</span><span className="btnP" {...go(() => { setChips(new Set(staged)); setInds(new Set(stagedInds)); setPage(1); setSheet(false); })}>{showN === null ? t(AX.show) : t(AX.showN, { n: showN })}</span></div>
        </div>
      </>
    ) : null;
    return { mobilePage: { body, bar }, mobileOverlay: sheetNode };
  }

  const industryBtn = add.industries ? (
    <span className={`${inds.size && !design ? "on" : ""}${pop ? " anc" : ""}`.trim()} {...go((() => { const fn = (el: HTMLElement | null) => { const r = el?.getBoundingClientRect(); if (!pop) setStagedInds(new Set(inds)); setPop(pop ? null : { left: r ? Math.max(8, r.right - 248) : -1, top: r ? r.bottom + 6 : 200 }); }; return () => fn(document.querySelector<HTMLElement>("[data-ev7-industry]")); })())} data-ev7-industry="">{t(AX.industry)}{inds.size && !design ? <i>{inds.size}</i> : null}<I n="down" /></span>
  ) : null;
  const pager = list.pages > 1 || design && !fx?.filter ? (
    <div className="pager"><span className="pcnt"><b className="num">{list.total ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, list.total)}` : "0"}</b> / {t(RX.count, { n: list.total })}</span><span className="sp" />
      <span className="pg"><span className="nav" {...go(() => setPage((p) => p - 1), page <= 1)}><I n="left" /></span>{Array.from({ length: list.pages }, (_, i) => <span key={i} className={page === i + 1 ? "on" : ""} {...go(() => setPage(i + 1))}>{i + 1}</span>)}<span className="nav" {...go(() => setPage((p) => p + 1), page >= list.pages)}><I n="right" /></span></span></div>
  ) : <div className="pager"><span className="pcnt"><b className="num">{list.total ? `1–${list.total}` : "0"}</b> / {t(RX.count, { n: list.total })}</span></div>;
  const popNode = pop && add.industries ? (
    <div className="pop ev7-pop ns-fixed" style={{ position: "fixed", zIndex: 41, ...(pop.left < 0 ? { left: "calc(50% + 130px)", top: pop.top } : { left: pop.left, top: pop.top }) }}><div className="mlab">{t(AX.industry)}</div>
      {add.industries.map((it) => { const on = indOn(it.label); return <div key={it.label} className="mi" role="checkbox" aria-checked={on} {...(design ? {} : go(() => stageInd(it.label)))}><span className={`opt cb ${on ? "on" : ""}`}><i>{on ? <I n="check" /> : null}</i>{it.label}</span><em>{it.n}</em></div>; })}
      <div className="sep" /><div className="ev2-pf"><span className="btn3 xs" {...go(() => { if (design) { setPop(null); return; } setStagedInds(new Set()); setInds(new Set()); setPage(1); setPop(null); })}>{t(AX.clear)}</span><span className="btn3 xs p" {...go(() => { if (!design) { setInds(new Set(stagedInds)); setPage(1); } setPop(null); })}>{design ? t(AX.showN, { n: 2 }) : stagedN === null ? t(AX.show) : t(AX.showN, { n: stagedN })}</span></div></div>
  ) : null;
  const dialog = (
    <div className="ovl ns-fixed" onClick={(e) => { if (e.target === e.currentTarget && !api.busy) api.closePick(); }}>
      <div className="mdl l" role="dialog" aria-modal="true" aria-label={t(AX.fromAttendees)}>
        <div className="mh"><div className="t"><b>{t(AX.fromAttendees)}</b><span>{sub}</span></div></div>
        <div className="mb">
          <div className="ev7-tb">{search(false)}<span className="srcs">{chipList.map(([c, l, cnt]) => <span key={c} className={chips.has(c) ? "on" : ""} {...go(() => toggleChip(c))}>{t(l)} <i>{cnt}</i></span>)}{industryBtn}</span></div>
          <div className="ev7-l scroll">{list.rows.map((p) => <RowD key={p.id} p={p} api={api} t={t} kind="all" />)}{noRows}{retry}</div>
          {pager}
        </div>
        <div className="mf"><span className="nt">{t(AX.fSel)} <b>{n}</b>{t(AX.selUnit)}</span><span className="sp" /><span className="btn3" {...go(api.closePick, api.busy)}>{t(AX.cancel)}</span>{addBtn("btn3 p")}</div>
      </div>
    </div>
  );
  return { desktop: <>{dialog}{popNode}</> };
}
const EMPTY_ADD: NsAfterAdd = { source: "recs", list: [], total: 0, counts: { rec: 0, same: 0, wanted: 0 }, industries: null, pending: [] };

/** 合并两组浮层（after 页自己的抽屉 + 加人脉的对话框 / 整页）。 */
export function mergeLayers(a: NsLayers, b: NsLayers): NsLayers {
  return {
    desktop: a.desktop || b.desktop ? <>{a.desktop}{b.desktop}</> : undefined,
    mobilePage: b.mobilePage ?? a.mobilePage ?? null,
    mobileOverlay: a.mobileOverlay || b.mobileOverlay ? <>{a.mobileOverlay}{b.mobileOverlay}</> : undefined,
  } as NsLayers;
}
export type { ReactNode };
