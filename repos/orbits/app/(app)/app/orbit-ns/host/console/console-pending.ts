import { HX } from "./console-copy";
import type { HostConsoleVM } from "./console-vm";

export function pendingConsole(eventId: string): HostConsoleVM {
 return { loading:true,eventId,head:{title:"",when:"",cover:null,status:"",tone:"plain",numbers:[]},
 progress:{count:0,say:"",why:"",steps:[],mobileNow:"",mobileEnd:""},draft:false,day:false,
 actions:[{kind:"notice",icon:"note",title:"",sub:"",button:HX.more}],trend:{values:[],from:"",to:"",week:0,previous:0,peak:""},mix:[],
 link:null,linkLabel:null,code:null,absent:[],dialog:null,menu:false,notice:null,change:null,cohosts:0 };
}
