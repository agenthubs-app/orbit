import type { NsMsg } from "../../ns-text";
import type { HostEventView } from "../../../../../../shared/contract/host-events";
import type { HostNoticePreview } from "../../../../../../shared/contract/host-notices";

export type HostTab = "overview" | "matching" | "people" | "checkin" | "setup" | "report";
export type HostDialog = "cancel" | "change" | "notice" | null;
export interface HostNumber { label: NsMsg; value: string; unit: NsMsg; mobileUnit?: NsMsg }
export interface HostHeadVM { title: string; when: NsMsg; cover: string | null; coverM?: string | null; status: NsMsg; tone: string; numbers: HostNumber[] }
export interface HostStepVM { label: NsMsg; time: NsMsg; state: "done" | "now" | ""; flex: number }
export interface HostProgressVM { count: number; say: NsMsg; why: NsMsg; steps: HostStepVM[]; mobileNow: NsMsg; mobileEnd: NsMsg }
export interface HostActionVM { kind: "matching" | "notice" | "checkin" | "newcomers"; icon: string; title: NsMsg; sub: NsMsg; button: NsMsg; count?: number; total?: number; detail?: NsMsg; initials?: string[] }
export interface HostConsoleVM {
  loading?: boolean;
  eventId: string; head: HostHeadVM; progress: HostProgressVM; draft: boolean; day: boolean;
  actions: HostActionVM[];
  trend: { values: readonly number[]; from: string; to: string; week: number; previous: number; peak: NsMsg } | null;
  mix: { label: NsMsg; count: number; color: string }[] | null;
  link: string | null; linkLabel: string | null; code: string | null;
  absent: { initial: string; name: string; detail: string }[];
  event?: HostEventView;
  dialog: HostDialog; menu: boolean;
  notice: (HostNoticePreview & { initials: string[]; names: string; organizer: string }) | null;
  change: { beforeStart: string; afterStart: string; beforeEnd: string; afterEnd: string; when: NsMsg } | null;
  cohosts: number;
}
