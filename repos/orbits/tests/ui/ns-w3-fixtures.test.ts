import assert from "node:assert/strict";
import test from "node:test";
import { nsHomeDesignFixture } from "../../shared/mock/ns-design/home";
import { nsContactDesignFixture } from "../../shared/mock/ns-design/contact";
import { nsPlanDesignFixture } from "../../shared/mock/ns-design/tasks-plan";
import { nsPlanTypeDesignFixture } from "../../shared/mock/ns-design/tasks-plan-type";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";
import { personOrdinal, TX } from "../../app/(app)/app/orbit-ns/tasks/plan/type-vm";

test("W3 fixtures localize composed sentences while preserving identity and Japanese data", () => {
  const home = nsHomeDesignFixture("fresh");
  assert.equal(home.me.offering, "事業開発 · 資金調達の壁打ち");
  assert.equal(home.locales?.en.me.offering, "Business development · fundraising sparring");
  assert.equal(home.locales?.en.events.items[0].id, home.events.items[0].id);
  const plan = nsPlanDesignFixture("progress");
  assert.equal(plan.plan?.goal, "シリーズA の資金調達");
  assert.equal(nsText(plan.locales!.en.plan!.goalSelector!, "en"), "Goal 1 / 2: Series A fundraising");
  assert.equal(nsText(plan.locales!.en.plan!.types[1].sub, "en"), "Step 2 · Can lead a Series A");
  assert.equal(nsText(plan.locales!.en.plan!.decisions[1].mobileSub!, "en"), "Meeting note · 11/27 · +10");
  assert.equal(nsText(plan.locales!.en.plan!.actions[1].mobileTag!, "en"), "Confirmation");
  assert.equal(plan.locales!.zh.plan!.criteria, "和 2 家领投候选谈到条款");
  const type = nsPlanTypeDesignFixture("in");
  assert.equal(nsText(type.locales!.en.mobileSubtitle!, "en"), "Type B · role × status · can lead Series A · 10 pts each");
  assert.equal(type.locales!.en.itemId, type.itemId);
});

test("desktop menu specimen omits only its absent backdrop cards", () => {
  const contact = nsContactDesignFixture("default")!;
  const menu = nsContactDesignFixture("menu")!;
  assert.ok(contact.profile.length);
  assert.ok(contact.via);
  assert.deepEqual(menu.profile, []);
  assert.equal(menu.via, null);
  assert.deepEqual(menu.mobileProfile, contact.mobileProfile);
  assert.equal(menu.methods.length, 4);
  assert.equal(menu.desktopMethods?.length, 3);
  assert.equal(menu.locales!.zh.timeline[0].body, "发送了路演资料。对方回复「DD 资料请在 10/20 前提供」。");
  assert.equal(menu.locales!.zh.id, menu.id);
  assert.equal(nsContactDesignFixture("loading"), null);
});

test("English scoring ordinals follow grammar and leave JA/ZH numeric", () => {
  for (const [n, ordinal] of [[1, "1st"], [2, "2nd"], [3, "3rd"], [4, "4th"], [11, "11th"], [12, "12th"], [13, "13th"], [21, "21st"], [102, "102nd"], [111, "111th"]] as const) {
    assert.equal(personOrdinal(n).en, ordinal);
    assert.equal(personOrdinal(n).ja, String(n));
    assert.equal(personOrdinal(n).zh, String(n));
  }
  assert.equal(nsText({ t: TX.judge2, p: { n: personOrdinal(4) } }, "en"), "Beyond the 4th person counts half, no cap");
  assert.equal(nsText(TX.nin, "en", undefined, true), " people");
});
