import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

import { build } from "esbuild";

import { nsLoadingActive } from "../../app/(app)/app/orbit-ns/ns-loading-active";
import { nsEnabledPages, type NsPageKey } from "../../app/(app)/app/orbit-ns/ns-routes";

// 12-01：路由读取中（app/(app)/app/loading.tsx）。
// ① loading.tsx 的依赖里不能有新风格 kit 样式：loading.css 排在页面 CSS 之后，kit 基础规则再出现一次就会盖掉页面扩展样式
//   （主办方 H2：手机议程输入框 40px → 44px）。新风格读取中画面由根 layout 经 context 提供（NsLoadingProvider / ns-loading-slot）。
// ② 每个开得了的新风格页面键，读取中都有新风格的画法（有外壳的高亮对应页签；没外壳的认证 / 引导页留空），不落回旧骨架。

test("loading.tsx import graph carries no new-style kit CSS (kit stays in layout.css)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ns-loading-graph-"));
  try {
    const result = await build({
      entryPoints: [resolve("app/(app)/app/loading.tsx")],
      bundle: true, packages: "external", write: false, metafile: true, outdir: dir,
      loader: { ".css": "empty", ".svg": "empty", ".png": "empty" }, jsx: "automatic", logLevel: "silent",
    });
    const inputs = Object.keys(result.metafile.inputs);
    const kit = inputs.filter((p) => /orbit-ns\/(kit\/.*\.css|ns-ui\.tsx|frame\.css|product\.css)$/.test(p));
    assert.deepEqual(kit, [], `loading.tsx 经这些模块带进了新风格样式：${kit.join(", ")}`);
    assert.ok(inputs.some((p) => p.endsWith("orbit-ns/ns-loading-slot.tsx")), "loading.tsx 应从 ns-loading-slot 取新风格读取中画面");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("every live-ready new-style key has a new-style loading state (shell tab, or blank for shell-less pages)", () => {
  const keys = nsEnabledPages({ ORBIT_NS: "all", NODE_ENV: "production" }) as NsPageKey[];
  assert.ok(keys.length >= 50, `expected the live-ready list, got ${keys.length}`);
  const shellLess = new Set<NsPageKey>(["search", "authLanding", "authLogin", "authSignup", "authForgot", "authReset", "verifyEmail", "onboarding", "start", "organizerPublic"]);
  for (const key of keys) {
    const active = nsLoadingActive(key);
    if (shellLess.has(key)) assert.equal(active, null, `${key}: no NsShell → blank while loading`);
    else assert.notEqual(active, null, `${key}: needs a shell tab while loading (else it would fall back to blank)`);
  }
  assert.equal(nsLoadingActive("home"), "home");
  assert.equal(nsLoadingActive("network"), "users");
  assert.equal(nsLoadingActive("eventDetail"), "calendar");
  assert.equal(nsLoadingActive("taskPlan"), "task");
  assert.equal(nsLoadingActive("profile"), "settings");
});
