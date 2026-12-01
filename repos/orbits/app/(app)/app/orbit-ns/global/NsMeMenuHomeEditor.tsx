"use client";

import "../kit/ns-ext-global.css";
import { useState } from "react";
import type { HomeLayoutContract, HomeWidgetKey, HomeWidgetSlot } from "../../../../../shared/contract/home-layout";
import { homeCopy } from "../../orbit-2026/home/home-copy";
import { addHomeWidget, HOME_CATALOG, moveHomeWidget, removeHomeWidget } from "../../orbit-2026/home/home-model";
import { useCardDrag } from "../../orbit-2026/home/use-card-drag";
import { useHomeLayout } from "../../orbit-2026/home/use-home-layout";
import { I, useNsText } from "../ns-ui";
import { go, off } from "../overlays/ns-overlay";
import { ME_MENU } from "./memenu-copy";
import { NsGlobalFailureCard } from "./NsGlobalStates";

const TITLE: Record<HomeWidgetKey, keyof typeof homeCopy> = {
  today: "today", pending: "pending", week: "week", planScore: "planScore", nextEvent: "nextEvent",
  eventPick: "eventPick", network: "network", secretary: "secretary", memo: "memo", deadline: "week",
};
const COPY = {
  hint: { ja: "長押しでドラッグして並べ替え · × でホームから外す", zh: "长按拖动排序 · × 从首页移除", en: "Press and hold to reorder · × to remove from Home" },
  addHint: { ja: "タップで追加します。並べ替えは編集画面で", zh: "点击添加，在编辑页调整顺序", en: "Tap to add. Reorder on the edit screen." },
  available: { ja: "追加できるもの", zh: "可添加", en: "Available to add" },
  added: { ja: "追加済み", zh: "已添加", en: "Added" },
  restore: { ja: "外したウィジェットは、ここからいつでも戻せます", zh: "移除的小组件可随时从这里恢复", en: "You can always restore removed widgets here." },
  remove: { ja: "ホームから外す", zh: "从首页移除", en: "Remove from Home" },
  slot: { ja: "ここにウィジェットを追加", zh: "在这里添加小组件", en: "Add a widget here" },
  slotHint: { ja: "「ウィジェットを追加」から選ぶか、ここへドラッグ", zh: "从“添加小组件”中选择，或拖到这里", en: "Choose Add widget, or drag one here" },
};

/** The avatar entry adapts the existing editor's model and versioned service; it owns no new persistence. */
export function NsMeMenuHomeEditor({ onClose, desktop = false }: { onClose: () => void; desktop?: boolean }) {
  const resource = useHomeLayout();
  const t = useNsText();
  if (resource.state === "loading") return <>{desktop ? null : <div className="mw-top"><h2>{t(ME_MENU.editHome)}</h2></div>}<div className={desktop ? "prog" : "mw-note"} role="status">{t(homeCopy.loading)}</div></>;
  if (resource.state === "error") return <>{desktop ? null : <div className="mw-nav"><span className="bk" {...go(onClose)}><I n="left" />{t(ME_MENU.editHome)}</span></div>}<NsGlobalFailureCard kind="retry" mobile={!desktop} title={homeCopy.unavailable} onRetry={() => void resource.reload()} /></>;
  return <Editor desktop={desktop} layout={resource.layout} save={resource.save} saving={resource.saving} onClose={onClose} />;
}

function Editor({ layout, save, saving, onClose, desktop }: { layout: HomeLayoutContract; save: ReturnType<typeof useHomeLayout>["save"]; saving: boolean; onClose: () => void; desktop: boolean }) {
  const t = useNsText();
  // Snapshot once, as HomeWorkspace.enter does. Focus refreshes must not overwrite a draft/revision.
  const [base, setBase] = useState(layout);
  const [draft, setDraft] = useState<HomeWidgetSlot[]>(() => [...layout.web]);
  const [library, setLibrary] = useState(false);
  const [error, setError] = useState(false);
  const [removed, setRemoved] = useState<HomeWidgetSlot[] | null>(null);
  const drag = useCardDrag({ enabled: !saving, order: draft.map(slot => slot.key), onMove: (key, to) => setDraft(current => moveHomeWidget(current, key, to)) });
  const finish = async () => {
    if (saving) return;
    if (JSON.stringify(draft) === JSON.stringify(base.web)) { onClose(); return; }
    const result = await save({ web: draft }, base.revision);
    if (result.kind === "saved") onClose();
    else {
      setError(true);
      if (result.kind === "conflict" && result.layout) { setBase(result.layout); setDraft([...result.layout.web]); setRemoved(null); }
    }
  };
  const title = (key: HomeWidgetKey) => t(homeCopy[TITLE[key]]);
  if (desktop) return <>
    <div className="top"><span>{t(homeCopy.dragHint)}</span><span className="sp" /><span className="btn3" {...go(() => setLibrary(value => !value), saving)}><I n="plus" />{t(homeCopy.add)}</span><span className="btn3 p" {...go(() => void finish(), saving)}>{t(homeCopy.done)}</span></div>
    {error ? <div className="prog" role="alert"><span>{t(homeCopy.unavailable)}</span><span className="btn3 xs" {...go(() => void finish(), saving)}>{t(homeCopy.retry)}</span></div> : null}
    {library ? <><div className="sect">{t(COPY.available)}</div>{HOME_CATALOG.filter(item => !draft.some(slot => slot.key === item.key)).map(item => <div className="ocard gl-w" key={item.key}><I n="grid" /><div><b>{title(item.key)}</b><span>{t(homeCopy[item.description])}</span></div><span className="btn3 xs" {...go(() => setDraft(current => addHomeWidget(current, { key: item.key, size: item.size })), draft.length >= 10 || saving)}>{t(homeCopy.add)}</span></div>)}</> : null}
    <div className="sect">{t(homeCopy.onHome)}</div>
    {draft.map((slot, index) => <div className={`card gl-ed${drag.dragging === slot.key ? " gl-drag" : ""}`} key={slot.key} {...drag.bind(slot.key)} style={off(saving)}><div className="ch">
      <span role="button" tabIndex={saving ? -1 : 0} aria-label={`${title(slot.key)} · ${t(homeCopy.moveUp)} / ${t(homeCopy.moveDown)}`} onKeyDown={event => { if (saving || !["ArrowUp", "ArrowDown"].includes(event.key)) return; event.preventDefault(); setDraft(current => moveHomeWidget(current, slot.key, index + (event.key === "ArrowUp" ? -1 : 1))); }}><I n="grid" /></span><b>{title(slot.key)}</b><span className="sp" /><span className="ib3 xs" data-no-drag aria-label={`${title(slot.key)} · ${t(COPY.remove)}`} {...go(() => { setRemoved(draft); setDraft(removeHomeWidget(draft, slot.key)); }, saving)}><I n="x" /></span>
    </div></div>)}
    {removed ? <div className="prog" role="status"><span>{t(COPY.remove)}</span><span className="btn3 xs" {...go(() => { setDraft(removed); setRemoved(null); }, saving)}>{t(homeCopy.undo)}</span></div> : null}
  </>;
  const header = <div className="mw-nav"><span className="bk" {...go(library ? () => setLibrary(false) : () => void finish(), saving)}><I n="left" />{t(ME_MENU.editHome)}</span></div>;
  if (library) return <>{header}<div className="mw-top"><h2>{t(homeCopy.add)}</h2></div><div className="mw-sub">{t(COPY.addHint)}</div>
    <div className="card mw-list"><div className="ch"><b>{t(COPY.available)}</b></div>{HOME_CATALOG.filter(item => !draft.some(slot => slot.key === item.key)).map(item => <div className="mw-row" key={item.key}><span className="mwg-wth"><I n="grid" /><u /><u /><u /></span><div className="m"><b>{title(item.key)}</b><div className="s"><span>{t(homeCopy[item.description])}</span></div></div><span className="btn3 xs" {...go(() => setDraft(current => addHomeWidget(current, { key: item.key, size: item.size })), draft.length >= 10 || saving)}>{t(homeCopy.add)}</span></div>)}</div>
    <div className="card mw-list"><div className="ch"><b>{t(homeCopy.onHome)}</b></div>{draft.map(item => <div className="mw-row" key={item.key}><span className="mwg-wth"><I n="grid" /><u /><u /><u /></span><div className="m"><b>{title(item.key)}</b></div><span>{t(COPY.added)}</span></div>)}</div>
    <div className="mw-note"><I n="refresh" /><span>{t(COPY.restore)}</span></div></>;
  return <>{header}<div className="mw-top"><h2>{t(ME_MENU.editHome)}</h2></div><div className="mw-sub">{t(COPY.hint)}</div>
    <div className="mw-line"><span className="btn3" {...go(() => setLibrary(true), saving)}><I n="plus" />{t(homeCopy.add)}</span><span className="sp" /><span className="btn3 p" {...go(() => void finish(), saving)}>{t(homeCopy.done)}</span></div>
    {error ? <div className="mw-note" role="alert"><span>{t(homeCopy.unavailable)}</span><span className="btn3 xs" {...go(() => void finish(), saving)}>{t(homeCopy.retry)}</span></div> : null}
    {draft.map((slot, index) => <div className={`mwg-ed${drag.dragging === slot.key ? " drag" : ""}`} key={slot.key} {...drag.bind(slot.key)} style={off(saving)}>
      <div className="h"><span role="button" tabIndex={saving ? -1 : 0} aria-label={`${title(slot.key)} · ${t(homeCopy.moveUp)} / ${t(homeCopy.moveDown)}`} onKeyDown={event => { if (saving || !["ArrowUp", "ArrowDown"].includes(event.key)) return; event.preventDefault(); setDraft(current => moveHomeWidget(current, slot.key, index + (event.key === "ArrowUp" ? -1 : 1))); }}><svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3" /></svg></span><b>{title(slot.key)}</b><span className="ib3 xs" data-no-drag title={t(COPY.remove)} aria-label={`${title(slot.key)} · ${t(COPY.remove)}`} {...go(() => { setRemoved(draft); setDraft(removeHomeWidget(draft, slot.key)); }, saving)}><I n="x" /></span></div>
      <div className="pv"><span className="mwg-wth"><u /><u /><u /></span><span>{t(homeCopy[HOME_CATALOG.find(item => item.key === slot.key)?.description ?? "descWeek"])}</span></div>
    </div>)}
    <div className="mw-slot" {...go(() => setLibrary(true), saving)}><b>{t(COPY.slot)}</b><span>{t(COPY.slotHint)}</span></div>
    {removed ? <div className="tst mw-tst" role="status"><I n="check" /><span>{t(COPY.remove)}</span><span className="ta2" {...go(() => { setDraft(removed); setRemoved(null); }, saving)}>{t(homeCopy.undo)}</span></div> : null}
  </>;
}
