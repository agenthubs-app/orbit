"use client";

// 人脈一级页 · 新风格（NSW1 试点）。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/network-new-style-proposal.html 的 build()
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/network-mobile.html 的 net()
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { NsShell } from "../NsShell";
import { I, useNsT, type NsDict } from "../ns-ui";
import DICT from "../kit/i18n/network-new-style-proposal.json";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ADD_SCAN_HREF } from "../../orbit-2026/add/AddContactDoors";
import { NsNetworkActions, useNsNetworkActions } from "./NsNetworkActions";
import { NsContactLogModal } from "./NsContactLogModal";
import { NsFilterPopover, NsFilterSheet, NsSourceMenu, useChipLabel } from "./NsNetworkFilters";
import { NS_EMPTY_FILTERS, nsFilterCount, useNsNetworkLive, type NsNetworkFilters, type NsNetworkTab } from "./network-live";
import type { ContactCardSummaryDTO } from "../../../../../shared/contract/contact-card-page";
import type { NsNetworkPerson, NsNetworkVM } from "./network-vm";

/** 设计稿三语词典里没有的词（手机稿 / 带人数的句子）。键 = 日文原文（{n} 为数字）。 */
const EXTRA: NsDict = {
  いまの人脈: { zh: "现在的人脉", en: "Your network" },
  全員: { zh: "全部", en: "Everyone" },
  毎月の追加: { zh: "每月新增", en: "Added per month" },
  今月: { zh: "本月", en: "this month" },
  情報の濃さ: { zh: "信息完整度", en: "Profile depth" },
  プランとのギャップ: { zh: "与计划的差距", en: "Gap vs. plan" },
  "人 今月 · 先月": { zh: "人 本月 · 上月", en: "this month · last month" },
  "まだ {n} 人です。名刺をスキャンすると、ここに増えていきます。": { zh: "目前 {n} 人。扫描名片后会在这里增加。", en: "{n} people so far. Scan cards to grow this list." },
  "10 人で解放 · あと {n} 人": { zh: "10 人解锁 · 还差 {n} 人", en: "Unlocks at 10 · {n} to go" },
  "あと {n} 人で人脈分析が始まります": { zh: "再加 {n} 人就开始人脉分析", en: "{n} more people to start network analysis" },
  " ほか {n} 人": { zh: " 等 {n} 人", en: " and {n} more" },
  "12月": { zh: "12月", en: "Dec" },
  名刺スキャン: { zh: "扫名片", en: "Scan card" },
  表示: { zh: "每页", en: "Show" },
  "{n} 件": { zh: "{n} 条", en: "{n}" },
  関係: { zh: "关系", en: "Relationship" },
  "出どころ：": { zh: "来源：", en: "Source: " },
  コア: { zh: "核心", en: "Core" },
  やりとりあり: { zh: "有往来", en: "In touch" },
  新しい: { zh: "新认识", en: "New" },
  休眠中: { zh: "休眠中", en: "Dormant" },
  やりとり: { zh: "有往来", en: "In touch" },
  "11月": { zh: "11月", en: "Nov" },
};

type Tab = NsNetworkTab;
const dots = (n: number) => <>{"●".repeat(n)}<em>{"●".repeat(3 - n)}</em></>;

/** kit NS.meta(NS.icon(name), label, sub, tone)：列表行右侧「最終接点」格。 */
function MetaCell({ icon, label, sub, warn }: { icon: string; label: string; sub: string; warn: boolean }) {
  const tone = warn ? "warn" : "";
  return <div className="tc mcell"><span className="ld"><span className="lic"><I n={icon} /></span></span><span className="tx"><span className={`l1 ${tone}`}>{label}</span><em className={tone}>{sub}</em></span></div>;
}

/**
 * 设计稿的搜索框是一段文字（.lsrch 宽度随文字）。产品要能输入：文字照样画出来（空 = 提示语，有值 = 输入的字），
 * 一个透明的 input 盖在整个框上接收输入（只露光标），这样宽度、字形与设计稿一致。
 */
function SearchBox({ value, onChange, placeholder, children }: { value: string; onChange: (v: string) => void; placeholder: string; children?: ReactNode }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  // 光标起点 = 文字起点（图标宽 + 间距 + 内边距随画框不同，量出来）。
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <span className="lsrch ns-srch" ref={box}>
      <I n="search" />
      <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      {children}
      <input className="ns-srch-in" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

/** 演示数据（门禁）传 fixture；否则读现有接口（network-live.ts）。 */
export function NsNetworkScreen({ fixture, nowIso }: { fixture?: NsNetworkVM; nowIso: string }) {
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<NsNetworkFilters>(NS_EMPTY_FILTERS);
  const live = useNsNetworkLive(tab, query, filters, nowIso, !fixture);
  const vm = fixture ?? live.vm;
  // 读取中：外壳照常，主区先空（骨架屏属 NSW4 全局状态稿，接入前不画近似骨架）。
  if (!vm) return <NsShell active="users" main={null} mobile={null} />;
  return (
    <NsNetworkActions>
      <NsNetworkView vm={vm} tab={tab} setTab={setTab} query={query} setQuery={setQuery} filterLocally={Boolean(fixture)} goPage={live.goPage} loadMore={live.loadMore}
        filters={filters} setFilters={setFilters} summary={live.summary} reload={live.reload} />
    </NsNetworkActions>
  );
}

/** 设计稿 SK：手机名单滑到底时的骨架行（network-mobile.html）。第一行进入视口 → 读下一批。 */
function MoreSkeleton({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) onVisible(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);
  const sk = <><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></>;
  return <><div className="mw-sk" ref={ref}>{sk}</div><div className="mw-sk">{sk}</div></>;
}

/** 设计稿 pager：「1–20 / 286 人 · 表示 20 件 · ‹ 1 2 3 … 15 ›」。页码：当前页前后各一页 + 首尾，中间省略。 */
function pageNumbers(page: number, pages: number): (number | "gap")[] {
  const keep = new Set([1, pages, page - 1, page, page + 1, ...(page <= 2 ? [2, 3] : [])].filter((n) => n >= 1 && n <= pages));
  const out: (number | "gap")[] = [];
  [...keep].sort((a, b) => a - b).forEach((n, k, arr) => { if (k && n - arr[k - 1]! > 1) out.push("gap"); out.push(n); });
  return out;
}

function NsNetworkView({ vm, tab, setTab, query, setQuery, filterLocally, goPage, loadMore, filters, setFilters, summary, reload }: { vm: NsNetworkVM; tab: Tab; setTab: (t: Tab) => void; query: string; setQuery: (q: string) => void; filterLocally: boolean; goPage: (page: number) => void; loadMore: () => void; filters: NsNetworkFilters; setFilters: (f: NsNetworkFilters) => void; summary: ContactCardSummaryDTO | null; reload: () => void }) {
  const [logOpen, setLogOpen] = useState(false);
  const router = useRouter();
  const actions = useNsNetworkActions();
  const [filterOpen, setFilterOpen] = useState<"desktop" | "mobile" | "source" | null>(null);
  const fbtn = useRef<HTMLSpanElement>(null);
  const sbtn = useRef<HTMLSpanElement>(null);
  const chipLabel = useChipLabel();
  const chip = filters.chips[0] ?? null;
  const nf = nsFilterCount(filters);
  // 名单点一行 = 进人物ページ（SPEC §四：只有一种人物详情；返回时列表状态由浏览器历史保留）。
  const openPerson = (id: string) => router.push(`/app/contacts/${encodeURIComponent(id)}`);
  const stop = (fn: () => void) => (e: React.MouseEvent) => { e.stopPropagation(); fn(); };
  const panel = { applied: filters, onApply: setFilters, summary, total: vm.total, query, tab, live: !filterLocally, onClose: () => setFilterOpen(null) };
  const t0 = useNsT(DICT as NsDict, EXTRA);
  const t = (ja: string, n?: number) => (n === undefined ? t0(ja) : t0(ja).replace("{n}", String(n)));
  const [structure, setStructure] = useState<"industry" | "seniority" | "met">("industry");
  const match = (person: NsNetworkPerson) => {
    if (!filterLocally) return true;
    if (tab === "goal" && person.tagKind !== "goal") return false;
    if (tab === "follow" && person.tagKind !== "todo") return false;
    const q = query.trim();
    return !q || `${person.name} ${person.org} ${person.memo}`.includes(q);
  };
  const people = useMemo(() => vm.people.filter(match), [vm.people, tab, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const mobilePeople = useMemo(() => vm.mobilePeople.filter(match), [vm.mobilePeople, tab, query]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = vm.analysis;
  const st = a.strength;
  const ins = a.insight;
  // tsconfig.build 不开 strictNullChecks，布尔判别不收窄：解锁后的那支单独取出。
  const open = ins && !ins.locked ? (ins as Extract<NonNullable<typeof ins>, { locked: false }>) : null;
  const strengthTotal = st ? Math.max(1, st.strong + st.some + st.nameOnly) : 1;
  const bars = (structure === "seniority" ? a.structure.seniority : structure === "met" ? a.structure.met : a.structure.industry) ?? [];
  const barMax = Math.max(1, ...bars.map(([, n]) => n));
  const many = vm.many;
  const addedNames = vm.addedPeople.slice(0, 2).map((x) => x.name).join("、") + (vm.addedOthers ? t(" ほか {n} 人", vm.addedOthers) : "");

  const desktop = (
    <>
      <div className="phd">
        <div className="r1"><h2>{t("人脈")}</h2><span className="sp" /></div>
        <div className="r2"><div className="hm"><b className="num">{vm.total}</b><span className="u">{t("人")}</span><span className="pill up"><em className="ar">↑</em> {vm.addedThisMonth} {t("今月")}</span></div>
          {vm.addedPeople.length ? <div className="ctx"><span className="lb">{t("今月追加")}</span><span className="avs2">{vm.addedPeople.slice(0, 3).map((x) => <span key={x.name} className={`avM ${x.tone}`}>{x.initial}</span>)}</span><span>{addedNames}</span></div> : null}</div>
      </div>
      <div className="ptabs"><span className="seg3">
        {([["all", "すべて", vm.tabs.all], ["goal", "目標に関係", vm.tabs.goal], ["follow", "要フォロー", vm.tabs.follow]] as const).map(([key, label, n]) => (
          <span key={key} className={tab === key ? "on" : ""} role="tab" aria-selected={tab === key} tabIndex={0} onClick={() => setTab(key)}>{t(label)} <i>{n}</i></span>
        ))}
      </span><span className="sp" /><div className="tb"><SearchBox value={query} onChange={setQuery} placeholder={t("名前・会社・メモで検索")}><kbd>/</kbd></SearchBox><span className="sp" /><span className="srcs"><span ref={sbtn} className={filterOpen === "source" ? "anc" : undefined} role="button" tabIndex={0} aria-haspopup="menu" aria-expanded={filterOpen === "source"} onClick={() => setFilterOpen(filterOpen === "source" ? null : "source")}><I n="card" />{chip ? `${t("出どころ：")}${chipLabel(chip)}` : t("出どころ：すべて")}<I n="down" /></span></span><span ref={fbtn} className={`fbtn${nf ? " on" : ""}${filterOpen === "desktop" ? " anc" : ""}`} role="button" tabIndex={0} aria-expanded={filterOpen === "desktop"} onClick={() => setFilterOpen(filterOpen === "desktop" ? null : "desktop")}><I n="sliders" />{t("絞り込み")}{nf ? <> <i>{nf}</i></> : null}</span></div></div>
      <div className="grid">
        <div className="col">
          <div className="card listcard">
            <div className="thead"><span>{t("人")}</span><span>{t("つながりのポイント")}</span><span>{t("最終接点")}</span><span /></div>
            <div className={`lbody ${many ? "scroll" : ""}`}>{people.map((x) => (
              <div key={x.id} className="crow" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => openPerson(x.id)}><div className="nm"><span className={`avM ${x.tone}`}>{x.initial}</span><div style={{ minWidth: 0 }}><b>{x.name}<span className="dots sm" title={t("情報の濃さ")}>{dots(x.density)}</span></b><span>{x.org}</span></div></div><div className="pt">{x.tag ? <span className={`ptag ${x.tagKind}`}>{t(x.tag)}</span> : null}<span className="mm">{x.memo}</span></div><MetaCell icon={x.touchIcon} label={x.touchHow} sub={x.touchWhen} warn={x.touchWarn} /><span className="act"><span className="btn3" role="button" tabIndex={0} onClick={stop(() => actions.reach(x.id, x.name))}>{t("連絡")}</span></span></div>
            ))}
            </div>{many ? <div className="pager"><span className="pcnt"><b className="num">{vm.paging.from}–{vm.paging.to}</b> / {vm.paging.matched} {t("人")}</span><span className="ppg">{t("表示")} <span className="sel">{t("{n} 件", 20)} <I n="down" /></span></span><span className="sp" /><span className="pg"><span className="nav" role="button" tabIndex={0} aria-label="‹" onClick={() => vm.paging.page > 1 && goPage(vm.paging.page - 1)}><I n="left" /></span>{pageNumbers(vm.paging.page, vm.paging.pages).map((n, k) => n === "gap" ? <span key={`g${k}`} className="gap">…</span> : <span key={n} className={n === vm.paging.page ? "on" : ""} role="button" tabIndex={0} onClick={() => goPage(n)}>{n}</span>)}<span className="nav" role="button" tabIndex={0} aria-label="›" onClick={() => vm.paging.page < vm.paging.pages && goPage(vm.paging.page + 1)}><I n="right" /></span></span></div> : <div className="fewfoot"><I n="scan" /><span>{t("まだ {n} 人です。名刺をスキャンすると、ここに増えていきます。", vm.total)}</span><span className="sp" /><Link className="btn3 p" href={ADD_SCAN_HREF}>{t("名刺をスキャン")}</Link></div>}
          </div>
          <div className="card anl opp">
            <div className="ch"><b>{t("いま連絡すると良い人")}</b><span className="sp" /><a role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => setTab("follow")}>{t("すべて見る")}<I n="right" /></a></div>
            <div className="opg">{vm.opportunities.map((x) => (
              <div key={x.id ?? x.name} className="oc" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => x.id && openPerson(x.id)}><span className={`avM ${x.tone}`}>{x.initial}</span><div className="m"><div className="r"><b>{x.name}</b><span className={`ptag ${x.tagKind}`}>{t(x.tag)}</span></div><small>{x.reason}</small></div><span className="go" role="button" tabIndex={0} aria-label={t("連絡")} onClick={stop(() => x.id && actions.reach(x.id, x.name))}><I n="send" /></span></div>
            ))}</div>
          </div>
          <div className="card addrow">
            <Link className="ad" href={ADD_SCAN_HREF}><span className="ai"><I n="scan" /></span><div className="m"><b>{t("名刺をスキャン")}</b><span>{t("撮るだけで連絡先に")}</span></div></Link>
            <div className="ad" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => setLogOpen(true)}><span className="ai"><I n="pen" /></span><div className="m"><b>{t("交流を記録")}</b><span>{t("会った・話したをひとことで")}</span></div></div>
            <div className="ad" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={actions.invite}><span className="ai"><I n="link" /></span><div className="m"><b>{t("交換用 QR")}</b><span>{t("読んでもらうと交換完了")}</span></div></div>
            <div className="ad" role="button" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => !vm.inviteCode && actions.invite()}><span className="ai"><I n="user" /></span><div className="m"><b>{t("招待コード")}</b>{vm.inviteCode ? <span className="num">{vm.inviteCode}</span> : null}</div>{vm.inviteCode ? <span className="btn3 xs" role="button" tabIndex={0} onClick={() => void navigator.clipboard?.writeText(vm.inviteCode ?? "")}>{t("コピー")}</span> : null}</div>
          </div>
        </div>
        <div className="col">
          <div className="card hov anl">
            <div className="ch"><b>{t("人脈分析")}</b><span className="sp" /><Link href="/app/contacts/dashboard">{t("すべて見る")}<I n="right" /></Link></div>
            <div className="sec"><div className="kh"><span className="k">{t("構造")}</span><span className="mt">{([["industry", "業界"], ["seniority", "役職層"], ["met", "出会った場所"]] as const).map(([key, label]) => <span key={key} className={structure === key ? "on" : ""} role="tab" aria-selected={structure === key} tabIndex={0} onClick={() => setStructure(key)}>{t(label)}</span>)}</span></div>
              {bars.map(([label, n], k) => <div key={label} className="hb"><span>{t(label)}</span><i><b style={{ width: `${many ? n / barMax * 100 : n * 45}%`, ...(k ? {} : { background: "var(--acc)" }) }} /></i><em>{n}</em></div>)}
            </div>
            {st || a.talked ? <div className="sec two">
              {st ? <div><span className="k">{t("関係の濃さ")}</span>
                <div className="donut" style={{ "--a": Math.round(st.strong / strengthTotal * 100), "--b": Math.round(st.some / strengthTotal * 100) } as React.CSSProperties}><span><b className="num">{st.strong}</b><small>{t("よく知る")}</small></span></div>
                <div className="lg3"><span style={{ "--c": "var(--acc)" } as React.CSSProperties}>{t("よく知る")} <b>{st.strong}</b></span><span style={{ "--c": "var(--acc-2)" } as React.CSSProperties}>{t("少し")} <b>{st.some}</b></span><span style={{ "--c": "var(--bar)" } as React.CSSProperties}>{t("名前だけ")} <b>{st.nameOnly}</b></span></div>
              </div> : null}
              {a.talked ? <div><span className="k">{t("話した人 · 月ごと")}</span>
                <div className="mcol">{a.talked.monthly.map((v, k, arr) => <i key={k} style={{ height: `${Math.max(6, v / Math.max(1, ...arr) * 100)}%` }} className={k === arr.length - 1 ? "on" : ""} />)}</div>
                <div className="mx"><span>{t("6月")}</span><span>{t("11月")}</span></div>
                <div className="ms"><b className="num">{a.talked.thisMonth}</b> {t("人 今月 · 先月")} {a.talked.lastMonth}</div>
              </div> : null}
            </div> : null}
            {a.gap ? <div className="sec"><span className="k">{t(a.gap.title)}</span>
              {a.gap.rows.map(([label, have, need]) => <div key={label} className="gp"><span>{t(label)}</span><i><b style={{ width: `${Math.min(100, have / Math.max(1, need) * 100)}%` }} className={have >= need ? "ok" : ""} /></i><em>{have} / {need}</em></div>)}
              {a.gap.reading ? <p className="rd">{t(a.gap.reading)}</p> : null}
            </div> : null}
            {ins === null ? null : ins.locked ? <div className="sec lockd"><span className="k">{t("インサイト")}</span>
              <div className="blur"><p>投資家が多く、事業会社のつながりが少なめです。次は製造業の…</p><p>イベントで会った人の 6 割と、まだ…</p></div>
              <span className="lk btn3"><I n="lock" />{t("10 人で解放 · あと {n} 人", ins.left)}</span>
            </div> : <div className="sec"><span className="k">{t("インサイト")}</span><p className="ins">{open?.text}</p><ul className="rs">{open?.evidence.map((e) => <li key={e.text}><I n={e.icon} />{e.text}</li>)}</ul></div>}
          </div>
        </div>
      </div>
    </>
  );

  const mobile = (
    <>
      <div className="mw-top"><h2>{t("人脈")}</h2></div>
      <div className="card mw-hero">
        <span className="l"><I n="users" />{t(many ? "全員" : "いまの人脈")}</span>
        <div className="v"><b>{vm.total}<small>{t("人")}</small></b><span className="d"><span className="pill up sm"><em className="ar">↑</em> {vm.addedThisMonth}</span>{t("今月")}</span></div>
        <div className="mw-bars">{vm.monthlyAddedBars.map((v, k, arr) => <i key={k} className={k === arr.length - 1 ? "on" : ""} style={{ height: `${Math.max(v, 4)}%` }} />)}</div>
        <div className="mw-axis"><span>{t("12月")}</span><span>{t("毎月の追加")}</span><span>{t("11月")}</span></div>
        {many && vm.tiers ? (() => {
          // network-mobile 画板 2：关系强度分段条 + 4 档人数（コア / やりとり / 新しい / 休眠中）。
          const tiers = vm.tiers;
          const sum = Math.max(1, tiers.core + tiers.active + tiers.new + tiers.dormant);
          const rows = [["var(--acc)", "コア", tiers.core], ["color-mix(in oklab,var(--acc) 62%,var(--card))", "やりとり", tiers.active], ["var(--acc-2)", "新しい", tiers.new], ["var(--ink-4)", "休眠中", tiers.dormant]] as const;
          return <div style={{ gridColumn: "1/-1", marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}><div className="mw-stk">{rows.map(([c, l, n]) => <i key={l} style={{ "--c": c, width: `${Math.round(n / sum * 100)}%` } as React.CSSProperties} />)}</div>
            <div className="mw-leg">{rows.map(([c, l, n]) => <div key={l}><span style={{ "--c": c } as React.CSSProperties}>{t(l)}</span><b>{n}</b></div>)}</div></div>;
        })() : null}
      </div>
      <div className="mw-add raised c q4">{([["meishi", "名刺スキャン", () => router.push(ADD_SCAN_HREF)], ["memo", "交流を記録", null], ["qr", "交換用 QR", actions.invite], ["stack", "招待コード", actions.invite]] as const).map(([k, label, go]) => <div key={k} role={go ? "button" : undefined} tabIndex={go ? 0 : undefined} style={go ? { cursor: "pointer" } : undefined} onClick={go ?? undefined}><span className={`ill s ${k}`}><i /></span><b>{t(label)}</b></div>)}</div>
      {many || !ins?.locked ? null : <div className="card" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px" }}><span className="mw-ring" style={{ "--p": Math.round(vm.total / (vm.total + ins.left) * 100) } as React.CSSProperties}>{vm.total}</span><span style={{ fontSize: 12, color: "var(--ink-2)", flex: 1 }}>{t("あと {n} 人で人脈分析が始まります", ins.left)}</span></div>}
      <div className="mw-tool"><SearchBox value={query} onChange={setQuery} placeholder={t("名前・会社・メモで検索")} /><span className={`ib3${filterOpen === "mobile" ? " anc" : ""}`} role="button" tabIndex={0} aria-label={t("絞り込み")} onClick={() => setFilterOpen("mobile")}><I n="sliders" />{nf ? <span className="n">{nf}</span> : null}</span></div>
      <div className="card mw-list" style={{ paddingTop: 6, paddingBottom: 10 }}>
        {mobilePeople.map((x) => (
          <div key={x.id} className="mw-row" role="link" tabIndex={0} style={{ cursor: "pointer" }} onClick={() => openPerson(x.id)}><span className="avM m">{x.initial}</span><div className="m"><b>{x.name} <span style={{ fontSize: 12, fontWeight: 400, color: "var(--ink-2)" }}>{x.org}</span></b><div className="s">{x.tag ? <span className={`ptag ${x.tagKind}`}>{t(x.tag)}</span> : null}<span>{x.memo}</span></div></div><span className="r"><b>{x.touchWhen}</b><span>{x.touchHow}</span></span></div>
        ))}
        {vm.paging.mobileHasMore ? <MoreSkeleton onVisible={loadMore} /> : null}
      </div>
    </>
  );

  return <NsShell active="users" main={<>{desktop}<NsFilterPopover {...panel} open={filterOpen === "desktop"} anchor={fbtn} tr={t} /><NsContactLogModal open={logOpen} onClose={() => setLogOpen(false)} onSaved={() => { setLogOpen(false); reload(); }} /><NsSourceMenu open={filterOpen === "source"} onClose={() => setFilterOpen(null)} anchor={sbtn} summary={summary} value={chip} onChange={(c) => setFilters({ ...filters, chips: c ? [c] : [] })} allLabel={t("すべて")} /></>} mainStyle={{ "--rcol": "400px" } as React.CSSProperties} mobile={mobile}
    mobileOverlay={<NsFilterSheet {...panel} open={filterOpen === "mobile"} tr={t} tabs={vm.tabs} onTab={setTab} />} />;
}
