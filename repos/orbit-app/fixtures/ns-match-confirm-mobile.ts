// マッチング情報の確認（overlays-settings-mobile.html 画板 82–85）的示例数据。数据同 Web shared/mock/ns-design/global-matchfields.ts
// nsMatchFieldsFixture（82 = 推定あり / 83 = 編集中「RPA」/ 84 = 未入力あり / 85 = 保存できない・投資家）。
import type { ProfileMatchFieldCode } from "../src/api/contract/profile";
import { matchDraftFromProfile, type MatchDraft } from "../src/view-models/profile-match-fields";
import type { McPerson } from "../src/ns/pages/match-confirm/NsMatchConfirmView";

export const NS_MATCH_CONFIRM_BOARDS = [82, 83, 84, 85] as const;

export interface McFixture { draft: MatchDraft; person: McPerson; open: ProfileMatchFieldCode | null; query: string; focus: boolean; attempted: boolean; failed: boolean }

export function nsMatchConfirmFixture(board: number): McFixture {
  const investor = board === 85;
  const miss = board === 84;
  const edit = board === 83;
  const fields: Record<string, unknown> = investor
    ? { identity: "investor", customerIndustryIds: ["technology_internet.enterprise_software", "finance_investment.fintech"], investStages: ["seed", "series_a"] }
    : { identity: "founder", businessCategoryIds: miss ? [] : edit ? ["saas_business"] : ["saas_business", "dx_consulting"], sellsTo: "business", customerIndustryIds: miss ? [] : ["manufacturing_supply_chain"] };
  if (!investor && !miss) {
    fields.sources = { identity: "inferred", businessCategoryIds: edit ? "confirmed" : "inferred", sellsTo: "inferred", customerIndustryIds: "inferred" };
    fields.evidence = { identity: "代表取締役", businessCategoryIds: "製造業向けの SaaS を作っています", sellsTo: "製造業向けの SaaS" };
  }
  const person: McPerson = investor
    ? { initial: "山", seed: null, name: "山本 彩", sub: "東都キャピタル · パートナー" }
    : { initial: "佐", seed: null, name: "佐藤 健", sub: "株式会社ミナトリンク · 代表取締役" };
  return { draft: matchDraftFromProfile(fields), person, open: edit ? "businessCategoryIds" : null, query: edit ? "RPA" : "", focus: edit, attempted: miss, failed: investor };
}
