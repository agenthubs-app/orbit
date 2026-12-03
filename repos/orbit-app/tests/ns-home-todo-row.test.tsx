import assert from "node:assert/strict";
import test from "node:test";
import type { Browser } from "playwright";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(`
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { View } from 'react-native';
    import { NsHomeTodoRow, NsHomeTodoSkeleton } from './src/ns/pages/home/NsHomeTodoRow';
    import { NsPaperCard } from './src/ns/home-components';
    createRoot(document.getElementById('root')).render(<View style={{width:334}}>
      <NsHomeTodoSkeleton testID="pending" width="70%" />
      <NsHomeTodoRow testID="todo" title={window.uiFixture.title} tag={{label:'約束',tone:'todo'}}
        due="11/20" overdueLabel="期限切れ" onPress={()=>window.opened=true} />
      <NsPaperCard centerTextInCard label="Card" data={{company:'Company',role:'Role',name:'Name',line:'Line',contacts:[]}} onPress={()=>{}} />
    </View>);
  `);
  browser = await launch();
});
test.after(async () => browser?.close());

test("loading and long content reserve the same 44px row; tag and overdue stay inline", async t => {
  const title = "山本 彩さんに資料を再送".repeat(8);
  const page = await openScenario(browser, script, { title });
  t.after(() => page.close());
  const row = page.getByTestId("todo");
  const skeleton = page.getByTestId("pending");
  assert.equal((await row.boundingBox())?.height, 44);
  assert.equal((await skeleton.boundingBox())?.height, 44);
  const tag = await row.getByText("約束", { exact: true }).boundingBox();
  const heading = await row.getByText(title, { exact: true }).boundingBox();
  const due = await row.getByText("11/20", { exact: true }).boundingBox();
  const overdue = await row.getByText("期限切れ", { exact: true }).boundingBox();
  assert.ok(tag && heading && due && overdue);
  assert.ok(tag.x < heading.x && heading.x < due.x && due.x < overdue.x);
  assert.ok(Math.abs(tag.y + tag.height / 2 - heading.y - heading.height / 2) <= 1);
  assert.equal(due.y, overdue.y);
  assert.equal(await row.getByText(title, { exact: true }).evaluate(n => getComputedStyle(n).textOverflow), "ellipsis");
  assert.equal(await row.getAttribute("aria-label"), title);
  await row.click();
  assert.equal(await page.evaluate(() => (window as unknown as { opened: boolean }).opened), true);
});


test("paper card centers the text inside its full content width instead of rounding an intrinsic text frame", async t => {
  const page = await openScenario(browser, script, { title: "Title" });
  t.after(() => page.close());
  const name = page.getByText("Name", { exact: true });
  const role = page.getByText("Role", { exact: true });
  const line = page.getByText("Line", { exact: true });
  assert.equal(await name.evaluate(n => getComputedStyle(n).textAlign), "center");
  // getByText resolves the nested font run; measure the containing NsText frame.
  const boxes = await Promise.all([name, role, line].map(text => text.evaluate(n => {
    const frame = n.parentElement!;
    return { width: frame.getBoundingClientRect().width, available: frame.parentElement!.getBoundingClientRect().width };
  })));
  assert.ok(boxes.every(b => b.width > 250 && Math.abs(b.width - b.available) < 1));
  assert.equal(boxes[0].width, boxes[1].width);
  assert.equal(boxes[0].width, boxes[2].width);
});
