// 参加登録（NSW4-D）的视图数据：页面只读这个形状；真实数据 = register-live.ts（沿用旧 RegisterFlow 的读写），
// 设计稿示例 = shared/mock/ns-design/events-register.ts（本机门禁，?nsfx=confirm|done）。
import type { EventJoinProfileItemKey, EventJoinQuestion } from "../../../../../../shared/contract/event-join";
import type { NsMsg, NsText } from "../../ns-text";

export type NsRegFixtureVariant = "ask" | "confirm" | "done";

export interface NsRegEvent { cover: string | null; title: string; /** 「12/6（土）18:30 · 勝どき」 */ when: string; /** グループ公開「12/6 17:30」（开始前 1 小时）；没有开始时间 = null。 */ publish: string | null; detailHref: string }

/** 确认页一行（项目 · 内容 · どこから · 編集）。label 是界面文字或主办方的题目（数据）。 */
export interface NsRegRow { key: string; label: NsMsg; value: string; source: NsText | null; action: "edit" | "add" | null; onClick?: () => void }

export interface NsRegItem { key: EventJoinProfileItemKey; done: boolean; fromProfile: boolean }

export interface NsRegSession {
  phase: "loading" | "ask" | "review" | "done" | "blocked" | "error";
  event: NsRegEvent | null;
  editing: boolean;
  step: { index: number; total: number; remaining: number } | null;
  /** 问题页「会社・役職・業界はプロフィールから入力済み」：资料里有的项（界面文字），没有 = 不画。 */
  prefilled: readonly NsText[] | null;
  history: readonly { prompt: string; answer: string }[];
  question: EventJoinQuestion | null;
  selected: readonly string[];
  free: string;
  setFree: (v: string) => void;
  toggle: (option: string) => void;
  submitAnswer: () => void;
  dictate: (() => void) | null;
  items: readonly NsRegItem[];
  rows: readonly NsRegRow[];
  intro: { text: string; source: NsText | null; drafting: boolean; failed: boolean; editing: boolean; setEditing: (v: boolean) => void; set: (v: string) => void };
  canBack: boolean;
  back: () => void;
  apply: () => void;
  busy: boolean;
  wechat: { value: "joined" | "not_yet" | null; set: (v: "joined" | "not_yet") => void } | null;
  done: { review: boolean; calendar: { state: "added" | "removed" | "none"; final: boolean; line: string } | null; removeCalendar: () => void; addCalendar: () => void } | null;
  blocked: NsText | null;
  retry: () => void;
  error: NsText | null;
}

/** 设计稿示例数据（门禁用）：页面按这份静态内容画，点按只改本地状态。 */
export interface NsRegFixture {
  variant: NsRegFixtureVariant;
  event: NsRegEvent;
  step: { index: number; total: number; remaining: number };
  prefilled: readonly NsText[];
  history: readonly { prompt: string; answer: string }[];
  question: EventJoinQuestion;
  selected: readonly string[];
  items: readonly NsRegItem[];
  rows: readonly NsRegRow[];
  intro: string;
  calendarLine: string;
}
