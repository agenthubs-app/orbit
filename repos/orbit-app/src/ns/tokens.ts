// NS（新风格，2026-11-30）App 令牌。唯一依据 = Web 手机稿
// docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/（.m3.mw 画框）与 kit/ns.css、kit/ns-mobile.css。
// 数值是在 Chrome 里对画板逐个元素取 getComputedStyle 后转成 hex（color-mix / oklab 已算好，RN 不支持 color-mix），
// 主色 = 默认 indigo（--brand #4F5BD5，6d09d4fe5 起；之前是 plum #6E628A），背景 = 跟随主色。改主色时整套重算，不要在页面里手写色值。
// App 与 Web 手机稿的差异见 ja-web-mobile_2026-11-30/app-diff-mobile.html（顶栏固定、安全区、系统字体）。

export interface NsPalette {
  /** --pg 页面底色（画框底色） */
  pg: string;
  /** --card 一级面（卡片、入口块、标签栏） */
  card: string;
  /** --well 卡内浅灰块 / 骨架 */
  well: string;
  /** --line 细线 */
  line: string;
  /** --line-2 控件描边（搜索框、头像、标签） */
  line2: string;
  ink: string;
  ink2: string;
  /** --ink-3（浅色与 ink-2 同值；深色更暗，只用于坐标轴之类的弱信息） */
  ink3: string;
  ink4: string;
  /** --acc 主色（选中、本月柱、主操作） */
  acc: string;
  /** --acc-2 主色浅调（关系强度「新しい」） */
  acc2: string;
  /** color-mix(acc 62%, card)（关系强度「やりとり」） */
  accMid: string;
  accSoft: string;
  accInk: string;
  /** 标志「O」方块底色 / 字色 */
  logoBg: string;
  logoInk: string;
  /** --bar 迷你柱空档 */
  bar: string;
  /** 头像 / 标签 / 涨跌胶囊的白底（深色 = 卡面或透明） */
  chipBg: string;
  /** 头像、标签、涨跌胶囊的内描边（1px inset） */
  chipRing: string;
  /** 头像首字颜色 */
  chipInk: string;
  /** 自己的头像描边（1.5px inset 主色；深色画板为 1px 白 16%） */
  selfRing: string;
  selfRingWidth: number;
  selfInk: string;
  /** 搜索框底色 / 描边 */
  fieldBg: string;
  fieldRing: string;
  /** 图标按钮（.ib3 40）底色 / 描边（深色无描边） */
  iconBtnBg: string;
  iconBtnRing: string | null;
  /** 一级面阴影（--sh-card）；深色不画投影，靠底色分层 */
  cardShadow: string | undefined;
  /** 底部胶囊标签栏 */
  tabBg: string;
  tabShadow: string;
  tabOnBg: string;
  tabOnInk: string;
  /** 实物小插图（.ill）的纸色 */
  paper: string;
  /** App 固定顶栏滚动后的底色（页面底色 88%） */
  topBarBg: string;
}

const LIGHT: NsPalette = {
  pg: "#EDEEF4",
  card: "#FFFFFF",
  well: "#EFF0F6",
  line: "#E1E4EE",
  line2: "#CACDDD",
  ink: "#1F202B",
  ink2: "#636677",
  ink3: "#636677",
  ink4: "#B9BCCD",
  acc: "#4F5BD5",
  acc2: "#AFBCF2",
  accMid: "#8B9CE9",
  accSoft: "#E7ECFC",
  accInk: "#363F98",
  logoBg: "#4F5BD5",
  logoInk: "#FFFFFF",
  bar: "#E9E6EC",
  chipBg: "#FFFFFF",
  chipRing: "#CACDDD",
  chipInk: "#1F202B",
  selfRing: "#4F5BD5",
  selfRingWidth: 1.5,
  selfInk: "#363F98",
  fieldBg: "#FFFFFF",
  fieldRing: "#CACDDD",
  iconBtnBg: "#FFFFFF",
  iconBtnRing: "#E1E4EE",
  // --sh = color-mix(brand 35%, #202024) = #2F365D；color-mix(--sh 6%, transparent) = 同色 6% 透明度。
  cardShadow: "0 0 0 1px rgba(47, 54, 93, 0.06), 0 1px 2px 0 rgba(47, 54, 93, 0.06), 0 6px 16px -10px rgba(47, 54, 93, 0.18), inset 0 1px 0 0 rgba(255, 255, 255, 0.9)",
  tabBg: "#FFFFFF",
  tabShadow: "0 0 0 1px #E1E4EE, 0 12px 30px -14px rgba(30, 20, 50, 0.35)",
  tabOnBg: "#E7ECFC",
  tabOnInk: "#363F98",
  paper: "#FBFBFA",
  topBarBg: "rgba(237, 238, 244, 0.88)",
};

const DARK: NsPalette = {
  pg: "#12131B",
  card: "#1C1E28",
  well: "#252833",
  line: "rgba(255, 255, 255, 0.055)",
  line2: "rgba(193, 203, 245, 0.192)",
  ink: "#E6E7EF",
  ink2: "#AAADBB",
  ink3: "#777989",
  ink4: "#484B5A",
  acc: "#97A7EC",
  acc2: "#4C5373",
  accMid: "#656F9B",
  accSoft: "rgba(149, 168, 236, 0.161)",
  accInk: "#B3C0F3",
  logoBg: "#97A7EC",
  logoInk: "#12131B",
  bar: "#353845",
  chipBg: "#1C1E28",
  chipRing: "rgba(255, 255, 255, 0.16)",
  chipInk: "#EEEEF0",
  selfRing: "rgba(255, 255, 255, 0.16)",
  selfRingWidth: 1,
  selfInk: "#EEEEF0",
  fieldBg: "#252833",
  fieldRing: "rgba(255, 255, 255, 0.10)",
  iconBtnBg: "#252833",
  iconBtnRing: null,
  cardShadow: undefined,
  tabBg: "#252833",
  tabShadow: "0 0 0 1px rgba(255, 255, 255, 0.08), 0 12px 30px -14px rgba(0, 0, 0, 0.6)",
  tabOnBg: "rgba(149, 168, 236, 0.161)",
  tabOnInk: "#97A7EC",
  paper: "#EDEBF0",
  topBarBg: "rgba(18, 19, 27, 0.88)",
};

export const nsPalettes = { light: LIGHT, dark: DARK } as const;

/** 标签（Tag）在深色画板里没有底色、描边白 12%、字 #EEEEF0（ns.css .ptag 深色）。 */
export const nsTagDark = { bg: "transparent", ring: "rgba(255, 255, 255, 0.12)", ink: "#EEEEF0" } as const;
/** 涨跌胶囊（.pill.sm）深色描边。 */
export const nsPillDarkRing = "rgba(255, 255, 255, 0.14)";

/** 内置字体（assets/fonts/inter，PostScript 名）：数字 / 英文用 Inter，和设计稿同一版本；中日文仍按 UiText 的规则走。 */
export const nsFont = { regular: "Inter-Regular", semibold: "Inter-SemiBold" } as const;

/** 手机字号只许 5 档（SPEC 6.x-2）+ 页头大数字 40；字重只有 400 / 600。 */
export const nsType = {
  display: { fontSize: 40, lineHeight: 44, fontWeight: "600", letterSpacing: -1.2 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: "600" },
  section: { fontSize: 18, lineHeight: 24, fontWeight: "600" },
  body: { fontSize: 14, lineHeight: 20, fontWeight: "400" },
  bodyStrong: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 20, fontWeight: "400" },
  smallStrong: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
} as const;

/** 手机尺寸档（kit/ns-mobile.css v4 密度段）。 */
export const nsSize = {
  /** 页面左右（.mw-v padding 0 14） */
  gutter: 14,
  /** 页面文字缩进（页名等，= 卡内边距） */
  textInset: 14,
  /** 卡间距（.mw-v gap） */
  gap: 10,
  /** 状态栏下到壳层（.mw-v padding-top） */
  top: 8,
  /** 页面底部留白（.mw-v padding-bottom，给悬浮标签栏） */
  bottom: 112,
  cardRadius: 16,
  tileRadius: 14,
  /** 底部胶囊标签栏 */
  tabHeight: 62,
  tabInset: 14,
  /** App：标签栏离底 = 安全区 + 8（app-diff-mobile 安全区一行） */
  tabAboveSafeArea: 8,
} as const;
