"use client";

// 确认卡（protocol 3 的 actionPreview）的新风格外观：设计稿 iorbit-cards-new-style.html 卡 1–6 / 8 / 9 的 .att。
// 逻辑同旧 orbit-2026/iorbit/confirmation-card.tsx（按钮决定带 revision / hash，点了先显示服务端回来的新卡）；字全部来自
// shared/compute/agent-card-view.ts（与 App 同一规则）。
import { useState } from "react";

import { deviceTimeZone } from "../../orbit-2026/iorbit/confirmation-card";
import type { AgentActionPreviewContract } from "../../../../../shared/contract/agent-v1";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { standardCopyFor } from "../../orbit-2026/copy/standard";
import { useMobile } from "../overlays/ns-overlay";
import { useNsText } from "../ns-ui";
import { attOfCard } from "./iorbit-cards";
import { Att } from "./NsIOrbitScreen";
import { agentLinkHref } from "../../orbit-2026/iorbit/action-preview-client";
import { IO2 } from "./iorbit-secondary-copy";

type Decision = "confirm" | "reject" | "retry" | "mark_done" | "abandon";

export function NsAgentCard({ card, language, online, onDecide, onRegenerate, onRemove, onOpenCard, navigate, initials, secondary = false, basis }: {
  basis?: { text: string; links: readonly import("../../../../../shared/contract/agent-v1").AgentAnswerLinkContract[] };
  secondary?: boolean;
  card: AgentActionPreviewContract;
  language: OrbitLanguage;
  online: boolean;
  onDecide(decision: Decision, operationId?: string): Promise<boolean>;
  onRegenerate(): Promise<boolean>;
  onRemove(operationId: string): Promise<boolean>;
  onOpenCard?(actionId: string): void;
  navigate?(href: string): void;
  /** 演示数据（回答卡一览）：条目头像字（接口的卡没有人物字段，产品里不画）。 */
  initials?: readonly string[];
}) {
  const t = useNsText();
  const mobile = useMobile();
  const [timeZone] = useState(deviceTimeZone);
  const [busy, setBusy] = useState(false);
  const [basisOpen, setBasisOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const run = (action: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    void action().then((ok) => { if (!ok) setFailed(true); }).catch(() => setFailed(true)).finally(() => setBusy(false));
  };
  const words = standardCopyFor(card.locale ?? language).aiCard;
  const ui = standardCopyFor(language).aiCard;
  const att = attOfCard(card, words, ui, { busy, failed, online, timeZone, secondary }, {
    decide: (decision, operationId) => run(() => onDecide(decision, operationId)),
    open: navigate,
    openCard: onOpenCard,
    regenerate: () => run(onRegenerate),
    remove: (operationId) => run(() => onRemove(operationId)),
  });
  if (basis?.links.length && (card.status === "awaiting_confirmation" || card.status === "deferred")) {
    att.foot = { ...att.foot, buttons: [{ label: basisOpen ? IO2.basisClose : IO2.basisOpen, onClick: () => setBasisOpen(open => !open) }, ...(att.foot?.buttons ?? [])] };
    if (basisOpen) att.basis = { links: basis.links.flatMap(link => { const href = agentLinkHref(link); return href && navigate ? [{ title: link.label, icon: { memo: "note", todo: "task", schedule: "calendar", contact: "users", event: "ticket" }[link.type], go: () => navigate(href) }] : []; }) };
  }
  const shown = initials && att.items ? { ...att, items: att.items.map((it, i) => ({ ...it, initial: initials[i] })) } : att;
  return <Att a={shown} t={t} m={mobile} secondary={secondary} />;
}
