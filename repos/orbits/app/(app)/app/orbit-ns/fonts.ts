// 新风格字体（SPEC / 11-29 用户定）：Inter（英文数字）+ Noto Sans JP / Noto Sans SC，400 / 600，next/font 构建时自托管。
// display: block 同设计稿（Google Fonts &display=block）；不要 next/font 自动加的「调整过的 Arial 兜底」——
// 那会让 Inter 没有的字先落到 Arial 而不是 Noto（设计稿里落到 Noto），所以 adjustFontFallback: false、fallback: []。
// kit CSS 里的字体名由 scripts/design/sync-ns-kit.mjs 换成下面三个变量。
import { Inter, Noto_Sans_JP, Noto_Sans_SC } from "next/font/google";

const inter = Inter({ weight: ["400", "600"], subsets: ["latin"], display: "block", variable: "--ns-font-inter", adjustFontFallback: false, fallback: [] });
const notoJp = Noto_Sans_JP({ weight: ["400", "600"], subsets: ["latin"], display: "block", variable: "--ns-font-jp", adjustFontFallback: false, fallback: [], preload: false });
const notoSc = Noto_Sans_SC({ weight: ["400", "600"], subsets: ["latin"], display: "block", variable: "--ns-font-sc", adjustFontFallback: false, fallback: [], preload: false });

/** Class names that define the three font variables on `.ns-root`. */
export const NS_FONT_CLASSES = `${inter.variable} ${notoJp.variable} ${notoSc.variable}`;
