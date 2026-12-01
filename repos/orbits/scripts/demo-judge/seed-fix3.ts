// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Local judge data: relationship notes and one directly authored plan. No model calls. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_DB_NAME } from "./fixture";
import { DATA_B } from "./data-b";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { resolvePlanService } from "../../features/plans/service-factory";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const workspaceId = "workspace:default";
const notes: Record<string, string> = {
  R001: "木村那边每周要转记检查报告，等我发日文 PoC 概要和数据处理说明；先过安全确认。",
  R002: "大野在整理质量文档流程，可以先验证日文文档整理，采购还没定。",
  R003: "藤田关心采购 PDF 分类，但今年预算还没定，先保持联系。",
  R004: "森田做维修工单数字化，暂时只了解了方向。",
  R005: "石川关注视觉检测和记录自动化，还没深入聊。",
  R006: "桥本提到仓储和库存需求，后面可以再问具体场景。",
  R007: "林直子关注采购合同归档，先记下这个方向。",
  R008: "阿部关注内部文档检索，尚未谈具体项目。",
  R009: "近藤关注业务流程数字化，后续再了解需求。",
  R010: "中村做中型企业系统导入，已聊过 AI 产品与现有系统的适配；代理合作前还要看日文技术资料和运维安排。",
  R011: "小林有工业和中型企业渠道，之后可以了解合作方式。",
  R012: "加藤做 MES 集成，之前只是初步接触，可以再约。",
  R013: "渡边做区域销售，之后可以聊合作方式。",
  R014: "斋藤做安全审计，先保留联系。",
  R015: "山口在医疗方向，和现在的业务关系不大。",
  R016: "何晓峰关注有付费客户的 B2B AI，建议先通过日本本地伙伴验证试点；可以交流市场路径，尚无投资决定。",
  R017: "吉田关注日本市场验证，可以等有试点进展再交流。",
  R018: "田村在医疗方向，和现在的业务关系不大。",
  R019: "徐梦洁关注跨境创业投资，之后可以交流。",
  R020: "池田研究新能源，暂时和当前方向关系不大。",
  R021: "刘佳宁在日本做企业知识库，也有合作渠道；产品互补，可以先确认客户边界和联合展台方案，再谈渠道介绍。",
  R022: "赵启航也在找日本制造业 SI；文档处理和工业工单可能互补，还没有具体合作。",
  R023: "韩若溪做合同识别，先交流产品方向。",
  R024: "陈亦辰做业务 Agent，技术合作还在探索。",
  R025: "吴思远有多语客服和本地化经验，之后可以请教。",
  R026: "郑琳做产线安全视觉，先保留联系。",
  R027: "许知行做物流库存产品，后面可以再交流。",
  R028: "高桥接到制造业客户的纸质检查记录数字化咨询；同意后可安排面谈，等我 12/5 前发日文概要。",
  R029: "西村帮我看过日语介绍初稿，建议把导入步骤和支持范围写清楚。",
  R030: "罗诗雨是商务顾问，目前只有基础资料，尚未深入交流。",
  R031: "长谷川熟悉日本采购流程，之后可以请教。",
  R032: "谷口做跨境合同咨询，先保留联系。",
  R033: "郭子昂聊过制造 DX 活动主题，后面有机会分享文档处理场景；活动尚未确定。",
  R034: "小川组织关西企业沙龙，后面可以关注活动。",
  R035: "马亦宁在创业者社区，先保留联系。",
  R036: "田中有制造业客户，正在评估代理与共同提案；等我 12/3 前发日文方案、安全说明和报价。",
  R037: "佐藤想减轻检查记录和采购文档录入负担；等我 12/4 前发小型 PoC 范围与安全说明。",
  R038: "周明远愿意先了解日本市场计划和案例，目前只是初步投资交流。",
};
const tags: Record<string, string[]> = {
  R010: ["日本本地SI", "中型企业系统导入", "AI系统适配评估"],
  R016: ["日本市场路径交流", "B2B AI投资人"],
  R021: ["日本合作渠道", "联合参展讨论", "企业知识库与文档自动化互补"],
  R022: ["日本制造业SI需求", "工业工单产品"],
  R028: ["制造业客户引荐", "日文方案待发送"],
  R029: ["日语资料本地化"],
  R033: ["制造DX活动"],
  R036: ["日本制造业渠道", "代理及共同提案评估"],
  R037: ["日本制造业PoC需求"],
  R038: ["日本市场投资交流"],
};
const needGroups = [
  { title: "日本本地销售渠道与 SI 伙伴", detail: "先完成技术、日文资料和客户边界评估，再讨论渠道合作。", keys: ["R036", "R010", "R012", "R021"] },
  { title: "制造业 PoC 客户", detail: "围绕日文帐票、检查记录与文档整理的小范围验证。", keys: ["R037", "R001", "R002"] },
  { title: "制造业客户引荐人", detail: "取得客户同意并分享日文概要后再安排面谈。", keys: ["R028"] },
  { title: "日本市场投资人交流", detail: "先交流市场路径和商业验证，不能视作投资承诺。", keys: ["R038", "R016"] },
] as const;
const counters: Record<string, { inserted: number; updated: number; skipped: number }> = {};
function tally(kind: string, action: "inserted" | "updated" | "skipped") {
  (counters[kind] ??= { inserted: 0, updated: 0, skipped: 0 })[action]++;
}
async function main() {
  const accounts = JSON.parse(await readFile(new URL("./out/accounts.json", import.meta.url), "utf8")) as Record<string, { accountId: string }>;
  const manifest = JSON.parse(await readFile(new URL("./out/manifest-b.json", import.meta.url), "utf8")) as { ids: Record<string, { contactId: string; connectionId: string }> };
  const actorId = accounts.U001.accountId;
  assert.equal(Object.keys(manifest.ids).length, 38);
  assert.equal(Object.keys(notes).length, 38);
  const pg = new Client({ connectionString: url });
  await pg.connect();
  try {
    assert.equal((await pg.query("select current_database() db")).rows[0].db, DEMO_DB_NAME);
    const client = { query: async <T = Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
      const result = await pg.query(sql, values ? [...values] : undefined);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
    }, close: async () => {} };
    const store = createPostgresLiveRecordStore<Record<string, unknown>>({ client });
    const put = async (kind: string, collectionName: string, id: string, patch: Record<string, unknown>) => {
      const record = await store.getRecord({ workspaceId, collectionName, recordId: id });
      assert(record, `missing ${collectionName}/${id}`);
      const payload = { ...record.payload, ...patch };
      if (isDeepStrictEqual(record.payload, payload)) tally(kind, "skipped");
      else { await store.upsertRecord({ ...record, payload }); tally(kind, "updated"); }
    };
    await pg.query("begin");
    for (const [relationKey, ids] of Object.entries(manifest.ids)) {
      const relation = DATA_B.relationships.find((row) => row[0] === relationKey);
      assert(relation);
      const summary = notes[relationKey];
      const ownTags = tags[relationKey] ?? [relation[2]].filter(Boolean);
      await put("contacts", "contacts", ids.contactId, { notes: summary, customTags: ownTags });
      await put("connections", "connections", ids.connectionId, { summary, sharedTopics: ownTags });
      const contact = await store.getRecord({ workspaceId, collectionName: "contacts", recordId: ids.contactId });
      const evidenceId = (contact?.payload.evidenceIds as string[] | undefined)?.[0];
      if (evidenceId) await put("evidence", "evidence", evidenceId, { summary });
      const detailId = `contact-detail:${actorId}:${encodeURIComponent(ids.contactId)}`;
      const detail = await store.getRecord({ workspaceId, collectionName: "contact_detail_states", recordId: detailId });
      if (detail) await put("detailTags", "contact_detail_states", detailId, { tags: ownTags });
    }
    await pg.query("commit");
    const resolution = resolvePlanService({ actorId, mode: "live" });
    assert(resolution.success, "plan service unavailable");
    const service = resolution.service;
    const created = await service.createVersionWithOutcome({
      goalSnapshot: "进入日本市场：找到本地销售渠道和 SI 伙伴",
      horizon: "quarter",
      startsOn: "2026-12-02",
      analysis: { source: "demo-judge:fix3", note: "依据本人已记录的交流整理" },
      phases: [{ key: "market-entry", title: "验证日本市场合作路径", startWeek: 1, endWeek: 13, granularity: "week" }],
      items: needGroups.map((group) => ({
        kind: "network_need" as const,
        phaseKey: "market-entry",
        title: group.title,
        detail: group.detail,
        contactIds: group.keys.map((key) => manifest.ids[key].contactId),
        criteria: { titleKeywords: [], description: group.detail },
      })),
      basePlanId: null,
      creationKey: "demo-judge:fix3:market-entry-plan",
    });
    tally("plans", created.created ? "inserted" : "skipped");
    for (const item of created.snapshot.items.filter((item) => item.kind === "network_need")) {
      for (const link of item.contactLinks) {
        const result = await service.updateItem({
          itemId: item.id,
          change: { op: "establish_contact", contactId: link.contactId },
          idempotencyKey: `demo-judge:fix3:establish:${item.id}:${link.contactId}`,
        });
        tally("planLinks", result.replayed ? "skipped" : "updated");
      }
    }
    console.log(JSON.stringify({ database: DEMO_DB_NAME, counters }));
  } finally { await pg.end(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "FIX3_FAILED"); process.exitCode = 1; });
