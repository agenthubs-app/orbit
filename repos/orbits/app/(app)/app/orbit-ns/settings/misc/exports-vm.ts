import type { NsSettingsMe } from "../NsSettingsFrame";
export type ExportState = "sel" | "run" | "ready" | "err";
export interface NsExportsFixture {
  me: NsSettingsMe;
  descriptions: string[];
  dates: { requested: string; ready: string; expires: string };
  progress: string;
  completed: string[];
  file: { name: string; description: string };
  history: { date: string; scope: string; status?: "queued" | "running" | "ready" | "failed" | "expired" }[];
  currentScope: string;
  scopeRows?: { label: string; status: "queued" | "running" | "complete" | "failed" }[];
}

export interface NsExportActions {
  state: ExportState;
  busy: boolean;
  active: boolean;
  reauth: boolean;
  problem: string;
  prepare(selected: boolean[], format: string): void;
  download(): void;
  login(): void;
  refresh(): void;
}
