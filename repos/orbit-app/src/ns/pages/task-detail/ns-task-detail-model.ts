import type { OrbitLanguage } from "../../../api/contract/language";
import type { TaskDetailView } from "../../../view-models/today-tasks";
import type { IconName } from "../../../components/ui/Icon";
import { taskDetailNs as ja } from "../../../i18n/ja/taskDetailNs";
import { taskDetailNs as zh } from "../../../i18n/zh/taskDetailNs";
import { taskDetailNs as en } from "../../../i18n/en/taskDetailNs";

export type NsTaskDetailCopy = { [K in keyof typeof ja]: string };
export const nsTaskDetailCopy: Record<OrbitLanguage, NsTaskDetailCopy> = { ja, zh, en };
export interface NsTaskDetailData {
  id: string; title: string; kind: string; notes: string; completed: boolean;
  contact: { id: string; initial: string; name: string; sub: string | null; seed?: string } | null;
  /** No live API field supplies the design's promise tag. */
  tag: string | null;
  due: string | null; dueShort: string | null; overdue: boolean; time: string | null;
  reminder: string | null; event: string | null;
  source: { id: string; title: string; excerpt: string; date: string } | null;
  history: { id: string; icon: IconName; label: string; sub: string | null; date: string }[];
}
const record = (v: unknown): Record<string, unknown> | null => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
const str = (v: unknown) => typeof v === "string" ? v.trim() : "";
const item = (payload: unknown, key: string) => record(record(payload)?.[key]);
const validDate = (v: string) => v && Number.isFinite(Date.parse(v));
const parts = (d: Date, timeZone: string) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map(x => [x.type, x.value]));
const ymd = (d: Date, timeZone: string) => { const p = parts(d, timeZone); return `${p.year}-${p.month}-${p.day}`; };
const short = (v: string, timeZone: string) => { const p = parts(new Date(v), timeZone); return `${Number(p.month)}/${p.day}`; };
const HIST = { created: "plus", rescheduled: "clock", updated: "pen", completed: "check", reopened: "undo", cancelled: "x" } as const satisfies Record<string, IconName>;

/** Maps only existing task/related-record responses; optional unreadable blocks are absent, as on Web. */
export function nsTaskDetailData(p: { task: TaskDetailView; language: OrbitLanguage; timeZone: string; now?: Date; contact?: unknown; event?: unknown; source?: unknown; activities?: unknown; reminder?: string | null }): NsTaskDetailData {
  const { task, language, timeZone } = p;
  const copy = nsTaskDetailCopy[language];
  const contact = item(p.contact, "contact");
  const name = task.relatedContactId ? str(contact?.displayName) : "";
  const event = task.relatedEventId ? str(item(p.event, "event")?.title) : "";
  const source = task.sourceNoteId ? item(p.source, "note") : null;
  const stamp = task.dueAt && validDate(task.dueAt) ? task.dueAt : task.plannedDate && validDate(task.plannedDate) ? task.plannedDate : null;
  const day = stamp ? stamp.length === 10 ? stamp : ymd(new Date(stamp), timeZone) : null;
  const date = day ? new Date(`${day}T12:00:00Z`) : null;
  const due = date ? language === "ja"
    ? copy.datePattern.replace("{month}", String(date.getUTCMonth() + 1)).replace("{day}", String(date.getUTCDate())).replace("{weekday}", new Intl.DateTimeFormat("ja-JP", { timeZone: "UTC", weekday: "short" }).format(date))
    : new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "en-US", { timeZone: "UTC", month: "long", day: "numeric", weekday: "short" }).format(date) : null;
  const activities = record(p.activities)?.activities;
  const sourceDate = str(source?.createdAt);
  return {
    id: task.id, title: task.title, kind: task.category === "relationship" || task.relatedContactId ? copy.follow : copy.task,
    notes: task.notes, completed: task.status === "completed", tag: null,
    contact: name ? { id: task.relatedContactId!, initial: Array.from(name)[0] ?? "", name, sub: str(contact?.organization) || null, seed: task.relatedContactId! } : null,
    due, dueShort: day ? `${Number(day.slice(5, 7))}/${Number(day.slice(8, 10))}` : null,
    overdue: Boolean(day && day < ymd(p.now ?? new Date(), timeZone)),
    time: task.dueAt && validDate(task.dueAt) ? new Intl.DateTimeFormat(language, { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(task.dueAt)) : null,
    reminder: p.reminder ?? null, event: event || null,
    source: source && str(source.title) && validDate(sourceDate) ? { id: task.sourceNoteId!, title: str(source.title), excerpt: str(source.body).replace(/\s+/gu, " "), date: short(sourceDate, timeZone) } : null,
    history: Array.isArray(activities) ? activities.flatMap(value => {
      const a = record(value); const type = str(a?.type) as keyof typeof HIST; const occurredAt = str(a?.occurredAt);
      if (!str(a?.id) || !Object.hasOwn(HIST, type) || !validDate(occurredAt)) return [];
      return [{ id: str(a?.id), icon: HIST[type], label: copy[type], sub: null, date: short(occurredAt, timeZone) }];
    }) : [],
  };
}
