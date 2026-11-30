"use client";

// 回答卡一览（门禁 / 预览专用）：iorbit-cards-new-style.html 的画框里，每张卡用产品的映射（iorbit-cards.ts / NsAgentCard）
// 从接口同形的示例数据画出来——像素门禁比的就是产品真实会出的卡。只有 ORBIT_REDESIGN_MOCK=ns-agent（非生产）+ ?nsfx=cards 时渲染。
import "./card-gallery.css";

import { useEffect, useState } from "react";

import { agentRecordHref } from "../../orbit-2026/iorbit/action-preview-client";
import { useOrbitLanguage } from "../../orbit-language-context";
import { NS_FONT_CLASSES } from "../fonts";
import { NS_DEFAULT_ACCENT, useNsText } from "../ns-ui";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import type { NsIOrbitGalleryItem } from "../../../../../shared/mock/ns-design/iorbit";
import { attOfEntityDraft, attOfRecords, attOfReplyFailure, attOfTaskInteraction } from "./iorbit-cards";
import type { NsAtt } from "./iorbit-vm";
import { NsAgentCard } from "./NsAgentCard";
import { Att, Part } from "./NsIOrbitScreen";

const noop = () => undefined;
const yes = async () => true;

export function NsIOrbitCardGallery() {
  // 示例数据只在这里（门禁分支才挂载）按需加载，生产包里没有。
  const [items, setItems] = useState<NsIOrbitGalleryItem[] | null>(null);
  useEffect(() => {
    let live = true;
    void import("../../../../../shared/mock/ns-design/iorbit").then((m) => { if (live) setItems(m.nsIOrbitCardGallery()); });
    return () => { live = false; };
  }, []);
  const t = useNsText();
  const language = useOrbitLanguage().language as OrbitLanguage;
  const withInitials = (a: NsAtt, initials?: readonly string[]): NsAtt => (initials && a.items ? { ...a, items: a.items.map((it, i) => ({ ...it, initial: initials[i] })) } : a);
  const body = (item: NsIOrbitGalleryItem) => {
    const b = item.body;
    switch (b.k) {
      case "card": return <NsAgentCard card={b.card} language={language} online initials={b.initials} navigate={noop} onDecide={yes} onRegenerate={yes} onRemove={yes} />;
      case "task": return <Att t={t} a={withInitials(attOfTaskInteraction(b.interaction, { busy: false, due: b.due, error: null, open: noop, resolve: noop }), b.initials)} />;
      case "draft": return <Att t={t} a={attOfEntityDraft(b.draft, false, noop)} />;
      case "records": return <Att t={t} a={attOfRecords(b.block, `r${item.n}`, { caption: b.block.caption ?? "", expanded: false, gone: new Set(), goneWord: "", hrefOf: agentRecordHref, navigate: noop, toggle: noop })} />;
      case "failed": return <Att t={t} a={attOfReplyFailure("failed", false, noop, false)} />;
      case "part": return <Part t={t} p={b.part} />;
    }
  };
  if (!items) return null;
  return (
    <div className={`ns-root ns-gallery ${NS_FONT_CLASSES}`}>
      <div className="m3 spec refined f1 norail dkB dkB2" data-accent={NS_DEFAULT_ACCENT}>
        <section className="main3"><div className="io"><div className="cardlist">
          {items.map((item) => <div key={item.n} className="cl-item" data-ns-card={item.n}><div className="cl-h"><b>{item.head}</b><span>{item.when}</span></div>{body(item)}</div>)}
        </div></div></section>
      </div>
    </div>
  );
}
