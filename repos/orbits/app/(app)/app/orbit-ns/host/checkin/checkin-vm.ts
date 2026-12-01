import type { NsMsg } from "../../ns-text";
import type { HostHeadVM } from "../console/console-vm";

export interface CheckinRowVM {
 id:string; initial:string; name:string; company:string; sub:NsMsg;
 state:"waiting"|"checked"|"pending"; status:NsMsg; action:"arrive"|"undo"|"retry"|"move"|null;
 undoable:boolean; newcomer?:boolean;
}
export interface CheckinVM {
 head:HostHeadVM; fixture?:boolean; before:boolean; online:boolean; closed:boolean;
 total:number; checked:number; pending:number; devices:number;
 staff:NsMsg; rows:CheckinRowVM[]; recent:{id:string;initial:string;name:string;detail:NsMsg;at:string}[];
 updated:string|null; applyPath:string|null;
}
