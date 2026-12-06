# 批 IL-B0a-finish：收尾 IL-B0a（检查 + 提交）

先读 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md 和原说明 docs/handoff/instant-load-2026-12/briefs/IL-B0a.md、上一轮报告 ~/.orbit-coord/runs/IL-B0a/report.json、repos/orbits/deploy/selfhost/IL-B0a-REPORT.md。
上一轮实现已在工作区（未提交）。磁盘已释放到约 6.5GB。**不要改实现**，只做：
1. 跑 not_done 里的 selfhost 专用 tsc 和 `npx tsc -p tsconfig.build.json --noEmit`（套 gate-lane.sh heavy），确认不新增错误。
2. GitNexus：`node .gitnexus/run.cjs analyze --index-only` 刷新（失败就记录、不阻塞），然后 detect-changes 看本批范围。
3. 追加一项（协调者新定）：Caddyfile 加 www → apex 的 301 跳转（`www.<域名>` 永久跳到不带 www 的同路径），README 的 B0a 上线步骤与验证命令同步更新，补一个最小验证。
4. 只提交 IL-B0a 范围的文件（git diff --cached 核对，工作区里有别的会话的改动，比如 orbit-app 和 B0b 的文件，绝不能带上）：信息 `perf(selfhost): Caddy 压缩/预压静态/keep-alive/连接池/www 跳转（IL-B0a）`，末尾 Co-Authored-By: Codex <noreply@openai.com>。
5. 构建产物目录用完就删，别把磁盘再写满。
