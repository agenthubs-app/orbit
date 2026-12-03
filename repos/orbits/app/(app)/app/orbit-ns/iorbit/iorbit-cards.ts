// iOrbit 回答里的卡 → 设计稿 AttachmentCard（.att，iorbit-cards-new-style.html 的 17 种）。
// 只做「摆」：卡上的字全部来自服务端写好的卡（shared/compute/agent-card-view.ts 与 App 同一规则）、结果文档、旧协议的回答；
// 这里只决定用设计稿哪一种卡的结构（头 / 身 / 脚）。没有设计稿卡的块（「这次没做的部分」等）用同一个 .att 框，见 WEB-1TO1-PLAN §10 P6。
import { agentCardView, type AgentCardItemView, type AgentCardView, type AgentCardWords } from "../../../../../shared/compute/agent-card-view";
import { answerTileOf, recordsShown, type AnswerRecordsBlock } from "../../../../../shared/compute/agent-answer-blocks";
import type { AgentActionPreviewContract, AgentAnswerRecordKind } from "../../../../../shared/contract/agent-v1";
import type { IOrbitEntityDraft } from "../../orbit-2026/iorbit/entity-draft";
import type { AgentTaskInteractionView } from "../../agent/agent-task-interaction-view-model";
import type { NsText } from "../ns-text";
import type { NsAtt, NsAttItem, NsBtn } from "./iorbit-vm";

/** 卡上固定的界面词（设计稿 iorbit-cards 原文；zh / en = kit/i18n/iorbit-cards-new-style.json · 旧卡同一句）。 */
export const CARD_TX = {
  removeItem: { ja: "この項目を外す", zh: "去掉这一项", en: "Remove this item" },
  addTaskQ: { ja: "タスクに追加しますか？", zh: "加入 Task 吗？", en: "Add this to Task?" },
  notNow: { ja: "今はしない", zh: "暂不", en: "Not now" },
  addTask: { ja: "タスクに追加", zh: "加入 Task", en: "Add to Task" },
  saving: { ja: "保存中…", zh: "正在保存…", en: "Saving…" },
  taskCreated: { ja: "タスクを作成しました", zh: "已创建 Task", en: "Task created" },
  taskFailed: { ja: "タスクを作成できませんでした", zh: "未能创建 Task", en: "Task could not be created" },
  taskDismissed: { ja: "この提案は見送りました", zh: "已忽略这条建议", en: "Suggestion dismissed" },
  taskUnavailable: { ja: "タスクの情報を読み込めません", zh: "Task 信息暂时无法读取", en: "Task details are unavailable" },
  viewTask: { ja: "タスクを見る", zh: "查看 Task", en: "View task" },
  allTasks: { ja: "すべてのタスク", zh: "查看全部 Task", en: "See all in Task" },
  due: { ja: "期限 {d}", zh: "{d} 截止", en: "Due {d}" },
  waiting: { ja: "確認待ち", zh: "待确认", en: "Pending" },
  done: { ja: "完了", zh: "完成", en: "Done" },
  canceled: { ja: "取り消しました", zh: "已取消", en: "Cancelled" },
  failed: { ja: "失敗", zh: "失败", en: "Failed" },
  draftHeading: { ja: "確認待ちの{kind}", zh: "待确认的{kind}", en: "{kind} awaiting confirmation" },
  kindTask: { ja: "タスク", zh: "任务", en: "Task" },
  kindNote: { ja: "メモ", zh: "笔记", en: "Note" },
  kindSchedule: { ja: "予定", zh: "日程", en: "Schedule" },
  kindEvent: { ja: "イベント", zh: "活动", en: "Events" },
  confirmCreate: { ja: "作成を確認", zh: "确认创建", en: "Create" },
  cancel: { ja: "キャンセル", zh: "取消", en: "Cancel" },
  created: { ja: "作成しました", zh: "已创建", en: "Created" },
  cancelled: { ja: "キャンセルしました", zh: "已取消", en: "Cancelled" },
  draftChanged: { ja: "この下書きは更新されました", zh: "草稿已更新", en: "This draft was updated" },
  people: { ja: "{n} 人", zh: "{n} 人", en: "{n} people" },
  items: { ja: "{n} 件", zh: "{n} 项", en: "{n} items" },
  replyFailed: { ja: "iOrbit が今回の返信を完了できませんでした。", zh: "iOrbit 这次没能完成回复。", en: "iOrbit couldn't finish this reply." },
  resume: { ja: "再開", zh: "继续", en: "Resume" },
  again: { ja: "もう一度", zh: "再试一次", en: "Retry" },
} satisfies Record<string, NsText>;

/* ── 确认卡（protocol 3 的 actionPreview）───────────────────────────── */

const MARK: Record<AgentCardItemView["change"], { kind: "add" | "chg" | "del"; icon: string }> = {
  create: { icon: "plus", kind: "add" }, update: { icon: "pen", kind: "chg" }, delete: { icon: "x", kind: "del" }, restore: { icon: "refresh", kind: "chg" },
};
const ITEM_STATUS_KIND = { apricot: "todo", coral: "todo", plum: "goal", teal: "offer" } as const;

/** 卡头的图标：按卡上第一项的能力（タスク / 予定 / 定期タスク / メモ / イベント，其余 = 改记录的笔）。 */
export function cardIcon(capability: string | undefined): string {
  const area = (capability ?? "").split(".")[0] ?? "";
  if (area === "rule") return "refresh";
  if (area === "todo" || area === "todos" || area === "tasks") return "task";
  if (area === "schedule" || area === "calendar") return "calendar";
  if (area === "memo" || area === "notes" || area === "note") return "note";
  if (area === "event" || area === "events") return "ticket";
  return "pen";
}

/** 一项的说明行：改的字段写「前 → 后」，新写的字段写「名前 值」，再接上服务端的备注（第 1 項成功後…）。 */
function itemMeta(item: AgentCardItemView): string {
  const rows = item.rows.map((row) => (row.before !== null ? `${row.before} → ${row.after}` : row.label ? `${row.label} ${row.after}` : row.after));
  return [...rows, item.note, item.pendingEdit].filter((part): part is string => Boolean(part)).join(" · ");
}

export interface NsCardState { secondary?: boolean; busy: boolean; failed: boolean; online: boolean; timeZone?: string | undefined }
export interface NsCardActions {
  decide(decision: "confirm" | "reject" | "retry" | "mark_done" | "abandon", operationId?: string): void;
  regenerate(): void;
  remove(operationId: string): void;
  openCard?(actionId: string): void;
  /** 去一个页面（完了卡的「すべてのタスク」）。 */
  open?(href: string): void;
}

/** 确认卡 → .att（卡 1–6、8、9 的结构；按状态换头 / 身 / 脚）。words = 卡片语言的固定词，ui = 界面语言的固定词。 */
export function attOfCard(card: AgentActionPreviewContract, words: AgentCardWords & { actionFailed: string; openNewCard: string }, ui: { actionFailed: string; openNewCard: string; removeItem: string }, state: NsCardState, act: NsCardActions): NsAtt {
  const view: AgentCardView = agentCardView(card, { online: state.online, pendingTargets: [], timeZone: state.timeZone }, words);
  if (view.kind === "offline") return { key: view.actionId, icon: "lock", title: view.summary, chip: { kind: "plain", label: words.statusWaiting }, foot: { note: view.hint, buttons: [] } };
  const icon = cardIcon(card.operations[0]?.capability);
  const after = state.failed ? { text: ui.actionFailed, tone: "bad" as const } : undefined;
  const base = { key: `${view.actionId}:${view.revision}`, after, title: view.title };
  const items = (withStatus: boolean, removable: boolean): NsAttItem[] => view.items.map((item) => ({
    key: item.operationId,
    meta: itemMeta(item),
    mark: { ...MARK[item.change], label: item.badge },
    title: item.record,
    ...(withStatus && item.status ? { status: { kind: ITEM_STATUS_KIND[item.status.tone], label: item.status.label } } : {}),
    ...(removable ? { remove: () => act.remove(item.operationId) } : {}),
    ...(item.review && view.reviewButtons ? { review: [
      { disabled: state.busy || !state.online, label: view.reviewButtons.retry, onClick: () => act.decide("retry", item.operationId), primary: true },
      { disabled: state.busy || !state.online, label: view.reviewButtons.markDone, onClick: () => act.decide("mark_done", item.operationId) },
      { disabled: state.busy || !state.online, label: view.reviewButtons.abandon, onClick: () => act.decide("abandon", item.operationId) },
    ] } : {}),
  }));

  if (view.buttons) {
    const single = view.items.length === 1 ? view.items[0]! : null;
    const makesTasks = card.operations.length > 0 && card.operations.every((op) => op.capability === "rule.create");
    const buttons: NsBtn[] = [
      { disabled: state.busy || !view.buttons.dismissEnabled, label: view.buttons.dismiss, onClick: () => act.decide("reject") },
      { disabled: state.busy || !view.buttons.confirmEnabled, label: view.buttons.confirm, onClick: () => act.decide("confirm"), primary: true },
    ];
    // 设计稿：多项的卡脚左写「確定するまで、何も変更しません。」（卡 2 / 3）；单项的卡（1 / 8 / 9）脚左空着。挡住确认的原因（先同步）一律写。
    const note = view.blocked ?? (view.items.length > 1 ? view.hint : null);
    const foot = { buttons, ...(note ? { note, noteIcon: view.blocked ? undefined : ("lock" as const) } : {}) };
    const chip = { kind: "plain" as const, label: view.chip.label };
    const banner = view.banner ?? undefined;
    if (single && makesTasks) {
      // 卡 9 · 定期タスク（作る前）：头的补充 = 什么时候，身 = 其余几行（挑什么 / 之后）。
      const when = single.rows.find((row) => row.field === "when");
      return { ...base, banner, chip, foot, icon: "refresh", n: when?.after, pl: single.rows.filter((row) => row !== when).map((row) => row.after) };
    }
    if (single && single.change === "create" && single.rows.length) {
      // 卡 8 · 只新建 1 件：内容 / 日時 … 两列行。
      return { ...base, banner, chip, foot, icon, kv: single.rows.map((row) => ({ label: row.label, value: row.after })) };
    }
    const removable = view.items.length > 1;
    return { ...base, banner, chip, foot, icon, items: items(false, removable), n: view.items.length > 1 ? { t: CARD_TX.items, p: { n: view.items.length } } : undefined };
  }

  const footer = view.footer ?? undefined;
  switch (view.status) {
    case "approved":
    case "executing":
      // 卡 4 · 実行中：按钮消失，只剩进度。
      return { ...base, chip: { kind: "goal", label: view.chip.label }, foot: { buttons: [], note: footer, noteIcon: "spin" }, icon, n: view.items.length > 1 ? { t: CARD_TX.items, p: { n: view.items.length } } : undefined };
    case "completed": {
      // 卡 5 · 完了：结果一句 + 去那里的入口（只有タスク有固定的去处：Task 页）。
      const todos = card.operations.length > 0 && card.operations.every((o) => cardIcon(o.capability) === "task");
      if (state.secondary) return { ...base, icon: "check", chip: { kind: "offer", label: view.chip.label }, n: { t: CARD_TX.items, p: { n: view.items.length } }, items: items(true, false), results: card.operations.map(op => op.status === "succeeded" || op.status === "user_confirmed"), foot: { note: footer, noteIcon: "check", buttons: todos && act.open ? [{ label: CARD_TX.allTasks, onClick: () => act.open?.("/app/tasks") }] : [] } };
      return { ...base, chip: { kind: "offer", label: view.chip.label }, icon: "check", n: footer, ...(todos && act.open ? { foot: { buttons: [{ label: CARD_TX.allTasks, onClick: () => act.open?.("/app/tasks") }] } } : {}) };
    }
    case "expired":
      return {
        ...base, chip: { kind: "plain", label: view.chip.label }, dim: true, icon, items: items(false, false),
        foot: { buttons: [
          ...(view.replacedBy && act.openCard ? [{ label: ui.openNewCard, onClick: () => act.openCard?.(view.replacedBy!) }] : []),
          ...(view.regenerate ? [{ disabled: state.busy || !state.online, label: view.regenerate.label, onClick: act.regenerate, primary: true }] : []),
        ], note: view.expiredNote ?? view.regenerate?.question },
      };
    case "partially_failed":
    case "failed":
      // 卡 6 · 失敗：结果一句；有一部分做成了时列出每项的结果。
      return { ...base, chip: { kind: "todo", label: view.chip.label }, icon: state.secondary ? icon : "x", ...(state.secondary || view.status === "partially_failed" || view.reviewButtons ? { items: items(true, false), ...(state.secondary ? { n: { t: CARD_TX.items, p: { n: view.items.length } }, results: card.operations.map(op => op.status === "succeeded" || op.status === "user_confirmed") } : {}), foot: { buttons: [], note: footer } } : { n: footer }) };
    default:
      if (view.reviewButtons) return { ...base, chip: { kind: "todo", label: view.chip.label }, foot: { buttons: [], note: footer }, icon, items: items(true, false) };
      // 取り消し / 元に戻した：结果一句。
      return { ...base, chip: { kind: "plain", label: view.chip.label }, icon, n: footer };
  }
}

/* ── 记录卡（回答里出现的人 / 活动 / 待办…）──────────────────────────── */

const RECORD_ICON: Record<AgentAnswerRecordKind, string> = { attendance: "check", contact: "users", event: "ticket", memo: "note", schedule: "calendar", todo: "task" };

/** 卡 11 · 人の候補（其他种类同一结构）：行 = 头像字（只有人）+ 名前 + 说明 · 理由，整行可点进那条记录。 */
export function attOfRecords(block: AnswerRecordsBlock, key: string, opts: { expanded: boolean; toggle(): void; gone: ReadonlySet<string>; goneWord: string; hrefOf(record: AnswerRecordsBlock["items"][number]): string | null; navigate(href: string): void; caption: string }): NsAtt {
  const view = recordsShown(block, opts.expanded);
  const kinds = new Set(block.items.map((record) => record.kind));
  const only = kinds.size === 1 ? [...kinds][0]! : null;
  const items: NsAttItem[] = view.items.map((record, index) => {
    const gone = Boolean(record.gone) || opts.gone.has(`${record.kind}:${record.id}`);
    const href = gone ? null : opts.hrefOf(record);
    const tile = answerTileOf(record, index);
    return {
      key: `${record.kind}:${record.id}`,
      ...(tile.shape === "avatar" ? { initial: tile.letter } : {}),
      meta: gone ? opts.goneWord : [record.top, record.sub, record.why].filter(Boolean).join(" · "),
      title: record.title,
      ...(href ? { go: () => opts.navigate(href) } : {}),
      ...(gone ? { gone: true } : {}),
    };
  });
  return {
    icon: only ? RECORD_ICON[only] : "book",
    items,
    key,
    n: { t: only === "contact" ? CARD_TX.people : CARD_TX.items, p: { n: block.items.length } },
    title: opts.caption,
    ...(view.foldable ? { more: { label: (opts.expanded ? block.lessLabel : block.moreLabel) ?? "", onClick: opts.toggle } } : {}),
  };
}

/* ── 新建记录的草稿（/api/ai/entity-drafts）→ 卡 8 ─────────────────── */

const DRAFT_KIND = { event: [CARD_TX.kindEvent, "ticket"], note: [CARD_TX.kindNote, "note"], schedule: [CARD_TX.kindSchedule, "calendar"], task: [CARD_TX.kindTask, "task"] } as const;

export function attOfEntityDraft(draft: IOrbitEntityDraft, busy: boolean, resolve: (action: "confirm" | "cancel") => void): NsAtt {
  const [kind, icon] = DRAFT_KIND[draft.kind];
  const pending = draft.state === "pending_confirmation";
  const result = draft.state === "created" ? CARD_TX.created : draft.state === "cancelled" ? CARD_TX.cancelled : CARD_TX.draftChanged;
  return {
    chip: pending ? { kind: "plain", label: CARD_TX.waiting } : draft.state === "created" ? { kind: "offer", label: CARD_TX.done } : { kind: "plain", label: CARD_TX.canceled },
    foot: pending ? { buttons: [{ disabled: busy, label: CARD_TX.cancel, onClick: () => resolve("cancel") }, { disabled: busy, label: CARD_TX.confirmCreate, onClick: () => resolve("confirm"), primary: true }] } : { buttons: [], note: result },
    icon,
    key: `draft:${draft.draftId}`,
    kv: Object.entries(draft.fields).slice(0, 4).map(([label, value]) => ({ label, value })),
    title: { t: CARD_TX.draftHeading, p: { kind } },
  };
}

/* ── 旧协议：「タスクに追加しますか？」→ 卡 1 ─────────────────────── */

export function attOfTaskInteraction(interaction: AgentTaskInteractionView, opts: { busy: boolean; error: string | null; due: string | null; resolve(action: "accept" | "dismiss"): void; open(href: string): void }): NsAtt {
  const failed = interaction.state === "failed" || interaction.state === "unavailable";
  const title = { created: CARD_TX.taskCreated, dismissed: CARD_TX.taskDismissed, failed: CARD_TX.taskFailed, suggested: CARD_TX.addTaskQ, unavailable: CARD_TX.taskUnavailable }[interaction.state];
  const meta = [opts.due ? `${opts.due}` : null, interaction.state === "suggested" ? interaction.reason : null].filter(Boolean).join(" · ");
  const buttons: NsBtn[] = interaction.state === "suggested"
    ? [{ disabled: opts.busy, label: CARD_TX.notNow, onClick: () => opts.resolve("dismiss") }, { disabled: opts.busy, label: opts.busy ? CARD_TX.saving : CARD_TX.addTask, onClick: () => opts.resolve("accept"), primary: true }]
    : interaction.state === "created" && interaction.taskId ? [{ label: CARD_TX.viewTask, onClick: () => opts.open(`/app/tasks/${encodeURIComponent(interaction.taskId!)}`) }]
      : failed ? [{ label: CARD_TX.allTasks, onClick: () => opts.open("/app/tasks") }] : [];
  return {
    icon: failed ? "x" : interaction.state === "created" ? "check" : "task",
    items: interaction.title ? [{ key: "task", meta: meta || undefined, title: interaction.title }] : [],
    key: `task:${interaction.suggestionId ?? interaction.taskId ?? interaction.title}`,
    title,
    ...(interaction.state === "created" ? { chip: { kind: "offer" as const, label: CARD_TX.done } } : failed ? { chip: { kind: "todo" as const, label: CARD_TX.failed } } : {}),
    ...(buttons.length ? { foot: { buttons } } : {}),
    ...(opts.error ? { after: { text: opts.error, tone: "bad" as const } } : {}),
  };
}

/** 卡 16 · エラー：返信そのものが失敗したとき。 */
export function attOfReplyFailure(key: string, stopped: boolean, retry: (() => void) | null, disabled: boolean): NsAtt {
  return {
    chip: { kind: "todo", label: CARD_TX.failed },
    foot: retry ? { buttons: [{ disabled, label: stopped ? CARD_TX.resume : CARD_TX.again, onClick: retry, primary: true }] } : undefined,
    icon: "x",
    key,
    title: CARD_TX.replyFailed,
  };
}
