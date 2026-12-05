import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";
import { build } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = new URL("..", import.meta.url).pathname;
const require = createRequire(new URL("../package.json", import.meta.url));
async function route(file: string, params: Record<string, unknown> = {}) {
  const result = await build({
    entryPoints: [root + "/app/" + file + ".tsx"],
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    packages: "external",
    plugins: [
      {
        name: "route-boundaries",
        setup(p) {
          p.onResolve({ filter: /^react(?:\/.*)?$/ }, (a) => ({
            path: a.path,
            external: true,
          }));
          p.onResolve(
            {
              filter:
                /(?:Ns(?:Scan|ScanBatch|Manual|Import|ImportBatch|Invite|Suggestions)Screen|OnlineOnlyBoundary|OrbitRouteAccessBoundary|ImportScreens|add-design-mock|expo-router)$/,
            },
            (a) => ({
              path: a.path.split("/").at(-1)!,
              namespace: "route-stub",
            }),
          );
          p.onLoad({ filter: /.*/, namespace: "route-stub" }, (a) => {
            const prefix = `import React from 'react';`;
            if (a.path === "expo-router")
              return {
                contents:
                  prefix +
                  `export const useLocalSearchParams=()=>(${JSON.stringify(params)});export const Redirect=p=><span data-redirect={JSON.stringify(p.href)}/>;`,
                loader: "tsx",
              };
            if (
              a.path === "OnlineOnlyBoundary" ||
              a.path === "OrbitRouteAccessBoundary"
            ) {
              const name =
                a.path === "OnlineOnlyBoundary"
                  ? "withOnlineOnlyRoute"
                  : "withOrbitPrivateRoute";
              return {
                contents:
                  prefix +
                  `export const ${name}=C=>p=><div data-guard="${name}"><C {...p}/></div>;`,
                loader: "tsx",
              };
            }
            if (a.path === "add-design-mock")
              return {
                contents: `export const addDesignMock=()=>false;`,
                loader: "tsx",
              };
            const names =
              a.path === "ImportScreens"
                ? ["ContactsImportScreen", "ImportBatchScreen"]
                : [a.path];
            return {
              contents:
                prefix +
                names
                  .map(
                    (n) =>
                      `export const ${n}=p=><span data-screen="${n}" data-props={JSON.stringify(p)}/>;`,
                  )
                  .join(""),
              loader: "tsx",
            };
          });
        },
      },
    ],
  });
  const module = { exports: {} as { default?: React.ComponentType } };
  new Function("require", "module", "exports", result.outputFiles[0]!.text)(
    require,
    module,
    module.exports,
  );
  const html = renderToStaticMarkup(
    React.createElement(module.exports.default!),
  );
  assert.match(html, /data-guard="withOrbitPrivateRoute"/);
  if (file === "contacts/new/scan") assert.doesNotMatch(html, /data-guard="withOnlineOnlyRoute"/);
  else assert.match(html, /data-guard="withOnlineOnlyRoute"/);
  return html.replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

test("A3 route entry keeps both guards and forwards repeated from/returnTo values", async () => {
  const from = ["legacy", "album"],
    returnTo = ["/start", "/profile/onboarding?screen=5"];
  const html = await route("contacts/new", { from, returnTo });
  assert.ok(
    html.includes(
      JSON.stringify({
        pathname: "/contacts/new/scan",
        params: { from, returnTo },
      }),
    ),
  );
});
test("A3 routes retain scan, import and guide parameters", async () => {
  const scan = await route("contacts/new/scan/[batchId]", {
    batchId: ["batch/a", "ignored"],
    returnTo: "/start",
  });
  assert.ok(scan.includes('data-screen="NsScanBatchScreen"'));
  assert.ok(scan.includes('"batchId":"batch/a"'));
  assert.ok(scan.includes('"returnTo":"/start"'));
  const batch = await route("contacts/new/import/[importId]", {
    importId: ["import/a"],
    excluded: ["7"],
    returnTo: "/profile/onboarding?screen=5",
  });
  assert.ok(batch.includes('data-screen="NsImportBatchScreen"'));
  assert.ok(batch.includes('"excluded":7'));
  assert.ok(batch.includes('"returnTo":"/profile/onboarding?screen=5"'));
  for (const kind of ["contacts", "linkedin", "csv"]) {
    const html = await route("contacts/new/import/index", {
      kind: [kind],
      returnTo: "/start",
    });
    assert.ok(html.includes(`"kind":"${kind}"`));
    assert.ok(html.includes('"returnTo":"/start"'));
  }
});
test("A3 page routes keep private access and let capture open offline", async () => {
  for (const [file, name] of [
    ["contacts/new/scan", "NsScanScreen"],
    ["contacts/new/manual", "NsManualScreen"],
    ["contacts/new/invite", "NsInviteScreen"],
    ["profile/suggestions", "NsSuggestionsScreen"],
  ])
    assert.ok((await route(file!)).includes(`data-screen="${name}"`));
});
