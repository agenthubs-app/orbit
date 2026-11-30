"use client";

// iOrbit 一级页（新风格 P6）入口：演示数据（门禁）传 fixture；否则接现有数据（iorbit-live.tsx）。
import { useMemo, useRef, useState } from "react";

import { nsIOrbitDesignFixture, type NsIOrbitFixtureVariant } from "../../../../../shared/mock/ns-design/iorbit";
import { useNsIOrbitLive } from "./iorbit-live";
import type { NsIOrbitVM } from "./iorbit-vm";
import { NsIOrbitView, type NsIOrbitActions } from "./NsIOrbitScreen";

/** fixture = 演示数据的画板名（数据里带回调，只能在客户端组装）。 */
export function NsIOrbit({ fixture, accountName = null, agentV1 = false, initialHistoryOpen = false }: { fixture?: NsIOrbitFixtureVariant; accountName?: string | null; agentV1?: boolean; initialHistoryOpen?: boolean }) {
  if (fixture) return <NsIOrbitFixture vm={nsIOrbitDesignFixture(fixture)} list={fixture === "list"} />;
  return <NsIOrbitLive accountName={accountName} agentV1={agentV1} initialHistoryOpen={initialHistoryOpen} />;
}

function NsIOrbitLive(props: { accountName: string | null; agentV1: boolean; initialHistoryOpen: boolean }) {
  const { vm, act } = useNsIOrbitLive(props);
  return <NsIOrbitView vm={vm} act={act} />;
}

/** 演示数据：不读不写，输入框可输入（看样子用），列表、按钮不做事。 */
function NsIOrbitFixture({ vm, list }: { vm: NsIOrbitVM; list: boolean }) {
  const [value, setValue] = useState("");
  const [search, setSearch] = useState("");
  const [mobileList, setMobileList] = useState(list);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const act = useMemo<NsIOrbitActions>(() => ({
    composer: { disabled: false, inputRef, mic: { listening: false, supported: true, toggle: () => undefined }, plus: { expanded: false, onClick: () => undefined }, send: () => undefined, set: (v) => setValue(v), value },
    context: null, menu: null, mobileList, more: () => undefined, newChat: () => undefined, pick: () => undefined, retryList: () => undefined,
    search, setMobileList, setSearch, suggest: () => undefined, toast: null,
  }), [value, search, mobileList]);
  return <NsIOrbitView vm={vm} act={act} autoMore={false} />;
}
