// iOrbit 页头「今月の会話」：GET /api/account/usage 的 agent_chat（同 Web iorbit-live useChatUsage、套餐页同一来源）。读不到 = null（不画）。
import { useEffect, useState } from "react";

import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { ACCOUNT_USAGE_PATH } from "../../../screens/plan/goal-quota";
import { nsChatUsageOf } from "./ns-iorbit-model";

export function useNsChatUsage(scopeKey: string, refreshKey: string): { used: number; limit: number } | null {
  // 读取作用域跟着账号 / 服务器（旧账号的 401 不会让新账号过期，同本页其他读取）。
  const client = useOrbitApiClient({ scopeKey });
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  useEffect(() => {
    // 换账号 / 离开时撤销请求：带作用域的客户端不让被撤销请求的 401 让新账号过期。
    const controller = new AbortController();
    void client.get<unknown>(ACCOUNT_USAGE_PATH, { signal: controller.signal }).then((result) => { if (!controller.signal.aborted && result.success) setUsage(nsChatUsageOf(result.data)); }).catch(() => undefined);
    return () => controller.abort();
  }, [client, refreshKey]);
  return usage;
}
