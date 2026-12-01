import type { NsSettingsMe } from "../NsSettingsFrame";
export type NsTaskRow={id:string;title:string;summary:string;next:string|null;status:"active"|"paused"|"completed";attention:boolean};
export type NsTaskWeek={desktop:string;mobile:string;times:{clock:string;attention:boolean}[]}[];
export type NsTasksFixture={me:NsSettingsMe;rows:NsTaskRow[];samples:NsTaskRow[];week:NsTaskWeek;create:boolean;empty:boolean;stats:string};
