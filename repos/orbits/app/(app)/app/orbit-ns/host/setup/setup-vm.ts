import type { NsMsg } from "../../ns-text";
import type { HostHeadVM } from "../console/console-vm";
export interface SetupQuestionVM {id:string;prompt:string;kind:"single"|"multiple"|"free";options:string[];required:boolean;summary?:NsMsg;changed?:boolean}
export interface SetupVM {
 loading?:boolean;
 head:HostHeadVM;fixture?:boolean;published:boolean;changes:number;description:string;descriptionCount:number;
 questions:SetupQuestionVM[];capacity:number|null;closes:NsMsg;hasDeadline?:boolean;instant:boolean;applyPath:string|null;applyLabel:string|null;
 previewWhen:NsMsg;previewDescription:NsMsg;previewQuestions:{prompt:NsMsg;options:NsMsg[]}[];
 contact:string|null;agendaCount:number;agendaSummary:NsMsg|null;noticesCount:number;hasNote:boolean;
 library?:LibraryQuestionVM[];dialog?:boolean;
}
export interface LibraryQuestionVM {id:string;prompt:NsMsg;summary:NsMsg;category:string;added:boolean;picked?:boolean}
