"use client";

// Task › メモ 新风格页 ← 现有接口（WEB-1TO1-PLAN §10 NSW4-E「接现有数据」）。与旧 MemoWorkspace 同一套读取：
//   名单 = /api/notes?limit=20&noteKind=all|meeting|free&q=…（游标翻页，按更新时间新→旧）· 改了别处的メモ按区重读（useAreaChanges memo）
//   选中那条的関連：正文 @ 的名字直接用；没在正文里 @ 的连络先 → /api/contacts/<id>（只读选中那条，与旧页相同）
// 页头 = useNsTaskChrome（与 To-do 同一批接口）。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAreaChanges } from "../../../orbit-change-watch";
import { memoPage, type MemoRow } from "../../../orbit-2026/memo/memo-model";
import { initials } from "../../../orbit-2026/ui/Basics";
import type { NsText } from "../../ns-text";
import { useNsTaskChrome, type NsTaskChrome } from "../tasks-live";
import type { NsMemoDetail, NsMemoKind, NsMemoRow, NsMemoScope, NsMemoVM } from "./memo-vm";

const PLAN: NsText = { ja: "プラン", zh: "计划", en: "Plan" };
const VOICE: NsText = { ja: "音声由来", zh: "来自语音", en: "From voice" };
const NONE: NsText = { ja: "関連なし", zh: "无关联", en: "None" };
const PEOPLE: NsText = { ja: "{n} 人", zh: "{n} 人", en: "{n} people" };
const NEEDS_ONE: NsText = { ja: "面談メモと連絡先1人が必要です", zh: "需要面谈笔记和 1 位联系人", en: "Needs a meeting note and one contact" };

const kindOf = (raw: unknown): NsMemoKind => (raw === "meeting" ? "meeting" : raw === "voice" ? "voice" : "free");
const md = (iso: string) => { const d = new Date(iso); return Number.isFinite(d.getTime()) ? `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, "0")}` : ""; };
const strip = (s: string) => s.replace(/^@/u, "").trim();
function weekStarts(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return { week: start.getTime(), last: start.getTime() - 7 * 86_400_000 };
}

export function nsMemoRow(row: MemoRow, ws = weekStarts()): NsMemoRow {
  const kind = kindOf(row.noteKind);
  const firstContact = row.mentions.find((m) => (m.entityType ?? "contact") === "contact" && m.contactId);
  const firstEvent = row.mentions.find((m) => m.entityType === "event" && m.eventId);
  const at = Date.parse(row.updatedAt);
  return {
    id: row.id, title: row.title, kind,
    tag: row.usedForPlan ? { label: PLAN, kind: "goal" } : kind === "voice" ? { label: VOICE, kind: "plain" } : null,
    excerpt: row.body.replace(/\s+/gu, " ").trim(),
    rel: firstContact ? { kind: "person", initial: initials(strip(firstContact.displayText)) || "·", name: strip(firstContact.displayText), seed: firstContact.contactId }
      : firstEvent ? { kind: "icon", icon: "ticket", label: strip(firstEvent.displayText) }
      : row.contactIds.length ? { kind: "icon", icon: "users", label: { t: PEOPLE, p: { n: row.contactIds.length } } }
      : { kind: "icon", icon: "note", label: NONE },
    date: md(row.updatedAt),
    group: at >= ws.week ? "week" : at >= ws.last ? "last" : "older",
  };
}

function detailOf(row: MemoRow, names: Record<string, string>): NsMemoDetail {
  const kind = kindOf(row.noteKind);
  const mentions = [...row.mentions].sort((a, b) => a.start - b.start);
  const body: NsMemoDetail["body"] = [];
  let at = 0;
  for (const m of mentions) {
    if (m.start > at) body.push({ text: row.body.slice(at, m.start) });
    const href = m.entityType === "event" && m.eventId ? `/app/events/${encodeURIComponent(m.eventId)}` : m.contactId ? `/app/contacts/${encodeURIComponent(m.contactId)}` : null;
    body.push({ at: m.displayText, href });
    at = m.end;
  }
  if (at < row.body.length) body.push({ text: row.body.slice(at) });
  const links: NsMemoDetail["links"] = [];
  const seen = new Set<string>();
  for (const m of mentions) {
    if (m.entityType === "event" && m.eventId) { if (!seen.has(`e:${m.eventId}`)) { seen.add(`e:${m.eventId}`); links.push({ kind: "event", id: m.eventId, name: strip(m.displayText) }); } }
    else if (m.contactId && !seen.has(`c:${m.contactId}`)) { seen.add(`c:${m.contactId}`); const name = strip(m.displayText); links.push({ kind: "person", id: m.contactId, initial: initials(name) || "·", name }); }
  }
  for (const id of row.contactIds) if (!seen.has(`c:${id}`) && names[id]) { seen.add(`c:${id}`); links.push({ kind: "person", id, initial: initials(names[id]!) || "·", name: names[id]! }); }
  const eligible = row.contactIds.length === 1;
  return { id: row.id, title: row.title, kind, updated: md(row.updatedAt), body, links, plan: kind === "meeting" ? { on: Boolean(row.usedForPlan), sub: row.usedForPlan || eligible ? "" : NEEDS_ONE } : null };
}

const dataOf = (value: unknown): Record<string, unknown> | null => (typeof value === "object" && value !== null && "data" in value ? ((value as { data: unknown }).data as Record<string, unknown> | null) : null);

export interface NsMemoLive { vm: NsMemoVM | null; chrome: NsTaskChrome; loadMore: () => void; failed: boolean; retry: () => void }

export function useNsMemoLive(scope: NsMemoScope, query: string, selectedId: string | null): NsMemoLive {
  const chrome = useNsTaskChrome();
  const [state, setState] = useState<{ key: string; rows: MemoRow[]; total: number; cursor?: string; loading: boolean; failed: boolean; ready: boolean }>({ key: "", rows: [], total: 0, loading: true, failed: false, ready: false });
  const key = JSON.stringify([scope, query.trim()]);
  const gen = useRef(0);
  const ref = useRef(state);
  ref.current = state;
  const read = useCallback(async (more: boolean) => {
    const cur = ref.current;
    if (more && (!cur.cursor || cur.loading)) return;
    const g = ++gen.current;
    setState((s) => (more ? { ...s, loading: true } : s.key === key ? { ...s, loading: true } : { key, rows: [], total: 0, loading: true, failed: false, ready: false }));
    try {
      const params = new URLSearchParams({ limit: "20", noteKind: scope });
      if (query.trim()) params.set("q", query.trim());
      if (more && cur.cursor) params.set("cursor", cur.cursor);
      const response = await fetch(`/api/notes?${params}`, { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error(String(response.status));
      const page = memoPage(dataOf(await response.json()));
      if (!page) throw new Error("invalid");
      if (g !== gen.current) return;
      setState((s) => ({ key, rows: more ? [...s.rows, ...page.notes.filter((n) => !s.rows.some((r) => r.id === n.id))] : page.notes, total: page.total, cursor: page.nextCursor, loading: false, failed: false, ready: true }));
    } catch {
      if (g === gen.current) setState((s) => ({ ...s, key, loading: false, failed: true, ready: true }));
    }
  }, [key, scope, query]);
  useEffect(() => { void read(false); }, [read]);
  useAreaChanges(["memo"], () => { void read(false); });

  // 选中那条：没在正文里 @ 的连络先读名字。
  const selectedRow = state.rows.find((r) => r.id === selectedId) ?? state.rows[0] ?? null;
  const missing = selectedRow ? selectedRow.contactIds.filter((id) => !selectedRow.mentions.some((m) => m.contactId === id)).slice(0, 20) : [];
  const missingKey = missing.join("\u0000");
  const [names, setNames] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!missing.length) return;
    const controller = new AbortController();
    void Promise.all(missing.map(async (id) => {
      try {
        const response = await fetch(`/api/contacts/${encodeURIComponent(id)}`, { credentials: "same-origin", signal: controller.signal });
        const contact = response.ok ? (dataOf(await response.json())?.contact as { id?: string; displayName?: string } | undefined) : undefined;
        return contact?.id === id && typeof contact.displayName === "string" ? [id, contact.displayName] as const : null;
      } catch { return null; }
    })).then((entries) => { if (!controller.signal.aborted) setNames((n) => ({ ...n, ...Object.fromEntries(entries.filter((e): e is readonly [string, string] => e !== null)) })); });
    return () => controller.abort();
  }, [missingKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const vm = useMemo((): NsMemoVM | null => {
    if (!state.ready || state.key !== key) return null;
    const ws = weekStarts();
    return {
      rows: state.rows.map((r) => nsMemoRow(r, ws)), total: state.total, more: Boolean(state.cursor),
      selected: selectedRow ? detailOf(selectedRow, names) : null,
      empty: !state.failed && state.total === 0 && scope === "all" && !query.trim(),
      side: chrome.side ? { head: chrome.side.head, openTotal: chrome.side.openTotal, designOnly: false } : null,
      designOnly: false,
    };
  }, [state, key, selectedRow, names, chrome.side, scope, query]);
  const last = useRef<NsMemoVM | null>(null);
  if (vm) last.current = vm;
  return { vm: vm ?? last.current, chrome, loadMore: () => { void read(true); }, failed: state.failed, retry: () => { void read(false); } };
}
