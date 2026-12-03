import assert from "node:assert/strict";
import test from "node:test";

import { createTranslator } from "../src/i18n/messages";
import { searchHelpFaq } from "../src/ns/pages/help/ns-help-model";

test("help search matches synonyms in the published FAQ and has an empty result", () => {
  const t = createTranslator("ja");
  assert.deepEqual(searchHelpFaq(t, "  SCAN  ").map((entry) => entry.id), ["card"]);
  assert.deepEqual(searchHelpFaq(t, "請求書"), []);
  assert.deepEqual(searchHelpFaq(t, "").map((entry) => entry.id), ["send", "gmail", "card"]);
});
