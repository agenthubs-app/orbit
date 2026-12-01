import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { eventsJourneyCopy } from "../../app/(app)/app/orbit-2026/copy/eventsJourney";

const read = (file: string) => readFileSync(`app/(app)/app/${file}`, "utf8");

// 2026-12-01 演示走查 ④：手机没有右栏，推荐页签的提示不能写「点击在右侧看详情」。
test("venue recommendation hints have a phone wording in all three languages", () => {
  for (const key of ["recordRecsHintPhone", "recsHintPhone"] as const) {
    const copy = eventsJourneyCopy[key];
    for (const lang of ["ja", "zh", "en"] as const) {
      assert.ok(copy[lang].trim(), `${key}.${lang}`);
      assert.doesNotMatch(copy[lang], /右|right|クリック|click/iu, `${key}.${lang}`);
    }
  }
  assert.match(read("orbit-2026/events/VenueRecord.tsx"), /t\(wide \? "recordRecsHint" : "recordRecsHintPhone"\)/u);
  assert.match(read("orbit-2026/events/VenuePage.tsx"), /t\(wide \? "recsHint" : "recsHintPhone"\)/u);
});

// ⑤：加载中不先写「会場モード」再变「会場の記録」。
test("venue loading shows the final title the entry asked for, and guesses none otherwise", () => {
  const venue = read("orbit-ns/events/venue/NsVenueScreen.tsx");
  const loading = venue.slice(venue.indexOf("function Loading("), venue.indexOf("function Live("));
  assert.match(loading, /view === "record" \? t\(VX\.venueRecord\) : view === "live" \? t\(VX\.title\) : "\\u00a0"/u);
  assert.doesNotMatch(loading, /<Ph title=\{t\(VX\.title\)\}|<h2>\{t\(VX\.title\)\}<\/h2>/u);
  const detail = read("orbit-ns/events/detail/NsEventDetailScreen.tsx");
  assert.equal(detail.match(/\/live\?view=record`\}>\{t\(DX\.venueRecord\)\}/gu)?.length, 2);
  assert.equal(detail.match(/\/live\?view=live`\}>\{t\(DX\.venueMode\)\}/gu)?.length, 2);
});
