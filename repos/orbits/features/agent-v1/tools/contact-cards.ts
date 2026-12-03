/**
 * v3 (user decision 2026-12-03): a contact card in the answer may show the contact's stored phone and e-mail, written by
 * code at delivery. The values are read here, after the model's last call, through the account's own contact access
 * (owner-checked, active records only, the deny list applied) and go only into the card's lower line (`sub`) of the
 * answer blocks — never into the answer text, a function result or anything the model is sent (the next turn's history
 * is the answer text; tools/model.ts still scrubs any value the user did not type).
 */
import type { AgentAnswerBlockContract } from "../../../shared/contract/agent-v1";
import { emitTrace } from "../observability/trace";
import type { ToolTurn } from "./turn";

type Language = "zh" | "ja" | "en";

/** At most this many contact cards of one answer get their stored methods (one owner-checked read each). */
const MAX_READS = 12;

const LABELS: Record<Language, { phone: string; email: string }> = {
  en: { email: "Email", phone: "Phone" },
  ja: { email: "メール", phone: "電話" },
  zh: { email: "邮箱", phone: "电话" },
};

/** The answer blocks with each contact card's stored phone / e-mail on its lower line (cards of records read this turn only). */
export async function withStoredContactMethods(turn: ToolTurn, blocks: readonly AgentAnswerBlockContract[], language: Language): Promise<AgentAnswerBlockContract[]> {
  const access = turn.records?.contacts;
  if (!access || !blocks.some((block) => block.type === "records" && block.items.some((item) => item.kind === "contact"))) return [...blocks];
  const denied = turn.records?.deniedReads?.() ?? new Set<string>();
  const found = new Map<string, string | null>();
  let reads = 0;
  const methodsOf = async (id: string): Promise<string | null> => {
    if (found.has(id)) return found.get(id)!;
    let line: string | null = null;
    // only a contact a function returned this turn (read through the account's scope), never one the deny list holds
    if (turn.views.has(`contact:${id}`) && !denied.has(id) && reads < MAX_READS) {
      reads += 1;
      const contact = await access.read(turn.input.actorId, id).catch(() => null);
      const words = LABELS[language];
      const parts = [contact?.phone ? `${words.phone} ${contact.phone}` : null, contact?.email ? `${words.email} ${contact.email}` : null].filter((item): item is string => item !== null);
      line = parts.length ? parts.join(" · ") : null;
    }
    found.set(id, line);
    return line;
  };
  const out: AgentAnswerBlockContract[] = [];
  for (const block of blocks) {
    if (block.type !== "records") {
      out.push(block);
      continue;
    }
    const items = [];
    for (const item of block.items) {
      const line = item.kind === "contact" && !item.gone ? await methodsOf(item.id) : null;
      items.push(line ? { ...item, sub: item.sub ? `${item.sub} · ${line}` : line } : item);
    }
    out.push({ ...block, items });
  }
  const shown = [...found.values()].filter(Boolean).length;
  if (shown) emitTrace({ cards: shown, type: "tools.contact_methods_on_cards" });
  return out;
}
