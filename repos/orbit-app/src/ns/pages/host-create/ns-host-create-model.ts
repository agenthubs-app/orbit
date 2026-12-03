import type { HostMessage } from "../host-center/host-copy";

export interface HostCreateData {
  title: string;
  date: HostMessage;
  start: string;
  end: string;
  venue: string;
  capacity: number | null;
  fee: HostMessage;
  organizer: { name: string; url: string; followers: number };
  cover: string | null;
  description: string;
  descriptionCount: number;
  agenda: readonly { time: string; label: string }[];
  wechat: string;
  import: { source: string; seconds: number; savedAt: string; missingEnd: boolean } | null;
  previewWhen: HostMessage;
  previewMonth: HostMessage;
  previewDay: string;
  publishWhen: HostMessage;
  confirmation: boolean;
}
