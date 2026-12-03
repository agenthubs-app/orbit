import ja from "../../../i18n/ja/networkAddNs";
import zh from "../../../i18n/zh/networkAddNs";
import en from "../../../i18n/en/networkAddNs";
export const networkAddCopy = { ja, zh, en };
export type AddCopyKey = {
  [K in keyof typeof ja]: K extends `networkAddNs.${infer Name}` ? Name : never;
}[keyof typeof ja];
export function addCopy(
  language: keyof typeof networkAddCopy,
  key: AddCopyKey,
  params: Record<string, string | number> = {},
): string {
  return networkAddCopy[language][`networkAddNs.${key}`].replace(
    /\{(\w+)\}/gu,
    (all, name: string) =>
      params[name] === undefined ? all : String(params[name]),
  );
}
export type NsSuggestionDecision = "pending" | "yes" | "no";
export interface NsSuggestionRow {
  id: string;
  label: string;
  old: string;
  next: string;
  decision: NsSuggestionDecision;
}
export interface NsSuggestionCard {
  id: string;
  initial: string;
  who: string;
  sub: string;
  self: boolean;
  seed?: string;
  source: string;
  when: string;
  why: string;
  rows: NsSuggestionRow[];
}

export function nsSuggestionSamples(language: keyof typeof networkAddCopy) {
  return ([0, 1, 2] as const).map((i) => ({
    initial: addCopy("ja", `sgSample${i}Title`).trim().slice(0, 1),
    title: addCopy(language, `sgSample${i}Title`),
    body: addCopy(language, `sgSample${i}Body`),
  }));
}

import type { ShotTray } from "../../../screens/add/scan-capture-model";
import type { EnrichmentDraft } from "../../../screens/add/scan-batch-model";
import type {
  BusinessCardReviewCardDraft,
  BusinessCardReviewFields,
  BusinessCardConflictField,
} from "../../../view-models/business-card-batch";
/** Album pairing changes identity only; bytes and digests remain the upload queue's inputs. */
export function nsPairPrevious(tray: ShotTray, id: string): ShotTray {
  const fronts = tray.shots.filter((s) => s.side === "front"),
    index = fronts.findIndex((s) => s.id === id),
    front = fronts[index],
    previous = fronts[index - 1];
  if (
    !front ||
    !previous ||
    tray.shots.some(
      (s) =>
        s.side === "back" &&
        (s.cardId === front.cardId || s.cardId === previous.cardId),
    )
  )
    return tray;
  return {
    ...tray,
    side: "front",
    shots: tray.shots.map((s) =>
      s.id === id
        ? { ...s, side: "back" as const, cardId: previous.cardId }
        : s,
    ),
  };
}
export function nsUnpairCard(tray: ShotTray, id: string): ShotTray {
  const front = tray.shots.find((s) => s.id === id && s.side === "front");
  if (!front) return tray;
  const back = tray.shots.find(
    (s) => s.cardId === front.cardId && s.side === "back",
  );
  if (!back) return tray;
  return {
    ...tray,
    side: "front",
    shots: tray.shots.map((s) =>
      s.id === back.id
        ? { ...s, side: "front" as const, cardId: `card:${s.id}` }
        : s,
    ),
  };
}
export function nsScanEnrichment(value: EnrichmentDraft): EnrichmentDraft {
  return value.region.conflicted
    ? { ...value, region: { value: null, conflicted: false, choices: [] } }
    : value;
}
export function nsEditScanField(
  draft: BusinessCardReviewCardDraft,
  field: keyof BusinessCardReviewFields,
  value: string,
): BusinessCardReviewCardDraft {
  const sources = { ...draft.sources };
  if (field in sources) sources[field as keyof typeof sources] = null;
  return {
    ...draft,
    dirty: true,
    fields: { ...draft.fields, [field]: value },
    manualFields: [...new Set([...draft.manualFields, field])],
    sources,
    unresolvedConflicts: draft.unresolvedConflicts.filter((f) => f !== field),
  };
}
export function nsPickScanField(
  draft: BusinessCardReviewCardDraft,
  field: BusinessCardConflictField,
  value: string,
  itemId: string,
): BusinessCardReviewCardDraft {
  return {
    ...draft,
    dirty: true,
    fields: { ...draft.fields, [field]: value },
    manualFields: draft.manualFields.filter((f) => f !== field),
    sources: { ...draft.sources, [field]: itemId },
    unresolvedConflicts: draft.unresolvedConflicts.filter((f) => f !== field),
  };
}

import type { ContactImportRowView } from "../../../api/contract/contact-import";
import {
  splitImportRows,
  isBlocked,
} from "../../../screens/add/import/import-model";
export function nsImportSummary(
  rows: readonly ContactImportRowView[],
  choice: Readonly<Record<number, boolean>>,
  skipped: ReadonlySet<number>,
) {
  const split = splitImportRows(rows);
  const left = (row: ContactImportRowView) =>
    isBlocked(row) || row.inFileDuplicateOf !== null || skipped.has(row.seq);
  const creates = [
    ...split.asIs,
    ...split.groups.flatMap((g) => g.rows),
    ...split.duplicates.filter((r) => !choice[r.seq]),
  ].filter((r) => !left(r));
  return {
    add: creates.length,
    merge:
      split.autoMerged.length +
      split.duplicates.filter((r) => choice[r.seq] && !left(r)).length,
    density: [
      0,
      creates.filter((r) => r.fields.email || r.fields.phone).length,
      creates.filter((r) => !r.fields.email && !r.fields.phone).length,
    ],
    emails: rows.filter((r) => r.fields.email).length,
  };
}
