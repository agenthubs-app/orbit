import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("live calendar reads the initial URL mode and defaults unknown modes to month", async () => {
  const store = globalThis as typeof globalThis & { __calendarSearch?: string; __calendarRead?: unknown };
  const result = await build({
    stdin: { contents: `export {NsCalendarScreen} from './app/(app)/app/orbit-ns/tasks/calendar/NsCalendarScreen';`, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, packages: "external", format: "cjs", write: false, outdir: "/tmp/W1b-calendar-build", jsx: "automatic", loader: { ".css": "empty", ".module.css": "empty" },
    plugins: [{ name: "calendar-initial-mode", setup(b) {
      b.onResolve({ filter: /(?:next\/navigation|orbit-language-context|calendar-live|NsShell|ns-ui|task-frame|calendar-overlays|ns-overlay)$/ }, a => ({ path: a.path, namespace: "calendar-test" }));
      b.onLoad({ filter: /.*/, namespace: "calendar-test" }, a => ({ contents:
        a.path.endsWith("next/navigation") ? `export const useSearchParams=()=>new URLSearchParams(globalThis.__calendarSearch);export const useRouter=()=>({});export const usePathname=()=>'/app/tasks';export const useParams=()=>({});` :
        a.path.endsWith("NsShell") ? `export const NsShell=()=>null;` :
        a.path.endsWith("ns-ui") ? `export const useNsText=()=>()=>'';` :
        a.path.endsWith("task-frame") ? `export const I=()=>null;export const nsDayTitle=()=>'';export const nsMonthTitle=()=>'';export const nsShortDay=()=>'';export const nsWeekTitle=()=>'';export const nsWeekday=()=>'';export const NsDecCard=()=>null;export const NsNextCard=()=>null;export const NsTaskHeadD=()=>null;export const NsTaskToast=()=>null;export const NsTaskTopM=()=>null;export const TASK_RCOL={};export const go=()=>({});export const useNsTaskSide=()=>({});` :
        a.path.endsWith("calendar-overlays") ? `export const useNsCalendarOverlays=()=>({});` :
        a.path.endsWith("ns-overlay") ? `export const useMobile=()=>false;` :
        a.path.endsWith("orbit-language-context") ? `export const useOrbitLanguage=()=>({language:'ja'});` :
        // Stop at the real screen's read boundary, before unrelated calendar presentation.
        `export const useNsCalendarLive=(date,mode,language)=>{globalThis.__calendarRead={date,mode,language};throw Error('calendar-read-boundary');};`, loader: "tsx" }));
    } }],
  });
  const mod = { exports: {} as { NsCalendarScreen: React.ComponentType<{ initialDate: string }> } };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(createRequire(resolve("package.json")), mod, mod.exports);
  try {
    for (const [search, mode] of [["tab=calendar&mode=week", "week"], ["mode=day", "day"], ["mode=month", "month"], ["", "month"], ["mode=invalid", "month"]]) {
      store.__calendarSearch = search;
      assert.throws(() => renderToStaticMarkup(createElement(mod.exports.NsCalendarScreen, { initialDate: "2026-12-02" })), /calendar-read-boundary/);
      assert.deepEqual(store.__calendarRead, { date: "2026-12-02", mode, language: "ja" });
      assert.equal(store.__calendarSearch, search);
    }
  } finally {
    delete store.__calendarSearch;
    delete store.__calendarRead;
  }
});
