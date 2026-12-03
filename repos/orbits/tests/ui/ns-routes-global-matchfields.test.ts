import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { nsPageFor } from "../../app/(app)/app/orbit-ns/ns-routes";

test("forced match confirmation follows the page switch, including legacy query branches", () => {
 assert.equal(nsPageFor("/app/profile", []), null);
 assert.equal(nsPageFor("/app/profile", ["search"]), null);
 assert.equal(nsPageFor("/app/profile", ["profile"]), "profile");
 assert.equal(nsPageFor("/app/home", ["profile"]), null);
 assert.equal(nsPageFor("/app/home", ["home"]), "home");
 assert.equal(nsPageFor("/app/tasks", ["tasks"], new URLSearchParams("tab=plan")), null);
 assert.equal(nsPageFor("/app/tasks", ["tasks", "taskPlan"], new URLSearchParams("tab=plan")), "taskPlan");
});

test("the existing host owns data and confirmation state for both presenters", () => {
 const host=readFileSync(new URL("../../app/(app)/app/orbit-2026/profile-match/MatchFieldsConfirm.tsx",import.meta.url),"utf8");
 const layout=readFileSync(new URL("../../app/(app)/app/layout.tsx",import.meta.url),"utf8");
 assert.match(layout,/<MatchFieldsConfirmHost nsPages=\{nsPages\} \/>/u);
 assert.match(host,/if \(nsPageFor\(pathname, nsPages,/u);
 assert.match(host,/<NsMatchFieldsConfirmPortal fields=\{payload\.profile\.matchFields\}/u);
 assert.match(host,/<MatchFieldsConfirmDialog fields=\{payload\.profile\.matchFields\}/u);
 // Fetch, eligibility, local confirmed marker and the old presenter remain in the same host.
 assert.match(host,/data\.onboarding\.status === "complete" && data\.onboarding\.matchFields\?\.status === "pending"/u);
});

// 12-01 复核补：MatchFieldsConfirmHost 对所有真实用户生效——开关没开的页面必须还是旧弹窗、行为不变；新版只在新风格页出现。
test("pages whose new-style key is off keep the old match dialog; the new one only replaces it on new-style pages", () => {
 const host=readFileSync(new URL("../../app/(app)/app/orbit-2026/profile-match/MatchFieldsConfirm.tsx",import.meta.url),"utf8");
 const body=host.slice(host.indexOf("export function MatchFieldsConfirmHost"));
 const nsAt=body.indexOf("if (nsPageFor(pathname, nsPages,");
 const oldAt=body.indexOf("<MatchFieldsConfirmDialog fields={payload.profile.matchFields}");
 assert.ok(nsAt>0&&oldAt>nsAt,"new presenter is an early return; the old dialog is the fallback");
 assert.match(body.slice(nsAt,oldAt),/return <NsMatchFieldsConfirmPortal[\s\S]*?\/>;\n  \}\n/u,"the new branch returns and closes before the old dialog");
 // The default (no nsPages passed, or a page whose key is off) is the old path.
 assert.match(host,/MatchFieldsConfirmHost\(\{ nsPages = \[\] \}/u);
 for (const path of ["/app/profile","/app/home","/app/contacts","/app/events/e1/operations"]) assert.equal(nsPageFor(path, []), null, path);
 assert.equal(nsPageFor("/app/profile", ["home"]), null);
 // Closing the new dialog gives focus back to where it was before it opened.
 const ns=readFileSync(new URL("../../app/(app)/app/orbit-ns/global/NsMatchFieldsConfirm.tsx",import.meta.url),"utf8");
 assert.match(ns,/opener\.current\?\?=rememberFocus\(\)/u);
 assert.match(ns,/requestAnimationFrame\(\(\)=>\{restoreFocus\(previous\);\}\)/u);
});
