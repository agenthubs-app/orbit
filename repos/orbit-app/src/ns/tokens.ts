// NS（新风格，2026-11-30）App 令牌。唯一依据 = Web 手机稿
// docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/（.m3.mw 画框）与 kit/ns.css、kit/ns-mobile.css。
// 数值是在 Chrome 里对画板逐个元素取 getComputedStyle 后转成 hex（color-mix / oklab 已算好，RN 不支持 color-mix），
// 主色 = 默认 indigo（--brand #4F5BD5，6d09d4fe5 起；之前是 plum #6E628A）。改主色时整套重算，不要在页面里手写色值。
// 11-30 外壳 G（b3f3385b6 / 519f488f1 / a43faf9c0）：浅色米色底 + 暖棕浮起；深色细线 + 纯黑 + 主色三分法。
// App 与 Web 手机稿的差异见 ja-web-mobile_2026-11-30/app-diff-mobile.html（顶栏固定、安全区、系统字体）。

export interface NsPalette {
  /** --pg 页面底色（画框底色）。12-05 纸白 A：浅色 #F8F8F6（旧米色 #F3F1EC），深色纯黑。 */
  pg: string;
  /** --card 一级面（卡片、入口块、标签栏） */
  card: string;
  /** --well 卡内浅灰块 / 骨架 / 输入框底（深色 = 控件色 #202024） */
  well: string;
  /** --line 细线 */
  line: string;
  /** --line-2 控件描边（标签、选项 chip、进度槽） */
  line2: string;
  ink: string;
  ink2: string;
  /** --ink-3（浅色与 ink-2 同值；深色更暗，只用于坐标轴之类的弱信息） */
  ink3: string;
  ink4: string;
  /** --acc 主色（选中、本月柱、主操作）。深色 = 三分法「填色」：品牌色 82% 混白，上面一律白字。 */
  acc: string;
  /** --acc-2 主色浅调（关系强度「新しい」） */
  acc2: string;
  /** color-mix(acc 62%, card)（关系强度「やりとり」） */
  accMid: string;
  /** 主色浅底。深色 = 三分法「浅底」：品牌色 24% 透明。 */
  accSoft: string;
  /** 主色文字 / 图标（浅色深一档；深色 = 三分法「文字」：品牌色 45% 混白）。 */
  accInk: string;
  /** 顶栏 Logo：墨色圆角块（深色 = 控件色 + 细线）+ 白色轨道图形 */
  logoBg: string;
  logoRing: string | undefined;
  /** --bar 迷你柱空档 */
  bar: string;
  /** 首字头像 / 标签 / 选项的白底（深色 = 卡面或透明） */
  chipBg: string;
  /** 标签、选项、首字头像的内描边（1px inset） */
  chipRing: string;
  /** 头像首字颜色 */
  chipInk: string;
  /** 顶栏自己的人像头像外圈（浅色：细边 + 近影；深色无） */
  selfShadow: string | undefined;
  /** 浮起控件（搜索框、筛选 / 次要按钮、图标按钮 40）的底色；深色 = 控件色 #202024 */
  ctlBg: string;
  /** 浮起控件 .ib3 40 的圆角（浅色 12，深色 10） */
  ctlRadius: number;
  /** --lift：一级面浮起（四周细边 + 近影 + 远影 + 底部 1px 暗边；深色 = 1px 细线 .09，不画阴影）。
   *  顶部 1px 白高光（inset 0 1px 0 #fff）在白卡上看不见，而 iOS 的 inset 阴影画在子视图上面（封面会多一条白线），所以不画。 */
  lift: string;
  /** --lift-sm：小控件浮起（搜索框、筛选 / 次要按钮）；深色 = 1px 细线 .12 */
  liftSm: string;
  /** --press：按下 = 影子收回成内凹（深色 = 线亮一点 .16） */
  press: string;
  /** 深色按下时背景暗一点（浅色 undefined = 不变） */
  pressBg: string | undefined;
  /** 主按钮投影（.btn3.p：顶部白光 + 近影 + 主色投影；深色无） */
  primaryShadow: string | undefined;
  /** 底部胶囊标签栏：浅色 = 白色胶囊 + 细线 + 投影；深色 = 卡片色 86% + 模糊 16 + 细线 .10 */
  tabBg: string;
  tabShadow: string;
  tabBlur: boolean;
  tabOnBg: string;
  tabOnInk: string;
  /** 涨跌（增量）胶囊：主色浅底、无描边 */
  pillBg: string;
  pillInk: string;
  /** 实物小插图（.ill）的纸色 */
  paper: string;
  /** App 固定顶栏滚动后的底色（页面底色 88%） */
  topBarBg: string;
}

/** 浮起阴影色调：12-05 纸白 A 起改中性 rgb(24, 24, 28)（kit/ns.css 外壳 G 段；旧 = 暖棕 rgb(60, 40, 20)）。 */
const warm = (a: number) => `rgba(24, 24, 28, ${a})`;

const LIGHT: NsPalette = {
  pg: "#F8F8F6",
  card: "#FFFFFF",
  well: "#F1F1EE",
  line: "#E7E7E3",
  line2: "#D8D8D3",
  ink: "#1F202B",
  ink2: "#636677",
  ink3: "#636677",
  ink4: "#B9BCCD",
  acc: "#4F5BD5",
  acc2: "#AFBCF2",
  accMid: "#8B9CE9",
  accSoft: "#E7ECFC",
  accInk: "#363F98",
  logoBg: "#FFFFFF",
  logoRing: undefined,
  bar: "#EBEBE7",
  chipBg: "#FFFFFF",
  chipRing: "#D8D8D3",
  chipInk: "#1F202B",
  selfShadow: `0 0 0 1px ${warm(0.08)}, 0 2px 6px -2px ${warm(0.25)}`,
  ctlBg: "#FFFFFF",
  ctlRadius: 12,
  lift: `inset 0 -1px 0 0 ${warm(0.07)}, 0 0 0 1px ${warm(0.09)}, 0 1px 2px 0 ${warm(0.1)}, 0 4px 10px -2px ${warm(0.1)}, 0 16px 32px -8px ${warm(0.14)}`,
  liftSm: `inset 0 -1px 0 0 ${warm(0.07)}, 0 0 0 1px ${warm(0.1)}, 0 1px 2px 0 ${warm(0.12)}, 0 4px 8px -2px ${warm(0.12)}`,
  press: `inset 0 1px 3px 0 ${warm(0.12)}, 0 0 0 1px ${warm(0.09)}`,
  pressBg: undefined,
  // color-mix(in oklab, #4F5BD5 70%, transparent) = 同色 70% 透明度。
  primaryShadow: "inset 0 1px 0 0 rgba(255, 255, 255, 0.25), 0 1px 2px 0 rgba(20, 20, 60, 0.15), 0 6px 12px -6px rgba(79, 91, 213, 0.7)",
  tabBg: "#FFFFFF",
  tabShadow: "0 0 0 1px #E7E7E3, 0 12px 30px -14px rgba(30, 20, 50, 0.35)",
  tabBlur: false,
  tabOnBg: "#E7ECFC",
  tabOnInk: "#363F98",
  // color-mix(acc 11%, white) / color-mix(acc 82%, black)
  pillBg: "#E9EDFC",
  pillInk: "#3B44A3",
  paper: "#FBFBFA",
  topBarBg: "rgba(248, 248, 246, 0.88)",
};

// 深色 = 细线 + 纯黑（SPEC 第七节 9、10 条）：页面 #000、卡片 #17171A + 1px .09、控件 #202024 + 1px .12、选中 #2A2A2F；
// 不画阴影、不画白高光。主色三分法：填色 #6A7BDF（品牌色 82% 混白，白字）/ 文字 #A9B7F0（45% 混白）/ 浅底 品牌色 24% 透明。
const DARK: NsPalette = {
  pg: "#000000",
  card: "#17171A",
  well: "#202024",
  line: "rgba(255, 255, 255, 0.09)",
  line2: "rgba(193, 203, 245, 0.192)",
  ink: "#E6E7EF",
  ink2: "#AAADBB",
  ink3: "#777989",
  ink4: "#484B5A",
  acc: "#6A7BDF",
  acc2: "#2E3668",
  accMid: "#48538D",
  accSoft: "rgba(79, 91, 213, 0.24)",
  accInk: "#A9B7F0",
  logoBg: "#FFFFFF",
  logoRing: "0 0 0 1px rgba(255, 255, 255, 0.12)",
  bar: "#2A2A2F",
  chipBg: "#17171A",
  chipRing: "rgba(255, 255, 255, 0.16)",
  chipInk: "#EEEEF0",
  selfShadow: undefined,
  ctlBg: "#202024",
  ctlRadius: 10,
  lift: "0 0 0 1px rgba(255, 255, 255, 0.09)",
  liftSm: "0 0 0 1px rgba(255, 255, 255, 0.12)",
  press: "0 0 0 1px rgba(255, 255, 255, 0.16)",
  pressBg: "#141416",
  primaryShadow: undefined,
  tabBg: "rgba(23, 23, 26, 0.86)",
  tabShadow: "0 0 0 1px rgba(255, 255, 255, 0.10)",
  tabBlur: true,
  tabOnBg: "rgba(79, 91, 213, 0.24)",
  tabOnInk: "#6A7BDF",
  pillBg: "rgba(79, 91, 213, 0.24)",
  pillInk: "#A9B7F0",
  paper: "#EDEBF0",
  topBarBg: "rgba(0, 0, 0, 0.88)",
};

export const nsPalettes = { light: LIGHT, dark: DARK } as const;

/** 标签（Tag）在深色画板里没有底色、描边白 12%、字 #EEEEF0（ns.css .ptag 深色）。 */
export const nsTagDark = { bg: "transparent", ring: "rgba(255, 255, 255, 0.12)", ink: "#EEEEF0" } as const;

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
  /** App：标签栏上方内容留白的对位基准 = 安全区 + 8（app-diff-mobile 安全区一行；滚到底的位置与设计稿一致）。Tab 栏胶囊、以及贴着胶囊的 Toast / 输入栏 / 离线条按 nsTabBarBottom。 */
  tabAboveSafeArea: 8,
  /** App：有 Home 指示条时 Tab 栏胶囊压进安全区的量（见 nsTabBarBottom）。 */
  tabIntoSafeArea: 13,
} as const;

/**
 * Tab 栏胶囊离屏底的距离。2026-12-04 用户：「tabbar 应该比较靠底，而不是浮在当间儿」→ 对标 iOS 系统悬浮 Tab 栏：
 * 同一模拟器（iPhone 16e · iOS 27）实测ファイル / ヘルスケア 的系统胶囊下沿离屏底 20.8pt，所以有 Home 指示条时 = 安全区 − 13（16e：34 − 13 = 21）。
 * 没有指示条（安全区 0，Home 键机型）照旧 安全区 + 8。贴着胶囊的 Toast / iOrbit 输入栏 / 离线条以 nsTabBarBottom() + tabHeight 为基准（12-05 P2：与胶囊的间距同改前，如输入栏 6pt）；
 * 滚动内容底部留白仍按 tabAboveSafeArea（滚到底的内容位置与设计稿一致）。
 * 门禁：ns-gate.mjs 的 TAB_BAR_DROP 集中处理这 21pt 的已批准偏离。
 */
export function nsTabBarBottom(safeAreaBottom: number): number {
  return safeAreaBottom > 0 ? Math.max(0, safeAreaBottom - nsSize.tabIntoSafeArea) : safeAreaBottom + nsSize.tabAboveSafeArea;
}
