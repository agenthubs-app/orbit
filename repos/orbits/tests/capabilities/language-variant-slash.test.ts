import assert from "node:assert/strict";
import test from "node:test";
import { LANGUAGE_VARIANT_SLASH } from "../../shared/compute/language-variants";
import { bilingualSegment } from "../../features/orbit-ai/event-recommendation-artifact-service";

// 2026-12-01 演示走查：iOrbit 推荐理由「等我 12/5 前发日文概要」显示成「12 5」——按任意斜杠切语言段再用空格拼回。
test("language variants split only on a spaced ' / ', never on a slash inside the text", () => {
  assert.deepEqual("日本語 / 中文 / English".split(LANGUAGE_VARIANT_SLASH), ["日本語", "中文", "English"]);
  assert.deepEqual("等我 12/5 前发日文概要".split(LANGUAGE_VARIANT_SLASH), ["等我 12/5 前发日文概要"]);
  assert.deepEqual("日本/中国渠道，A/B 测试".split(LANGUAGE_VARIANT_SLASH), ["日本/中国渠道，A/B 测试"]);
});

test("bilingualSegment keeps dates and in-text slashes, still picks the locale segment of a joined title", () => {
  assert.equal(bilingualSegment("12/6 交流会", "zh"), "12/6 交流会");
  assert.equal(bilingualSegment("日中の交流会 12/6 / 中日交流会 12/6 / China-Japan Meetup 12/6", "zh"), "中日交流会 12/6");
  assert.equal(bilingualSegment("日中の交流会 12/6 / 中日交流会 12/6 / China-Japan Meetup 12/6", "en"), "China-Japan Meetup 12/6");
});

test("every multi-language splitter uses the shared separator, not a bare slash", async () => {
  const { readFileSync } = await import("node:fs");
  for (const file of [
    "features/orbit-ai/contact-recommendation-artifact-service.ts",
    "features/orbit-ai/event-recommendation-artifact-service.ts",
    "app/(app)/app/home/home-demo-localization.ts",
    "app/(app)/app/contacts/compose-app-contacts-demo-contact-1-from-previously-approved-mock-first-capabili/contact-detail-view-model-adapter.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /split\(\/\\s\*\\\/\\s\*\//u, file);
    assert.match(source, /split\(LANGUAGE_VARIANT_SLASH\)/u, file);
  }
});
