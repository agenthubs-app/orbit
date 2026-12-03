// 新用户引导 · 新风格（NSW4-auth）的视图数据：画面只认这一份。真实数据由 onboarding-live.ts 从 useOnboardingFlow 的状态算出；
// 设计稿示例数据（shared/mock/ns-design/onboarding.ts）直接给出同一形状。界面文字 = NsMsg（{ ja, zh, en }），数据（人名、公司、目录名）= string。
import type { NsMsg, NsText } from "../ns-text";

export type ObTag = { l: NsText; k: "plain" | "goal" };

/** 全站「メール未確認」提醒条（设计稿 vn / VN）：unsent = 確認メールを送る，again = 再送する。 */
export type ObVN =
  | { kind: "unsent" | "again" | "sending" | "limit" | "fail" }
  | { kind: "sent"; email: string }
  | { kind: "wait"; seconds: number };

/** 一个文字栏：v = 已填的字（空 = 画 ph 占位）。 */
export interface ObText { id: string; v: string; ph: NsMsg; label: NsMsg; tag: ObTag | null; err: NsMsg | null; hint?: NsMsg | null; max?: number; type?: "text" | "email" | "tel" }
export interface ObOpt { v: string; l: string; on: boolean }
export interface ObChip { id: string; l: string }

export interface ObStep1 {
  /** 名刺读取区：没有名片识别（本机没配）时不画。 */
  scan: { show: boolean; state: "idle" | "reading" | "done"; card: number; ai: number };
  name: ObText;
  company: ObText;
  title: ObText;
  birth: { id: string; v: string; text: string; err: NsMsg | null; max: string };
  seniority: { id: string; v: string; text: NsMsg; ph: boolean; tag: ObTag | null; options: { v: string; l: string }[] };
  place: ObText;
  identity: { id: string; v: string; text: NsMsg; ph: boolean; err: NsMsg | null; tag: ObTag | null; hint: NsMsg | null; options: { v: string; l: string }[] };
  /** 誰に売るか（一般人）。 */
  sellsTo: { show: boolean; id: string; options: ObOpt[]; err: NsMsg | null; tag: ObTag | null };
  /** 会社の事業（≤2，第一个 = メイン）。 */
  business: { show: boolean; id: string; items: ObChip[]; err: NsMsg | null; tag: ObTag | null; derived: string | NsText; full: boolean };
  /** 顧客の業界（一般人，选填）/ 投資する業界（投资人，必填）；≤3。cands = 按主营给的候选（点了才加入）。 */
  industries: { show: boolean; kind: "customers" | "invest"; id: string; items: ObChip[]; cands: ObChip[]; err: NsMsg | null; tag: ObTag | null; full: boolean };
  /** 投資ステージ（投资人）。 */
  stages: { show: boolean; id: string; options: ObOpt[]; err: NsMsg | null; tag: ObTag | null };
  contact: { line: ObText; wechat: ObText; email: ObText; phone: ObText; more: boolean; none: boolean };
  /** 次へ進むのに必要な項目。 */
  need: { l: NsText; ok: boolean }[];
}

export interface ObGoal { id: string; icon: string; l: NsText; sub: NsText; n: number; disabled: boolean }
export interface ObTagGroup { key: "offer" | "seek" | "topics"; title: NsText; limit: NsText; ai: boolean; on: string[]; off: string[]; cands: string[]; full: boolean }
export interface ObStep2 {
  goals: ObGoal[];
  count: number;
  goalErr: NsMsg | null;
  line: string;
  lead: NsMsg;
  groups: ObTagGroup[];
}

export interface ObStep3 {
  mode: "ready" | "gen" | "err";
  tone: "native" | "en";
  bio: string;
  count: number;
  limit: number;
  over: boolean;
  editing: boolean;
  /** 失败横幅的一句；retry = 能不能「再試行」（次数 / 月度上限 / 示例时没有）。 */
  errText: NsMsg | null;
  retry: boolean;
  used: { g: number; o: number; t: number };
  regenLeft: number;
  /** 点过「この内容ではじめる」后仍有的问题（空 / 超字数）。 */
  problem: NsMsg | null;
}

/** 「相手から見えるあなた」与「使われる場所」用的同一个人。 */
export interface ObPerson { initial: string; seed: string | null; name: string; sub: string; tags: string[]; offer: string[]; bio: string; opening: string; /** 设计示例的预览模板；真实邮件仍使用 mailOpen。 */ mailPreview?: NsMsg }

export interface ObFoot {
  back: boolean;
  saved: boolean;
  /** 电脑操作条的一句（あと 4 項目 / あと 1 項目：自己紹介 / 格式问题）；手机第 1 步改写成「あと <b>n</b> 項目」。 */
  miss: NsMsg | null;
  missN: number | null;
  wait: NsMsg | null;
  label: NsMsg;
  arrow: boolean;
  busy: boolean;
  /** 手机主按钮变淡（生成中）。 */
  off: boolean;
}

export interface ObVM {
  /** 0 = 读取中（骨架）。 */
  step: 0 | 1 | 2 | 3;
  loadError: NsMsg | null;
  vn: ObVN | null;
  /** 「おかえりなさい …（n / 3 完了）」。 */
  resume: number | null;
  s1: ObStep1 | null;
  s2: ObStep2 | null;
  s3: ObStep3 | null;
  person: ObPerson;
  foot: ObFoot;
  error: NsMsg | null;
  /** 二维码里的地址（同一账号在手机上打开引导）。 */
  qrText: string;
}

/** 示例数据：画板名 → 视图数据 + 一开始就开着的浮层。 */
export type ObFixtureVariant = "loading" | "filled" | "empty" | "qr" | "step2" | "step3" | "generating" | "genFail" | "resume";
export interface ObFixture { vm: ObVM; sheet: "qr" | null; qrSvg: string }

/** 画面的全部动作（示例数据下全部空操作）。 */
export interface ObActs {
  next: () => void;
  back: () => void;
  logout: () => void;
  sendMail: () => void;
  text: (key: "name" | "company" | "title" | "homeMarket" | "birthDate" | "lineId" | "wechatId" | "email" | "phone", value: string) => void;
  seniority: (v: string) => void;
  scanFile: (file: File | undefined) => void;
  identity: (v: string) => void;
  sellsTo: (v: string) => void;
  business: (ids: string[]) => void;
  industries: (ids: string[]) => void;
  stage: (v: string) => void;
  contactMore: () => void;
  searchBusiness: (q: string) => { id: string; l: string; sub: string }[];
  searchIndustry: (q: string) => { id: string; l: string; sub: string }[];
  /** 不输入时按行业浏览：一级行业 → 该行业的细类。 */
  browseBusiness: () => { id: string; l: string; cats: { id: string; l: string }[] }[];
  goal: (id: string) => void;
  goalLine: (v: string) => void;
  tag: (group: ObTagGroup["key"], value: string) => void;
  addTag: (group: ObTagGroup["key"], raw: string) => void;
  tagOptions: (group: ObTagGroup["key"]) => string[];
  bio: (v: string) => void;
  edit: () => void;
  regenerate: () => void;
  tone: (tone: "native" | "en") => void;
}

export const OB_NOOP: ObActs = {
  next: () => undefined, back: () => undefined, logout: () => undefined, sendMail: () => undefined, text: () => undefined, seniority: () => undefined,
  scanFile: () => undefined, identity: () => undefined, sellsTo: () => undefined, business: () => undefined, industries: () => undefined, stage: () => undefined,
  contactMore: () => undefined, searchBusiness: () => [], searchIndustry: () => [], browseBusiness: () => [], goal: () => undefined, goalLine: () => undefined, tag: () => undefined,
  addTag: () => undefined, tagOptions: () => [], bio: () => undefined, edit: () => undefined, regenerate: () => undefined, tone: () => undefined,
};
