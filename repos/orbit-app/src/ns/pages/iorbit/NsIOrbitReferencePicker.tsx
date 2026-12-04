import { useEffect, useState } from "react";
import { StyleSheet, TextInput } from "react-native";
import { referenceKindLabel } from "../../../api/compute/agent-references";
import { searchAgentReferences } from "../../../api/agent-v1-client";
import type { AgentReferenceCandidateContract, AgentReferenceSearchKind, AgentReferenceSearchResultContract } from "../../../api/contract/agent-v1";
import { useLocalContacts } from "../../../hooks/useLocalContacts";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { pickerGroups } from "../../../screens/ai/ContactMentionPicker";
import { createNsStyles } from "../../theme";
import { nsFont } from "../../tokens";
import { NsIOrbitReferencePanel } from "./NsIOrbitReferencePanel";

type Result = { kind: "loading" | "offline" | "error" } | { kind: "ready"; value: AgentReferenceSearchResultContract };

export function NsIOrbitReferencePicker({ mode, query, setQuery, onClose, onDone, pickedKeys, offline, scopeKey }: {
  mode: "at" | "plus";
  query: string;
  setQuery: (query: string) => void;
  onClose: () => void;
  onDone: (items: AgentReferenceCandidateContract[]) => void;
  pickedKeys: ReadonlySet<string>;
  offline: boolean;
  scopeKey?: string | undefined;
}) {
  const client = useOrbitApiClient(scopeKey === undefined ? {} : { scopeKey });
  const local = useLocalContacts(false);
  const { t, language } = useOrbitLocale();
  const { s } = useStyles();
  const [kind, setKind] = useState<AgentReferenceSearchKind | null>(null);
  const [answer, setAnswer] = useState<{ client: typeof client; query: string; kind: typeof kind; result: Result } | null>(null);
  const result = answer?.client === client && answer.query === query && answer.kind === kind ? answer.result : null;
  const deviceOffline = offline || (local.available && local.freshness.offline);

  useEffect(() => {
    if (deviceOffline) return;
    let current = true;
    const timeout = setTimeout(() => {
      void searchAgentReferences(client, query, kind).then(response => {
        if (!current) return;
        const result: Result = response.kind === "ok" ? { kind: "ready", value: response.value }
          : { kind: response.kind === "offline" ? "offline" : "error" };
        setAnswer({ client, query, kind, result });
      }).catch(() => {
        if (current) setAnswer({ client, query, kind, result: { kind: "error" } });
      });
    }, 150);
    return () => { current = false; clearTimeout(timeout); };
  }, [client, deviceOffline, kind, query]);

  const isOffline = deviceOffline || result?.kind === "offline";
  const data = result?.kind === "ready" ? result.value : null;
  const groups = pickerGroups({ offline: isOffline, rows: local.rows, query, result: data, pickedKeys });
  const missing = isOffline ? [] : data?.groups.filter(group => group.unavailable).map(group => group.type) ?? [];
  const searchLabel = t("aiMention.recordSearch");
  return <NsIOrbitReferencePanel query={query} kind={kind} onKind={setKind} groups={groups} missing={missing}
    showAtHint={mode === "at"} loading={!isOffline && result === null} failure={!isOffline && result?.kind === "error"} offline={isOffline}
    selectedCount={pickedKeys.size} onClose={onClose} onDone={onDone}
    describeOption={(item, detail) => detail ? t("aiMention.selectRecord", { kind: t.literal(referenceKindLabel(item.type, language)), name: t.literal(item.name), detail: t.literal(detail) }) : item.name}
    searchField={mode === "plus" ? <TextInput accessibilityLabel={searchLabel} placeholder={searchLabel} value={query}
      onChangeText={setQuery} style={s.field} /> : null} />;
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  field: { height: 40, paddingHorizontal: 12, backgroundColor: c.well, color: c.ink, borderRadius: 10, fontFamily: nsFont.regular, fontSize: 14 },
}));
