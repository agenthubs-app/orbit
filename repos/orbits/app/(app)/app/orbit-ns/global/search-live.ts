"use client";
// Keep request cancellation, debounce, capabilities and browser history in the existing hook.
export { useGlobalSearch, type SearchFilter } from "../../orbit-2026/search/use-global-search";
import type { GlobalSearchResponse } from "../../../../../shared/contract/global-search";
import type { PanelRow, PanelState } from "../../orbit-2026/search/SearchPanel";

/** All three groups participate in the minimal palette's single search. */
export function isEmptyResult(result: GlobalSearchResponse | null): boolean {
 return !!result && !result.people.items.length && !result.events.items.length && !result.conversations?.items.length;
}

/** Visible options and keyboard options always share the same order. */
export function panelRows(state: PanelState): PanelRow[] {
 if (!state.query.trim()) return state.recent.slice(0,5).map(text=>({id:`recent:${text}`,kind:"recent",text}));
 const rows: PanelRow[]=[];
 const result=state.status==="ready"?state.result:null;
 for(const p of result?.people.items??[])rows.push({id:`person:${p.contactId}`,kind:"person",href:p.href});
 for(const e of result?.events.items??[])rows.push({id:`event:${e.eventId}`,kind:"event",href:e.href});
 for(const c of result?.conversations?.items??[])rows.push({id:`conversation:${c.id}`,kind:"conversation",href:c.href});
 rows.push({id:"ask",kind:"ask"});
 return rows;
}
