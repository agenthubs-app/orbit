import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { nsCoverStyle, nsDefaultCover } from "../../app/(app)/app/orbit-ns/ns-cover";

/** 默认封面的 SVG 层（背景里还有一层 linear-gradient，带 % 不能整串解码）。 */
const art = (style: { backgroundImage?: unknown }) => decodeURIComponent(/data:image\/svg\+xml,([^"]*)/u.exec(String(style.backgroundImage))![1]!);

// 2026-12-01 用户定：没有封面的活动一律配默认封面（按活动 id 确定，同一活动处处一样；不改接口、不写库）。
test("an event without a cover gets the same default cover every time, chosen by its id", () => {
  assert.deepEqual(nsDefaultCover("evt-1"), nsDefaultCover("evt-1"));
  assert.deepEqual(nsCoverStyle(null, "evt-1"), nsCoverStyle(undefined, "evt-1"));
  const tones = new Set(Array.from({ length: 40 }, (_, i) => nsDefaultCover(`event-${i}`).tone));
  assert.ok(tones.size >= 4, `ids spread over the palette: ${[...tones].join(",")}`);
  const style = nsCoverStyle(null, "evt-1");
  assert.match(String(style.backgroundColor), /^var\(--mac-(lav|pink|blue|teal|apricot)\)$/u);
  assert.match(String(style.backgroundImage), /^url\("data:image\/svg\+xml,/u);
  assert.doesNotMatch(art(style), /<text/u, "no words on the default cover");
  assert.ok(art(nsCoverStyle(null, "evt-1")).includes("M2 9a3 3"), "ticket icon on cards");
  assert.ok(!art(nsCoverStyle(null, "evt-1", { withIcon: false })).includes("M2 9a3 3"), "no icon on small thumbs");
});

test("a real cover is used as it is", () => {
  assert.deepEqual(nsCoverStyle("https://example.test/c.jpg", "evt-1"), { backgroundImage: "url('https://example.test/c.jpg')" });
});

test("home past events, the events list and the detail hero all use the shared default cover", () => {
  const base = "app/(app)/app/orbit-ns/";
  // N3c also uses a cover without the ticket icon on the next-action thumbnail.
  const uses = { "home/NsHomeScreen.tsx": 3, "events/NsEventsScreen.tsx": 2, "events/detail/NsEventDetailScreen.tsx": 3 } as const;
  for (const [file, n] of Object.entries(uses)) {
    const source = readFileSync(base + file, "utf8");
    assert.equal(source.match(/nsCoverStyle\(/gu)?.length ?? 0, n, file);
    assert.doesNotMatch(source, /className="(?:cv|cov)" style=\{[a-z.]*cover \? [^}]*\} : undefined\}/u, file);
  }
});
