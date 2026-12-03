import type { OrbitLanguage } from "../../../api/contract/language";
import type { NetworkAnalysisViewDTO, NetworkAnalysisPersonRow, NetworkAnalysisDimension } from "../../../api/contract/network-analysis-view";
import type { ContactCardDTO, ContactCardSummaryDTO } from "../../../api/contract/contact-card-page";
import type { NetworkSnapshotView } from "../../../screens/network-analysis/analysis-api";
import { analysisListHref, bucketLabel, tokyoMonthDay } from "../../../screens/network-analysis/analysis-labels";
import type { OrbitTranslator } from "../../../i18n/messages";
import { networkAnalysisNs as ja } from "../../../i18n/ja/networkAnalysisNs";
import { networkAnalysisNs as zh } from "../../../i18n/zh/networkAnalysisNs";
import { networkAnalysisNs as en } from "../../../i18n/en/networkAnalysisNs";
import type { NsAnalysisBar, NsAnalysisVM, NsAnalysisPerson, NsMsg } from "./ns-network-analysis-types";
export const AX = {
  "title": "networkAnalysisNs.title",
  "backNetwork": "networkAnalysisNs.backNetwork",
  "backAnalysis": "networkAnalysisNs.backAnalysis",
  "subLocked": "networkAnalysisNs.subLocked",
  "subUpdated": "networkAnalysisNs.subUpdated",
  "subTotalUpdated": "networkAnalysisNs.subTotalUpdated",
  "subTotal": "networkAnalysisNs.subTotal",
  "tabStructure": "networkAnalysisNs.tabStructure",
  "tabOpportunities": "networkAnalysisNs.tabOpportunities",
  "tabInsight": "networkAnalysisNs.tabInsight",
  "ctxPlan": "networkAnalysisNs.ctxPlan",
  "ctxSeek": "networkAnalysisNs.ctxSeek",
  "lockTitle": "networkAnalysisNs.lockTitle",
  "lockBody": "networkAnalysisNs.lockBody",
  "lockBodyMobile": "networkAnalysisNs.lockBodyMobile",
  "lockNames": "networkAnalysisNs.lockNames",
  "lockNamesMore": "networkAnalysisNs.lockNamesMore",
  "importCsv": "networkAnalysisNs.importCsv",
  "addCards": "networkAnalysisNs.addCards",
  "example": "networkAnalysisNs.example",
  "exStructure": "networkAnalysisNs.exStructure",
  "exOpp": "networkAnalysisNs.exOpp",
  "exInsight": "networkAnalysisNs.exInsight",
  "exInd1": "networkAnalysisNs.exInd1",
  "exInd2": "networkAnalysisNs.exInd2",
  "exInd3": "networkAnalysisNs.exInd3",
  "exInd4": "networkAnalysisNs.exInd4",
  "drop": "networkAnalysisNs.drop",
  "dropTypes": "networkAnalysisNs.dropTypes",
  "chooseFile": "networkAnalysisNs.chooseFile",
  "otherWays": "networkAnalysisNs.otherWays",
  "linkedin": "networkAnalysisNs.linkedin",
  "linkedinBody": "networkAnalysisNs.linkedinBody",
  "vcard": "networkAnalysisNs.vcard",
  "vcardBody": "networkAnalysisNs.vcardBody",
  "invite": "networkAnalysisNs.invite",
  "inviteBody": "networkAnalysisNs.inviteBody",
  "refKey": "networkAnalysisNs.refKey",
  "refSay": "networkAnalysisNs.refSay",
  "refSayOne": "networkAnalysisNs.refSayOne",
  "refWhy": "networkAnalysisNs.refWhy",
  "refNow": "networkAnalysisNs.refNow",
  "refStart": "networkAnalysisNs.refStart",
  "refStable": "networkAnalysisNs.refStable",
  "listName": "networkAnalysisNs.listName",
  "listPick": "networkAnalysisNs.listPick",
  "sample": "networkAnalysisNs.sample",
  "seeAll": "networkAnalysisNs.seeAll",
  "industry": "networkAnalysisNs.industry",
  "seniority": "networkAnalysisNs.seniority",
  "met": "networkAnalysisNs.met",
  "tapForList": "networkAnalysisNs.tapForList",
  "rowForList": "networkAnalysisNs.rowForList",
  "hintPlan": "networkAnalysisNs.hintPlan",
  "hintPlanMobile": "networkAnalysisNs.hintPlanMobile",
  "hintSeek": "networkAnalysisNs.hintSeek",
  "hintSeekMobile": "networkAnalysisNs.hintSeekMobile",
  "planTag": "networkAnalysisNs.planTag",
  "aiTitle": "networkAnalysisNs.aiTitle",
  "asOf": "networkAnalysisNs.asOf",
  "basis": "networkAnalysisNs.basis",
  "autoAfter": "networkAnalysisNs.autoAfter",
  "recompute": "networkAnalysisNs.recompute",
  "tiersTitle": "networkAnalysisNs.tiersTitle",
  "tiersVs": "networkAnalysisNs.tiersVs",
  "tierCore": "networkAnalysisNs.tierCore",
  "tierActive": "networkAnalysisNs.tierActive",
  "tierNew": "networkAnalysisNs.tierNew",
  "tierDormant": "networkAnalysisNs.tierDormant",
  "tierCoreS": "networkAnalysisNs.tierCoreS",
  "tierActiveS": "networkAnalysisNs.tierActiveS",
  "tierNewS": "networkAnalysisNs.tierNewS",
  "tierDormantS": "networkAnalysisNs.tierDormantS",
  "tiersWhy": "networkAnalysisNs.tiersWhy",
  "peopleUnit": "networkAnalysisNs.peopleUnit",
  "needsTitle": "networkAnalysisNs.needsTitle",
  "needsCount": "networkAnalysisNs.needsCount",
  "enough": "networkAnalysisNs.enough",
  "moreN": "networkAnalysisNs.moreN",
  "needsWhy": "networkAnalysisNs.needsWhy",
  "viewPlan": "networkAnalysisNs.viewPlan",
  "findMissing": "networkAnalysisNs.findMissing",
  "seekTitle": "networkAnalysisNs.seekTitle",
  "seekFrom": "networkAnalysisNs.seekFrom",
  "seekWhy": "networkAnalysisNs.seekWhy",
  "makePlan": "networkAnalysisNs.makePlan",
  "findProspects": "networkAnalysisNs.findProspects",
  "noticed": "networkAnalysisNs.noticed",
  "basisLine": "networkAnalysisNs.basisLine",
  "introFrom": "networkAnalysisNs.introFrom",
  "introDraft": "networkAnalysisNs.introDraft",
  "introDraftM": "networkAnalysisNs.introDraftM",
  "fitPending": "networkAnalysisNs.fitPending",
  "fitNo": "networkAnalysisNs.fitNo",
  "fitYes": "networkAnalysisNs.fitYes",
  "callOrder": "networkAnalysisNs.callOrder",
  "draft": "networkAnalysisNs.draft",
  "draftShort": "networkAnalysisNs.draftShort",
  "schedule": "networkAnalysisNs.schedule",
  "scheduleShort": "networkAnalysisNs.scheduleShort",
  "gapBody": "networkAnalysisNs.gapBody",
  "gapEnough": "networkAnalysisNs.gapEnough",
  "gapAiBasis": "networkAnalysisNs.gapAiBasis",
  "oppReconnect": "networkAnalysisNs.oppReconnect",
  "oppReconnectBody": "networkAnalysisNs.oppReconnectBody",
  "oppStalled": "networkAnalysisNs.oppStalled",
  "oppStalledBody": "networkAnalysisNs.oppStalledBody",
  "oppReconnectWhy": "networkAnalysisNs.oppReconnectWhy",
  "oppStalledWhy": "networkAnalysisNs.oppStalledWhy",
  "oppEmpty": "networkAnalysisNs.oppEmpty",
  "todoTitle": "networkAnalysisNs.todoTitle",
  "fromPlan": "networkAnalysisNs.fromPlan",
  "addTask": "networkAnalysisNs.addTask",
  "taskAdded": "networkAnalysisNs.taskAdded",
  "taskFailed": "networkAnalysisNs.taskFailed",
  "dormantTitle": "networkAnalysisNs.dormantTitle",
  "dormantWhy": "networkAnalysisNs.dormantWhy",
  "daysQuiet": "networkAnalysisNs.daysQuiet",
  "perPerson": "networkAnalysisNs.perPerson",
  "planPeople": "networkAnalysisNs.planPeople",
  "colPerson": "networkAnalysisNs.colPerson",
  "colRole": "networkAnalysisNs.colRole",
  "colNext": "networkAnalysisNs.colNext",
  "nextPrefix": "networkAnalysisNs.nextPrefix",
  "searchNameCo": "networkAnalysisNs.searchNameCo",
  "sortRecent": "networkAnalysisNs.sortRecent",
  "sortAdded": "networkAnalysisNs.sortAdded",
  "sortTitle": "networkAnalysisNs.sortTitle",
  "metTitle": "networkAnalysisNs.metTitle",
  "metText": "networkAnalysisNs.metText",
  "metViaReferral": "networkAnalysisNs.metViaReferral",
  "metViaEvent": "networkAnalysisNs.metViaEvent",
  "metWhy": "networkAnalysisNs.metWhy",
  "metSee": "networkAnalysisNs.metSee",
  "growthTitle": "networkAnalysisNs.growthTitle",
  "growthPlan": "networkAnalysisNs.growthPlan",
  "growthWhy": "networkAnalysisNs.growthWhy",
  "insightsNone": "networkAnalysisNs.insightsNone",
  "countFailed": "networkAnalysisNs.countFailed",
  "countFailedBody": "networkAnalysisNs.countFailedBody",
  "retry": "networkAnalysisNs.retry",
  "loadFailed": "networkAnalysisNs.loadFailed",
  "all": "networkAnalysisNs.all",
  "colRel": "networkAnalysisNs.colRel",
  "colLast": "networkAnalysisNs.colLast",
  "fromAnalysis": "networkAnalysisNs.fromAnalysis",
  "about": "networkAnalysisNs.about",
  "openInList": "networkAnalysisNs.openInList",
  "more": "networkAnalysisNs.more",
  "listEmpty": "networkAnalysisNs.listEmpty",
  "touch": "networkAnalysisNs.touch",
  "added": "networkAnalysisNs.added",
  "sortGoal": "networkAnalysisNs.sortGoal",
  "sortTouch": "networkAnalysisNs.sortTouch",
  "sortName": "networkAnalysisNs.sortName",
  "promise": "networkAnalysisNs.promise",
  "stageActive": "networkAnalysisNs.stageActive",
  "stageNurture": "networkAnalysisNs.stageNurture",
  "today": "networkAnalysisNs.today",
  "and": "networkAnalysisNs.and",
  "nameSep": "networkAnalysisNs.nameSep",
  "daysAgo": "networkAnalysisNs.daysAgo"
} as const;

export function analysisText(msg: NsMsg | null | undefined, language: OrbitLanguage, values?: Record<string, string | number>): string {
  if (!msg) return "";
  if (typeof msg === "object" && "t" in msg) return analysisText(msg.t, language, msg.p);
  const raw = typeof msg === "string" ? ({ ja, zh, en }[language] as Record<string, string>)[msg] ?? msg : msg[language];
  return raw.replace(/\{([A-Za-z0-9_]+)\}/g, (all, key: string) => values?.[key] === undefined ? all : String(values[key]));
}
export interface AnalysisEvidence { contactId: string; name: string }
export function evidenceNames(rows: readonly { id: string; card?: { id: string; displayName: string } | null | undefined }[]): Record<string, AnalysisEvidence> {
  return Object.fromEntries(rows.flatMap(r => r.card ? [[r.id, { contactId: r.card.id, name: r.card.displayName }], [r.card.id, { contactId: r.card.id, name: r.card.displayName }]] : []));
}
export function analysisPerson(row: NetworkAnalysisPersonRow, now: number): NsAnalysisPerson {
  const at = row.lastInteractionAt ? Date.parse(row.lastInteractionAt) : NaN;
  const days = Math.max(0, Math.floor((now + 9 * 3_600_000) / 86_400_000) - Math.floor((at + 9 * 3_600_000) / 86_400_000));
  return { id: row.id, initial: Array.from(row.name)[0] ?? "", name: row.name, org: [row.organization, row.role].filter(Boolean).join(" · "),
    tag: row.needsFollowUp && row.nextActionPreview ? AX.promise : row.goalRelated ? AX.planTag : null, tagKind: row.needsFollowUp ? "todo" : row.goalRelated ? "goal" : "plain",
    tier: row.stage === "nurture" ? AX.stageNurture : AX.stageActive,
    touch: Number.isFinite(at) ? { icon: "msg", how: AX.touch, when: days <= 0 ? AX.today : days < 30 ? { t: AX.daysAgo, p: { n: days } } : tokyoMonthDay(row.lastInteractionAt!) } : null,
    line: row.nextActionPreview || null, next: row.nextActionPreview || null };
}
export function analysisInsightPerson(card: ContactCardDTO): NsAnalysisPerson {
  return { id: card.id, initial: Array.from(card.displayName)[0] ?? "", name: card.displayName, org: card.organization, tag: null, tagKind: "plain", tier: card.relationshipTierGroup ? ({ core: AX.tierCore, active: AX.tierActive, new: AX.tierNew, dormant: AX.tierDormant } as Record<string, string>)[card.relationshipTierGroup] ?? null : null,
    touch: null, line: card.insightPreview?.en || card.insightPreview?.zh || null, next: card.nextActionPreview?.trim() || null };
}
export function emptyAnalysis(state: NsAnalysisVM["state"] = "open"): NsAnalysisVM {
  return { state, sub: null, ctx: null, hasPlan: false, locked: null, reference: null, ai: null, tiers: null, industry: { bars: [], hint: AX.rowForList, max: 1, total: 0, mode: "pct" }, seniority: null, met: null, sample: null, needs: null, seek: null, observations: [], opp: { cards: [], todos: [], dormant: null }, insight: { list: null, trends: [] } };
}
export interface AnalysisModelInput {
  view: NetworkAnalysisViewDTO; snapshot: NetworkSnapshotView | null; names: Record<string, AnalysisEvidence>; contacts: ContactCardDTO[];
  summary: ContactCardSummaryDTO | null; planGoal: string | null; seeking: string[]; language: OrbitLanguage; t: OrbitTranslator;
  opportunityPeople?: Partial<Record<"reconnect" | "stalled", NetworkAnalysisPersonRow[]>>; insightPeople?: ContactCardDTO[]; now: number;
}
/** All numeric values come from the existing analysis/summary. Missing contract fields stay absent. */
export function buildAnalysisModel(x: AnalysisModelInput): NsAnalysisVM {
  const { view, language } = x; const vm = emptyAnalysis();
  const text = (key: NsMsg, p?: Record<string, string | number>) => analysisText(key, language, p);
  if (view.lock.state === "locked") {
    const cards = x.contacts.slice(0, view.lock.required); const names = cards.slice(0, 2).map(c => c.displayName);
    return { ...vm, state: "locked", sub: { t: AX.subLocked, p: { n: view.lock.required } }, locked: { left: view.lock.missing, avatars: cards.map(c => Array.from(c.displayName)[0] ?? ""), names: names.length ? { t: names.length < view.lock.total ? AX.lockNamesMore : AX.lockNames, p: { names: names.join(text(AX.nameSep)) } } : null } };
  }
  const s = view.structure; const needs = (view.needs ?? []).filter(n => !n.skipped); const planIndustries = new Set(needs.map(n => n.primaryIndustryId));
  const bars = (dimension: NetworkAnalysisDimension, buckets: { id: string; count: number }[]): NsAnalysisBar[] => buckets.map(b => ({ key: b.id, label: bucketLabel(dimension, b.id, x.t, language), n: b.count, kind: b.id === "rest" || b.id === "other" ? "other" : b.id === "unset" || b.id === "none" ? "unset" : null, plan: dimension === "industry" && planIndustries.has(b.id), href: analysisListHref(dimension, b.id) }));
  const ib = bars("industry", s?.industries.buckets ?? []); const snap = x.snapshot?.state === "ready" ? x.snapshot : null; const blocks = snap?.blocks ?? [];
  const date = snap?.generatedAt ? tokyoMonthDay(snap.generatedAt) : null;
  vm.hasPlan = s?.hasPlan ?? false; vm.sub = date ? { t: view.lock.reference ? AX.subUpdated : AX.subTotalUpdated, p: { date, n: view.lock.total } } : { t: AX.subTotal, p: { n: view.lock.total } };
  vm.ctx = view.lock.reference ? null : vm.hasPlan ? x.planGoal ? { t: AX.ctxPlan, p: { goal: x.planGoal } } : null : x.seeking.length ? { t: AX.ctxSeek, p: { seek: x.seeking.slice(0, 3).join(" · ") } } : null;
  vm.industry = { bars: ib, max: Math.max(1, ...ib.map(b => b.n)), total: s?.industries.total ?? 0, mode: vm.hasPlan ? "plan" : "pct", hint: view.lock.reference ? AX.tapForList : ib.some(b => b.plan) ? vm.hasPlan ? AX.hintPlanMobile : AX.hintSeekMobile : AX.rowForList };
  if (s) { const sb = bars("seniority", s.seniority.buckets); const mb = bars("met", s.mets.buckets); vm.seniority = { bars: sb, max: Math.max(1, ...sb.map(b => b.n)) }; vm.met = { bars: mb, max: Math.max(1, ...mb.map(b => b.n)) }; }
  if (view.lock.reference) {
    const named = ib.filter(b => !b.kind); vm.reference = { total: view.lock.total, say: named.length > 1 ? { t: AX.refSay, p: { a: text(named[0]!.label), b: named.slice(1, 3).map(b => text(b.label)).join(text(AX.and)) } } : named[0] ? { t: AX.refSayOne, p: { a: text(named[0].label) } } : null }; return vm;
  }
  const evidence = (ids: string[]) => [...new Set(ids)].flatMap(id => x.names[id] ? [{ label: x.names[id]!.name, personId: x.names[id]!.contactId }] : []);
  const diagnosis = blocks.filter(b => b.kind === "diagnosis");
  if (diagnosis.length) vm.ai = { title: AX.aiTitle, asOf: date ? { t: AX.asOf, p: { date, n: snap!.contactCount } } : "", paras: diagnosis.map(b => b.text), evidence: evidence(diagnosis.flatMap(b => b.evidence.contactIds)).slice(0, 6), foot: { t: AX.autoAfter, p: { n: Math.max(1, Math.min(3, Math.ceil(0.2 * snap!.contactCount)) - snap!.freshness.newContactCount) } }, canRecompute: true };
  if (!diagnosis.length && x.snapshot) {
    const status = x.snapshot.freshness.recovering || ["queued", "running"].includes(x.snapshot.freshness.job) ? "networkAnalysis.aiUpdating" : x.snapshot.freshness.job === "deferred" ? "networkAnalysis.aiDeferred" : x.snapshot.state === "unavailable" ? "networkAnalysis.aiUnavailable" : "networkAnalysis.aiNone";
    vm.ai = { title: AX.aiTitle, asOf: "", paras: [x.t(status)], evidence: [], foot: null, canRecompute: x.snapshot.state !== "unavailable" };
  }
  const counts = x.summary?.tierGroupCounts;
  if (counts) { const total = counts.core + counts.active + counts.new + counts.dormant; if (total > 0) vm.tiers = (["core", "active", "new", "dormant"] as const).map(key => ({ key, n: counts[key], pct: counts[key] / total * 100, delta: null })); }
  if (vm.hasPlan && needs.length) vm.needs = { rows: needs.map(n => ({ title: n.title, have: n.linkedCount, want: n.targetCount, step: null })), planHref: "/task?seg=plan", findHref: null };
  vm.observations = blocks.filter(b => b.kind === "insight").map(b => ({ text: b.text, basis: evidence(b.evidence.contactIds).map(e => e.label).join(text(AX.nameSep)) }));
  vm.opp.todos = blocks.filter(b => b.kind === "plan").map(b => ({ text: b.text, sub: null }));
  vm.opp.cards = (vm.hasPlan ? needs : []).map(n => { const gap = blocks.find(b => b.kind === "gap" && b.needId === n.needId); return { key: n.needId, title: n.title, step: null, have: n.linkedCount, want: n.targetCount, count: null, href: null, body: gap?.text ?? (n.linkedCount >= n.targetCount ? AX.gapEnough : { t: AX.gapBody, p: { target: n.targetCount, linked: n.linkedCount } }), sections: gap ? [{ title: AX.introFrom, rows: evidence(gap.evidence.contactIds).map(p => ({ person: { id: p.personId, initial: Array.from(p.label)[0] ?? "", name: p.label, org: "", tag: null, tagKind: "plain", tier: null, touch: null, line: null, next: null }, action: "intro" })) }] : [], basis: AX.needsWhy }; });
  for (const o of view.opportunities ?? []) vm.opp.cards.push({ key: o.kind, title: o.kind === "reconnect" ? AX.oppReconnect : AX.oppStalled, step: null, have: null, want: null, count: o.count, href: analysisListHref("opportunity", o.kind), body: o.kind === "reconnect" ? AX.oppReconnectBody : { t: AX.oppStalledBody, p: { days: o.averageDays ?? 30 } }, sections: [{ title: AX.callOrder, rows: (x.opportunityPeople?.[o.kind] ?? []).map(r => ({ person: analysisPerson(r, x.now), action: "draft" })) }], basis: o.kind === "reconnect" ? AX.oppReconnectWhy : AX.oppStalledWhy });
  vm.insight.trends = (view.insights ?? []).map(ins => {
    const industry = ins.industryId ? bucketLabel("industry", ins.industryId, x.t, language) : "";
    return ins.kind === "met_path" ? { kind: "met", title: AX.metTitle, text: { t: AX.metText, p: { industry, n: ins.sample ?? 0, referral: ins.referralRate ?? 0, event: ins.eventRate ?? 0 } }, rows: [{ label: AX.metViaReferral, pct: ins.referralRate ?? 0, on: true }, { label: AX.metViaEvent, pct: ins.eventRate ?? 0, on: false }], basis: { t: AX.metWhy, p: { n: ins.sample ?? 0 } }, action: { label: AX.metSee, href: analysisListHref("met", "referral") } }
      : { kind: "growth", title: { t: AX.growthTitle, p: { industry, n: ins.added ?? 0 } }, text: ins.planNeedTitle ? { t: AX.growthPlan, p: { title: ins.planNeedTitle } } : null, months: (ins.months ?? []).map(m => m.added), axis: [(ins.months?.[0]?.month ?? "").slice(5), (ins.months?.at(-1)?.month ?? "").slice(5)], basis: { t: AX.growthWhy, p: { industry } } };
  });
  if (vm.hasPlan && x.insightPeople) { const people = x.insightPeople.map(c => { const p = analysisInsightPerson(c); p.line = language === "zh" ? c.insightPreview?.zh ?? c.insightPreview?.en ?? null : c.insightPreview?.en ?? c.insightPreview?.zh ?? null; return p; }); const total = x.summary?.tabCounts?.goalRelated ?? people.length; vm.insight.list = { total, people, mobilePeople: people, sortLabel: AX.sortRecent, paging: { page: 1, pages: 1, from: people.length ? 1 : 0, to: people.length, total } }; }
  return vm;
}
