import { z } from "zod";
import type { AccountExportContract, AccountExportSummaryContract, AccountExportScope } from "../../../../../../shared/contract/account";
import { accountExportObject } from "../../../../../../shared/api-schema/account";
import { tolerantEnum } from "../../../../../../shared/api-schema/tolerant";
import { accountRightsApi, AccountRightsApiError } from "../../../orbit-2026/account-rights/api";
import type { NsSettingsMe } from "../NsSettingsFrame";
import type { NsExportsFixture, ExportState } from "./exports-vm";
import { ST_G1G as C } from "../settings-copy";
import { N4 } from "./n4-copy";
import type { NsText } from "../../ns-text";

const scopes = ["contacts", "notes", "plans", "tasks", "events"] as const;
const counts = z.object(Object.fromEntries(scopes.map(scope => [scope, z.number().int().nonnegative()])) as Record<AccountExportScope, z.ZodNumber>);
const progress = z.array(z.object({ scope: z.string(), status: tolerantEnum(["queued", "running", "complete", "failed"], "running"), count: z.number().int().nonnegative().optional() }))
  .transform(items => items.flatMap(item => { const known = z.enum(scopes).safeParse(item.scope); return known.success ? [{ ...item, scope: known.data }] : []; }));
export const nsExportSchema = accountExportObject.extend({ categoryCounts: counts.partial().optional(), scopeProgress: progress.optional() }) as z.ZodType<AccountExportContract>;
const summarySchema = z.object({ categoryCounts: counts, planBreakdown: z.object({ goals: z.number().int().nonnegative(), logs: z.number().int().nonnegative() }), asOf: z.string().datetime({ offset: true }) });
export interface NsExportAnswer { history: AccountExportContract[]; summary: AccountExportSummaryContract }

export async function readNsExports(): Promise<NsExportAnswer> {
  const [history, response] = await Promise.all([accountRightsApi.listExports(), fetch("/api/account/exports/summary", { cache: "no-store", credentials: "same-origin" })]);
  const body = await response.json();
  if (!response.ok || body.success !== true) throw new AccountRightsApiError(response.status, "UNAVAILABLE");
  return { history: z.array(nsExportSchema).parse(history), summary: summarySchema.parse(body.data) };
}

export function exportCreateInput(selected: boolean[], format: string, idempotencyKey: string) {
  const scope: AccountExportScope[] = selected[4] ? [...scopes] : (["contacts", "notes", "plans", "events"] as const).flatMap((scope, i) => selected[i] ? scope === "plans" ? ["plans", "tasks"] : [scope] : []);
  return { scope, mode: selected[4] ? "all-json" as const : "selected" as const,
    ...(!selected[4] && selected[0] ? { contactsFormat: format === "vcard" ? "vcard" as const : "csv" as const } : {}), idempotencyKey };
}

type Text = (copy: NsText, parameters?: Record<string, string | number>) => string;
export function nsExportsVM(answer: NsExportAnswer, me: NsSettingsMe, language: string, t: Text): { vm: NsExportsFixture; state: ExportState } {
  const date = (value?: string) => value ? new Intl.DateTimeFormat(language, { timeZone: "Asia/Tokyo", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—";
  const label = (scope: AccountExportScope) => t(scope === "contacts" ? C.contacts : scope === "notes" ? C.notes : scope === "events" ? C.events : C.plans);
  const scopeLabel = (item: AccountExportContract) => item.mode === "all-json" ? t(C.all) : [...new Set(item.scope.map(label))].join(" · ");
  const current = answer.history[0];
  const state: ExportState = current?.status === "queued" || current?.status === "running" ? "run" : current?.status === "ready" ? "ready" : "sel";
  const c = answer.summary.categoryCounts;
  const groupOf = (scope: AccountExportScope) => scope === "tasks" ? "plans" : scope;
  const identities = current?.scopeProgress;
  const rows = identities ? [...new Set(identities.map(item => groupOf(item.scope)))].map(group => {
    const items = identities.filter(item => groupOf(item.scope) === group);
    const status = items.every(item => item.status === "complete") ? "complete" as const : items.some(item => item.status === "failed") ? "failed" as const
      : items.some(item => item.status === "running") ? "running" as const : "queued" as const;
    const count = items.every(item => item.count !== undefined) ? items.reduce((sum, item) => sum + item.count!, 0) : undefined;
    return { label: `${label(group)}${count === undefined ? "" : ` ${count}`}`, status };
  }) : undefined;
  return { state, vm: { me, descriptions: [t(N4.contacts, { n: c.contacts }), t(N4.notes, { n: c.notes }), t(N4.plans, answer.summary.planBreakdown), t(N4.events, { n: c.events })],
    dates: { requested: date(current?.requestedAt), ready: date(current?.readyAt), expires: date(current?.expiresAt) },
    progress: t(N4.progress, { done: rows ? rows.filter(row => row.status === "complete").length : current?.completedItems ?? 0, total: rows?.length ?? current?.totalItems ?? 0 }), completed: [], scopeRows: rows ?? [],
    file: { name: current?.fileName ?? "", description: `${current?.fileSizeBytes === undefined ? "" : `${(current.fileSizeBytes / 1048576).toFixed(1)}MB · `}${current ? scopeLabel(current) : ""}` },
    history: answer.history.map(item => ({ date: date(item.requestedAt), scope: scopeLabel(item), status: item.status })), currentScope: current ? scopeLabel(current) : "" } };
}
