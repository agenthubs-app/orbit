import assert from "node:assert/strict";
import test from "node:test";
import type { Browser } from "playwright";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

// Exercise the real private presenters and kit controls. API/CAS receipts and
// native permission/OAuth boundaries have separate tests; these are not device evidence.
const entry = `
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { AccountEditorContent } from "./tests/fixtures/legacy-me/AccountEditorContent";
import { AccountPreviewContent } from "./src/account/AccountPreviewContent";
import { NsSettingsIndexView } from "./src/ns/pages/settings/NsSettingsIndexView";
import { NsAppearanceView } from "./src/ns/pages/settings/NsAppearanceView";
import { NsProfileView } from "./src/ns/pages/settings/NsProfileView";
import { SP_PROFILE, SP_SELF } from "./fixtures/ns-settings-profile-mobile";
import { AccountSuggestionsContent } from "./src/account/AccountSuggestionsContent";
import { createTranslator } from "./src/i18n/messages";
import { openProfileEditSession } from "./src/data/profile-edit-session";
import { demoAccountProfiles } from "../orbits/shared/mock/demo-world/account";
const t = createTranslator("ja");
window.accountActions = [];
const record = value => window.accountActions.push(value);
function Editor() {
  const profile = demoAccountProfiles.complete.profile;
  const [draft, setDraft] = useState(() => openProfileEditSession({actorId:"browser",apiOrigin:"http://fixture"}, profile).draft);
  return <><AccountEditorContent draft={draft} t={t} patch={fields => setDraft(value => ({...value,...fields}))} onTags={field=>record(field)} />
    <section aria-label="preview"><AccountPreviewContent profile={{...profile,...draft}} t={t} /></section></>;
}
function Settings() {
  const [language, setLanguage] = useState("ja");
  const [appearance, setAppearance] = useState("system");
  return <>
    <NsSettingsIndexView language={language} self={SP_SELF} tier={null} onBack={()=>{}} onOpen={record} onSelf={()=>record("/profile")} onLogout={()=>record("logout")} />
    <NsAppearanceView language={language} choice={appearance} onLanguage={setLanguage} onTheme={setAppearance} onBack={()=>{}} showStyleOptions={false} />
  </>;
}
function MyPage() {
  return <NsProfileView language="ja" vm={SP_PROFILE} actions={{ onBack(){}, onEdit(){ record("/profile/edit"); }, onAvatar(){}, onSuggestions(){}, onAttendingAll(){}, onHostedAll(){}, onInvite(){ record("/contacts/new/invite"); } }} />;
}
const initialCards = [{id:"one",name:"佐藤 健一",company:"Orbit",source:"chat",target:"self",createdAt:"2026-10-07",fields:[{id:"one:role",key:"role",label:"役職",current:"担当",proposed:"責任者",value:"責任者"},{id:"one:bio",key:"bio",label:"自己紹介",current:"",proposed:"製造業の導入支援",value:"製造業の導入支援"}]},
  {id:"two",name:"佐藤 健一",company:"Orbit",source:"activity",target:"self",createdAt:"2026-10-07",fields:[{id:"two:company",key:"organization",label:"会社",current:"旧会社",proposed:"新会社",value:"新会社"}]}];
function Suggestions() {
  const [cards,setCards] = useState(initialCards); const [selected,setSelected] = useState(new Set()); const [filter,setFilter] = useState("all");
  return <AccountSuggestionsContent cards={cards} t={t} selected={selected} filter={filter} busy={Boolean(window.uiFixture.busy)} onFilter={setFilter}
    onSelect={id=>setSelected(values=>{const next=new Set(values);next.has(id)?next.delete(id):next.add(id);return next;})}
    onDismiss={id=>setCards(values=>values.map(card=>({...card,fields:card.fields.filter(field=>field.id!==id)})).filter(card=>card.fields.length))}
    onAll={id=>setSelected(values=>new Set([...values,...cards.find(card=>card.id===id).fields.map(field=>field.id)]))}
    onApply={()=>record([...selected].sort())} onEntry={record} />;
}
const View = window.uiFixture.scenario === "editor" ? Editor : window.uiFixture.scenario === "settings" ? Settings : window.uiFixture.scenario === "profile" ? MyPage : Suggestions;
createRoot(document.getElementById("root")).render(<View />);
`;
let script: string;
let browser: Browser;
test.before(async () => { script = await bundleScenarios(entry, [{ name: "account-view-boundaries", setup(plugin) {
  plugin.onResolve({ filter: /^react-native-safe-area-context$/ }, () => ({ path: require.resolve("./helpers/stubs/react-native-safe-area-context.js") }));
  plugin.onResolve({ filter: /^zod$/ }, () => ({ path: require.resolve("zod") }));
} }]); browser = await launch(); });
test.after(async () => { await browser?.close(); });

test("R18a editor controls update the public preview and visibility without exposing handles", { timeout: 15000 }, async t => {
  const page = await openScenario(browser, script, { scenario: "editor" }); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  const preview = page.getByRole("region", { name: "preview" });
  await page.getByLabel("会社", { exact: true }).fill("新しい会社");
  await preview.getByText(/新しい会社/).waitFor();
  await page.getByRole("switch").first().click();
  assert.equal(await preview.getByText(/新しい会社/).count(), 0);
  await page.getByRole("switch").first().click();
  await preview.getByText(/新しい会社/).waitFor();
  assert.equal(await preview.getByText(/@/).count(), 0);
  await preview.getByText(/人脈の相手と、申し込んだイベントの主催者だけに表示されます。/).waitFor();
});

test("NS settings selects one language and one theme and opens the account settings destinations", { timeout: 15000 }, async t => {
  const page = await openScenario(browser, script, { scenario: "settings" }); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  const radio = (name: string) => page.getByRole("radio", { name, exact: true });
  // React Native Web displays the selection ring but does not forward Pressable's native accessibilityState.
  const selected = (name: string) => radio(name).evaluate(node => getComputedStyle(node).boxShadow !== "none");
  for (const language of ["日本語", "English", "简体中文"]) await radio(language).waitFor();
  assert.equal(await selected("日本語"), true);
  await radio("English").click();
  assert.equal(await selected("English"), true);
  assert.equal(await selected("日本語"), false);
  assert.equal(await page.getByRole("radio").count(), 6);
  const themes = ["Light", "Dark", "System"];
  for (const theme of themes) {
    await radio(theme).click();
    const states = await Promise.all(themes.map(selected));
    assert.deepEqual(states, themes.map(value => value === theme));
  }
  for (const key of ["appearance", "iorbit", "tasks", "integrations", "permissions"]) await page.getByTestId("ns-settings-index-" + key).click();
  assert.deepEqual(await page.evaluate(() => (window as unknown as { accountActions: unknown[] }).accountActions), ["/settings/appearance", "/settings/iorbit", "/settings/tasks", "/settings/integrations", "/account/permissions"]);
});

test("R18a suggestions select individual fields, dismiss and filter present sources", { timeout: 15000 }, async t => {
  const page = await openScenario(browser, script, { scenario: "suggestions" }); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  const apply = page.getByRole("button", { name: "✓ した項目を反映", exact: true });
  assert.equal(await apply.isDisabled(), true);
  await page.getByRole("button", { name: "役職を採用", exact: true }).click();
  await apply.click();
  assert.deepEqual(await page.evaluate(() => (window as unknown as { accountActions: unknown[] }).accountActions), [["one:role"]]);
  await page.getByRole("button", { name: "自己紹介を見送る", exact: true }).click();
  assert.equal(await page.getByText("製造業の導入支援", { exact: true }).count(), 0);
  await page.getByRole("button", { name: /アクティビティ.*1/ }).click();
  assert.equal(await page.getByTestId("account-suggestion-card").count(), 1);
  assert.equal(await page.getByRole("button", { name: /新しい名刺/ }).count(), 0);
});

test("NS profile invite opens only the invite flow", { timeout: 15000 }, async t => {
  const page = await openScenario(browser, script, { scenario: "profile" }); t.after(() => page.close());
  page.setDefaultTimeout(3000);
  await page.getByTestId("ns-profile-invite").click();
  assert.deepEqual(await page.evaluate(() => (window as unknown as { accountActions: unknown[] }).accountActions), ["/contacts/new/invite"]);
});
