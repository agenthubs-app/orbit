import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { homeDecisions, homeWeek, homeWeekWindow, homeWeekPath, homeNotes, homeFallbackMoves, homeNextMove } from "../../app/(app)/app/orbit-ns/home/home-widgets-model";
import { homeWidgetsFixture } from "../../shared/mock/ns-design/home-widgets";
import type { TodoPageContract } from "../../shared/contract/todo-page";

const now = new Date(2026, 10, 25, 12);
const page = (): TodoPageContract => ({ date: "2026-11-25", timeZone: "Asia/Tokyo", asOf: now.toISOString(), counts: { decisions: 7, nextMoves: 3, followups: 0, overdue: 0 }, countsCapped: { decisions: false, nextMoves: false }, decisions: { items: [], next: {} }, nextMoves: { items: [], next: {} }, followups: { items: [], next: {} }, sources: { task_suggestion: "ok", agent_action: "ok", plan_pending: "ok", entity_draft: "ok", contact_draft: "ok", completion_question: "ok", agent_signal: "ok", plan_today_chance: "ok", relationship_task: "ok", task: "ok" } });
const decision = (source: "task_suggestion" | "plan_pending" | "completion_question" | "entity_draft", actions: readonly ("accept" | "dismiss" | "open")[], reasonPreview?: string) => ({ key: `${source}:id`, source, sourceId: "id", titlePreview: "Title", createdAt: now.toISOString(), contactNamePreview: "Contact", actions, reasonPreview });
test("decisions preserve total, cap at two and respect source actions and description fallback", () => {
  const data = page(); data.decisions.items = [decision("task_suggestion", ["accept"], "Reason"), decision("plan_pending", ["dismiss"]), decision("completion_question", [])];
  const result = homeDecisions(data);
  assert.equal(result.total, 7); assert.equal(result.items.length, 2);
  assert.equal(result.items[0]!.sub, "Reason"); assert.equal(result.items[0]!.yes?.action, "accept"); assert.equal(result.items[0]!.no, null);
  assert.equal(result.items[1]!.sub, "Contact"); assert.equal(result.items[1]!.yes, null); assert.equal(result.items[1]!.no?.action, "dismiss");
  data.decisions.items = [decision("completion_question", ["accept", "dismiss"]), decision("entity_draft", [])];
  assert.ok(homeDecisions(data).items.every(row => !row.yes && !row.no));
  data.decisions.items = [decision("entity_draft", ["open"])]; assert.equal(homeDecisions(data).items[0]!.yes?.href, "/app/agent");
});
test("schedule uses local Monday bounds, excludes cancelled and ended, sorts and caps at four", () => {
  const { from, to } = homeWeekWindow(now); assert.equal(from.getDay(), 1); assert.equal(from.getHours(), 0); assert.equal(to.getDay(), 1); assert.equal(to.getDate() - from.getDate(), 7);
  const item = (id: string, day: number, hour: number, extra = {}) => ({ id, sourceId: id, title: id, kind: "personal" as const, state: "upcoming", startsAt: new Date(2026, 10, day, hour).toISOString(), endsAt: new Date(2026, 10, day, hour + 1).toISOString(), ...extra });
  const result = homeWeek({ scheduleItems: [item("later", 29, 15), item("cancelled", 26, 15, { state: "cancelled" }), item("past", 25, 10), item("next-week", 30, 15), item("tomorrow", 26, 15, { allDay: true }), item("today", 25, 16, { location: "Office" }), item("3", 27, 15), item("4", 28, 15)] }, now);
  assert.equal(result.total, 5); assert.equal(result.items.length, 4); assert.deepEqual(result.items.map(row => row.key), ["today", "tomorrow", "3", "4"]);
  assert.equal(result.items[0]!.sub, "Office"); assert.equal((result.items[0]!.date as any).ja, "今日"); assert.equal((result.items[1]!.time as any).ja, "終日");
  const path = new URL(homeWeekPath(now, "ja"), "http://local"); assert.equal(path.searchParams.get("from"), from.toISOString()); assert.equal(path.searchParams.get("to"), to.toISOString());
});
test("notes cap three, title from first body line, plan tag, actual associations and no relation", () => {
  const note = (id: string, extra = {}) => ({ id, title: "", body: "First line\nSecond", updatedAt: now.toISOString(), contactIds: [], eventIds: [], mentions: [], ...extra });
  const result = homeNotes({ total: 14, notes: [note("one", { usedForPlan: true, mentions: [{ contactId: "c", displayText: "@Alice" }] }), note("two", { eventIds: ["event"] }), note("three"), note("four")] });
  assert.equal(result.total, 14); assert.equal(result.items.length, 3); assert.equal(result.items[0]!.title, "First line"); assert.equal(new URL(result.items[0]!.href, "http://local").searchParams.get("memo"), "one"); assert.equal(result.items[0]!.plan, true); assert.equal(result.items[0]!.relation.name, "Alice"); assert.equal(result.items[1]!.relation.eventId, "event"); assert.equal((result.items[2]!.relation.name as any).ja, "関連なし");
});
test("next step keeps task binding and follows Task fallback priority", () => {
  const move = homeNextMove({ key: "task:id", source: "task", sourceId: "id", titlePreview: "Next", createdAt: now.toISOString(), draftAvailable: false, taskId: "task" });
  assert.equal(move.primary.kind, "draft"); assert.equal(move.taskId, "task"); assert.equal(move.draft, null);
  assert.equal(homeNextMove({ key: "task:id", source: "task", sourceId: "id", titlePreview: "Next", createdAt: now.toISOString(), draftAvailable: true, taskId: "task", sample: true }).taskId, null);
  assert.equal(homeFallbackMoves({ completeness: { card: { items: [{ key: "seeking", done: false }] } } }, null, null, now)[0]!.key, "fb:seeking");
  assert.equal(homeFallbackMoves(null, null, null, now)[0]!.key, "fb:scan-first");
});
async function presenter() {
  const result = await build({ stdin: { contents: `export {HomeWidgetCard} from './app/(app)/app/orbit-ns/home/HomeWidgets';`, resolveDir: process.cwd(), loader: "tsx" }, bundle: true, packages: "external", format: "cjs", write: false, outdir: "/tmp/W1-test-build", loader: { ".css": "empty", ".module.css": "empty" }, jsx: "automatic", logLevel: "silent", plugins: [{ name: "boundaries", setup(b) {
    b.onResolve({ filter: /(?:ns-ui|ns-avatar|next\/navigation|next\/link|todo-overlays)$/ }, a => ({ path: a.path, namespace: "stub" }));
    b.onLoad({ filter: /.*/, namespace: "stub" }, a => ({ contents: a.path.endsWith("ns-ui") ? `import {nsText} from ${JSON.stringify(resolve("app/(app)/app/orbit-ns/ns-text.ts"))};export const useNsText=()=>(x,p)=>nsText(x,'ja',p);export const I=({n})=><svg data-icon={n}/>;` : a.path.endsWith("ns-avatar") ? `export const Av=({t})=><span>{t}</span>;` : a.path.endsWith("navigation") ? `export const useRouter=()=>({push(){}});export const usePathname=()=>"/app/home";` : a.path.endsWith("todo-overlays") ? `export const draftLayers=()=>({});` : `export default ({children,href,prefetch,...props})=><a href={href} {...props}>{children}</a>;`, loader: "tsx", resolveDir: process.cwd() }));
  } }] });
  const mod = { exports: {} as any }; new Function("require", "module", "exports", result.outputFiles[0]!.text)(createRequire(resolve("package.json")), mod, mod.exports); return mod.exports.HomeWidgetCard;
}
test("each card renders success, empty, loading header and a read failure with retry on desktop/mobile", async () => {
  const Card = await presenter(); const full = homeWidgetsFixture("full"), empty = homeWidgetsFixture("empty");
  for (const mobile of [false, true]) for (const widget of ["pending", "week", "memo", "nextAction"] as const) {
    const render = (state: unknown) => renderToStaticMarkup(createElement(Card, { widget, mobile, state, retry() {}, actions: { draft() {}, async decide() {}, async complete() {} } }));
    const ready = render(full[widget]); assert.match(ready, /すべて/); assert.doesNotMatch(ready, /再試行/);
    const blank = render(empty[widget]); assert.doesNotMatch(blank, /すべて/); assert.doesNotMatch(blank, /aria-busy="true"/);
    if (widget === "nextAction") { assert.match(blank, /求めていること/); assert.doesNotMatch(blank, />完了</); assert.match(ready, /下書きを開く/); }
    else assert.match(blank, /ありません/);
    const failed = render({ kind: "error" }); assert.match(failed, /role="alert"/); assert.match(failed, /再試行/); assert.doesNotMatch(failed, /すべて/);
    const loading = render({ kind: "loading" }); assert.match(loading, /bone/); assert.doesNotMatch(loading, /すべて/);
    if (widget === "pending" || widget === "week" || mobile && widget === "memo") assert.match(loading, /data-ns-count-slot="" aria-busy="true"/);
  }
});
