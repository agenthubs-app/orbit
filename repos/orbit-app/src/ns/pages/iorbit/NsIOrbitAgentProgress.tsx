import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { OrbitApiClient } from "../../../api/client";
import type { AgentRunStage } from "../../../api/contract/agent-v1";
import { aiConversationSessionPath } from "../../../api/endpoints";
import { agentSessionEventSchema } from "../../../api/schema/agent-v1";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsText } from "../../NsText";
import { NsIOrbitGeneration } from "./NsIOrbitAnswerStates";

type AgentProgressProps = {
  queued: boolean;
  online: boolean;
  client: OrbitApiClient;
  sessionId: string;
  requestId: string;
  onStop: () => Promise<boolean>;
};

export function renderNsAgentProgress(props: AgentProgressProps) {
  return <AgentProgress key={props.requestId} {...props} />;
}

function AgentProgress({ queued, online, client, sessionId, requestId, onStop }: AgentProgressProps) {
  const { t } = useOrbitLocale();
  const pending = useRef(false);
  const [stage, setStage] = useState<AgentRunStage>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!online) return;
    const operation = new AbortController();
    let cursor = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      const path = `${aiConversationSessionPath(sessionId)}/events?after=${cursor}`;
      const result = await client.get<{ events: unknown[]; lastSeq: number }>(path, { signal: operation.signal }).catch(() => null);
      if (operation.signal.aborted) return;
      if (result?.success && Array.isArray(result.data?.events)) {
        for (const item of result.data.events) {
          const event = agentSessionEventSchema.safeParse(item);
          if (!event.success || event.data.sessionId !== sessionId || event.data.requestId !== requestId) continue;
          if (event.data.status === "running" && event.data.stage) setStage(event.data.stage);
          else if (event.data.status !== "queued" && event.data.status !== "running") return;
        }
        if (Number.isSafeInteger(result.data.lastSeq) && result.data.lastSeq >= cursor) cursor = result.data.lastSeq;
      }
      timer = setTimeout(() => { void poll(); }, 1500);
    };
    void poll();
    return () => { operation.abort(); clearTimeout(timer); };
  }, [client, online, requestId, sessionId]);

  const stop = async () => {
    if (pending.current) return;
    pending.current = true;
    setFailed(false);
    if (!await onStop().catch(() => false)) {
      pending.current = false;
      setFailed(true);
    }
  };
  return <View>
    <NsIOrbitGeneration queued={queued} stage={stage} onStop={online ? () => { void stop(); } : undefined} />
    {failed ? <NsText accessibilityRole="alert">{t("common.error")}</NsText> : null}
  </View>;
}
