/**
 * What the model should know about the user before reading anything (tools v2, R5): the saved memory entries in
 * effect today (every category, not only standing rules; validFrom / validUntil respected) and a short summary of the
 * user's own profile (name, company, role, what they focus on). Built by code, never by the model:
 * - `my_context()` returns it as a function result (with the memory refs, for changing or forgetting an entry);
 * - `contextMessage(turn)` is the same facts as one small fixed message, for the loop to place before the first user
 *   message (kept out of the system prompt so the prompt prefix stays cacheable).
 * Each block stays within about 300 tokens. Contact methods are never part of it.
 */
import { localDay, type ToolTurn } from "./turn";

/** A saved memory entry that applies today: active, and today within its validity days (when it has them). */
export function memoryInEffect(entry: { status: string; validFrom?: string | null; validUntil?: string | null }, turn: Pick<ToolTurn, "now" | "timeZone">): boolean {
  if (entry.status !== "active") return false;
  if (!entry.validFrom && !entry.validUntil) return true;
  if (!turn.now || !Number.isFinite(Date.parse(turn.now))) return true;
  const today = localDay(turn.now, turn.timeZone);
  const day = (value: string) => (/^\d{4}-\d{2}-\d{2}$/u.test(value) ? value : Number.isFinite(Date.parse(value)) ? localDay(value, turn.timeZone) : value.slice(0, 10));
  if (entry.validFrom && day(entry.validFrom) > today) return false;
  if (entry.validUntil && day(entry.validUntil) < today) return false;
  return true;
}

