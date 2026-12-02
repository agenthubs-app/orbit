import type { OrbitLanguage } from '../../../api/contract/language';
import type { TodoNextMoveItem } from '../../../api/contract/todo-page';
import type { TaskItemContract } from '../../../api/contract/tasks';
import { taskTodoNs as ja } from '../../../i18n/ja/taskTodoNs';
import { taskTodoNs as zh } from '../../../i18n/zh/taskTodoNs';
import { taskTodoNs as en } from '../../../i18n/en/taskTodoNs';
export const taskTodoCopy = { ja, zh, en };
export type TodoCopy = { [K in keyof typeof ja]: string };
export type TodoPerson = { id?: string; initial: string; name: string; sub: string; seed?: string };
export type TodoTag = { label: string; tone: 'plain' | 'todo' | 'goal' };
export type TodoDraft = { moveKey: string; to: string; subject: string; body: string; person: TodoPerson | null; tag: TodoTag | null; ai: boolean; basic: boolean };
export type TodoFollow = { title: string; person: TodoPerson; due: string | null; promise: string | null; tag: TodoTag | null; medium: 'email' | 'phone' | 'met' | 'message' | ''; note: string; kind: 'next_task' | 'active' | 'nurture' | 'archived'; nextTitle: string; nextDays: 3 | 7 | 14; goal: string };
export type TodoProposal = { person: TodoPerson; orbit: boolean; step: 1 | 2 | 3; duration: number; durations: number[]; rules: string; month: { title: string; lead: number; days: { d: number; free: boolean; on: boolean; has: boolean }[]; dayTitle: string; times: { t: string; on: boolean }[] }; chosen: { short: string; range: string }[]; format: 'video' | 'in_person' | 'phone'; place: string };
export const todoText = (text: string, values: Record<string,string|number>) => text.replace(/\{(\w+)\}/gu, (m,k:string) => values[k] === undefined ? m : String(values[k]));
/** The live aggregate has no recipient, body or relation preview. Do not invent them. */
export function todoDraftForMove(move: TodoNextMoveItem): TodoDraft {
  return { moveKey: move.key, to: '', subject: move.titlePreview, body: '', person: null, tag: null, ai: false, basic: false };
}
/** mailto hands off an editable draft and never sends it. Reject header injection. */
export function todoDraftMailto(d: Pick<TodoDraft,'to'|'subject'|'body'>): string | null {
  const to = d.to.trim();
  if (!d.body.trim() || /[\r\n?&#]/u.test(to) || (to && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(to))) return null;
  return `mailto:${encodeURIComponent(to)}?${new URLSearchParams({ subject: d.subject, body: d.body }).toString()}`;
}
/** Only a lifecycle mapping can establish a relationship task; relatedContactId alone is insufficient. */
export function todoCompletionFlow(task: Pick<TaskItemContract,'category'|'relatedContactId'>, lifecycle: boolean, canPropose: boolean): 'follow'|'proposal'|'note'|'plain' {
  if (lifecycle) return 'follow';
  if (task.category === 'meeting' && task.relatedContactId && canPropose) return 'proposal';
  return task.relatedContactId ? 'note' : 'plain';
}
/** A failed mirror isn't a fresh account; filtered zero results aren't either. */
export function todoListState(input: { loading: boolean; failed: boolean; count: number | null; filtered: boolean }): 'loading'|'failed'|'empty'|'ready' {
  return input.loading ? 'loading' : input.failed || input.count === null ? 'failed' : input.count === 0 && !input.filtered ? 'empty' : 'ready';
}
