import type { NsMsg } from "../../ns-text";
import type { NsSettingsMe } from "../NsSettingsFrame";

export interface NsAccountFixture {
  me: NsSettingsMe;
  organizationRole: string;
  rows: readonly { label: NsMsg; sub: string }[];
  requested: string; purgeOn: string; purgeStatus: string; requestedStatus: string; deletedStatus: string;
  daysLeft: number;
  host: { name: string; sub: string };
}
export type NsAccountVariant = "account" | "leave" | "verify" | "password" | "host" | "pending" | "deleted";
