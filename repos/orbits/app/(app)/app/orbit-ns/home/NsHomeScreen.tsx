"use client";

// ホーム一级页 · 新风格（NSW3 P2）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/home-new-style-proposal.html 的 homeHtml(o)
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/home-mobile.html 的 home(fresh, live, o)
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import type { LocalizedFixture } from "../../../../../shared/mock/ns-design/fixture-locales";
import { monthText } from "../tasks/plan/plan-vm";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, type CSSProperties, type ReactNode } from "react";

import { useOrbitLanguage } from "../../orbit-language-context";
import { NsBone } from "../ns-loading";
import { NsCountSkeleton } from "../ns-count-skeleton";
import { emptyNsHomeFrame, nsHomeFrame, type NsHomeFrameVM } from "./home-loading";
import { NsHomeWorkspace } from "../global/NsMeMenuHomeEditor";
import { useHomeLayout } from "../../orbit-2026/home/use-home-layout";
import { I, useNsText, type NsText, type NsTextFn } from "../ns-ui";
import { nsCoverStyle } from "../ns-cover";
import { NS_LIST_SEP } from "../ns-text";
import { ADD_SCAN_HREF } from "../../orbit-2026/add/AddContactDoors";
import { agentHrefForPrompt } from "../../orbit-product-href";
import { NsNetworkActions, useNsNetworkActions } from "../network/NsNetworkActions";
import { headDate, useNsHomeLive } from "./home-live";
import { useNsHomeAfter } from "./home-after";
import { AX } from "../events/after/after-copy";
import { RX } from "../events/venue/record-copy";
import type { NsHomeEvent, NsHomeKpi, NsHomeKpiKey, NsHomeTodo, NsHomeVM } from "./home-vm";
import { Av, useNsSelfSeed } from "../ns-avatar";

type T = NsTextFn;
const GREET: Record<NsHomeVM["greeting"], NsText> = { morning: { ja: "おはようございます", zh: "早上好", en: "Good morning" }, day: { ja: "こんにちは", zh: "你好", en: "Hello" }, evening: { ja: "こんばんは", zh: "晚上好", en: "Good evening" } };
const GREET_NAME: Record<NsHomeVM["greeting"], NsText> = { morning: { ja: "おはようございます、{name}さん", zh: "早上好，{name}", en: "Good morning, {name}" }, day: { ja: "こんにちは、{name}さん", zh: "你好，{name}", en: "Hello, {name}" }, evening: { ja: "こんばんは、{name}さん", zh: "晚上好，{name}", en: "Good evening, {name}" } };
const KPI_HEAD: Record<NsHomeKpiKey, [icon: string, label: NsText, mobileLabel: NsText, unit: NsText, href: string | null]> = {
  network: ["users", { ja: "人脈", zh: "人脉", en: "Network" }, { ja: "人脈", zh: "人脉", en: "Network" }, { ja: "人", zh: "人", en: " people" }, "/app/contacts"],
  cards: ["card", { ja: "今月の名刺交換", zh: "本月交换名片", en: "Cards this month" }, { ja: "今月の名刺交換", zh: "本月交换名片", en: "Cards this month" }, { ja: "枚", zh: "张", en: " cards" }, null],
  events: ["ticket", { ja: "参加したイベント", zh: "参加过的活动", en: "Events you went to" }, { ja: "参加イベント", zh: "我的活动", en: "My events" }, { ja: "回", zh: "次", en: "\u200b" }, "/app/events?period=past"],
  logs: ["pen", { ja: "交流の記録", zh: "往来记录", en: "Interactions" }, { ja: "交流の記録", zh: "往来记录", en: "Interactions" }, { ja: "回", zh: "次", en: "\u200b" }, null],
};
const go = (fn: () => void) => ({ role: "button" as const, tabIndex: 0, style: { cursor: "pointer" } as CSSProperties, onClick: fn });
const AFTER_TITLE: NsText = { ja: "今日のふりかえり · {title}", zh: "今日回顾 · {title}", en: "Today's recap · {title}" };
const AFTER_SAME: NsText = { ja: "同じテーブルだった {n}人がまだ人脈にいません", zh: "同桌的 {n} 人还不在人脉里", en: "{n} tablemates to add" };
const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };

/** kit NS.meta(lead, label, sub, tone)。 */
function MetaCell({ lead, label, sub, warn }: { lead: ReactNode; label: string; sub: string; warn: boolean }) {
  const tone = warn ? "warn" : "";
  return <div className="tc mcell"><span className="ld">{lead}</span><span className="tx"><span className={`l1 ${tone}`}>{label}</span><em className={tone}>{sub}</em></span></div>;
}

/** 演示数据（门禁）传 fixture；否则读现有接口（home-live.ts）。 */
export function NsHomeScreen({ fixture }: { fixture?: LocalizedFixture<NsHomeVM> }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  if (fixture) return <NsNetworkActions><NsHomeView vm={fixture} closeGuide={() => undefined} design /></NsNetworkActions>;
  return <NsHomeLiveScreen />;
}

function NsHomeLiveScreen() {
  const live = useNsHomeLive();
  const layout = useHomeLayout();
  const { language } = useOrbitLanguage();
  const now = new Date();
  // Do not paint the default cards and then move them after a cold customized-layout read.
  const vm = layout.state === "loading" ? { ...emptyNsHomeFrame(now), date: headDate(now, language) } : live.vm;
  (require("../../../../rum/content-ready") as typeof import("../../../../rum/content-ready")).useContentReady("/app/home", layout.state !== "loading" && vm.me && vm.events && !vm.todoPending && vm.kpis.every(k => k.data !== null) ? vm : null);
  return <NsNetworkActions><NsHomeView vm={vm} closeGuide={live.closeGuide} /></NsNetworkActions>;
}

/** 「ほかに聞きたいこと」：设计稿是一行文字；透明 input 盖在整行上（同人脈 SearchBox），Enter / 送信 → iOrbit。 */
function AskBox({ placeholder, onAsk }: { placeholder: string; onAsk: (q: string) => void }) {
  const [value, setValue] = useState("");
  const send = () => { if (value.trim()) onAsk(value.trim()); };
  return (
    <div className="askin ns-srch">
      <I n="sparkle" /><span style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span><span className="sp" />
      <input className="ns-srch-in" aria-label={placeholder} value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) send(); }} />
      <span className="go ns-raise" role="button" tabIndex={0} aria-label={placeholder} style={{ cursor: "pointer" }} onClick={send}><I n="send" /></span>
    </div>
  );
}

function NsHomeView({ vm: input, closeGuide, design = false }: { vm: NsHomeVM | NsHomeFrameVM; closeGuide: () => void; design?: boolean }) {
  const { vm, pending } = nsHomeFrame(input);
  const after = useNsHomeAfter(vm.after, design);
  const router = useRouter();
  const actions = useNsNetworkActions();
  const selfSeed = useNsSelfSeed();
  const [nudgeAt, setNudgeAt] = useState(0);
  const t = useNsText();
  const nav = (href: string) => () => router.push(href);
  const nudge = vm.nudges.length ? vm.nudges[nudgeAt % vm.nudges.length]! : null;
  const ask = (q: string) => router.push(agentHrefForPrompt(q));
  const nextNudge = () => setNudgeAt((n) => n + 1);
  const fresh = !vm.todo && !pending.todo;
  const kpiGrid: CSSProperties | undefined = vm.kpis.length && vm.kpis.length < 4 ? { gridTemplateColumns: ["1.25fr", ...Array(vm.kpis.length - 1).fill("1fr")].join(" ") } : undefined;
  const guideText = vm.guide ? t({ t: { ja: "{n} / 2 完了 · 人脈 · プラン", zh: "已完成 {n} / 2 · 人脉 · 计划", en: "{n} / 2 done · Contacts · Plan" }, p: { n: vm.guide.done } }) : "";
  const evTitle = vm.events.mode === "upcoming" ? { ja: "これからのイベント", zh: "接下来的活动", en: "Upcoming events" } : { ja: "過去のイベント", zh: "以往活动", en: "Past events" };
  const evStatus = (mine: string) => mine === "attended" ? <span className="ok3"><I n="check" />{t({ ja: "参加済み", zh: "已参加", en: "Attended" })}</span> : mine === "registered" ? <span className="ok3"><I n="check" />{t({ ja: "参加予定", zh: "将参加", en: "Going" })}</span> : vm.events.mode === "past" ? <span>{t({ ja: "未参加", zh: "未参加", en: "Didn't attend" })}</span> : null;
  const npRow = nudge?.np ? <div className="np">{nudge.np.avatars.length ? <span className="avs">{nudge.np.avatars.map((a) => <Av key={a} cls="avM" t={a} />)}</span> : null}<span>{nudge.np.parts.map((p, k) => p.b ? <b key={k}>{p.b}</b> : <Fragment key={k}>{p.t}</Fragment>)}</span></div> : null;
  const nudgeFoot = nudge ? <div className="ft"><span className="sp" />{vm.nudges.length > 1 ? <span className="btn3 xs" {...go(nextNudge)}><I n="refresh" />{t({ ja: "別の話題", zh: "换个话题", en: "Another topic" })}</span> : null}<span className="btn3 xs p" {...go(() => ask(t(nudge.prompt)))}>{t({ ja: "話題を作る", zh: "准备话题", en: "Prepare talking points" })}</span></div> : null;
  const todoLead = (row: NsHomeTodo) => ("icon" in row.lead ? <span className="lic"><I n={row.lead.icon} /></span> : <Av cls={`avM ${row.lead.tone}`} t={row.lead.initial} seed={row.lead.seed} />);
  const missingText = vm.me.missing.length ? t({ t: { ja: "あと {n} 項目：{items}", zh: "还差 {n} 项：{items}", en: "{n} left: {items}" }, p: { n: vm.me.missing.length, items: vm.me.missing.map((m) => t(m)).join(t(NS_LIST_SEP)) } }) : null;

  const hasName = Boolean(vm.surname.trim());
  const hasFullName = Boolean(vm.fullName.trim());
  const mobileNameParts = t({ t: { ja: "{date}· {name}さん", zh: "{date} · {name}", en: "{date} · {name}" }, p: { date: t(vm.date), name: "\uffff" } }).split("\uffff");
  const greeting = t(GREET[vm.greeting]);
  const greetingName = t(GREET_NAME[vm.greeting], { name: vm.surname }).slice(greeting.length);
  // Text placeholders occupy the real line box (lh), not the smaller font em.
  // Grid/flex text slots otherwise collapse to the bone height until text arrives.
  const todos = pending.todo ? [null, null, null] : vm.todo?.rows ?? [];
  const events = pending.events ? [null, null, null] : vm.events.items;
  const todoD = (r: NsHomeTodo | null, key: number) => <div key={r?.key ?? key} className="crow cmp" {...(r ? go(nav(r.href)) : {})}><div className="nm"><span className="ckslot"><i className="ck" /></span><div style={{ minWidth: 0 }}><b>{r ? r.title : <NsBone w="12em" h="1lh" />}</b>{!r || r.tag || r.memo ? <div className="sub2">{r?.tag ? <span className={`ptag ${r.tagKind}`}>{t(r.tag)}</span> : null}<span className="mm">{r ? r.memo : <NsBone w="8em" h="1lh" />}</span></div> : null}</div></div>{r ? <MetaCell lead={todoLead(r)} label={t(r.who)} sub={t(r.due)} warn={r.overdue} /> : <div className="tc mcell"><span className="ld"><NsBone w="var(--av-m)" h="var(--av-m)" r="50%" /></span><span className="tx"><span className="l1"><NsBone w="4em" h="1lh" /></span><em><NsBone w="3em" h="1lh" /></em></span></div>}</div>;
  // Phone home uses the kit's fixed 44px row; memo stays in Task details.
  const todoM = (r: NsHomeTodo | null, key: number) => r
    ? <div key={r.key} className="mw-row t l1" {...go(nav(r.href))}><span className="ck" /><div className="m">{r.tag ? <span className={`ptag ${r.tagKind}`}>{t(r.tag)}</span> : null}<b>{r.title}</b></div><span className="r one">{r.overdue ? <><span className="due">{t(r.due)}</span><em>{t({ ja: "期限切れ", zh: "已过期", en: "Expired" })}</em></> : <span>{t(r.due)}</span>}</span></div>
    : <div key={key} className="mw-sk l1" aria-hidden="true"><span className="bone c" /><span className="bone" style={{ width: `${[70, 58, 64][key]}%` }} /><span className="bone" /></div>;
  const eventD = (e: NsHomeEvent | null, key: number) => <div key={e?.id ?? key} className={`evc${vm.events.mode === "past" ? " past" : ""}`} {...(e ? go(nav(e.href)) : {})}><div className="cov" style={e ? e.cover ? { background: `center/cover no-repeat url('${e.cover}')` } : nsCoverStyle(null, e.id) : undefined}>{e ? <><span className="dtc"><small>{t(monthText(e.month))}</small><b>{e.day}</b></span>{vm.events.mode === "past" ? <span className="endc">{t({ ja: "終了", zh: "已结束", en: "Ended" })}</span> : null}</> : <NsBone w="100%" h="100%" />}</div><div className="eb"><b>{e ? e.title : <NsBone w="80%" h="1lh" />}</b><span>{e ? t(e.when) : <NsBone w="70%" h="1lh" />}</span><div className="ef"><span>{e ? e.organizer ?? "" : <NsBone w="6em" h="1lh" />}</span>{e ? evStatus(e.mine) : null}</div></div></div>;
  const eventM = (e: NsHomeEvent | null, key: number) => <div key={e?.id ?? key} className="mw-ev" {...(e ? go(nav(e.href)) : {})}><div className="cv" style={e ? nsCoverStyle(e.cover, e.id) : undefined}>{e ? <><span className="dtc"><small>{t(monthText(e.month))}</small><b>{e.day}</b></span>{e.mine === "registered" ? <span className="st">{t({ ja: "参加予定", zh: "将参加", en: "Going" })}</span> : null}</> : <NsBone w="100%" h="100%" />}</div><div className="b"><b>{e ? e.title : <NsBone w="80%" h="1lh" />}</b><span>{e ? t(e.when) : <NsBone w="70%" h="1lh" />}</span>{e?.note ? <em>{t(e.note)}</em> : null}</div></div>;
  const desktop = (
    <>
      <div className="top"><h2>{greeting}{!pending.me && hasName ? <span data-ns-data-slot>{greetingName}</span> : null}</h2><span className="sub">{t(vm.date)}</span><span className="sp" /><span className="btn3"><I n="grid" />{" "}{t({ ja: "編集", zh: "编辑", en: "Edit" })}</span></div>
      <div className="card kpis" data-ns-card="home-kpis" style={kpiGrid}>
        {vm.kpis.map((k, i) => <Kpi pending={pending.kpis[i]} key={k.key} k={k} t={t} onOpen={KPI_HEAD[k.key][4] ? nav(KPI_HEAD[k.key][4]!) : undefined} />)}
      </div>
      {after ? <div className="card hov" data-ns-card="home-after" style={{ marginTop: 14, padding: "6px 12px" }}><div className="ad" {...go(nav(after.href))}><span className="ai"><I n="users" /></span><div className="m"><b>{t({ t: AFTER_TITLE, p: { title: after.title } })}</b><span>{t(after.sample.source === "recs" ? { t: RX.bannerN, p: { n: after.sample.n } } : after.sample.source === "same" ? { t: AFTER_SAME, p: { n: after.sample.n } } : AX.addTitle)}</span></div><span className="ib3 xs" title={t({ ja: "閉じる", zh: "关闭", en: "Close" })} role="button" tabIndex={0} onClick={stop(after.close)}><I n="x" /></span><I n="right" /></div></div> : null}
      {vm.guide ? <div className="card hov" style={{ marginTop: 14, padding: "6px 12px" }}><div className="ad" {...go(nav(vm.guide.href))}><span className="ai"><I n="flag" /></span><div className="m"><b>{t({ ja: "はじめの 2 ステップ", zh: "开始的 2 步", en: "Getting started · 2 steps" })}</b><span>{guideText}</span></div><span className="ib3 xs" title={t({ ja: "閉じる", zh: "关闭", en: "Close" })} role="button" tabIndex={0} onClick={stop(closeGuide)}><I n="x" /></span><I n="right" /></div></div> : null}
      <div className="grid">
        <div className="col">
          {pending.events || vm.events.items.length ? <div className="card hov" data-ns-card="home-events">
            <div className="ch"><b>{t(evTitle)}</b>{vm.events.mode === "past" ? <span style={{ fontSize: 12, color: "var(--ink-3)" }}>{t({ ja: "次の開催が決まると「これからのイベント」に替わります", zh: "下一场确定后，这里会换成「接下来的活动」", en: "Switches to Upcoming events once the next one is set" })}</span> : null}<span className="sp" /><Link href={vm.events.href}>{t({ t: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" }, p: { n: pending.events ? "" : vm.events.total } })}<I n="right" /></Link></div>
            <div className="evs">
              {events.map(eventD)}
            </div>
          </div> : null}
          <div className="split">
            <div className="card hov" data-ns-card="home-todo">
              {fresh ? <><div className="ch"><b>{t({ ja: "今日やること", zh: "今天要做的事", en: "To-dos today" })}</b><span className="sp" /></div>
                <div className="few"><I n="task" /><span>{t(vm.hasContacts ? { ja: "今日やることはありません", zh: "今天没有要做的事", en: "Nothing to do today" } : { ja: "名刺を登録すると、お礼や連絡の予定がここに並びます", zh: "登记名片后，致谢和联系的安排会列在这里", en: "Add cards and your thank-yous and follow-ups will show up here" })}</span><span className="sp" />{vm.hasContacts ? null : <Link className="btn3 xs p" style={{ flex: "none" }} href={ADD_SCAN_HREF}><I n="scan" />{t({ ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" })}</Link>}</div></>
                : <><div className="ch"><b>{t({ ja: "今日やること", zh: "今天要做的事", en: "To-dos today" })}</b><span className="cnt3"><NsCountSkeleton loading={pending.todo} sample="00">{vm.todo?.total}</NsCountSkeleton></span><span className="sp" /><Link href="/app/tasks?tab=todo">{t({ t: { ja: "すべて {n}", zh: "全部 {n}", en: "All {n}" }, p: { n: vm.todo?.total ?? "" } })}<I n="right" /></Link></div>
                <div className="lbody">{todos.map(todoD)}</div></>}
            </div>
            <div className="card hov" data-ns-card="home-add">
              <div className="ch"><b>{t({ ja: "人脈を増やす", zh: "扩展人脉", en: "Grow your network" })}</b><span className="sp" /></div>
              <div className="adds">
                <Link className="ad" href={ADD_SCAN_HREF}><span className="ill meishi"><i /></span><div className="m"><b>{t({ ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" })}</b><span>{t({ ja: "撮るだけで連絡先に。複数枚まとめても OK", zh: "拍一下就存为联系人，多张一起拍也行", en: "Just snap it to save a contact. Several at once is fine" })}</span></div><I n="right" /></Link>
                <div className="ad" {...go(() => actions.log())}><span className="ill memo"><i /></span><div className="m"><b>{t({ ja: "交流を記録", zh: "记录往来", en: "Log interaction" })}</b><span>{t({ ja: "会った・話したを、ひとことで残す", zh: "见过、聊过，一句话记下", en: "Note who you met or talked to in a line" })}</span></div><I n="right" /></div>
                <div className="ad" {...go(actions.invite)}><span className="ill qr"><i /></span><div className="m"><b>{t({ ja: "交換用 QR", zh: "交换用 QR", en: "Swap QR" })}</b><span>{t({ ja: "相手に読んでもらうと、名刺交換が完了", zh: "让对方扫一下，名片就交换好了", en: "Have them scan it to swap cards" })}</span></div><I n="right" /></div>
              </div>
            </div>
          </div>
        </div>
        <div className="col">
          <div className="card hov lift" data-ns-card="home-me">
            <div className="ch"><b>{t({ ja: "あなたの紹介カード", zh: "你的介绍卡", en: "Your intro card" })}</b><span className="sp" /><Link className="btn3 xs" href={vm.me.editHref}><I n="pen" />{t({ ja: "編集", zh: "编辑", en: "Edit" })}</Link></div>
            <div className="me">{pending.me ? <NsBone w="var(--av-m)" h="var(--av-m)" r="50%" /> : <Av cls="avM self" t={vm.me.initial} seed={selfSeed} />}<div className="m"><b>{pending.me ? <NsBone w="6em" h="1lh" /> : vm.me.name}</b><span>{pending.me ? <NsBone w="9em" h="1lh" /> : vm.me.orgLine}</span></div></div>
            <div className="mekv"><span>{t({ ja: "できること", zh: "我能提供", en: "I can help with" })}</span>{pending.me ? <b><NsBone w="80%" h="1lh" /></b> : vm.me.offering ? <b>{vm.me.offering}</b> : <b className="miss">{t({ ja: "まだ空いています", zh: "还没填写", en: "Not filled in yet" })}</b>}</div>
            <div className="mekv"><span>{t({ ja: "求めていること", zh: "在寻找", en: "Looking for" })}</span>{pending.me ? <b><NsBone w="80%" h="1lh" /></b> : vm.me.seeking ? <b>{vm.me.seeking}</b> : <b className="miss">{t({ ja: "まだ空いています", zh: "还没填写", en: "Not filled in yet" })}</b>}</div>
            <div className="mehint">{t({ ja: "イベントの参加者は、このカードであなたを見ます。", zh: "活动参加者会通过这张卡认识你。", en: "Event attendees see you through this card." })}</div>
          </div>
          <div className="card hov io-card" data-ns-card="home-iorbit">
            <div className="ch"><b>{t({ ja: "iOrbit に聞く", zh: "问 iOrbit", en: "Ask iOrbit" })}</b><span className="sp" /><Link href="/app/agent">{t({ ja: "会話へ", zh: "去对话", en: "Open chat" })}<I n="right" /></Link></div>
            {nudge ? <div className="nudge">
              {nudge.ctx ? <div className="ctx" {...go(nav(nudge.href))}><span className="th" style={nsCoverStyle(nudge.ctx.cover, decodeURIComponent(nudge.href.match(/^\/(?:app\/)?events\/([^/?#]+)/)?.[1] ?? nudge.key), { withIcon: false })} /><div className="m"><b>{nudge.ctx.title}</b><span>{t(nudge.ctx.sub)}</span></div><span /></div> : null}
              <h4 {...go(nav(nudge.href))}>{nudge.headline}</h4>
              {npRow}
              {nudgeFoot}
            </div> : null}
            <div className="askwrap"><AskBox placeholder={t({ ja: "ほかに聞きたいこと", zh: "还想问点别的", en: "Ask something else" })} onAsk={ask} /></div>
          </div>
        </div>
      </div>
    </>
  );

  const mobile = (
    <>
      <div className="mw-top"><h2>{t(GREET[vm.greeting])}</h2></div>
      <div className="mw-sub">{pending.me || !hasFullName ? t(vm.date) : <>{mobileNameParts[0]}<span data-ns-data-slot>{vm.fullName}</span>{mobileNameParts[1]}</>}</div>
      {vm.venue ? <div className="card mw-list mw-live"><div className="mw-row" {...go(nav(vm.venue.href))}><span className="mw-th" style={vm.venue.cover ? { backgroundImage: `url('${vm.venue.cover}')` } : undefined} /><div className="m"><b>{t(vm.venue.pre ? { ja: "会場モード · 受付 QR", zh: "会场模式 · 签到 QR", en: "Venue mode · check-in QR" } : { ja: "会場モード", zh: "会场模式", en: "Venue mode" })}</b><div className="s"><span>{t(vm.venue.sub)}</span></div></div><span className="r"><I n="right" /></span></div></div> : null}
      {after ? <div className="card mw-list mw-live" data-ns-card="home-after"><div className="mw-row" {...go(nav(after.href))}><span className="mw-th" style={nsCoverStyle(after.cover, after.eventId)} /><div className="m"><b>{t(AX.addTitle)}</b><div className="s"><span>{after.sample.source === "none" ? after.title : `${after.title} · ${t(after.sample.source === "recs" ? { t: AX.recsN, p: { n: after.sample.n } } : { t: AX.sameN, p: { n: after.sample.n } })}`}</span></div></div><span className="r"><span className="ib3 xs" title={t({ ja: "閉じる", zh: "关闭", en: "Close" })} role="button" tabIndex={0} onClick={stop(after.close)}><I n="x" /></span><I n="right" /></span></div></div> : null}
      {vm.guide ? <div className="card mw-list mw-live"><div className="mw-row" {...go(nav(vm.guide.href))}><span className="mw-ic acc"><I n="flag" /></span><div className="m"><b>{t({ ja: "はじめの 2 ステップ", zh: "开始的 2 步", en: "Getting started · 2 steps" })}</b><div className="s"><span>{guideText}</span></div></div><span className="r"><span className="ib3 xs" title={t({ ja: "閉じる", zh: "关闭", en: "Close" })} role="button" tabIndex={0} onClick={stop(closeGuide)}><I n="x" /></span><I n="right" /></span></div></div> : null}
      <div className="mw-mini q2">
        {vm.kpis.map((k, i) => (
          <div key={k.key} {...(KPI_HEAD[k.key][4] ? go(nav(KPI_HEAD[k.key][4]!)) : {})}><span className="l">{t(KPI_HEAD[k.key][2])}</span><b style={pending.kpis[i] ? { height: "1lh" } : undefined}>{pending.kpis[i] ? <NsBone w="2em" h="1lh" /> : k.value}<small>{t(KPI_HEAD[k.key][3])}</small></b>
            <div className="mw-bars">{pending.kpis[i] ? <NsBone w="100%" h="100%" /> : k.bars.map((v, i, arr) => <i key={i} className={i === arr.length - 1 ? "on" : ""} style={{ height: `${Math.max(v, 4)}%` }} />)}</div>
            <span className="s">{pending.kpis[i] ? <NsBone w="70%" h="1lh" /> : k.mobileSub.kind === "up" ? <><span className="pill up sm"><em className="ar">↑</em> {k.mobileSub.n}</span>{k.mobileSub.tail ? t(k.mobileSub.tail) : null}</> : t(k.mobileSub.text)}</span></div>
        ))}
      </div>
      {fresh ? <div className="card mw-list" data-ns-home-key="today"><div className="ch"><b>{t({ ja: "今日やること", zh: "今天要做的事", en: "To-dos today" })}</b><span className="sp" /></div><div className="mw-empty inl"><span>{t(vm.hasContacts ? { ja: "今日やることはありません", zh: "今天没有要做的事", en: "Nothing to do today" } : { ja: "名刺を登録すると、お礼や連絡の予定がここに並びます", zh: "登记名片后，致谢和联系的安排会列在这里", en: "Add cards and your thank-yous and follow-ups will show up here" })}</span>{vm.hasContacts ? null : <Link className="btn3 xs p" href={ADD_SCAN_HREF}><I n="scan" />{t({ ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" })}</Link>}</div></div>
        : <div className="card mw-list" data-ns-home-key="today"><div className="ch"><b>{t({ ja: "今日やること", zh: "今天要做的事", en: "To-dos today" })}</b><span className="cnt3"><NsCountSkeleton loading={pending.todo} sample="00">{vm.todo?.total}</NsCountSkeleton></span><span className="sp" /><Link href="/app/tasks?tab=todo">{t({ ja: "すべて", zh: "全部", en: "All" })}<I n="right" /></Link></div>
          {(pending.todo ? todos : vm.mobileTodo).map(todoM)}</div>}
      {pending.events || vm.mobileEvents.items.length ? <>
        <div className="mw-sec" data-ns-home-key="pastEvents"><b>{t(vm.mobileEvents.mode === "past" ? { ja: "過去のイベント", zh: "以往活动", en: "Past events" } : { ja: "これからのイベント", zh: "接下来的活动", en: "Upcoming events" })}</b><span>{t({ t: { ja: "{n}件", zh: "{n} 个", en: "{n}" }, p: { n: pending.events ? "" : vm.mobileEvents.total } })}</span><span className="sp" /><Link href={vm.mobileEvents.href}>{t({ ja: "すべて", zh: "全部", en: "All" })}<I n="right" /></Link></div>
        <div className="mw-hs" data-ns-home-key="pastEvents">{(pending.events ? events : vm.mobileEvents.items).map(eventM)}</div>
      </> : null}
      {nudge ? <div className="card mw-nudge" data-ns-home-key="askOrbit">
        {nudge.ctx ? <div className="ctx" {...go(nav(nudge.href))}><span className="th" style={nudge.ctx.cover ? { backgroundImage: `url('${nudge.ctx.cover}')` } : undefined} /><div className="m"><b>{nudge.ctx.title}</b><span>{t(nudge.ctx.sub)}</span></div><span className="src"><I n="sparkle" />iOrbit</span></div> : null}
        <h4 {...go(nav(nudge.href))}>{nudge.headline}</h4>
        {npRow}
        {nudgeFoot}
      </div> : null}
      <div className="mw-sec x" data-ns-home-key="intro"><b>{t({ ja: "あなたの紹介カード", zh: "你的介绍卡", en: "Your intro card" })}</b><span className="sp" /><span className="pg"><i style={{ "--p": `${vm.me.score}%` } as CSSProperties}><u /></i>{pending.me ? <NsBone w={32} h={12} /> : `${vm.me.score}%`}</span><Link className="btn3 xs" href={vm.me.editHref}><I n="pen" />{t({ ja: "編集", zh: "编辑", en: "Edit" })}</Link></div>
      <div className="mw-paper" data-ns-home-key="intro" {...go(nav(vm.me.editHref))}><div className="pc">
        <div className="co"><i />{pending.me ? <NsBone w="8em" h="1lh" /> : vm.me.company}</div>
        <div className="nm"><small>{pending.me ? <NsBone w="5em" h="1lh" /> : vm.me.role}</small><b>{pending.me ? <NsBone w="6em" h="1lh" /> : vm.me.name}</b><span>{pending.me ? <NsBone w="12em" h="1lh" /> : vm.me.offering ?? ""}</span></div>
        <div className="ct">{vm.me.contacts.map((c) => <span key={c.text}><I n={c.icon} />{c.text}</span>)}</div></div></div>
      {missingText ? <div className="mw-papernote" data-ns-home-key="intro"><span>{missingText}</span><span className="sp" /><Link className="btn3 xs" href={vm.me.missingHref}><I n="plus" />{t({ ja: "追加", zh: "添加", en: "Add" })}</Link></div> : null}
      <div className="mw-sec" data-ns-home-key="growNetwork"><b>{t({ ja: "人脈を増やす", zh: "扩展人脉", en: "Grow your network" })}</b><span className="sp" /></div>
      <div className="mw-add raised c" data-ns-home-key="growNetwork">
        <div {...go(nav(ADD_SCAN_HREF))}><span className="ill meishi"><i /></span><b>{t({ ja: "名刺スキャン", zh: "扫描名片", en: "Scan cards" })}</b><span>{t({ ja: "撮るだけ", zh: "拍一下就好", en: "Just snap" })}</span></div>
        <div {...go(() => actions.log())}><span className="ill memo"><i /></span><b>{t({ ja: "交流を記録", zh: "记录往来", en: "Log interaction" })}</b><span>{t({ ja: "ひとことで", zh: "一句话", en: "In a sentence" })}</span></div>
        <div {...go(actions.invite)}><span className="ill qr"><i /></span><b>{t({ ja: "交換用 QR", zh: "交换用 QR", en: "Swap QR" })}</b><span>{t({ ja: "読んでもらう", zh: "让对方扫码", en: "Let them scan" })}</span></div>
      </div>
    </>
  );

  return <NsHomeWorkspace main={desktop} mobile={mobile} visualFixture={design} />;
}

function Kpi({ k, t, onOpen, pending = false }: { k: NsHomeKpi; t: T; onOpen?: () => void; pending?: boolean }) {
  const [icon, label, , unit] = KPI_HEAD[k.key];
  return (
    <div className="kpi" {...(onOpen ? go(onOpen) : {})}><div className="l"><I n={icon} />{t(label)}</div><div className="v"><b>{pending ? <NsBone w="2em" h="1lh" /> : k.value}</b><span>{t(unit)}</span></div>
      <div className="spark">{pending ? <NsBone w="100%" h="100%" /> : k.spark.map((v, i) => <i key={i} className={v > 0 ? "h" : ""} style={{ height: `${v}%` }} />)}</div>
      {pending ? <div className="dl"><span className="pill flat"><NsBone w="5em" h="1lh" /></span></div> : k.pill.kind === "up" ? <div className="dl"><span className="pill up"><em className="ar">↑</em> {k.pill.n}</span>{k.pill.tail ? t(k.pill.tail) : null}</div> : <div className="dl"><span className="pill flat">{t(k.pill.text)}</span></div>}
      <div className="note">{pending ? <NsBone w="75%" h="1lh" /> : t(k.note)}</div></div>
  );
}

/** 路由读取中直接使用真实首页布局；所有数据槽尚未回答。 */
export function NsHomeLoading() {
  const { language } = useOrbitLanguage();
  const now = new Date();
  const vm = { ...emptyNsHomeFrame(now), date: headDate(now, language) };
  return <NsNetworkActions><NsHomeView vm={vm} closeGuide={() => undefined} /></NsNetworkActions>;
}
