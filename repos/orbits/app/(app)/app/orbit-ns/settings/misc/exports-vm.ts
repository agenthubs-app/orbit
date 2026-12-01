import type { NsSettingsMe } from "../NsSettingsFrame";
export type ExportState = "sel" | "run" | "ready" | "err";
export interface NsExportsFixture {
  me: NsSettingsMe;
  descriptions: string[];
  dates: { requested: string; ready: string; expires: string };
  progress: string;
  completed: string[];
  file: { name: string; description: string };
  history: { date: string; scope: string }[];
  currentScope: string;
}
