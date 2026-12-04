import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const appRoot = new URL("..", import.meta.url).pathname;
const dictionaryFiles = ["business-categories.ts", "host-question-library.ts", "industries.ts", "language.ts"];

test("运行时字典仅同步业务细类、行业、语言和申込质问集，且与服务端逐字一致", () => {
  const sourceDir = join(appRoot, "..", "orbits", "shared", "domain");
  const copyDir = join(appRoot, "src", "api", "domain");
  assert.equal(existsSync(copyDir), true, "运行 npm run sync:contract 同步受控字典");
  assert.deepEqual(readdirSync(copyDir).sort(), dictionaryFiles);

  for (const name of dictionaryFiles) {
    assert.equal(readFileSync(join(copyDir, name), "utf8"), readFileSync(join(sourceDir, name), "utf8"));
  }
});

test("同步命令不会复制未授权的 domain 文件，并清理过期副本", (t) => {
  const root = mkdtempSync(join(tmpdir(), "orbit-domain-sync-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const app = join(root, "orbit-app");
  const source = join(root, "orbits", "shared");
  mkdirSync(join(app, "scripts"), { recursive: true });
  copyFileSync(join(appRoot, "scripts", "sync-contract.mjs"), join(app, "scripts", "sync-contract.mjs"));
  // Sprint 0117: the sync also copies the shared compute directory, so the fixture has one.
  // R01 (RD-08): and the generated design tokens.
  for (const directory of ["contract", "api-schema", "domain", "compute", "design"]) {
    mkdirSync(join(source, directory), { recursive: true });
  }
  writeFileSync(join(source, "contract", "index.ts"), "export type Identifier = string;\n");
  writeFileSync(join(source, "api-schema", "sample.ts"), "export const version = 1;\n");
  writeFileSync(join(source, "domain", "industries.ts"), "export const INDUSTRY_IDS = ['other'] as const;\n");
  writeFileSync(join(source, "domain", "host-question-library.ts"), "export const HOST_QUESTION_MAX = 5;\n");
  writeFileSync(join(source, "domain", "language.ts"), "export const ORBIT_LANGUAGES = ['zh'] as const;\n");
  // 2026-11-28：业务细类目录（匹配资料「公司做什么」）也同步。
  writeFileSync(join(source, "domain", "business-categories.ts"), "export const BUSINESS_CATEGORIES = [] as const;\n");
  writeFileSync(join(source, "domain", "server-only.ts"), "export const privateRuntime = true;\n");
  writeFileSync(join(source, "compute", "compute-text.ts"), "export const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);\n");
  writeFileSync(join(source, "design", "tokens.ts"), "export const designColors = {} as const;\n");
  writeFileSync(join(source, "design", "icons.ts"), "export const designIconNames = [] as const;\n");
  mkdirSync(join(source, "copy"), { recursive: true });
  for (const lang of ["ja", "zh", "en"]) writeFileSync(join(source, "copy", `${lang}.ts`), `export const ${lang} = {} as const;\n`);
  const target = join(app, "src", "api", "domain");
  mkdirSync(target, { recursive: true });
  writeFileSync(join(target, "stale.ts"), "export const stale = true;\n");

  for (let run = 0; run < 2; run += 1) {
    execFileSync(process.execPath, [join(app, "scripts", "sync-contract.mjs")], { cwd: app });
    assert.deepEqual(readdirSync(target).sort(), dictionaryFiles);
    assert.equal(readFileSync(join(target, "industries.ts"), "utf8"), "export const INDUSTRY_IDS = ['other'] as const;\n");
    assert.equal(readFileSync(join(target, "language.ts"), "utf8"), "export const ORBIT_LANGUAGES = ['zh'] as const;\n");
    assert.equal(readFileSync(join(app, "src", "api", "contract", "index.ts"), "utf8"), "export type Identifier = string;\n");
    assert.equal(readFileSync(join(app, "src", "api", "schema", "sample.ts"), "utf8"), "export const version = 1;\n");
  }
});
