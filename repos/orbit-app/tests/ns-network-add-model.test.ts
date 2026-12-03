import assert from "node:assert/strict";
import test from "node:test";
import {
  EMPTY_TRAY,
  addFronts,
  cardCount,
  trayImages,
} from "../src/screens/add/scan-capture-model";
import {
  nsPairPrevious,
  nsUnpairCard,
  nsScanEnrichment,
  nsEditScanField,
  nsPickScanField,
} from "../src/ns/pages/network-add/ns-network-add-model";
import { initialEnrichment } from "../src/screens/add/scan-batch-model";
import { reconcileBusinessCardReviewCard } from "../src/view-models/business-card-batch";
import type { PreparedBatchImage } from "../src/api/batch-images";
const image = (n: number) =>
  ({
    clientDigest: `digest-${n}`,
    fileName: `${n}.jpg`,
    mimeType: "image/jpeg",
    rawSize: 10,
    uri: `file://${n}.jpg`,
  }) as PreparedBatchImage;
const tray = () =>
  addFronts(
    EMPTY_TRAY,
    [1, 2, 3].map((n) => ({ id: String(n), image: image(n) })),
  ).tray;
test("A3 album pairing preserves bytes, order, and one front per person", () => {
  const original = tray(),
    paired = nsPairPrevious(original, "2");
  assert.equal(cardCount(paired), 2);
  assert.deepEqual(
    paired.shots.map((s) => [s.id, s.side, s.cardId]),
    [
      ["1", "front", "card:1"],
      ["2", "back", "card:1"],
      ["3", "front", "card:3"],
    ],
  );
  assert.equal(paired.shots[1]!.image, original.shots[1]!.image);
  assert.equal(original.shots[1]!.side, "front");
  assert.deepEqual(
    trayImages(paired).map((i) => i.clientDigest),
    ["digest-1", "digest-2", "digest-3"],
  );
});
test("A3 pairing cannot orphan a back or put a second back on a card", () => {
  const t = tray();
  assert.equal(nsPairPrevious(t, "1"), t);
  const p = nsPairPrevious(t, "2");
  assert.equal(nsPairPrevious(p, "3"), p);
  assert.equal(nsPairPrevious(p, "2"), p);
  assert.equal(nsPairPrevious(t, "missing"), t);
});
test("A3 unpair restores two separately uploadable fronts without losing a photo", () => {
  const p = nsPairPrevious(tray(), "2"),
    u = nsUnpairCard(p, "1");
  assert.equal(u.shots.length, 3);
  assert.equal(cardCount(u), 3);
  assert.deepEqual(
    trayImages(u).map((i) => [i.cardId, i.side]),
    [
      ["card:1", "front"],
      ["card:2", "front"],
      ["card:3", "front"],
    ],
  );
  assert.equal(nsUnpairCard(u, "1"), u);
});
test("A3 pairing respects the existing 100 photo ceiling and digest de-duplication", () => {
  const t = addFronts(
    EMPTY_TRAY,
    Array.from({ length: 101 }, (_, n) => ({ id: String(n), image: image(n) })),
  );
  assert.equal(t.tray.shots.length, 100);
  assert.equal(t.leftOut, 1);
  const p = nsPairPrevious(t.tray, "1");
  assert.equal(
    addFronts(p, [{ id: "copy", image: image(1) }]).tray.shots.length,
    100,
  );
});
test("A3 region conflict is discarded while industry and seniority still need review", () => {
  const base = initialEnrichment([]);
  const region = { countryCode: "JP", city: "Tokyo" };
  const input = {
    ...base,
    region: { value: region, conflicted: true, choices: [region] },
    industry: { value: null, conflicted: true, choices: [] },
  };
  const result = nsScanEnrichment(input);
  assert.deepEqual(result.region, {
    value: null,
    conflicted: false,
    choices: [],
  });
  assert.equal(result.industry, input.industry);
  assert.equal(result.seniority, input.seniority);
  assert.equal(input.region.value, region);
  assert.equal(nsScanEnrichment(base), base);
});

import { nsImportSummary } from "../src/ns/pages/network-add/ns-network-add-model";
import type { ContactImportRowView } from "../src/api/contract/contact-import";
import { commitPlan } from "../src/screens/add/import/import-model";
const importRow = (seq: number): ContactImportRowView => ({
  seq,
  fields: {
    displayName: `Person ${seq}`,
    organization: "",
    role: "",
    email: "",
    phone: "",
    location: "",
    linkedinUrl: "",
    connectedOn: "",
    notes: "",
  },
  issues: [],
  inFileDuplicateOf: null,
  candidate: null,
  decision: "create",
  mergeIntoContactId: null,
  status: "pending",
  contactId: null,
});
test("A3 import totals include server-default creates even when the commit has no delta", () => {
  const rows = [
    importRow(1),
    {
      ...importRow(2),
      fields: { ...importRow(2).fields, email: "p@example.test" },
    },
  ];
  assert.equal(commitPlan(rows, {}).decisions.length, 0);
  assert.deepEqual(nsImportSummary(rows, {}, new Set()), {
    add: 2,
    merge: 0,
    density: [0, 1, 1],
    emails: 1,
  });
});
test("A3 import totals and commit agree on left-out, blocked and in-file duplicate rows", () => {
  const rows = [
    importRow(1),
    { ...importRow(2), issues: ["missing_name" as const] },
    { ...importRow(3), inFileDuplicateOf: 1 },
    importRow(4),
  ];
  const skipped = new Set([4]);
  assert.equal(nsImportSummary(rows, {}, skipped).add, 1);
  assert.deepEqual(commitPlan(rows, {}, skipped).decisions, [
    { seq: 2, decision: "skip" },
    { seq: 3, decision: "skip" },
    { seq: 4, decision: "skip" },
  ]);
});
