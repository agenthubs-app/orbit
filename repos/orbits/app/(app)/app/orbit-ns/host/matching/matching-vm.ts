import type { NsMsg } from "../../ns-text";
import type { HostHeadVM } from "../console/console-vm";

export interface MatchingMemberVM { id: string; initial: string; name: string; detail: string; added?: boolean; newcomer?: boolean }
export interface MatchingTableVM { id: string; label: NsMsg; members: MatchingMemberVM[]; why: NsMsg; absent: number; moveSummary?: NsMsg }
export interface MatchingConditionsVM { tableSize: number; roundCount: number; separateCompanies: boolean; avoidPreviousTablemates: boolean; investorPerTable: boolean }
export interface MatchingRoundVM { index: number; label: NsMsg; starts: string }
export interface NewcomerVM { id: string; initial: string; name: string; detail: string; submitted: string; table: string; why: string; confirmed: boolean }
export interface MatchingVM {
 eventId: string; head: HostHeadVM; state: "none" | "generating" | "draft" | "published";
 conditions: MatchingConditionsVM; rounds: MatchingRoundVM[]; round: number; tables: MatchingTableVM[];
 used: number; limit: number; minimum: number; applied: number; incomplete: number; tableCount: number; capacity: number | null;
 generationId: string | null; version: number; canGenerate: boolean; canMove: boolean; canPublish: boolean;
 publishAt: string; cohosts: number; minSize: number; maxSize: number; unplaced: number;
 newcomers: NewcomerVM[] | null; absent: { initial: string; name: string; detail: string }[];
 dialog?: "move" | "publish" | "seat"; sampleTables?: MatchingTableVM[];
 fixture?: boolean; toast?: NsMsg; previousLabel?: NsMsg; investorLabel?: NsMsg;
}
