import type { NsSettingsMe } from "../NsSettingsFrame";
import type { AccountUsageContract } from "../../../../../../shared/contract/account-usage";

/** Numbers and tier comparisons come from the unchanged account usage contract. */
export interface NsPlanFixture {
  me: NsSettingsMe;
  usage: AccountUsageContract | null;
  resetOn: string;
}
