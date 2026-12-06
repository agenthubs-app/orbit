# 批 IL-B0a：服务器配置快赢（秒开方案 B0a）——只改仓库文件，不碰服务器

先读并遵守 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md。**你不登录服务器、不改服务器上的文件、不部署**；服务器同步由协调者做。背景：docs/handoff/instant-load-2026-12/PLAN.md（B0a 一节）、RESEARCH.md 第 6/7 项、repos/orbits/deploy/selfhost/（README、deploy.sh、Caddyfile、compose、env 模板）。

## 做（已定）
1. Caddy 压缩：Caddyfile（仓库里的版本）加 `encode zstd gzip`；`/_next/static/*` 由 Caddy 直接发预压文件：镜像构建时对 .next/static 生成 .br/.zst（.gz 可选），把静态目录以只读方式给 Caddy 容器（蓝绿两版的静态文件都要能被访问到——上一版的 chunk 在切换后短时间仍可能被旧页面请求，设计成两版都保留，写清目录布局），`file_server { precompressed br zstd gzip }`，长期缓存头不变（immutable 一年）。如果方案需要 compose/deploy.sh 配合改动，一并改并在 README 写清服务器上要手动做的步骤（按顺序、可回退、先备份）。
2. Next：`next.config` 设 `compress: false`（压缩交给 Caddy）——注意本地 dev/非 selfhost 构建是否依赖它，做成只在 selfhost 构建生效或说明理由。
3. Node keep-alive：selfhost env 模板加 `KEEP_ALIVE_TIMEOUT=130000`（确认 Next standalone server 读取这个变量的方式，必要时在启动脚本里设）。Caddy 到上游的 keepalive 设置一并检查。
4. 连接池：selfhost 运行档主池 4→12、事务池 3→5（找 database-runtime-profile 或实际配置处），写明 Postgres max_connections 预算：蓝绿两实例 + worker 同时在线的最坏连接数要小于 max_connections - 预留；如果 compose 里 Postgres 的 max_connections 默认 100 够就写清计算。
5. README 增加"B0a 上线步骤"：服务器上需要同步的文件、备份命令、验证命令（curl -H 'Accept-Encoding: zstd' -I、静态文件 br、SHOW max_connections 只读查询），回滚命令。

## 只碰
repos/orbits/deploy/selfhost/**、repos/orbits/next.config.*（只加 compress 相关）、Dockerfile（如预压在镜像构建里做）、数据库运行档配置文件及其测试。不碰 app/、orbit-ns/、proxy.ts。

## 验收
- 本地用 docker compose（或 caddy 本地二进制）起一套能验证的最小环境，证明：HTML/API 响应 content-encoding: zstd（客户端支持时）否则 gzip；/_next/static 下 JS 返回 br 且 cache-control immutable；切换版本后旧 chunk 仍 200。做不到本地全套就写清哪部分没验，不要说通过。
- 相关测试全绿、tsc 不新增错误。
- 提交：`git commit -- <本批文件>`，信息 `perf(selfhost): Caddy 压缩/预压静态/keep-alive/连接池（IL-B0a）`，末尾 Co-Authored-By: Codex <noreply@openai.com>。
