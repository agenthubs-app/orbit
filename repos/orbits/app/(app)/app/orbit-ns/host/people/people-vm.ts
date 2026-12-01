import type { NsMsg } from "../../ns-text";
import type { HostHeadVM } from "../console/console-vm";
export interface PersonRowVM { id:string;initial:string;name:string;detail:string;answer:string;score:number;incomplete:boolean;attendance:NsMsg;date:string|null;version:number }
export interface PersonVM { id:string;initial:string;name:string;detail:NsMsg;status:NsMsg;cancelDetail?:NsMsg;score:number|null;answers:{label:NsMsg;value:string}[];profile:{label:NsMsg;value:NsMsg;missing?:boolean}[];matching:NsMsg|null;tables:{label:NsMsg;why:string|null;mates:string}[];recommendations:{name:string;reason:string|null}[];canCancel:boolean }
export interface PeopleVM {
 eventId:string;head:HostHeadVM;rows:PersonRowVM[];planned:number;checkedIn:number|null;cancelled:number|null;capacity:number|null;
 remaining:number|null;questionCount:number;link:string|null;linkLabel:string|null;code:string|null;more:number;cursor:string|null;
 bucket:"approved"|"rejected";sampleRows?:PersonRowVM[];fixture?:boolean;mode?:"empty"|"few"|"many";
 dialog?:"menu"|"detail"|"cancel";person?:PersonVM;latestDate:string|null;
}
