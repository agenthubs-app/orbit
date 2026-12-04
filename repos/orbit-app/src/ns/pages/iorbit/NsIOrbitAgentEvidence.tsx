import { useState } from "react";
import { Linking, View } from "react-native";
import { agentLinkHref } from "../../../api/agent-v1-client";
import type { AgentAnswerContract, AgentAnswerLinkContract } from "../../../api/contract/agent-v1";
import type { IconName } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsText } from "../../NsText";
import { NsIOrbitEvidence, type NsIOrbitEvidenceRow } from "./NsIOrbitAnswerStates";

const icons: Record<AgentAnswerLinkContract["type"], IconName> = {
  memo: "note", todo: "task", schedule: "calendar", contact: "user", event: "ticket",
};

export function renderNsAgentEvidence(answer: AgentAnswerContract, onOpenHref: (href: string) => void) {
  const records: NsIOrbitEvidenceRow[] = (answer.basis?.links ?? []).map(link => {
    const href = agentLinkHref(link);
    return { id: `${link.type}:${link.id}`, title: link.label, icon: icons[link.type], ...(href ? { href } : {}) };
  });
  const pages: NsIOrbitEvidenceRow[] = (answer.web?.pages ?? [])
    .filter(page => page.readStatus === "ok" && /^https?:\/\//iu.test(page.url))
    .sort((a, b) => (a.sourceDate ?? "").localeCompare(b.sourceDate ?? ""))
    .map(page => ({
      id: page.sourceRef, title: page.title || page.url, icon: "link", href: page.url,
      ...(page.sourceDate ? { detail: page.sourceDate } : {}),
    }));
  const rows = [...records, ...pages];
  if (!rows.length) return null;
  return <AgentEvidence rows={rows} summary={answer.basis?.text} onOpenHref={onOpenHref} />;
}

function AgentEvidence({ rows, summary, onOpenHref }: {
  rows: readonly NsIOrbitEvidenceRow[];
  summary?: string | undefined;
  onOpenHref: (href: string) => void;
}) {
  const { t } = useOrbitLocale();
  const [linkFailed, setLinkFailed] = useState(false);
  return <View>
    {summary ? <NsText>{summary}</NsText> : null}
    <NsIOrbitEvidence rows={rows} onOpen={href => {
      setLinkFailed(false);
      if (/^https?:\/\//iu.test(href)) void Linking.openURL(href).catch(() => setLinkFailed(true));
      else onOpenHref(href);
    }} />
    {linkFailed ? <NsText accessibilityRole="alert">{t("aiConversation.linkFailed")}</NsText> : null}
  </View>;
}
