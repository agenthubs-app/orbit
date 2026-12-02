import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { loadNsDesign } from "../scripts/visual/ns-design-ready.mjs";
const { chromium } = createRequire(new URL("../package.json", import.meta.url))("playwright");

test("reference capture reloads a failed local stylesheet instead of accepting the giant unstyled logo", async () => {
  let cssRequests = 0;
  const server = createServer((request, response) => {
    if (request.url === "/mobile.css") {
      cssRequests++;
      response.writeHead(cssRequests === 1 ? 503 : 200, { "content-type": "text/css" });
      response.end(cssRequests === 1 ? "" : ".mw-v{display:grid;padding:8px 14px}.mw-shell svg{width:18px;height:18px}");
    } else { response.writeHead(200, { "content-type": "text/html" }); response.end('<link rel="stylesheet" href="/mobile.css"><div class="m3 mw"><div class="mw-v"><div class="mw-shell"><svg></svg></div></div></div>'); }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await loadNsDesign(page, `http://127.0.0.1:${server.address().port}/`, { selector: ".m3.mw", wait: 0 });
    assert.equal(cssRequests, 2);
    assert.equal(await page.$eval(".mw-v", n => getComputedStyle(n).display), "grid");
    assert.equal(await page.$eval("svg", n => n.getBoundingClientRect().width), 18);
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
});

test("a permanently incomplete reference fails before screenshot comparison", async () => {
  const server = createServer((_request, response) => { response.writeHead(200, { "content-type": "text/html" }); response.end('<style>.mw-v{display:grid;padding:8px 14px}</style><div class="m3 mw"><div class="mw-v"><div class="mw-shell"><svg></svg></div></div></div>'); });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    await assert.rejects(loadNsDesign(page, `http://127.0.0.1:${server.address().port}/`, { selector: ".m3.mw", wait: 0, attempts: 2 }), /DESIGN_RESOURCE_FAILED.*mobile layout/);
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
});
