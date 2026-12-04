import type {
  EventJoinQuestion,
  EventJoinProfileItemKey,
} from "../../../api/contract/event-join";
export type NsRegisterRow = {
  key: string;
  label: string;
  value: string;
  source: string | null;
  onEdit?: () => void;
};
export type NsEventRegisterVM = {
  phase: "ask" | "review" | "done" | "blocked";
  back: string;
  event: {
    cover: string | null;
    title: string;
    when: string;
    publish: string | null;
  };
  editing: boolean;
  step: { index: number; total: number; remaining: number };
  prefilled: string | null;
  history: { prompt: string; answer: string }[];
  question: EventJoinQuestion | null;
  selected: string[];
  free: string;
  items: { key: EventJoinProfileItemKey; done: boolean }[];
  rows: NsRegisterRow[];
  intro: {
    value: string;
    source: string | null;
    editing: boolean;
    drafting: boolean;
    failed: boolean;
  };
  wechat: "joined" | "not_yet" | null | undefined;
  calendar: {
    state: "added" | "removed" | "none";
    final: boolean;
    line: string;
  } | null;
  pending: boolean;
  blocked: string | null;
  canBack: boolean;
  busy: boolean;
  fixture?: boolean;
};
