// 画板 3「通知の許可」的两个入口（流程见 push-prompt-flow.ts）：
//   noteRegistered(n)：名刺登録成功后调用（批次确认回调）；累计满 3 枚、系统没问过、本机没问过 → 出面板（只问一次，本地记一次）。
//   ask()：已有的「直接弹系统框」处（タスクのリマインダー）先过面板：系统没问过才出；「今はしない」不弹系统框、返回 undetermined。
// 不在启动时问。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { NotificationPermission } from "../../../api/contract/reminders";
import * as native from "../../../notifications/native-notifications";
import { NsPushPermissionSheet } from "./NsPushPermissionSheet";
import { readPushPromptMemory, writePushPromptMemory } from "./ns-app-diff-storage";
import { pushAfterRegistered, pushAsk, type PushPromptDeps } from "./push-prompt-flow";

export function useNsPushPermissionPrompt() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef<((choice: "on" | "later") => void) | null>(null);
  const mounted = useRef(true);
  useEffect(() => () => {
    mounted.current = false;
    pending.current?.("later");
    pending.current = null;
  }, []);

  const deps = useMemo<PushPromptDeps>(() => ({
    read: () => native.readNotificationPermission(),
    request: async () => {
      try { return await native.requestNotificationPermission(); } finally { if (mounted.current) setBusy(false); }
    },
    load: readPushPromptMemory,
    save: writePushPromptMemory,
    primer: () => new Promise((resolve) => {
      if (!mounted.current || pending.current) { resolve("later"); return; }
      pending.current = resolve;
      setVisible(true);
    }),
  }), []);

  const choose = useCallback((choice: "on" | "later") => {
    const resolve = pending.current;
    pending.current = null;
    setVisible(false);
    if (choice === "on") setBusy(true);
    resolve?.(choice);
  }, []);

  // 读不到「系统问没问过」时（只有请求、没有查询的替身环境）照旧直接请求，不出面板。
  const ask = useCallback((): Promise<NotificationPermission> =>
    typeof native.readNotificationPermission === "function" ? pushAsk(deps) : native.requestNotificationPermission(), [deps]);
  const noteRegistered = useCallback((n: number) => {
    if (typeof native.readNotificationPermission !== "function") return;
    void pushAfterRegistered(deps, n).catch(() => null);
  }, [deps]);
  const sheet = <NsPushPermissionSheet visible={visible} busy={busy} onNotNow={() => choose("later")} onTurnOn={() => choose("on")} />;
  return { ask, noteRegistered, sheet };
}
