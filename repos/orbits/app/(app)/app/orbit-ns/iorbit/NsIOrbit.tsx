"use client";

// iOrbit 一级页（新风格 P6）入口：演示数据（门禁）传 fixture；否则接现有数据（iorbit-live.tsx）。
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import type { NsIOrbitFixtureVariant } from "../../../../../shared/mock/ns-design/iorbit";
import { useOrbitLanguage } from "../../orbit-language-context";
import { standardCopyFor } from "../../orbit-2026/copy/standard";
import { useNsIOrbitLive } from "./iorbit-live";
import type { NsIOrbitVM } from "./iorbit-vm";
import { NsIOrbitLoading, NsIOrbitView, type NsIOrbitActions } from "./NsIOrbitScreen";
import { NsReferencePicker, NsReferenceChips } from "./NsIOrbitReferences";
import { useNsIOrbitInformation } from "./iorbit-empty-live";
import { useNsText } from "../ns-ui";

/** fixture = 演示数据的画板名（数据里带回调，只能在客户端组装；只在示例分支动态加载，生产包里没有示例数据）。 */
export function NsIOrbit({ fixture, accountName = null, agentV1 = false, initialHistoryOpen = false }: { fixture?: NsIOrbitFixtureVariant; accountName?: string | null; agentV1?: boolean; initialHistoryOpen?: boolean }) {
  if (fixture) return <NsIOrbitFixtureLoader variant={fixture} />;
  return <NsIOrbitLive accountName={accountName} agentV1={agentV1} initialHistoryOpen={initialHistoryOpen} />;
}

function NsIOrbitLive(props: { accountName: string | null; agentV1: boolean; initialHistoryOpen: boolean }) {
  const { vm, act, initializing } = useNsIOrbitLive(props);
  const params = useSearchParams();
  const openingNewChat = !params?.get("c") && !params?.get("session");
  const { information, pending } = useNsIOrbitInformation(!vm.inChat && (vm.noConversations || (initializing && openingNewChat)), true);
  return initializing ? <NsIOrbitLoading name={vm.name} composer={act.composer} /> : <NsIOrbitView vm={{ ...vm, information }} act={act} informationPending={pending} />;
}

/** 示例数据按需加载（`import()`），加载完才画。 */
function NsIOrbitFixtureLoader({ variant }: { variant: NsIOrbitFixtureVariant }) {
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [vm, setVm] = useState<NsIOrbitVM | null>(null);
  useEffect(() => {
    let live = true;
    const board = Number(new URLSearchParams(window.location.search).get("nsio"));
    if (board >= 9 && board <= 21) void import("../../../../../shared/mock/ns-design/iorbit-secondary").then(m => { if (live) setVm(m.nsIOrbitSecondaryFixture(board)); });
    else {
      const st = new URLSearchParams(window.location.search).get("nsst");
      const state = st === "open" || st === "one" || st === "none" || st === "low" || st === "fs" ? st : null;
      void import("../../../../../shared/mock/ns-design/iorbit").then((m) => { if (live) setVm(m.nsIOrbitDesignFixture(variant, state)); });
    }
    return () => { live = false; };
  }, [variant]);
  return vm ? <NsIOrbitFixture vm={vm} list={variant === "list"} /> : <NsIOrbitLoading composer={{ value: "", disabled: true, inputRef, set: () => undefined, send: () => undefined, plus: { expanded: false, onClick: () => undefined }, mic: { supported: true, listening: false, toggle: () => undefined } }} />;
}

/** 演示数据：不读不写，输入框可输入（看样子用），列表、按钮不做事。 */
function NsIOrbitFixture({ vm, list }: { vm: NsIOrbitVM; list: boolean }) {
  const { language } = useOrbitLanguage();
  const t = useNsText();
  const refLanguage = language === "ja" || language === "en" ? language : "zh";
  const [value, setValue] = useState(vm.referenceFixture ? `@${vm.referenceFixture.query}` : "");
  const [search, setSearch] = useState("");
  const [mobileList, setMobileList] = useState(list || vm.fixtureOverlay === "menu" || vm.fixtureOverlay === "rename" || vm.fixtureBoard === 11);
  const [deleteOpen, setDeleteOpen] = useState(vm.fixtureBoard === 11);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const act = useMemo<NsIOrbitActions>(() => ({
    composer: { disabled: vm.usage?.left === 0 || vm.degraded === true,
      ...(vm.degraded ? { unavailable: { retry: () => undefined } } : {}),
      ...(vm.referenceFixture ? { picker: <NsReferencePicker fixture={vm.referenceFixture} language={refLanguage} />, pickerMobile: <NsReferencePicker fixture={vm.referenceFixture} language={refLanguage} mobile />, chips: vm.referenceFixture.bindings.length ? <NsReferenceChips bindings={vm.referenceFixture.bindings} language={refLanguage} remove={() => undefined} /> : null, chipsMobile: vm.referenceFixture.bindings.length ? <NsReferenceChips bindings={vm.referenceFixture.bindings} language={refLanguage} remove={() => undefined} mobile /> : null } : {}), atLimit: vm.usage?.left === 0, inputRef, mic: { listening: false, supported: true, toggle: () => undefined }, plus: { expanded: Boolean(vm.referenceFixture), onClick: () => undefined }, send: () => undefined, set: (v) => setValue(v), value },
    initialRowId: "n1-cfo", initialRowOverlay: vm.fixtureOverlay === "quota" ? undefined : vm.fixtureOverlay,
    ...(deleteOpen ? { deleteConfirmation: { id: "n1-cfo", title: vm.groups.flatMap(g => g.rows).find(r => r.id === "n1-cfo")!.title, detail: t({ ja: "今日 09:30 · 「行く価値は高いです。合いそうな人が 6 人いて…」", zh: "今天 09:30 · 「值得参加。有 6 位可能合适的人…」", en: "Today 09:30 · “Worth going. There are 6 people who may be a good fit…”" }), busy: false, cancel: () => setDeleteOpen(false), confirm: () => setDeleteOpen(false) } } : {}),
    context: null, menu: vm.secondary ? { pinned: () => false, togglePin: () => undefined, rename: () => undefined, copyLink: () => undefined, remove: () => undefined, groups: [{ id: "investors", name: t({ ja: "「投資家まわり」", zh: "「投资人相关」", en: "“Investors”" }) }], inGroup: () => false, moveTo: () => undefined } : null, mobileList, more: () => undefined, newChat: () => undefined, pick: () => undefined, retryList: () => undefined,
    search, setMobileList, setSearch, suggest: () => undefined, toast: null,
  }), [value, search, mobileList, vm, deleteOpen, refLanguage, t]);
  const progressCopy = standardCopyFor(language).aiCard;
  const shown = vm.fixtureBoard === 14 ? { ...vm, turns: vm.turns.map(turn => turn.who === "ai" ? { ...turn, parts: turn.parts.map(part => part.t === "prog" ? { ...part, text: part.phase === 0 ? progressCopy.progressReading : part.phase === 1 ? progressCopy.progressWeb : progressCopy.progressComposing } : part) } : turn) } : vm;
  return <NsIOrbitView vm={shown} act={act} autoMore={false} />;
}
