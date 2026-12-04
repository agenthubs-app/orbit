// CSS「border: Npx dashed」+ border-radius 在 Chrome（Blink）里的点划排布，算成每一段的 dash / gap / 起始相位，
// 让 App 用 SVG 画出逐段对齐的虚线（iOS 原生 borderStyle: "dashed" 是 3pt/3pt 且起点不同，和设计稿错开 4–5 设备像素）。
//
// Blink 做法（box_border_painter.cc DrawCurvedDashedDottedBoxSide + styled_stroke_data.cc DashEffectFromStrokeStyle）：
// - 沿外框圆角矩形（1px 边时 CenterOutsets 取整为 0，路径 = 外缘）描一条闭合路径，线宽 2.2×，再被边框区域裁掉外半边；
// - 路径由 SkPath addRRect 起点 0（左上圆角之后的上边起点）顺时针，圆角是 conic；
// - 路径长度取 int(SkContourMeasure 长度)；conic 长度按 0.5 容差细分弦长累加（resScale 1）；
// - dash = 3w、gap = 2w（w < 3；w ≥ 3 时 2w / 1w），闭合路径用 SelectBestDashGap 调 gap，相位 0。
// 实测（2026-12-05，Chrome 3x）362×90 r16 / 362×78 r16 / 362×72 r14 / 300×100 r10 / 120×40 r8 四边点划位置与本模型逐像素一致（±1 设备像素为采样取整）。

/** Skia SkContourMeasure 对四分之一圆 conic 的测量长度（弦长累加，容差 0.5，cheap distance = max(|dx|,|dy|)）。 */
export function skiaQuarterConicLength(r: number, tolerance = 0.5): number {
  if (r <= 0) return 0;
  const w = Math.SQRT1_2;
  const at = (t: number): [number, number] => {
    const a = (1 - t) * (1 - t), b = 2 * w * t * (1 - t), c = t * t, den = a + b + c;
    return [(a * r + b * r) / den, (b * r + c * r) / den];
  };
  const seg = (t0: number, p0: [number, number], t1: number, p1: [number, number], depth: number): number => {
    const tm = (t0 + t1) / 2, pm = at(tm);
    const d = Math.max(Math.abs(pm[0] - (p0[0] + p1[0]) / 2), Math.abs(pm[1] - (p0[1] + p1[1]) / 2));
    if (d > tolerance && depth < 16) return seg(t0, p0, tm, pm, depth + 1) + seg(tm, pm, t1, p1, depth + 1);
    return Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  };
  return seg(0, at(0), 1, at(1), 0);
}

/** Blink SelectBestDashGap。 */
export function selectBestDashGap(length: number, dash: number, gap: number, closed: boolean): number {
  const available = closed ? length : length + gap;
  const minDashes = Math.floor(available / (dash + gap));
  const maxDashes = minDashes + 1;
  const minGaps = closed ? minDashes : minDashes - 1;
  const maxGaps = closed ? maxDashes : maxDashes - 1;
  const minGap = (length - minDashes * dash) / minGaps;
  const maxGap = (length - maxDashes * dash) / maxGaps;
  return maxGap <= 0 || Math.abs(minGap - gap) < Math.abs(maxGap - gap) ? minGap : maxGap;
}

export type CssDashSegment = {
  /** SVG path（外缘，坐标原点 = 边框盒左上角）。 */
  d: string;
  /** 该段起点处的点划相位（= strokeDashoffset）。 */
  offset: number;
};

export type CssDashedRoundRect = {
  dash: number;
  gap: number;
  /** 上边、右上角、右边、右下角、下边、左下角、左边、左上角，顺时针。 */
  segments: CssDashSegment[];
  /** 外缘闭合路径，用作裁切。 */
  outline: string;
};

/**
 * 宽 w、高 h、圆角 r（px）、边宽 bw 的 dashed 圆角边框，按 Blink 排布拆成 8 段。
 * 返回 null = Blink 不画点划（路径太短）或圆角为 0（直角边 Blink 走逐边直线算法，本函数不覆盖）。
 */
export function cssDashedRoundRect(w: number, h: number, radius: number, bw = 1): CssDashedRoundRect | null {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (w <= 0 || h <= 0 || r <= 0) return null;
  const arc = skiaQuarterConicLength(r);
  const top = w - 2 * r, side = h - 2 * r;
  const lengths = [top, arc, side, arc, top, arc, side, arc];
  const pathLength = Math.trunc(lengths.reduce((a, b) => a + b, 0));
  const dash = bw * (bw >= 3 ? 2 : 3);
  const gap0 = bw * (bw >= 3 ? 1 : 2);
  if (pathLength <= dash * 2) return null;
  const twoDashes = 2 * dash + 2 * gap0;
  let gap: number, dashLen = dash;
  if (pathLength <= twoDashes) {
    const k = pathLength / twoDashes;
    dashLen = dash * k;
    gap = gap0 * k;
  } else {
    gap = selectBestDashGap(pathLength, dash, gap0, true);
  }
  const period = dashLen + gap;
  const A = (x: number, y: number) => `A ${r} ${r} 0 0 1 ${x} ${y}`;
  const ds = [
    `M ${r} 0 L ${w - r} 0`,
    `M ${w - r} 0 ${A(w, r)}`,
    `M ${w} ${r} L ${w} ${h - r}`,
    `M ${w} ${h - r} ${A(w - r, h)}`,
    `M ${w - r} ${h} L ${r} ${h}`,
    `M ${r} ${h} ${A(0, h - r)}`,
    `M 0 ${h - r} L 0 ${r}`,
    `M 0 ${r} ${A(r, 0)}`,
  ];
  let acc = 0;
  const segments = ds.map((d, i) => {
    const seg = { d, offset: acc % period };
    acc += lengths[i] ?? 0;
    return seg;
  });
  const outline = `M ${r} 0 L ${w - r} 0 ${A(w, r)} L ${w} ${h - r} ${A(w - r, h)} L ${r} ${h} ${A(0, h - r)} L 0 ${r} ${A(r, 0)} Z`;
  return { dash: dashLen, gap, segments, outline };
}
