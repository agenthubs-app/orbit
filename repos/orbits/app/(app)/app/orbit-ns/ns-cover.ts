import type { CSSProperties } from "react";

/**
 * 活动封面位（卡片 / 头图 / 小缩略）的共用样式：有封面用封面；没有就用默认封面（2026-12-01 用户定：「以往活动没有封面让他配上封面」）。
 * 默认封面对标 Luma / Meetup / Notion：按活动 id 确定性地选一套，同一活动处处一样；新风格柔和底色（--mac-*，浅深两套随主题）
 * + 淡色几何纹样 + 活动票图标，不放文字（标题在卡片下方）。不改接口、不写库。
 */
const TONES = ["lav", "pink", "blue", "teal", "apricot"] as const;

/** 纹样：白色低透明度（整体再 ×0.62，深色底上也不刺眼），叠在柔和底色上浅色、深色都不抢标题。viewBox 2:1，slice 铺满任何比例的封面位。 */
const PATTERNS = [
  // 同心圆弧
  `<circle cx='300' cy='150' r='70' fill='none' stroke='#fff' stroke-opacity='.45' stroke-width='10'/><circle cx='300' cy='150' r='118' fill='none' stroke='#fff' stroke-opacity='.28' stroke-width='10'/><circle cx='300' cy='150' r='166' fill='none' stroke='#fff' stroke-opacity='.16' stroke-width='10'/>`,
  // 圆点阵
  Array.from({ length: 5 }, (_, r) => Array.from({ length: 9 }, (_, c) => `<circle cx='${30 + c * 44 + (r % 2) * 22}' cy='${32 + r * 60}' r='7' fill='#fff' fill-opacity='.35'/>`).join("")).join(""),
  // 斜带
  `<path d='M-40 260 L180 -40 L250 -40 L30 260Z M120 260 L340 -40 L380 -40 L160 260Z M260 260 L480 -40 L500 -40 L280 260Z' fill='#fff' fill-opacity='.22'/>`,
  // 交叠的圆
  `<circle cx='120' cy='210' r='120' fill='#fff' fill-opacity='.2'/><circle cx='330' cy='60' r='96' fill='#fff' fill-opacity='.26'/><circle cx='250' cy='170' r='46' fill='#fff' fill-opacity='.32'/>`,
] as const;

/** 活动票图标（与 kit ticket 同形），居中、淡白。 */
const TICKET = `<g transform='translate(176 76) scale(2)' fill='none' stroke='#fff' stroke-opacity='.85' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M2 9a3 3 0 0 0 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 0 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z'/><path d='M13 5v2M13 17v2M13 11v2'/></g>`;

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const svgUrl = (body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 200' preserveAspectRatio='xMidYMid slice'><g opacity='.62'>${body}</g></svg>`)}")`;

/** 默认封面的选择（测试 / 别处要用同一套时用）。 */
export function nsDefaultCover(seed: string): { tone: (typeof TONES)[number]; pattern: number } {
  const h = hash(seed || "event");
  return { tone: TONES[h % TONES.length]!, pattern: Math.floor(h / TONES.length) % PATTERNS.length };
}

/**
 * 封面位的 style。`cover` 有值 → 那张图；没有 → 默认封面（`seed` 用活动 id）。
 * `withIcon`：小缩略（36px 那种）不画图标，只留底色 + 纹样。
 */
export function nsCoverStyle(cover: string | null | undefined, seed: string, opts: { withIcon?: boolean } = {}): CSSProperties {
  if (cover) return { backgroundImage: `url('${cover}')` };
  const { tone, pattern } = nsDefaultCover(seed);
  const art = svgUrl(`${PATTERNS[pattern]}${opts.withIcon === false ? "" : TICKET}`);
  return {
    backgroundColor: `var(--mac-${tone})`,
    backgroundImage: `${art}, linear-gradient(135deg, var(--mac-${tone}), color-mix(in oklab, var(--mac-${tone}-ink) 22%, var(--mac-${tone})))`,
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    backgroundSize: "cover",
  };
}

/** `<img>` 缩略图沿用原尺寸 / object-fit；透明占位让同一默认封面背景可见，已有图片保持原样。 */
export function nsCoverImageProps(cover: string | null | undefined, seed: string) {
  return {
    src: cover || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='200'/%3E",
    style: cover ? undefined : nsCoverStyle(null, seed, { withIcon: false }),
  };
}
