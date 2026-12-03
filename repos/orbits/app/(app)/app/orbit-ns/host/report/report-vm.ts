import type { NsMsg } from "../../ns-text";
import type { HostConsoleVM } from "../console/console-vm";
export interface ReportPersonVM { initial:string; name:string; detail:NsMsg; contactId:string|null }
export interface ReportVM {
 console:HostConsoleVM; state:"before"|"all"|"mine"; fixture?:true; noPlan:boolean;
 band:NsMsg; why:NsMsg; bandTail?:NsMsg;
 checkedIn:number|null; absent:number|null; checkInRate:number|null; exchanges:number|null; perPerson:number|null; exchangeRate:number|null;
 tables:(number|null)[]; funnel:(number|null)[]; standing:{label:NsMsg;value:number|null;color:string;unit:string}[]; standingSay?:NsMsg; standingEm?:NsMsg; suppressedBelow:number;
 followed:number; total:number; days:number|null; people:ReportPersonVM[]; contributions:{icon:string;title:NsMsg;detail:NsMsg;mobileDetail?:NsMsg}[];
 sample:boolean;
}
