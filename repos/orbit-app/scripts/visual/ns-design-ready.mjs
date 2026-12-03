// A load event also fires when a local stylesheet fails. Never compare an
// unstyled reference (its default-size SVG can fill the entire mobile board).
export async function loadNsDesign(page, url, { selector, wait = 1200, attempts = 3 }) {
  const failed = new Set();
  const localResource = request => ["script", "stylesheet"].includes(request.resourceType()) && new URL(request.url()).origin === new URL(url).origin;
  const onFailed = request => { if (localResource(request)) failed.add(request.url()); };
  const onResponse = response => { if (response.status() >= 400 && localResource(response.request())) failed.add(response.url()); };
  page.on("requestfailed", onFailed);
  page.on("response", onResponse);
  try {
    for (let attempt = 0; attempt < attempts; attempt++) {
      failed.clear();
      await page.goto(url, { waitUntil: "load" });
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(wait);
      const state = await page.evaluate(({ selector, origin }) => {
        const missing = [...document.querySelectorAll('link[rel="stylesheet"][href]')]
          .filter(link => !link.disabled && (!link.media || matchMedia(link.media).matches) && new URL(link.href).origin === origin && !link.sheet)
          .map(link => link.href);
        const root = document.querySelector(selector);
        const mobile = root?.querySelector(".mw-v");
        const mobileReady = !mobile || (getComputedStyle(mobile).display === "grid" && getComputedStyle(mobile).paddingLeft === "14px");
        const shellReady = !root || [...root.querySelectorAll(".mw-shell svg")].every(svg => {
          const rect = svg.getBoundingClientRect();
          return rect.width <= 64 && rect.height <= 64;
        });
        return { missing, ready: Boolean(root) && mobileReady && shellReady };
      }, { selector, origin: new URL(url).origin });
      for (const missing of state.missing) failed.add(missing);
      if (!state.ready) failed.add(`mobile layout incomplete: ${selector}`);
      if (!failed.size) return;
      const message = `DESIGN_RESOURCE_FAILED: ${[...failed].join(", ")}`;
      if (attempt === attempts - 1) throw new Error(message);
      console.warn(`${message}; reloading reference ${attempt + 1}/${attempts - 1}`);
    }
  } finally {
    page.off("requestfailed", onFailed);
    page.off("response", onResponse);
  }
}
