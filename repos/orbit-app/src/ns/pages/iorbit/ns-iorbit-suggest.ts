// iOrbit 新会话首屏的建议叠放：读取（口径与卡片组装见 ns-iorbit-suggest-model.ts）。
import { useEffect, useState } from "react";

import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { nsFollowCountOf, nsHasActivePlan, nsIOrbitSuggestions, nsOpenTasksOf, nsUpcomingOf, NS_SUGGEST_PATHS, type NsIOrbitSuggestion } from "./ns-iorbit-suggest-model";

export * from "./ns-iorbit-suggest-model";

/** 四个读取并行；全部回来（成功或失败）之后才给卡片。 */
export function useNsIOrbitSuggestions(scopeKey: string, refreshKey: string, enabled = true): NsIOrbitSuggestion[] | null {
  const client = useOrbitApiClient({ scopeKey });
  const [cards, setCards] = useState<NsIOrbitSuggestion[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const read = <T,>(path: string, pick: (data: unknown) => T | null): Promise<T | null> =>
      client.get<unknown>(path, { signal: controller.signal }).then((r) => (r.success ? pick(r.data) : null)).catch(() => null);
    void Promise.all([
      read(NS_SUGGEST_PATHS.follow, nsFollowCountOf),
      read(NS_SUGGEST_PATHS.tasks, nsOpenTasksOf),
      read(NS_SUGGEST_PATHS.events, nsUpcomingOf),
      read(NS_SUGGEST_PATHS.plan, nsHasActivePlan),
    ]).then(([follow, tasks, events, plan]) => { if (!controller.signal.aborted) setCards(nsIOrbitSuggestions(follow, tasks, events, plan)); });
    return () => controller.abort();
  }, [client, refreshKey, enabled]);
  return cards;
}

