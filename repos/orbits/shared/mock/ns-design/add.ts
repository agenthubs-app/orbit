// 人を追加する（新风格 NSW4-C）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-<键>，非生产）用；不读接口、不写库、不调 OCR。
// 设计稿：network-detail-new-style.html（电脑）D1–D11 / E1–E2、network-detail-mobile.html（手机）同名画板。
// ?nsfx= 选画板：/app/contacts/new/scan = tray；/app/contacts/new/scan/ns-design = reading（默认）/ review / done / expired；
//   /app/contacts/new?add=manual = （默认）/ merge；/app/contacts/new/import/ns-design = （默认 2 / 4）/ review；/app/profile/suggestions = （默认空）/ few。
import type { IngestContactCandidateContract } from "../../contract/business-card-batch";
import type { IngestV2CardViewModel } from "../../../app/(app)/app/contacts/ingest-v2/ingest-v2-route-view-model";
import type { ScanBatchView, ScanCardKind, ScanCardView, ScanIssueGroup, ScanSection } from "../../../app/(app)/app/orbit-2026/add/scan-types";
import type { NsScanFixture } from "../../../app/(app)/app/orbit-ns/add/NsScanUploadScreen";
import type { NsScanBatchFixture } from "../../../app/(app)/app/orbit-ns/add/NsScanBatchScreen";
import type { NsManualFixture } from "../../../app/(app)/app/orbit-ns/add/NsManualAdd";
import type { NsMapVM, NsReviewVM } from "../../../app/(app)/app/orbit-ns/add/NsImportScreens";
import type { NsSuggestionsFixture } from "../../../app/(app)/app/orbit-ns/add/NsSuggestionsScreen";
import { addBatchCopy } from "../../../app/(app)/app/orbit-2026/copy/add";
import { addImportCopy } from "../../../app/(app)/app/orbit-2026/copy/add-import";
import { AD } from "../../../app/(app)/app/orbit-ns/add/add-copy";

import { NS_DESIGN_ID } from "../../../app/(app)/app/orbit-ns/ns-fixture-keys";

export { NS_DESIGN_ID };
const JST = (ymd: string, hm: string) => new Date(`${ymd}T${hm}:00+09:00`).toISOString();

// ---------- D1 / D2 名刺をスキャン ----------
/** D1：前回の読み取りが続いています（48枚中 3枚）；D2：设计稿 TRAY（15 人 / 24 枚）。 */
export function nsScanUploadFixture(tray: boolean): NsScanFixture {
  return { tray: tray ? "PPPPSSPPPSSPPSS" : "", activeBatch: tray ? null : { photos: 48, done: 3 } };
}

// ---------- D3–D6 名刺の読み取り ----------
type CardSeed = { name?: string; org?: string; role?: string; kind: ScanCardKind; section?: ScanSection | null; group?: ScanIssueGroup | null; pair?: boolean; seq: number; candidate?: IngestContactCandidateContract | null; draft?: Partial<Record<"displayName" | "organization" | "role" | "email" | "phone" | "address" | "notes", string>> | null; failure?: "image" | "busy" | null };

function card(s: CardSeed): ScanCardView {
  const id = `ns-card-${s.seq}`;
  const item = { id: `${id}-f`, seq: s.seq, status: "ready", version: 1, sourceFileName: `IMG_${String(s.seq).padStart(4, "0")}.jpg`, derivativeObjectKey: null, imageDigest: null };
  const vm = { cardId: id, items: [item], front: item, back: s.pair ? { ...item, id: `${id}-b` } : null, isTwoSided: Boolean(s.pair), allConfirmed: s.kind === "added", hasTerminalFailure: s.kind === "failed" } as unknown as IngestV2CardViewModel;
  const fields = { displayName: s.name ?? "", organization: s.org ?? "", role: s.role ?? "", email: "", phone: "", address: "", notes: "", ...(s.draft ?? {}) };
  return {
    cardId: id, kind: s.kind, name: s.name ?? "", organization: s.org ?? "", role: s.role ?? "", twoSided: Boolean(s.pair), fileName: item.sourceFileName,
    section: s.section ?? null, issueGroup: s.group ?? null, failure: s.failure ?? null, candidate: s.candidate ?? null, card: vm,
    draft: s.draft === null ? null : ({ fields, conflictedFields: [], industry: null, seniority: null, region: null } as unknown as ScanCardView["draft"]),
    flagged: [],
  };
}
const cand = (displayName: string, organization: string, role: string, email: string, matchedOn: IngestContactCandidateContract["matchedOn"]): IngestContactCandidateContract => ({ contactId: `ns-c-${displayName}`, displayName, organization, role, email, phone: "", address: "", matchedOn, identical: false });

const baseView = (cards: ScanCardView[], phase: ScanBatchView["phase"]): ScanBatchView => ({
  batchId: NS_DESIGN_ID, phase, createdAt: JST("2026-11-29", "10:00"), completed: phase === "done", photos: 48, uploaded: 48, settled: 3, cards,
  counts: { duplicate: 0, review: 0, asIs: 0, autoAdded: 0, held: 0, failed: 0, created: 0, merged: 0, unreadable: 0 },
  density: null, events: [], selectedEventId: null, writtenEventIds: [], uploadFailed: false, missingFiles: 0,
});

export const NS_SCAN_BATCH_VARIANTS = ["reading", "review", "done", "expired"] as const;
export type NsScanBatchVariant = (typeof NS_SCAN_BATCH_VARIANTS)[number];

export function nsScanBatchFixture(variant: NsScanBatchVariant): { view: ScanBatchView; fixture: NsScanBatchFixture } {
  const nowMs = Date.parse(JST("2026-11-29", "10:00")) + 20_000;
  if (variant === "reading") {
    const sides = "PSSSPSSPSPSSPSSPSSPSPSSPSPSSPSSPSSPSPSSPSPSSPSSP";
    const cards = [
      card({ seq: 1, name: "伊藤 直子", org: "ハルモニア・ホールディングス", role: "事業開発部 部長", kind: "added", pair: true }),
      card({ seq: 2, name: "高橋 美咲", org: "青葉ベンチャーズ", role: "パートナー", kind: "duplicate", section: "duplicate", candidate: cand("高橋 美咲", "青葉ベンチャーズ", "パートナー", "m.takahashi@aoba-vc.jp", ["email"]) }),
      card({ seq: 3, name: "森 恭平", org: "東雲キャピタル", role: "プリンシパル", kind: "guess", section: "review", group: "orgSuffix", pair: true }),
      card({ seq: 4, kind: "reading", draft: null }),
      ...Array.from({ length: 44 }, (_, k) => card({ seq: k + 5, kind: "queued", pair: [true, false, false, true][k] ?? sides[k] === "P", draft: null })),
    ];
    return { view: { ...baseView(cards, "reading"), settled: 3 }, fixture: { nowMs } };
  }
  if (variant === "review") {
    const queue = [
      card({ seq: 1, name: "伊藤 直子", org: "ハルモニア・ホールディングス", role: "事業開発部 部長", kind: "duplicate", section: "duplicate", pair: true, candidate: { ...cand("伊藤 直子", "ハルモニア", "事業開発", "n.ito@harmonia.example", ["email"]) }, draft: { email: "n.ito@harmonia.example", phone: "03-xxxx-5521" } }),
      card({ seq: 3, name: "森 恭平", org: "東雲キャピタル", kind: "guess", section: "review", group: "orgSuffix" }),
      card({ seq: 5, name: "", kind: "guess", section: "review", group: "name" }),
      card({ seq: 6, name: "陳 婷", org: "星海資本", kind: "guess", section: "review", group: "sides" }),
      card({ seq: 9, name: "加藤 健太", org: "アクシス商事", kind: "duplicate", section: "duplicate", candidate: cand("加藤 健太", "アクシス商事", "営業本部長", "", ["name_organization"]) }),
      card({ seq: 10, name: "林 翔太", org: "ミナトリンク", kind: "guess", section: "review", group: "format" }),
      card({ seq: 7, kind: "failed", section: "failed", failure: "image" }),
      card({ seq: 12, name: "王 明", org: "星海資本", kind: "guess", section: "review", group: "enrichment" }),
    ];
    const rest = Array.from({ length: 40 }, (_, k) => card({ seq: 13 + k, name: `—${k}`, kind: "added" }));
    const view = baseView([...queue, ...rest], "review");
    return { view: { ...view, settled: 48, counts: { ...view.counts, asIs: 36, duplicate: 2, review: 5, failed: 1 } }, fixture: { nowMs } };
  }
  if (variant === "done") {
    const cards = Array.from({ length: 48 }, (_, k) => card({ seq: k + 1, name: `—${k}`, kind: "added" }));
    const view = baseView(cards, "done");
    return {
      view: { ...view, settled: 48, counts: { ...view.counts, created: 40, merged: 3, unreadable: 1 }, density: { 1: 2, 2: 41, 3: 0 }, events: [{ eventId: "ns-ev4", title: "第4回 中日创业交流会", startsAt: JST("2026-06-21", "18:00") }], writtenEventIds: ["ns-ev4"] },
      fixture: { nowMs, planCount: 6 },
    };
  }
  return { view: baseView([], "expired"), fixture: { nowMs } };
}

// ---------- D7 / D8 手入力 · 統合 ----------
const takahashi = cand("高橋 美咲", "青葉ベンチャーズ", "パートナー", "m.takahashi@aoba-vc.jp", ["name_organization"]);
const ev4 = { eventId: "ns-ev4", title: "第4回 中日创业交流会", startsAt: JST("2026-06-21", "18:00") };
export function nsManualFixture(merge: boolean): NsManualFixture {
  if (!merge) return { stage: "form", candidate: takahashi, events: [ev4], org: { name: "青葉ベンチャーズ", contactCount: 3 }, density: 1,
    form: { displayName: "高橋 美咲", organization: "青葉ベンチャーズ", role: "", email: "", phone: "", note: "", met: { kind: "event", eventId: ev4.eventId, label: ev4.title } } };
  return { stage: "merge", candidate: takahashi, events: [ev4], org: null, interactions: 3, choices: { organization: "existing", role: "incoming" },
    form: { displayName: "高橋 美咲", organization: "青葉ベンチャーズ株式会社", role: "パートナー（投資担当）", email: "", phone: "090-xxxx-2841", note: "", met: null } };
}

// ---------- D10 / D11 LinkedIn 取り込み ----------
export function nsImportMapFixture(): NsMapVM {
  return {
    source: "linkedin", fileName: "Connections.csv", rowCount: 312, exceptions: 7,
    cols: [
      { index: 0, header: "First Name", field: "firstName", example: "Misaki", sparse: null },
      { index: 1, header: "Last Name", field: "lastName", example: "Takahashi", sparse: null },
      { index: 2, header: "URL", field: "linkedinUrl", example: "linkedin.com/in/misaki-takahashi", sparse: null },
      { index: 3, header: "Email Address", field: "email", example: "", sparse: "（312人中 9人のみ）" },
      { index: 4, header: "Company", field: "organization", example: "Aoba Ventures", sparse: null },
      { index: 5, header: "Position", field: "role", example: "Partner", sparse: null },
      { index: 6, header: "Connected On", field: "connectedOn", example: "21 Jun 2026", sparse: null },
      { index: 7, header: "Notes", field: null, example: "", sparse: null },
    ],
    preview: [{ initial: "高", name: "高橋 美咲", sub: "Aoba Ventures · Partner", date: "6/21" }, { initial: "T", name: "Taro Yamada", sub: "Minato Link · CTO", date: "6/21" }],
  };
}
export function nsImportReviewFixture(): NsReviewVM {
  const dup = (id: string, initial: string, name: string, org: string, diff: NsReviewVM["dups"][number]["diff"], old: string, next: string, match: NsReviewVM["dups"][number]["match"], auto: boolean) =>
    ({ id, initial, name, existing: `既存 · ${org}`, diff, old, next, match, checked: auto, locked: auto });
  return {
    source: "linkedin", rowCount: 312,
    tiles: { dup: { n: 4, sub: { t: AD.tDupSub, p: { n: 2 } } }, check: { n: 3, sub: { t: AD.tCheckSub, p: { labels: "メール・国" } } }, asIs: { n: 303, sub: AD.tAsIsSub } },
    autoMerged: 2,
    dups: [
      dup("1", "高", "高橋 美咲", "青葉ベンチャーズ", addImportCopy.diffOrganization, "青葉ベンチャーズ", "Aoba Ventures", addBatchCopy.matchedEmail, true),
      dup("2", "森", "森 恭平", "東雲キャピタル", addImportCopy.diffMoved, "東雲キャピタル", "Sora Partners", addBatchCopy.matchedName, false),
      dup("3", "伊", "伊藤 直子", "ハルモニア", addImportCopy.diffRole, "事業開発", "Head of BD", addBatchCopy.matchedNameOrg, true),
      dup("4", "王", "王 浩然", "星海資本", addImportCopy.diffName, "王 浩然", "Haoran Wang", addBatchCopy.matchedNameOrg, false),
    ],
    checks: [], asIsRows: [], add: 308, merge: 2, density: [0, 11, 297], emails: 9,
  };
}

// ---------- E1 / E2 更新の提案 ----------
export function nsSuggestionsFixture(few: boolean): NsSuggestionsFixture {
  if (!few) return { cards: [] };
  return { cards: [
    { id: "sg1", initial: "鈴", who: "鈴木 大輔", sub: "北辰製作所", self: false, source: "business-card", sourceLabel: "新しい名刺", icon: "card", when: "10/7 スキャン", why: "10/7 にスキャンした名刺の役職欄・携帯番号欄",
      rows: [{ id: "sg1a", label: "役職", old: "DX 推進室 課長", next: "DX 推進室 室長", decision: "yes" }, { id: "sg1b", label: "携帯", old: "（なし）", next: "090-5555-0263", decision: "pending" }] },
    { id: "sg2", initial: "佐", who: "あなたのプロフィール", sub: "佐藤 健", self: true, source: "resume", sourceLabel: "職務経歴書", icon: "note", when: "10/5 アップロード", why: "アップロードした職務経歴書（テキスト）の「職歴」「得意分野」",
      rows: [{ id: "sg2a", label: "経歴", old: "（なし）", next: "2019–2022 テクノフォージ 事業開発部長", decision: "pending" }, { id: "sg2b", label: "得意分野", old: "製造業 SaaS", next: "製造業 SaaS · 工場 DX の導入支援", decision: "pending" }] },
  ] };
}
