import assert from "node:assert/strict";
import test from "node:test";

import { cssDashedRoundRect, selectBestDashGap, skiaQuarterConicLength } from "../src/ns/css-dashed-border";

// Chrome 3x 实测（2026-12-05）：每段起点之后第一段 dash 的起点（设备像素，相对该段起点，顺时针方向）。
const firstDashPx = (offset: number, dash: number, gap: number) => {
  const p = dash + gap;
  // dash 剩余不足 1/3 设备像素时 Chrome 采样不出，算到下一段 dash。
  return offset < dash - 1 / 9 ? 0 : Math.round((p - Math.max(offset, dash)) * 3);
};

test("Skia conic 测量长度比真圆弧略短（容差 0.5）", () => {
  assert.ok(Math.abs(skiaQuarterConicLength(16) - 24.971) < 0.002);
  assert.ok(Math.abs(skiaQuarterConicLength(14) - 21.849) < 0.002);
  assert.equal(skiaQuarterConicLength(0), 0);
});

test("SelectBestDashGap 闭合路径", () => {
  assert.equal(selectBestDashGap(875, 3, 2, true), 2);
  assert.ok(Math.abs(selectBestDashGap(843, 3, 2, true) - 1.9882) < 1e-3);
});

test("362×90 r16：周期正好 5，右边起点即 dash，下边 / 左边起点在 gap 开头（与 Chrome 一致）", () => {
  const g = cssDashedRoundRect(362, 90, 16)!;
  assert.equal(g.dash, 3);
  assert.equal(g.gap, 2);
  assert.equal(g.segments[0]!.offset, 0);
  assert.equal(firstDashPx(g.segments[2]!.offset, g.dash, g.gap), 0);
  assert.equal(firstDashPx(g.segments[4]!.offset, g.dash, g.gap), 6);
  assert.equal(firstDashPx(g.segments[6]!.offset, g.dash, g.gap), 6);
});

test("362×72 r14：右边起点落在 dash 中段（Chrome 696–699 只剩 4 设备像素）", () => {
  const g = cssDashedRoundRect(362, 72, 14)!;
  const o = g.segments[2]!.offset;
  assert.ok(o > 1.5 && o < 2, `offset ${o}`);
});

test("圆角 0 / 尺寸 0 返回 null", () => {
  assert.equal(cssDashedRoundRect(100, 40, 0), null);
  assert.equal(cssDashedRoundRect(0, 40, 8), null);
});
