---
name: coord
description: Orbit 的「Claude 协调 + Codex 干活 + Claude 独立复核」做法。任何多步任务都适用（UI 1:1 替换、修 bug、算法、新功能、数据/迁移）；当用户说「按 coord 来」「照通宵那样做」「交给 Codex 做、你来把控」，或任务大到需要拆批并行时使用。
---

# Orbit 协调做法（Claude 协调 / Codex 干活 / Claude 复核）

2026-12-02 通宵实战定稿：10 多批 Codex 并行、机器没死机、回归全部在部署前抓到。用户明确要求以后照这个做。

**分工一句话**：主会话只做 拆批 / 写说明 / 定取舍 / 独立复核 / 部署；写代码交给 Codex；设计稿交给 Claude 子 agent（不交给 Codex）。

## 1. 任何任务都走的五步

1. **定范围**：先读相关记忆和文档，把任务拆成互不碰同一批文件的「批」。每批写清：只碰哪些目录、验收标准、冲突时以什么为准。拿不准的产品取舍按成熟产品惯例定（写对标），只有付费 AI / 生产写 / 迁移 / 真产品取舍才问用户。
2. **派 Codex**：`scripts/run-retry.sh <批id> <说明文件> "<本批范围>"`（后台跑，`nohup … &`）。规则原文见 `templates/RULES.md`，**每批都带**；说明按任务类型从 `templates/` 选一份改。同时最多 3–4 批写代码；门禁 / 整组测试一律套 `scripts/gate-lock.sh`。
3. **看着机器**：开工前起 `scripts/mem-watchdog.sh`（nohup），内存不够自动暂停 Codex。等结果用 `scripts/wait-event.sh`（后台），不轮询、不 sleep 链。
4. **独立复核（最关键，不信报告）**：
   - 读 `runs/<批>/report.json`：deviations / needs_from_shared / not_done 逐条处理。
   - `git show --stat <提交>` 看有没有越界文件、有没有夹带别的会话的改动。
   - **在干净导出树上跑**：`git archive HEAD repos/orbits docs/epics/agent-design | tar -x -C <scratch>`，软链 node_modules 与 .env.local，跑 `tsc -p tsconfig.build.json` + `npm test`；失败文件再在**部署基线**的导出树上跑同一批，只有「基线过、现在挂」才是回归。（导出树缺 docs 时 agent-eval 类会假失败，忽略。）
   - 门禁 / 视觉检查失败先看 triptych：没样式、设计稿没加载 → `--no-cache` 重跑；搜索 / 匹配字段这类要特定环境开关（如 `NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE`）的，换对的服务器再跑；对比凌晨 / 上次通过的同一视图历史结果。
   - 回归 → 再派一个修复批（写清根因线索、裁定原则、要复跑哪些文件），修完再复核。
5. **部署**（用户授权过才做）：见 `templates/DEPLOY.md`。部署完给部署号 + 进度表，更新记忆里的生产状态。

每完成一项给用户发 ✅/🔄/⏳/⏸️ 进度表（中文、去 AI 腔）。

## 2. 按任务类型的差别（选对说明模板和验收）

| 类型 | 说明模板 | Codex 先做什么 | 验收（复核时看） | 特别注意 |
|---|---|---|---|---|
| UI 1:1 替换（Web） | `templates/brief-ui.md` | 抽画板源码照写 JSX | 像素门禁逐带归因；未归因 = 不过 | 不写新 CSS；设计稿没画的跳过写 deviations；**两张画板冲突时以页面本身的画板为准** |
| UI 1:1 替换（App 原生） | `templates/brief-app.md` | ns-dump 抽值照写 RN；先 View 后接数据 | 浅深全过 + **路由已切**；[raster] 每条附 3x 实测，单页 >20 条先找系统原因 | **同一时间只一批 App**（Metro 热更新会截到别批半成品）；允许改的一级页 / 公用层写进说明，改了复跑各页门禁；说明里必须有页面专属表 |
| 修 bug | `templates/brief-bug.md` | 先写能复现的失败测试 | 复现测试转绿 + 相关全组不新增失败 | 写清现象/证据路径；根因不清就只查不修，回报告 |
| 算法 / 推荐 / AI | `templates/brief-algo.md` | 每条先写回归用例（用演示数据或同形状小数据） | 用例全绿 + agent-v1 全组 0 失败 | 不调付费 AI（桩/录制）；真实回放先问用户；**演示/上线前不部署算法改动** |
| 新功能 | `templates/brief-feature.md` | 先列字段表（谁填/上限/缺失显示） | 单测（成功/空/冲突）+ 门禁或手测截图 | 新表新列只写迁移不执行；契约只增并更新快照；App 端写 needs_from_shared |
| 设计稿 | 交 Claude 子 agent | — | 预览链接给用户看 | 新画板只追加在文件末尾；做完给字段表 |

不在表里的（数据修正、迁移、运维）：Codex 只准备脚本和 dry-run 输出，执行留给协调者问过用户再做。

## 3. 必须记住的坑
- 共用工作区：提交一律 `git commit -- <路径>`，提交前 `git diff --cached`；zsh 不按空格拆 `$F`，多文件用 bash 数组或 `bash -c`。
- Web 部署用 git archive 的已提交 HEAD，未提交的东西不会上线。
- 生产开关两道：代码里 `NS_LIVE_READY` + 生产环境变量 `ORBIT_NS`；打开时同时改测试里「生产不开」的断言。
- 测试 / 门禁在高负载时会大量超时；先看负载再判断。
- `--only` 要写完整视图 id（如 `W-NS-IB-M04L`），前缀不匹配。

## 4. 文件
- `scripts/run.sh`、`run-retry.sh`：跑一批 Codex，状态在 `$ORBIT_COORD_HOME`（默认 `~/.orbit-coord`）`/runs/<批>/`。
- `scripts/gate-lock.sh`：重活排队（3 槽，按负载/内存放行）。
- `scripts/mem-watchdog.sh`：内存兜底，暂停/恢复 Codex。
- `scripts/wait-event.sh`：等任一批完成或部署信号。
- `scripts/report-schema.json`：Codex 最终报告格式。
- `templates/`：规则原文、各类型说明模板、部署清单。
