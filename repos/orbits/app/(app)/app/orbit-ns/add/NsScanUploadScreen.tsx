"use client";

// 名刺をスキャン（/app/contacts/new/scan）· 新风格 NSW4-C。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html D1「名刺をスキャン · 选照片」/ D2「名刺をまとめて追加 · 24 枚 / 15 人（表裏ペア）」
//   手机 network-detail-mobile.html 同名画板（流程页：不画顶部壳层与胶囊；D2 底部操作条）。
// 逻辑与旧页 ScanUploadScreen 相同：照片先暂存（upload-model：表＋裏配对 / 裏を外す），「読み取りを開始」= onStart（start-scan-batch：
// 建 v2 批次、照片进 IndexedDB、登记进行中批次）→ 进入 /app/contacts/new/scan/<批次>。打开本页不触发 OCR。
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type DragEvent } from "react";

import { appendWebGuideReturnTo, type WebGuideReturnTo } from "../../../../../features/guide/return-to";
import type { ScanStartResult } from "../../orbit-2026/add/ScanUploadScreen";
import { SCAN_ACCEPT, addPhotos, canPairWithPrevious, isScanImage, pairWithPrevious, photoCount, unpairBack, type StagedCard, type StagedPhoto } from "../../orbit-2026/add/upload-model";
import { addScanCopy } from "../../orbit-2026/copy/add";
import { useOrbitLanguage } from "../../orbit-language-context";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { go, off, NsToast, useMobile } from "../overlays/ns-overlay";
import { AD } from "./add-copy";
import { Back, BackM, FanM, H, Mc, OtherWays, OtherWaysM, Ph, Tips, TipsM, TopM } from "./add-parts";

/** 门禁 / 预览：设计稿的照片状态（没有真实照片；格子画示意）。 */
export interface NsScanFixture {
  /** 'P' = 表＋裏，'S' = 表のみ（设计稿 TRAY）。空 = D1 选照片。 */
  tray: string;
  activeBatch?: { photos: number; done: number } | null;
}

type Cell = { id: string; pair: boolean; front: string | null; back: string | null; canPair: boolean };

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `photo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function NsScanUploadScreen({ available, maxPhotos, maxBytes, onStart, activeBatchId = null, returnTo = null, fixture }: {
  available: boolean;
  maxPhotos: number;
  maxBytes: number;
  onStart: (cards: readonly StagedCard[]) => Promise<ScanStartResult>;
  activeBatchId?: string | null;
  returnTo?: WebGuideReturnTo | null;
  fixture?: NsScanFixture;
}) {
  const t = useNsText();
  const { preserveHref } = useOrbitLanguage();
  const router = useRouter();
  const mobile = useMobile();
  const nav = (href: string) => router.push(preserveHref(href.startsWith("/app/contacts/new/scan") ? appendWebGuideReturnTo(href, returnTo) : href));
  const [cards, setCards] = useState<StagedCard[]>([]);
  const [dragging, setDragging] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<NsMsg | string>("");
  const [toast, setToast] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "pair" | "front">("all");
  const [allM, setAllM] = useState(false);
  const input = useRef<HTMLInputElement | null>(null);
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  useEffect(() => () => cardsRef.current.forEach((c) => { URL.revokeObjectURL(c.front.url); if (c.back) URL.revokeObjectURL(c.back.url); }), []);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 5000); return () => window.clearTimeout(id); }, [toast]);

  const add = (list: FileList | File[] | null) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    setError("");
    const images = files.filter(isScanImage);
    if (images.length < files.length) setError(addScanCopy.unsupported);
    const big = images.find((f) => f.size > maxBytes);
    if (big) { setError({ t: addScanCopy.tooLarge, p: { name: big.name } }); return; }
    if (!images.length) return;
    const photos: StagedPhoto[] = images.map((file) => ({ id: newId(), file, url: URL.createObjectURL(file) }));
    const r = addPhotos(cardsRef.current, photos, maxPhotos);
    photos.slice(photos.length - r.dropped).forEach((p) => URL.revokeObjectURL(p.url));
    if (r.dropped) setError({ t: addScanCopy.tooMany, p: { max: maxPhotos } });
    setCards(r.cards);
  };
  const clear = () => { cardsRef.current.forEach((c) => { URL.revokeObjectURL(c.front.url); if (c.back) URL.revokeObjectURL(c.back.url); }); setCards([]); setError(""); };
  const start = async () => {
    if (!cardsRef.current.length || starting) return;
    setStarting(true); setError("");
    const r = await onStart(cardsRef.current).catch((): ScanStartResult => ({ ok: false }));
    setStarting(false);
    if (r.ok === true) {
      if (r.notice) setToast(r.notice);
      nav(appendWebGuideReturnTo(`/app/contacts/new/scan/${encodeURIComponent(r.batchId)}`, returnTo));
      return;
    }
    setError(r.message || addScanCopy.startFailed);
  };
  const choose = () => input.current?.click();
  const dropProps = fixture ? {} : {
    onDragOver: (e: DragEvent<HTMLElement>) => { e.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (e: DragEvent<HTMLElement>) => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files); },
  };

  // 示例数据：设计稿 TRAY（无照片）；真实：暂存的照片。
  const cells: Cell[] = fixture
    ? fixture.tray.split("").map((k, i) => ({ id: String(i), pair: k === "P", front: null, back: null, canPair: k !== "P" }))
    : cards.map((c) => ({ id: c.id, pair: Boolean(c.back), front: c.front.url, back: c.back?.url ?? null, canPair: canPairWithPrevious(cards, c.id) }));
  const photos = fixture ? cells.reduce((n, c) => n + (c.pair ? 2 : 1), 0) : photoCount(cards);
  const pairs = cells.filter((c) => c.pair).length;
  const fronts = cells.length - pairs;
  const shown = cells.filter((c) => (filter === "all" ? true : filter === "pair" ? c.pair : !c.pair));
  const tray = cells.length > 0;
  const back = returnTo ?? "/app/contacts";
  const backLabel = t(AD.network);
  const errLine = error ? <p className="nw2-s" role="alert" style={{ marginTop: 12 }}>{typeof error === "string" ? error : t(error)}</p> : null;
  const errLineM = error ? <p className="mw-p s" role="alert">{typeof error === "string" ? error : t(error)}</p> : null;
  const unpair = (id: string) => !fixture && !starting && setCards((c) => unpairBack(c, id));
  const pairPrev = (id: string) => !fixture && !starting && setCards((c) => pairWithPrevious(c, id));
  const img = (url: string | null) => (url ? <img className="ns-ph-img" src={url} alt="" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /> : null);
  const fileInput = <input ref={input} className="ns-sr" type="file" multiple accept={SCAN_ACCEPT} tabIndex={-1} aria-hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} data-scan-input="" />;
  const active = fixture ? (fixture.activeBatch ?? null) : activeBatchId ? { photos: 0, done: 0 } : null;
  const openActive = () => { if (activeBatchId) nav(`/app/contacts/new/scan/${encodeURIComponent(activeBatchId)}`); };
  const toastNode = toast ? <NsToast msg={toast} mobile={mobile} /> : null;

  if (!tray) {
    const tips: [string, string][] = [[t(AD.tipLight), t(AD.tipLightSub)], [t(AD.tipOne), t(AD.tipOneSub)], [t(AD.tipBack), t(AD.tipBackSub)]];
    const after: [string, string][] = [[t(AD.afterRead), t(AD.afterReadSub)], [t(AD.afterCheck), t(AD.afterCheckSub)], [t(AD.afterAdd), t(AD.afterAddSub)]];
    const activeSub = active && active.photos ? t(AD.activeBatchSub, { n: active.photos, done: active.done }) : "";
    const drop = (m: boolean) => (available ? (
      <div className={`drop${dragging ? " on" : ""}`} style={m ? undefined : { padding: "40px 20px" }} {...dropProps} data-scan-drop="">
        {m ? <FanM l /> : <div className="nw3-fan l"><Ph lb={t(AD.front)} /><Ph bk lb={t(AD.back)} /><Ph lb={t(AD.front)} /></div>}
        <b>{t(m ? AD.dropTitleM : AD.dropTitle)}</b><span>{t(AD.dropHint, { max: maxPhotos })}</span><span className="btn3 p" {...go(choose)} data-scan-choose="">{t(AD.choose)}</span>
      </div>
    ) : <div className="drop" style={m ? undefined : { padding: "40px 20px" }}><b>{t(AD.unavailable)}</b></div>);
    const main = <>
      <Back href={back} label={backLabel} /><H title={t(AD.scanTitle)} sub={t(AD.scanSub)} />
      <div className="nw2-grid">
        <div className="col">
          {active ? <div className="bnr"><I n="refresh" /><span>{t(AD.activeBatch)} {activeSub ? <span className="sub">· {activeSub}</span> : null}</span><span className="sp" /><span className="btn3 xs" {...go(openActive)}>{t(AD.open)}</span></div> : null}
          <div className="card">{drop(false)}{errLine}
            <Tips items={tips} style={{ gridTemplateColumns: "repeat(3,1fr)", marginTop: 16 }} />
          </div>
        </div>
        <div className="col">
          <div className="card"><div className="ch"><b>{t(AD.after)}</b><span className="sp" /></div><Tips items={after} /><div className="nw2-note" style={{ marginTop: 12 }}><I n="lock" /><span /></div></div>
          <OtherWays t={t} nav={nav} />
        </div>
      </div>
    </>;
    const mobileBody = <>
      <BackM href={back} label={backLabel} /><TopM title={t(AD.scanTitle)} sub={t(AD.scanSub)} />
      {active ? <div className="bnr"><I n="refresh" /><div className="t2"><b>{t(AD.activeBatch)}</b>{activeSub ? <span>{activeSub}</span> : null}</div><span className="btn3 xs" {...go(openActive)}>{t(AD.open)}</span></div> : null}
      <div className="card mw-stack l">{drop(true)}{errLineM}<TipsM items={tips} /></div>
      <div className="card"><div className="ch"><b>{t(AD.after)}</b><span className="sp" /></div><div className="mw-stack"><TipsM items={after} /></div></div>
      <OtherWaysM t={t} nav={nav} />
    </>;
    return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mainStyle={{ "--rcol": "340px" } as CSSProperties} mobileBare main={<>{main}{fileInput}{mobile ? null : toastNode}</>} mobile={<>{mobileBody}{fileInput}</>} mobileOverlay={mobile ? toastNode : null} />;
  }

  // D2 まとめて追加
  const segs: [typeof filter, string][] = [["all", t(AD.trayAll, { n: cells.length })], ["pair", `${t(AD.frontBack)} <i>${pairs}</i>`], ["front", `${t(AD.frontOnly)} <i>${fronts}</i>`]];
  const num = (k: number) => String(k + 1).padStart(2, "0");
  const indexOf = (id: string) => cells.findIndex((c) => c.id === id);
  const fig = <><div className="nw3-pair">{cells.map((c) => <u key={c.id} className={c.pair ? "p" : ""} />)}</div><div className="nw3-lg"><span style={{ "--c": "var(--acc)" } as CSSProperties}>{t(AD.frontBack)}</span><span style={{ "--c": "var(--acc-2)" } as CSSProperties}>{t(AD.frontOnly)}</span><span>{t(AD.oneCellOne)}</span></div></>;
  const trayTips: [string, string][] = [[t(AD.tipPair), t(AD.tipPairSub)], [t(AD.tipOne), t(AD.tipOneLong)], [t(AD.tipTurn), t(AD.tipTurnSub)]];
  const startLabel = t(AD.startRead, { n: photos });
  const main = <>
    <Back label={t(AD.scanTitle)} onClick={clear} /><H title={t(AD.trayTitle)} sub={t(AD.traySub)} />
    <div className="nw2-tabs"><span className="seg3">{segs.map(([k, l]) => <span key={k} className={filter === k ? "on" : ""} {...go(() => setFilter(k))} dangerouslySetInnerHTML={{ __html: l }} />)}</span><span className="sp" /><span className="btn3" {...go(choose, starting || photos >= maxPhotos)} style={off(!fixture && (starting || photos >= maxPhotos))}><I n="plus" />{t(AD.addMore)}</span></div>
    <div className="card nw3-band"><div className="say"><span className="k">{t(AD.beforeRead)}</span><p>{t(AD.beforeReadSay)}</p><span className="w">{t(AD.beforeReadWhy)}</span></div><div className="fig">{fig}</div></div>
    <div className="nw2-grid">
      <div className="col">
        <div className="card" {...dropProps}><div className="nw2-tray">{shown.map((c) => c.pair
          ? <div key={c.id} className="nw2-tc pair"><div className="ps"><Ph lb={t(AD.front)}>{img(c.front)}</Ph><Ph bk lb={t(AD.back)}>{img(c.back)}</Ph></div><div className="ft"><span className="num">{num(indexOf(c.id))}</span>{t(AD.frontBack)}</div><div className="ft"><span className="btn3 xs" {...go(() => unpair(c.id))}>{t(AD.unpair)}</span></div></div>
          : <div key={c.id} className="nw2-tc"><div className="ps"><Ph lb={t(AD.front)}>{img(c.front)}</Ph></div><div className="ft"><span className="num">{num(indexOf(c.id))}</span>{t(AD.frontOnly)}</div><div className="ft">{c.canPair ? <span className="btn3 xs" {...go(() => pairPrev(c.id))}>{t(AD.pairBack)}</span> : null}</div></div>)}</div>
          {errLine}
          <div className="nw2-acts"><span className="nt">{t(AD.keepsReading)}</span><span className="sp" /><span className="btn3" {...go(clear, starting)}>{t(AD.cancel)}</span><span className="btn3 p" {...go(() => void start(), starting)} style={off(starting)} data-scan-start="">{startLabel}</span></div>
        </div>
      </div>
      <div className="col"><div className="card"><div className="ch"><b>{t(AD.trayTips)}</b><span className="sp" /></div><Tips items={trayTips} /><div className="nw2-note" style={{ marginTop: 14 }}><I n="lock" /><span /></div></div></div>
    </div>
  </>;
  const limitM = fixture ? 7 : allM ? cells.length : 7;
  const mobileBody = <>
    <BackM label={t(AD.scanTitle)} onClick={clear} /><TopM title={t(AD.trayTitle)} sub={t(AD.traySub)} />
    <div className="card mw-band"><span className="mw-k">{t(AD.beforeRead)}</span><p>{t(AD.beforeReadSay)}</p><span className="w">{t(AD.beforeReadWhy)}</span>
      <div className="fig"><div className="mwn2-pair">{cells.map((c) => <u key={c.id} className={c.pair ? "p" : ""} />)}</div><div className="mw-lg"><span style={{ "--c": "var(--acc)" } as CSSProperties}>{t(AD.frontBack)}</span><span style={{ "--c": "var(--acc-2)" } as CSSProperties}>{t(AD.frontOnly)}</span><em>{t(AD.oneCellOne)}</em></div></div></div>
    <div className="card"><div className="mwn2-tray">{cells.slice(0, limitM).map((c, k) => c.pair
      ? <div key={c.id} className="mwn2-tc pair"><div className="ps"><Mc cls="m" lb={t(AD.front)}>{img(c.front)}</Mc><Mc cls="m bk" lb={t(AD.back)}>{img(c.back)}</Mc></div><div className="ft"><span><b>{num(k)}</b>{t(AD.frontBack)}</span><span className="btn3 xs" {...go(() => unpair(c.id))}>{t(AD.unpair)}</span></div></div>
      : <div key={c.id} className="mwn2-tc"><div className="ps"><Mc cls="m" lb={t(AD.front)}>{img(c.front)}</Mc></div><div className="ft"><span><b>{num(k)}</b>{t(AD.frontOnly)}</span>{c.canPair ? <span className="btn3 xs" {...go(() => pairPrev(c.id))}>{t(AD.pairBack)}</span> : null}</div></div>)}
      <div className="mw-slot" {...go(choose, starting || photos >= maxPhotos)}><I n="plus" /><span>{t(AD.addMore)}</span></div></div>
      {!fixture && cells.length > limitM ? <div className="mw-more"><span><b className="num">{limitM}</b> / {cells.length}</span><span className="btn3 xs" {...go(() => setAllM(true))}>{t(AD.more)}</span></div> : null}
      {errLineM}
    </div>
    <div className="card"><div className="ch"><b>{t(AD.trayTips)}</b><span className="sp" /></div><div className="mw-stack"><TipsM items={trayTips} /></div></div>
  </>;
  const bar = <div className="mw-actbar"><div className="nt">{t(AD.keepsReading)}</div><div className="bts auto"><span className="btnS" {...go(clear, starting)}>{t(AD.cancel)}</span><span className="btnP" {...go(() => void start(), starting)} style={off(starting)}>{startLabel}</span></div></div>;
  return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mainStyle={{ "--rcol": "300px" } as CSSProperties} mobileBare main={<>{main}{fileInput}{mobile ? null : toastNode}</>} mobile={<>{mobileBody}{fileInput}</>} mobileOverlay={<>{bar}{mobile ? toastNode : null}</>} />;
}
