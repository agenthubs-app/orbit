import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createSourceFile, forEachChild, isJsxAttribute, isJsxOpeningElement, isJsxSelfClosingElement, isStringLiteral, ScriptKind, ScriptTarget, type Node } from "typescript";

test("the account compatibility routes keep their kit content inset", () => {
  let openings = 0;
  for (const file of [
    "AccountIorbitScreen.tsx", "AccountPreparingScreen.tsx", "AccountPreviewScreen.tsx",
    "AccountTagsScreen.tsx", "ScheduledTasksScreens.tsx",
  ]) {
    const path = "src/account/" + file;
    const source = createSourceFile(path, readFileSync(path, "utf8"), ScriptTarget.Latest, true, ScriptKind.TSX);
    const visit = (node: Node) => {
      if ((isJsxOpeningElement(node) || isJsxSelfClosingElement(node)) && node.tagName.getText(source) === "AppScreen") {
        openings++;
        const inset = node.attributes.properties.find(attribute => isJsxAttribute(attribute) && attribute.name.getText(source) === "inset");
        assert.ok(inset && isJsxAttribute(inset) && inset.initializer && isStringLiteral(inset.initializer) && inset.initializer.text === "kit", path);
      }
      forEachChild(node, visit);
    };
    visit(source);
  }
  assert.ok(openings >= 7, "the remaining compatibility screens still render through AppScreen");
});
