/**
 * Next.js 应用配置。
 *
 * 这里关闭 `X-Powered-By` 响应头，避免在响应里暴露框架指纹。
 * `/api` 允许 Expo web/mobile dev clients 跨端口读取 API。
 * 浏览器会话只在配置了明确 origin 时启用 credentials，绝不和通配符混用。
 */
/** @type {import("next").NextConfig} */
const apiCorsOrigin = process.env.ORBIT_API_CORS_ORIGIN ?? "*";

// W0057（SC-05）：构建时间戳写进 bundle（`process.env.ORBIT_BUILD_AT`），心跳链按「构建更新者接管」跟随新部署。
// 可由环境变量显式指定（同一构建多实例一致）；否则取本次构建开始时刻。
const orbitBuildAt = process.env.ORBIT_BUILD_AT || new Date().toISOString();

const enforcedCsp = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'";
// 目标策略（观察期）：图片只许本站与已知来源——AI 回答里指向任意外站的图片会在控制台报违规（安全评估 M4）。
const reportOnlyCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://images.pexels.com https://lh3.googleusercontent.com",
  "connect-src 'self'",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self' https://accounts.google.com",
].join("; ");

const nextConfig = {
  // Selfhost delegates compression to Caddy; dev and other deployments keep Next's default.
  ...(process.env.ORBIT_RUNTIME_TARGET === "selfhost" && process.env.NODE_ENV === "production" ? { compress: false } : {}),
  ...(process.env.ORBIT_RUNTIME_TARGET === "selfhost" ? { output: "standalone" } : {}),
  env: {
    ORBIT_BUILD_AT: orbitBuildAt,
  },
  // W0016：同一目录跑第二个 dev server（验收 server，端口 3001）时用独立构建目录，
  // 避免与 3000 端口 server 争用 `.next`。不设环境变量时仍是 `.next`，行为不变。
  distDir: process.env.ORBIT_NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: __dirname,
  typescript: {
    tsconfigPath:
      process.env.NODE_ENV === "production"
        ? (process.env.ORBIT_RUNTIME_TARGET === "selfhost" ? "deploy/selfhost/tsconfig.json" : "tsconfig.build.json")
        : "tsconfig.json",
  },
  // dev 模式经 zrok 隧道(orbit.shares.zrok.io)对外演示时，Next 16 的跨
  // origin 防护会静默拒绝 hydration 与 HMR websocket；显式放行该域名。
  // 仅影响 dev server，生产构建忽略此项。
  allowedDevOrigins: ["orbit.shares.zrok.io", "127.0.0.1", "localhost"],
  // 浏览器端页面缓存：
  // - dynamic：一般页面渲染过后 30 秒内直接复用（Next 14 的默认值；Next 15 起默认 0，每次切换都重新渲染）。
  //   二级页（联系人详情等）的内容由服务端渲染，缓存不宜长。
  // - static：整页预取的页面（外壳左栏/底栏的六个一级页 `<Link prefetch>`）缓存 15 分钟。一级页的数据都在
  //   浏览器里读、回到页面先显示上次结果再后台刷新（orbit-last-answer），服务端只给框架，所以可以长缓存——
  //   一级页之间切换直接显示，不再等服务器（Gmail / Linear 的做法）。router.refresh 时缓存照常作废。
  experimental: {
    ...(process.env.ORBIT_RUNTIME_TARGET === "selfhost" ? { cpus: 2 } : {}),
    staleTimes: { dynamic: 30, static: 900 },
  },
  // R15 复核 m3：旧关系邀请接口仍生成 `/app/invitations/<token>`，页面已删。配置里的 redirects 在
  // proxy.ts 之前执行（未登录也不会先被送去登录）；目标不带 token（Next 不把未用到的路径参数追加到
  // redirect 的 query）；非永久（307），以后可以改。`/i` 读 `expired=legacy` 显示一句说明。
  async redirects() {
    return [
      {
        source: "/app/invitations/:token*",
        destination: "/i?expired=legacy",
        permanent: false,
      },
      // 2026-11-24 旧登录 / 注册地址（曾是 404）：送到现在的登录 / 注册弹窗；查询参数（next 等）由 Next 原样带上。
      // `/app/register?code=…` 仍是参加コード入口（页面自己处理），只有不带 code 的才去注册。
      { source: "/app/login", destination: "/app/account/login", permanent: false },
      { source: "/app/signup", destination: "/app/account/signup", permanent: false },
      {
        source: "/app/register",
        missing: [{ type: "query", key: "code" }],
        destination: "/app/account/signup",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      // 2026-12-02 安全评估 M7/M8：全站安全响应头。必须排在最前——同一路径命中多条规则时后面的同名头覆盖前面的，
      // 所以 `/i` 的 no-referrer 仍然生效。完整 CSP 先用 Report-Only 观察（只在浏览器控制台报告，不拦截），
      // 强制部分只放不影响页面运行的三条（禁止被嵌入、锁定 <base>、禁止插件）。
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: enforcedCsp },
          { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // 摄像头（扫码/名片）与麦克风（语音输入）只给本站；其余设备能力全部关闭。
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
        ],
      },
      // R15：公开招待页 `/i`、`/i/<码>` 离开时不带 Referer（码不外泄）；noindex 由页面 metadata 给出。
      {
        source: "/i/:path*",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: apiCorsOrigin,
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value: "Content-Type, Authorization",
          },
          ...(apiCorsOrigin === "*"
            ? []
            : [
                {
                  key: "Access-Control-Allow-Credentials",
                  value: "true",
                },
              ]),
          {
            key: "Access-Control-Expose-Headers",
            value:
              "X-Orbit-Feature-Mode, X-Orbit-Privacy, X-Orbit-Runtime-Boundary",
          },
        ],
      },
    ];
  },
  poweredByHeader: false,
  // 像素门禁的开发接口（如 `app/api/dev/plan-design-fixture/route.dev.ts`）只在非生产当作路由；生产构建只认默认扩展名，
  // 不收录 `*.dev.ts`，它们引用的设计稿示例 fixture 也就不会被打包（tests/plans/plan-design-fixtures.test.ts 守）。
  pageExtensions:
    process.env.NODE_ENV === "production" ? ["tsx", "ts", "jsx", "js"] : ["dev.tsx", "dev.ts", "tsx", "ts", "jsx", "js"],
  // 批量名片导入的 PDF 拆页/HEIC 转码依赖原生二进制；必须留在 Node 运行时
  // 由 require 加载，不能进 webpack bundle。
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist", "heic-convert", "sharp"],
  // pdf.js imports its Node worker through a computed path. Next's static
  // tracing includes pdf.mjs but cannot discover this runtime dependency.
  outputFileTracingIncludes: {
    "/api/queues/business-card": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
    "/api/contact-drafts/business-card/batches": ["./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs"],
  },
};

module.exports = nextConfig;
