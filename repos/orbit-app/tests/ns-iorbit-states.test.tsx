import assert from "node:assert/strict";
import test from "node:test";
import type { Browser } from "playwright";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

let script: string;
let browser: Browser;
test.before(async () => {
  script = await bundleScenarios(`
import React from "react";
import { createRoot } from "react-dom/client";
import { NsIOrbitGeneration, NsIOrbitEvidence } from "./src/ns/pages/iorbit/NsIOrbitAnswerStates";

import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { Pressable, Text } from "react-native";
import { NsIOrbitReferencePanel } from "./src/ns/pages/iorbit/NsIOrbitReferencePanel";
import { NsIOrbitConversationActions } from "./src/ns/pages/iorbit/NsIOrbitConversationActions";
function ConversationScenario() {
  const [title, setTitle] = React.useState("CFO Night");
  const [open, setOpen] = React.useState(true);
  const [confirm, setConfirm] = React.useState(false);
  const item = { id: "s1", title, pinned: false, source: "session" };
  return <>
    <Pressable accessibilityRole="button" onPress={() => setOpen(true)}><Text>{title}</Text></Pressable>
    <NsIOrbitConversationActions selected={open ? item : null} onClose={() => setOpen(false)}
      onPin={() => {}} onRename={(_, name) => { setTitle(name); window.renamed = name; }}
      onDelete={() => setConfirm(true)} confirmDelete={confirm ? item : null}
      deleting={false} onConfirmDelete={() => { setConfirm(false); window.deleted = item.id; }} onCancelDelete={() => setConfirm(false)} />
  </>;
}
function Scenario() {
  if (window.uiFixture.conversationActions) return <ConversationScenario />;
  if (window.uiFixture.referencePicker) return <NsIOrbitReferencePanel query="高橋" kind={null} onKind={() => {}}
    groups={[{ type: "contact", more: false, items: [{ type: "contact", id: "c1", name: "高橋 美咲", detail: {} }] }]}
    missing={["memo"]} onDone={items => { window.picked = items.map(item => item.id); }} onClose={() => {}} />;
  return <>
    <NsIOrbitGeneration stage="web" onStop={() => { window.stopped = true; }} />
    <NsIOrbitEvidence rows={[{ id: "note:1", icon: "note", title: "面談のメモ", href: "/notes/1" }]}
      onOpen={href => { window.opened = href; }} />
  </>;
}
createRoot(document.getElementById("root")).render(<SafeAreaProvider initialMetrics={initialWindowMetrics}><Scenario /></SafeAreaProvider>);
`);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

test("the supplied generation stage renders and Stop delegates once", async t => {
  const page = await openScenario(browser, script, {});
  t.after(() => page.close());
  await page.getByText("ウェブページを読んでいます…", { exact: true }).waitFor();
  await page.getByRole("button", { name: "停止", exact: true }).click();
  assert.equal(await page.evaluate(() => (window as unknown as { stopped: boolean }).stopped), true);
});

test("evidence opens on demand and navigates to the supplied source", async t => {
  const page = await openScenario(browser, script, {});
  t.after(() => page.close());
  assert.equal(await page.getByRole("link", { name: "面談のメモ" }).count(), 0);
  await page.getByRole("button", { name: "根拠を見る" }).click();
  await page.getByRole("link", { name: "面談のメモ" }).click();
  assert.equal(await page.evaluate(() => (window as unknown as { opened: string }).opened), "/notes/1");
  await page.getByRole("button", { name: "根拠を閉じる" }).click();
  assert.equal(await page.getByRole("link", { name: "面談のメモ" }).count(), 0);
});

test("reference selection can be applied while a failed category is identified", async t => {
  const page = await openScenario(browser, script, { referencePicker: true });
  t.after(() => page.close());
  await page.getByText("メモは今回読めませんでした。少し後でもう一度。").waitFor();
  await page.getByRole("checkbox", { name: "高橋 美咲" }).click();
  await page.getByRole("button", { name: "完了（1）" }).click();
  assert.deepEqual(await page.evaluate(() => (window as unknown as { picked: string[] }).picked), ["c1"]);
});

test("conversation sheet can rename, then confirm deletion through the original callbacks", async t => {
  const page = await openScenario(browser, script, { conversationActions: true });
  t.after(() => page.close());
  await page.getByRole("button", { name: "名前を変更" }).click();
  await page.getByRole("textbox").fill("CFO Night 12/11 の判断");
  await page.getByRole("button", { name: "保存" }).click();
  assert.equal(await page.evaluate(() => (window as unknown as { renamed: string }).renamed), "CFO Night 12/11 の判断");
  await page.getByRole("button", { name: "CFO Night 12/11 の判断" }).click();
  await page.getByRole("button", { name: "削除", exact: true }).click();
  await page.getByRole("button", { name: "削除する", exact: true }).click();
  assert.equal(await page.evaluate(() => (window as unknown as { deleted: string }).deleted), "s1");
});
