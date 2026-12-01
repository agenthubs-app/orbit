import type { NsMsg } from "../../ns-text";
import type { HostConsoleVM } from "../console/console-vm";
export type CohostRole="manager"|"check_in"|"read_only_analyst";
export interface CohostMemberVM { id:string;initial:string;name:string;self:boolean;role:CohostRole|"owner";revision:number }
export interface CohostsVM {
 console:HostConsoleVM;fixture?:true;canManage:boolean;target:string;notFound:boolean;
 found:{initial:string;name:string;detail:NsMsg}|null;
 members:CohostMemberVM[];history:{title:NsMsg;detail:NsMsg;date:string;icon:string}[];
}
