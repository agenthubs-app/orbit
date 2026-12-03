import { NsAddButton as NsDetailButton } from "../../network-add-components";
import { Skeleton } from "../../../components/ui";
import { NsAddFrame } from "../../network-add-components";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, type Href } from "expo-router";
import { View } from "react-native";
import type {
  ContactImportBatchView,
  ContactImportRowView,
  ContactImportMappableField,
  ContactImportMapping,
} from "../../../api/contract/contact-import";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import {
  useImportApi,
  remapImportBatch,
  newImportKey,
} from "../../../screens/add/import/import-api";
import {
  isProbablyMoved,
  isBlocked,
  issueGroupOf,
  addCount,
  commitPlan,
  defaultMergeChoice,
  splitImportRows,
  serverSkipped,
  mappingColumns,
  remap,
  fieldExample,
  fieldFill,
  exceptionCount,
  differingFields,
} from "../../../screens/add/import/import-model";
import { ImportBatchScreen as LegacyImportBatchScreen } from "../../../screens/add/import/ImportScreens";
import type { ImportDesignName } from "../../../screens/add/import/import-design";
import type { AppGuideReturnTo } from "../../../view-models/guide-return-to";
import { NsSheet } from "../../controls";

import { NsImportView, type NsImportReviewRow } from "./NsImportView";
import {
  nsImportSummary,
  addCopy,
  type AddCopyKey,
} from "./ns-network-add-model";
const FIELD = {
  name: "imFieldName",
  firstName: "imFieldFirstName",
  lastName: "imFieldLastName",
  organization: "imFieldOrganization",
  role: "imFieldRole",
  email: "imFieldEmail",
  phone: "imFieldPhone",
  location: "imFieldLocation",
  country: "imFieldCountry",
  linkedinUrl: "imFieldLinkedinUrl",
  connectedOn: "imFieldConnectedOn",
  notes: "imFieldNotes",
} as const;
export function NsImportBatchScreen({
  batchId,
  excluded = 0,
  design,
  returnTo = null,
}: {
  batchId: string;
  excluded?: number;
  design?: ImportDesignName;
  returnTo?: AppGuideReturnTo | null;
}) {
  const api = useImportApi(),
    client = useOrbitApiClient();
  const { language, t } = useOrbitLocale();
  const router = useRouter();
  const cp = (key: AddCopyKey, params?: Record<string, string | number>) =>
    addCopy(language, key, params);
  const [batch, setBatch] = useState<ContactImportBatchView | null>(null),
    [rows, setRows] = useState<ContactImportRowView[]>([]),
    [stage, setStage] = useState<2 | 3>(2),
    [mapping, setMapping] = useState<ContactImportMapping | null>(null),
    [column, setColumn] = useState<number | null>(null),
    [tab, setTab] = useState<"duplicate" | "review" | "asIs">("duplicate"),
    [busy, setBusy] = useState(false),
    [problem, setProblem] = useState<string | null>(null),
    [failed, setFailed] = useState(false);
  const [changes, setChanges] = useState<Record<number, boolean>>({}),
    [skipChanges, setSkipChanges] = useState<Record<number, boolean>>({});
  const current = useRef(api);
  current.current = api;
  const mounted = useRef(true),
    running = useRef(false),
    intent = useRef(newImportKey());
  const split = useMemo(() => splitImportRows(rows), [rows]);
  const choice = { ...defaultMergeChoice(split.duplicates), ...changes };
  const skipped = serverSkipped(rows);
  for (const [n, v] of Object.entries(skipChanges)) {
    if (v) skipped.add(Number(n));
    else skipped.delete(Number(n));
  }
  useEffect(() => {
    mounted.current = true;
    setBatch(null);
    setRows([]);
    setChanges({});
    setSkipChanges({});
    setFailed(false);
    intent.current = newImportKey();
    void (async () => {
      const result = await api.readBatch(batchId);
      if (!mounted.current || current.current !== api) return;
      if (!result.ok) {
        setFailed(true);
        return;
      }
      setBatch(result.data);
      setMapping(result.data.mapping);
      setStage(result.data.mapping ? 2 : 3);
      if (
        ["completed", "committing", "expired", "cancelled", "failed"].includes(
          result.data.status,
        )
      )
        return;
      const r = await api.readRows(batchId);
      if (!mounted.current || current.current !== api) return;
      if (!r.ok) {
        setFailed(true);
        return;
      }
      setRows(r.data);
    })();
    return () => {
      mounted.current = false;
    };
  }, [api, batchId]);
  async function next() {
    if (running.current || !batch) return;
    running.current = true;
    setBusy(true);
    setProblem(null);
    try {
      if (stage === 2 && mapping) {
        const mapped = await remapImportBatch(client, batchId, mapping);
        if (!mounted.current || current.current !== api) return;
        if (!mapped.ok) {
          setProblem(cp("saveFailed"));
          return;
        }
        const r = await api.readRows(batchId);
        if (!mounted.current || current.current !== api) return;
        if (!r.ok) {
          setProblem(cp("loadFailed"));
          return;
        }
        setBatch(mapped.data);
        setRows(r.data);
        setChanges({});
        setSkipChanges({});
        setStage(3);
      } else {
        const plan = commitPlan(rows, choice, skipped);
        const result = await api.commit(
          batchId,
          intent.current,
          plan.decisions,
          plan.mergeConfirmations,
        );
        if (!mounted.current || current.current !== api) return;
        if (!result.ok) {
          setProblem(t("add.import.addFailed"));
          return;
        }
        setBatch(result.data);
      }
    } catch {
      if (mounted.current) setProblem(cp("saveFailed"));
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  if (!batch && !failed && !design)
    return (
      <NsAddFrame
        title={cp("imReviewTitle")}
        back={cp("network")}
        onBack={() => router.replace("/contacts" as Href)}
      >
        <Skeleton lines={6} />
      </NsAddFrame>
    );
  if (
    design ||
    failed ||
    !batch ||
    ["completed", "committing", "expired", "cancelled", "failed"].includes(
      batch.status,
    )
  )
    return (
      <LegacyImportBatchScreen
        batchId={batchId}
        excluded={excluded}
        {...(design ? { design } : {})}
        returnTo={returnTo}
      />
    );
  const source =
      batch.format === "linkedin"
        ? "LinkedIn"
        : batch.format === "generic"
          ? "CSV"
          : cp("imSourceVcard"),
    title = cp(
      batch.format === "linkedin"
        ? "imLinkedinTitle"
        : batch.format === "generic"
          ? "imCsvTitle"
          : "imVcardTitle",
    );
  const summary = nsImportSummary(rows, choice, skipped);
  const reviewRows: NsImportReviewRow[] = (
    tab === "duplicate"
      ? [...split.autoMerged.filter((r) => r.candidate), ...split.duplicates]
      : tab === "review"
        ? split.groups.flatMap((g) => g.rows)
        : split.asIs.slice(0, 50)
  ).map((row) => {
    const diff = differingFields(row),
      first = diff[0],
      auto = split.autoMerged.some((v) => v.seq === row.seq),
      blocked = isBlocked(row) || row.inFileDuplicateOf !== null,
      locked = auto || blocked;
    return {
      id: String(row.seq),
      name: row.fields.displayName || cp("imNoName"),
      organization: row.candidate?.organization ?? row.fields.organization,
      tag: cp(
        isProbablyMoved(row)
          ? "imDiffMoved"
          : first === "displayName"
            ? "imDiffName"
            : first === "organization"
              ? "imDiffOrganization"
              : first === "role"
                ? "imDiffRole"
                : "imDiffSame",
      ),
      old: first ? (row.candidate?.[first] ?? "") : "",
      next: first
        ? row.fields[first]
        : [row.fields.organization, row.fields.role]
            .filter(Boolean)
            .join(" · "),
      reason:
        tab === "review"
          ? t(
              (
                {
                  email: "add.import.groupEmail",
                  truncated: "add.import.groupTruncated",
                  country: "add.import.groupCountry",
                  inFile: "add.import.groupInFile",
                  blocked: "add.import.groupBlocked",
                } as const
              )[issueGroupOf(row) ?? "blocked"],
            )
          : (row.candidate?.matchedOn
              .map((k) =>
                t(
                  k === "email"
                    ? "add.batch.matchedEmail"
                    : k === "phone"
                      ? "add.batch.matchedPhone"
                      : k === "name"
                        ? "add.batch.matchedName"
                        : "add.batch.matchedNameOrg",
                ),
              )
              .join(" · ") ?? ""),
      selected:
        tab === "duplicate"
          ? Boolean(choice[row.seq]) || auto
          : !blocked && !skipped.has(row.seq),
      locked,
      onToggle: () =>
        tab === "duplicate"
          ? setChanges((v) => ({ ...v, [row.seq]: !choice[row.seq] }))
          : setSkipChanges((v) => ({ ...v, [row.seq]: !skipped.has(row.seq) })),
    };
  });
  return (
    <NsImportView
      stage={stage}
      title={title}
      source={source}
      fileName={batch.fileName}
      count={batch.rowCount}
      exceptions={exceptionCount(split)}
      onBack={() =>
        stage === 3 && batch.mapping
          ? setStage(2)
          : router.canGoBack()
            ? router.back()
            : router.replace("/contacts" as Href)
      }
      onPick={() => undefined}
      onOpenLinkedIn={() => undefined}
      onContinue={() => void next()}
      mapping={mappingColumns({ ...batch, mapping }).map((c) => {
        const fill = c.field ? fieldFill(rows, c.field) : null;
        return {
          header: c.header,
          target: c.field ? cp(FIELD[c.field]) : cp("unused"),
          ...(fill?.sparse ? { sparse: cp("sparse") } : {}),
          example: fill?.sparse
            ? cp("sparseOf", { n: fill.filled, total: fill.total })
            : c.field
              ? fieldExample(rows[0], c.field)
              : cp("empty"),
          onPress: () => setColumn(c.index),
        };
      })}
      preview={rows.slice(0, 2).map((row) => ({
        name: row.fields.displayName,
        organization: [row.fields.organization, row.fields.role]
          .filter(Boolean)
          .join(" · "),
        date: row.fields.connectedOn,
      }))}
      tab={tab}
      onTab={setTab}
      totals={[
        split.autoMerged.length + split.duplicates.length,
        split.groups.reduce((s, g) => s + g.rows.length, 0),
        split.asIs.length,
      ]}
      totalHints={[
        cp("tDupSub", { n: split.autoMerged.length }),
        cp("tCheckSub", {
          labels: split.groups
            .map((g) =>
              t(
                (
                  {
                    email: "add.import.groupEmail",
                    truncated: "add.import.groupTruncated",
                    country: "add.import.groupCountry",
                    inFile: "add.import.groupInFile",
                    blocked: "add.import.groupBlocked",
                  } as const
                )[g.group],
              ),
            )
            .join(" · "),
        }),
        cp("tAsIsSub"),
      ]}
      rows={reviewRows}
      autoMerged={split.autoMerged.length}
      onSeparate={() =>
        setChanges((v) => ({
          ...v,
          ...Object.fromEntries(
            split.duplicates
              .filter((r) => choice[r.seq])
              .map((r) => [r.seq, false]),
          ),
        }))
      }
      onMerge={() =>
        setChanges((v) => ({
          ...v,
          ...Object.fromEntries(
            split.duplicates
              .filter((r) => choice[r.seq])
              .map((r) => [r.seq, true]),
          ),
        }))
      }
      selected={
        split.autoMerged.filter((r) => r.candidate).length +
        split.duplicates.filter((r) => choice[r.seq]).length
      }
      add={summary.add}
      merge={summary.merge}
      density={summary.density}
      densityNote={[
        ...(batch.format === "linkedin"
          ? [cp("emailsOnly", { n: summary.emails })]
          : []),
        cp("laterFill"),
      ].join(" · ")}
      busy={busy}
      notice={
        problem ? (
          <View>
            <NsDetailButton label={problem} onPress={() => setProblem(null)} />
          </View>
        ) : undefined
      }
      sheet={
        <NsSheet
          visible={column !== null}
          title={cp("mapTitle")}
          closeLabel={cp("close")}
          onClose={() => setColumn(null)}
        >
          {[null, ...(Object.keys(FIELD) as ContactImportMappableField[])].map(
            (f) => (
              <NsDetailButton
                key={f ?? "none"}
                label={f ? cp(FIELD[f]) : cp("unused")}
                onPress={() => {
                  if (mapping && column !== null)
                    setMapping(remap(mapping, column, f));
                  setColumn(null);
                }}
              />
            ),
          )}
        </NsSheet>
      }
    />
  );
}
