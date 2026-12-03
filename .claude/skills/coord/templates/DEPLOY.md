# Web 生产部署清单（协调者执行；只有用户授权过才部署）

1. `git fetch origin chat-agent` → `git rev-list --count HEAD..origin/chat-agent` 应为 0（否则先 merge，不 rebase 不强推）。
2. `vercel ls --prod` 看最新生产部署是不是自己知道的那个（防止覆盖别的会话的部署）。
3. 导出已提交 HEAD：`git archive HEAD repos/orbits docs/epics/agent-design | tar -x -C $D`；复制 `repos/orbits/.vercel`；软链 node_modules。
4. 在导出树：`npx tsc --noEmit -p tsconfig.build.json` 必须 0；agent-v1 测试 `GATE_PRIORITY=1 node scripts/run-node-tests.mjs <agent-v1 文件>` 必须 0 失败。
5. 要开新页面：代码里 `NS_LIVE_READY` 加键（先提交），再改生产 `ORBIT_NS`（`vercel env rm ORBIT_NS production -y` + `printf '%s' "$list" | vercel env add ORBIT_NS production`）。
6. `vercel deploy --prod --yes --force`（--force 绕 next/font 缓存坑）。域名没跟上用 `vercel api …/promote/<dpl>`。
7. 冒烟：主要路由 curl 状态码、登录页 1440/390 渲染、`vercel logs <url> --no-branch` 无 5xx。登录后的页面要 QA 密码，Claude 不读密钥，请用户点一遍。
8. 记忆里更新生产状态（提交号 + 部署号 + 开了哪些键），给用户进度表。迁移 / 生产写 / 付费 AI 永远单独问。
