import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const repoRoot = new URL("..", import.meta.url).pathname;
// NS iOrbit（2026-11-30）：视图 = src/ns/pages/iorbit/NsIOrbitViews.tsx + src/ns/iorbit-components.tsx（画板 7–10），会话操作 = NsIOrbitActions.tsx。
const view = ["src/ns/pages/iorbit/NsIOrbitViews.tsx", "src/ns/iorbit-components.tsx", "src/ns/pages/iorbit/NsIOrbitActions.tsx"].map((file) => readFileSync(join(repoRoot, file), "utf8")).join("\n");
const controller = readFileSync(join(repoRoot, "src/screens/ai/AiScreen.tsx"), "utf8");
const japanese = readFileSync(join(repoRoot, "src/i18n/iorbit-r21/ja.ts"), "utf8");

test("NS iOrbit is a tab page (shell + iOrbit 页名) with the 会話 list as its own full page", () => {
  assert.match(view, /<NsTabScreen testID="ns-iorbit" tab="iorbit"/u);
  assert.match(view, /<NsTabBar active="iorbit" \/>/u);
  assert.match(view, /back=\{\{ label: t\("ai\.ns\.back"\), onPress: p\.onBack \}\}/u);
  assert.match(controller, /setHistoryOpen\(true\)/u);
  assert.doesNotMatch(view, /edgeExit|gesture\.x0 < 54/u, "2026-11-20: no left-edge swipe");
});

test("12-05 suggestion cards are explicit sends and the composer keeps its draft until sent", () => {
  // 全屏层（画板 19–26）：四种数据卡（ns-iorbit-suggest），プラン 打开新目标，其余发对应问题。
  assert.match(controller, /nsSuggestCards\(suggestions, fs, \(key\) => \{/u);
  assert.match(controller, /sendMessage\(key === "follow" \? fs\.qFollow : key === "tasks" \? fs\.qTasks : fs\.qEvents\)/u);
  assert.match(controller, /onChangeText: \(value\) => \{ if \(owns\(\)\) \{ navigationLock\.current = false; setDraftMessage\(value\); \} \}/u);
  assert.match(controller, /sendDisabled: !draftMessage\.trim\(\) \|\| aiOffline/u);
  assert.match(controller, /navigationLock\.current/u);
});

test("R21 history has a real search, pagination, pin and delete confirmation", () => {
  assert.match(view, /<NsSearchBox testID="ns-iorbit-search" value=\{p\.query\}/u);
  assert.match(controller, /onEndReached=\{historyHasMore && historyQuerySettled && !historyPaging \? \(\) => \{ void loadMoreHistory\(\); \} : undefined\}/u);
  assert.match(view, /onLongPress=\{p\.onActions \? \(\) => p\.onActions\?\.\(it\.id\) : undefined\}/u);
  assert.match(view, /<ActionSheet visible=\{selected !== null\}/u);
  assert.match(view, /<ConfirmDialog visible=\{confirmDelete !== null\}/u);
  assert.match(controller, /serverSearchState/u);
});

test("R21 history surfaces server pin limit and a server-acknowledged undo", () => {
  assert.match(controller, /result\.code === "PIN_LIMIT"/u);
  assert.match(controller, /deleteAiSession\(client, item\.id/u);
  assert.match(controller, /restoreAiSession\(client, id, token\)/u);
  assert.match(controller, /toast\.success\(iorbitR21Copy\[locale\.language\]\.deleted, \{ undo:/u);
  assert.match(japanese, /undo: "削除を元に戻す"/u);
});

test("NS iOrbit drops the old プラン entries (新稿没有；プラン 在 Task)", () => {
  assert.doesNotMatch(view, /planIntakes|planGoals/u);
});

test("R21 offline history never enables an offline send and says why", () => {
  assert.match(controller, /aiOffline \? nsOfflineLine : null/u);
  assert.match(controller, /\$\{r21\.offline\} ·/u);
  assert.match(controller, /iorbitR21Copy\[locale\.language\]\.syncPending/u);
  assert.match(controller, /timeZone: "Asia\/Tokyo"/u);
});
