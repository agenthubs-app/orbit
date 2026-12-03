import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

// Read the actual Next viewport export without loading the root layout's CSS/server imports.
test("root viewport prevents iOS input focus zoom from the first response", () => {
  const source = ts.createSourceFile("layout.tsx", readFileSync(new URL("../../app/layout.tsx", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declaration = source.statements.filter(ts.isVariableStatement)
    .filter((statement) => statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword))
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((item) => ts.isIdentifier(item.name) && item.name.text === "viewport");
  assert.ok(declaration?.initializer, "Next must receive an exported viewport");
  const viewport = JSON.parse(JSON.stringify(vm.runInNewContext(`(${declaration.initializer.getText(source)})`)));
  assert.deepEqual(viewport, { width: "device-width", initialScale: 1, maximumScale: 1 });
});
