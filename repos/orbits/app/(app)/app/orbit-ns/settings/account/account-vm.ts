import type { NsMsg } from "../../ns-text";
import type { NsSettingsMe } from "../NsSettingsFrame";

export interface NsAccountFixture {
  me: NsSettingsMe;
  organizationRole: string;
  rows: readonly { label: NsMsg; sub: NsMsg }[];
  requested: string; purgeOn: string; purgeStatus: NsMsg; requestedStatus: NsMsg; deletedStatus: NsMsg;
  daysLeft: number;
  host: { name: string; sub: NsMsg; status?: NsMsg };
  loginMethod?: NsMsg;
  progressPercent?: number;
}
export type NsAccountVariant = "account" | "leave" | "verify" | "password" | "host" | "pending" | "deleted";

export interface NsAccountActions {
  busy: boolean; blocked: boolean; method: "credentials" | "google";
  passwordError: boolean; googleReady: boolean; canCancel: boolean;
  problem: NsMsg | null; unsynced: boolean;
  next(): void; close(): void; request(password: string, confirmed: boolean): void;
  google(): void; cancel(): void; logout(): void;
}
