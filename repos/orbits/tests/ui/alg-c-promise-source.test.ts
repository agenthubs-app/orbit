import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";

async function homeTodo() {
  const code = await build({stdin: {contents: `export { homeTodo } from './app/(app)/app/orbit-ns/home/home-live';`, resolveDir: process.cwd(), loader: "tsx"},
    outfile: "/private/tmp/ALG-C/home-todo.cjs", bundle: true, packages: "external", format: "cjs", write: false, loader: {".css": "empty"}, jsx: "automatic", logLevel: "silent",
    plugins: [{name: "home-source", setup(b) {
      b.onLoad({filter: /home-live\.ts$/}, args => ({contents: readFileSync(args.path, "utf8") + '\nexport {homeTodo};', loader: "tsx", resolveDir: resolve(args.path, "..")}));
      b.onResolve({filter: /(?:use-home-resource|HomeCards|orbit-language-context|next-auth\/react)$/}, args => ({path: args.path, namespace: "stub"}));
      b.onLoad({filter: /.*/, namespace: "stub"}, args => ({contents: args.path.endsWith("use-home-resource") ? 'export const useHomeResource=()=>null;' : args.path.endsWith("HomeCards") ? 'export const useSecretaryPreview=()=>null;export const useGuideProgress=()=>null;' : args.path.endsWith("orbit-language-context") ? 'export const useOrbitLanguage=()=>({language:"ja"});' : 'export const useSession=()=>null;', loader: "js"}));
    }}]});
  const mod = {exports: {} as {homeTodo: (data: unknown, now: Date) => {rows: {tag: unknown}[]}}};
  new Function("require", "module", "exports", code.outputFiles[0]!.text)(createRequire(resolve("package.json")), mod, mod.exports);
  return mod.exports.homeTodo;
}
test("home does not call manual followups promises; only verified commitment provenance gets the tag", async () => {
  const map = await homeTodo();
  const items = [{key: "manual", kind: "task", source: "task", taskId: "t1", titlePreview: "Follow up", overdue: false},
    {key: "suggested", kind: "lifecycle", source: "relationship_task", taskId: "t2", titlePreview: "Suggested action", overdue: false},
    {key: "promised", kind: "task", source: "task", taskId: "t3", titlePreview: "Send agreed brief", overdue: false, isPromise: true}];
  const result = map({followups: {items}, nextMoves: {items: []}, counts: {followups: 3, nextMoves: 0}}, new Date());
  assert.equal(result.rows[0]!.tag, null);
  assert.equal(result.rows[1]!.tag, null);
  assert.deepEqual(result.rows[2]!.tag, {ja: "約束", zh: "约定", en: "Promise"});
});
