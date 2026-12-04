"use client";

// 12-04 補画（events-detail-mobile.html #46–#49）：旧版会場の機能を戻す。
//   #46 関係マップ（全員 页签「一覧 / マップ」）· #47 人のページ（会場）+ 自分だけのメモ · #48 会場の記録 面板的メモ · #49 今夜の予定 面板。
// DOM 与类名照抄画板；关系图 SVG 的本页私有样式在 product.css「evmap」。
// 数据：venue-map.ts（GET /venue）/ 人物资料（GET /attendees/profile，含 memo）/ 保存 = POST /venue/memo（旧版同一接口，200 字，空 = 清除）。
import { useRef, useState, type CSSProperties, type ReactNode } from "react";

import { markAllAnswersStale } from "../../../orbit-last-answer";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { NsBone } from "../../ns-loading";
import { go, NsSheet, NsTextArea } from "../../overlays/ns-overlay";
import { Ch, NavM } from "../detail/ev-parts";
import { PPX } from "../people/people-copy";
import { useNsAttendeeAnswer } from "../people/people-live";
import { VX } from "./venue-copy";
import type { NsVenueMap, NsVenuePerson, NsVenuePersonDetail, NsVenueVM } from "./venue-vm";

const MEMO_MAX = 200;
const family = (name: string) => name.trim().split(/\s+/u)[0] ?? name;

/** 一覧 / マップ 分段（全員 页签工具行右侧）。 */
export function ViewSeg({ map, onChange, t }: { map: boolean; onChange: (map: boolean) => void; t: NsTextFn }) {
  return <span className="seg3"><span className={map ? "" : "on"} {...go(() => onChange(false))}>{t(VX.viewList)}</span><span className={map ? "on" : ""} {...go(() => onChange(true))}>{t(VX.viewMap)}</span></span>;
}

/** #46 関係マップ：SVG 节点图 + 图例 + 共通の知り合い 小卡。搜索 = 对上的点不变，其余变淡。 */
export function VenueMapCards({ map, q, onOpen, t }: { map: NsVenueMap; q: string; onOpen: (id: string) => void; t: NsTextFn }) {
  const needle = q.trim().toLowerCase();
  const dim = (name: string) => Boolean(needle) && !name.toLowerCase().includes(needle);
  const leg: [NsMsg, number, string][] = [
    [VX.mapIn, map.legend.in, "var(--acc)"],
    [VX.mapMate, map.legend.mate, "var(--acc-2)"],
    [VX.mapWant, map.legend.want, "color-mix(in oklab,var(--acc) 45%,var(--card))"],
    [VX.mapOther, map.legend.other, "var(--ink-4)"],
  ];
  return (
    <>
      <div className="card mw-list"><Ch title={t(VX.map)} right={<span>{t(VX.mapFrom, { n: map.total })}</span>} />
        <div className="mw-stack s">
          <div><svg className="evmap" viewBox="0 0 358 300" role="img" aria-label={t(VX.map)}>
            {map.links.map((l, i) => { const a = map.nodes[l.a]!, b = map.nodes[l.b]!; return <line key={i} className={l.k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />; })}
            {map.nodes.map((n) => (
              <g key={n.id} className={n.k} style={n.k !== "me" && dim(n.name) ? { opacity: 0.3 } : undefined} {...(n.k === "me" ? {} : { ...go(() => onOpen(n.id)), "aria-label": n.name })}>
                <circle cx={n.x} cy={n.y} r={n.k === "me" ? 22 : 17} /><text x={n.x} y={n.y + 4}>{n.a}</text>
              </g>
            ))}
          </svg></div>
          <div><div className="mw-leg">{leg.map(([l, n, c], i) => <div key={i}><span style={{ "--c": c } as CSSProperties}>{t(l)}</span><b>{n}</b></div>)}</div></div>
        </div>
      </div>
      {map.mutual ? <div className="card mw-fit"><span className="ic"><I n="link" /></span><div className="m"><b>{t(VX.mutual, { a: map.mutual.a, b: map.mutual.b })}</b><span>{t({ t: VX.mutualVia, p: { b: { ja: family(map.mutual.b), zh: map.mutual.b, en: map.mutual.b } } })}</span></div></div> : null}
    </>
  );
}

/** #49 今夜の予定：底部面板（已过 = 灰点 / 现在 = 主色点 + 加粗 / 之后的 Round = 主色点；右侧 = 我那一轮的桌）。 */
export function AgendaSheet({ agenda, onClose, t }: { agenda: NonNullable<NsVenueVM["agenda"]>; onClose: () => void; t: NsTextFn }) {
  return (
    <NsSheet title={t(VX.agenda)} sub={agenda.sub} scope="ns-x-mwe2" onClose={onClose} manageFocus>
      <div className="mw-ag">{agenda.rows.map((r, i) => (
        <div key={i} className={r.state === "done" ? "done" : r.state === "now" ? "r" : ""}><time>{r.at}</time><i className={r.state === "round" ? "mt" : ""} /><div><b>{r.title}</b>{r.detail ? <span>{r.detail}</span> : null}</div>{r.myTable ? <em>{t(r.myTable)}</em> : <span />}</div>
      ))}</div>
    </NsSheet>
  );
}

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** 自分だけのメモ：离开输入框自动保存（没变不发）；示例数据不发请求。layout：card = #47 卡；group = #48 面板分组；drawer = 电脑抽屉一节。 */
export function VenueMemo({ eventId, attendeeId, initial, initialAt = null, layout, fixture = false }: { eventId: string; attendeeId: string; initial: string | null; initialAt?: string | null; layout: "card" | "group" | "drawer"; fixture?: boolean }) {
  const t = useNsText();
  const [text, setText] = useState(initial ?? "");
  const [at, setAt] = useState<string | null>(initialAt);
  const [failed, setFailed] = useState(false);
  const saved = useRef((initial ?? "").trim());
  const busy = useRef(false);
  const save = async () => {
    const value = text.trim();
    if (value === saved.current || busy.current) return;
    if (fixture) { saved.current = value; setAt(hhmm(new Date())); return; }
    busy.current = true;
    try {
      const result = await journeyApi.memo(eventId, attendeeId, value);
      if (result.ok === true) { saved.current = result.data.memo ?? ""; setFailed(false); setAt(hhmm(new Date())); markAllAnswersStale(); }
      else setFailed(true);
    } catch { setFailed(true); } finally { busy.current = false; }
  };
  const count = t(VX.memoCount, { n: text.length });
  const hint = failed ? `${t(VX.memoFailed)} · ${count}` : count;
  const area = <NsTextArea cls={text ? "" : "ph"} value={text} onChange={(v) => setText(v.slice(0, MEMO_MAX))} label={t(VX.memo)} placeholder={t(VX.memoPh)} maxLength={MEMO_MAX} />;
  if (layout === "drawer") return <><div className="sect">{t(VX.memo)}</div><div onBlur={() => void save()}>{area}<p className="ev2-note" role={failed ? "alert" : undefined}>{at && !failed ? `${t(VX.memoSaved, { time: at })} · ${count}` : hint}</p></div></>;
  const box = <div className="fld" onBlur={() => void save()}>{area}<span className="hint" role={failed ? "alert" : undefined}>{hint}</span></div>;
  if (layout === "card") return <div className="card mw-list"><Ch title={t(VX.memo)} right={at ? <span>{t(VX.memoSaved, { time: at })}</span> : undefined} /><div className="mw-form">{box}</div></div>;
  return <div><div className="mw-grp">{t(VX.memo)}</div><div className="mw-form">{box}</div></div>;
}

const ICONS = ["flag", "users", "hand", "msg", "note"];
type Facts = NsVenueVM["facts"][string] | undefined;

/** 真实数据：人物资料接口（与参加者页同一缓存）→ 人のページ内容。 */
function useLiveDetail(eventId: string, seed: NsVenuePerson, facts: Facts, t: NsTextFn): { detail: NsVenuePersonDetail; ready: boolean } {
  const answer = useNsAttendeeAnswer(eventId, seed.id);
  const p = answer.data;
  const why = p?.together.why?.trim() || seed.why?.trim() || "";
  const shared = facts?.shared ?? null;
  const rows = [
    ...(p?.intro?.trim() ? [{ icon: "user", l: PPX.intro, v: p.intro.trim() }] : []),
    ...(p?.answers ?? []).map((x, i) => ({ icon: ICONS[i % ICONS.length]!, l: x.q, v: x.a })),
  ];
  const sub = p ? [p.org, p.role].filter(Boolean).join(" · ") : t(seed.sub);
  return {
    ready: Boolean(p) || Boolean(answer.failure),
    detail: {
      id: seed.id, name: p?.name ?? seed.name, sub,
      fit: why ? { main: why, basis: shared ?? PPX.fromSignup } : shared ? { main: shared, basis: null } : null,
      rows, topic: null, memo: p?.memo ?? facts?.memo ?? null, memoAt: null,
      contact: p?.contactId ? { text: PPX.openContact, href: `/app/contacts/${encodeURIComponent(p.contactId)}` } : { text: PPX.contactAfter },
      addBar: false,
    },
  };
}

function PersonBody({ d, eventId, ready, fixture, t }: { d: NsVenuePersonDetail; eventId: string; ready: boolean; fixture: boolean; t: NsTextFn }) {
  return (
    <>
      <div className="card mw-hd c"><div className="id"><h2>{d.name}</h2><span>{d.sub}</span></div></div>
      {d.fit ? <div className="card mw-fit"><span className="ic"><I n="target" /></span><div className="m"><b>{t(d.fit.main)}</b>{d.fit.basis ? <span>{t(d.fit.basis)}</span> : null}</div></div> : null}
      {d.rows.length ? <div className="card mw-list">{d.rows.map((r, i) => <div key={i} className="mw-kv st i"><span className="ic"><I n={r.icon} /></span><span className="l">{t(r.l)}</span><span /><div className="v">{r.v}</div></div>)}</div> : null}
      {!ready ? <div className="card mw-list" role="status"><NsBone w={180} h={16} /></div> : null}
      {d.topic ? (
        <div className="card mw-nudge"><div className="ctx"><span className="th ic"><I n="sparkle" /></span><div className="m"><b>{t(VX.topic)}</b><span>{t(VX.topicSub)}</span></div><span /></div>
          {d.topic.map((x, i) => <p key={i} className="mw-p">{x}</p>)}
          <div className="ft"><span className="sp" /><span className="btn3 xs"><I n="refresh" />{t(VX.topicMore)}</span></div></div>
      ) : null}
      {ready ? <VenueMemo key={d.id} eventId={eventId} attendeeId={d.id} initial={d.memo} initialAt={d.memoAt} layout="card" fixture={fixture} /> : null}
      {d.contact ? <div className="card mw-list"><div className="mw-kv st i"><span className="ic"><I n="mail" /></span><span className="l">{t(PPX.contact)}</span><span /><div className="v">{d.contact.href ? <a href={d.contact.href}>{t(d.contact.text)}</a> : t(d.contact.text)}</div></div></div> : null}
    </>
  );
}

function LivePerson({ eventId, seed, facts, onBack, t }: { eventId: string; seed: NsVenuePerson; facts: Facts; onBack: () => void; t: NsTextFn }) {
  const { detail, ready } = useLiveDetail(eventId, seed, facts, t);
  return <><NavM label={t(VX.title)} onClick={onBack} /><PersonBody d={detail} eventId={eventId} ready={ready} fixture={false} t={t} /></>;
}

/** #47 人のページ（会場）：返回「会場モード」。真实数据读人物资料；示例数据 = 设计稿。返回 { body, bar }。 */
export function venuePersonPage({ vm, id, onBack, t }: { vm: NsVenueVM; id: string; onBack: () => void; t: NsTextFn }): { body: ReactNode; bar: ReactNode } | null {
  if (vm.open?.view === "person" && vm.open.id === id) {
    const d = vm.open.detail;
    return { body: <><NavM label={t(VX.title)} onClick={onBack} /><PersonBody d={d} eventId={vm.eventId} ready fixture t={t} /></>, bar: d.addBar ? <div className="mw-actbar"><div className="bts"><span className="btnP">{t(VX.add)}</span></div></div> : null };
  }
  const seed = [...vm.all, ...vm.recs, ...vm.rounds.flatMap((r) => r.mates), ...(vm.next?.people ?? [])].find((p) => p.id === id);
  if (!seed) return null;
  return { body: <LivePerson key={id} eventId={vm.eventId} seed={seed} facts={vm.facts[id]} onBack={onBack} t={t} />, bar: null };
}
