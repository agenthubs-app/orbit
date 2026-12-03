import type { GlobalSearchResponse } from "../../../../../shared/contract/global-search";
import type { PanelState } from "../../orbit-2026/search/SearchPanel";
import type { SearchFilter } from "../../orbit-2026/search/use-global-search";
export type NsSearchState = PanelState & { semanticOn: boolean };
export interface NsGlobalSearchFixture { query: string; state: NsSearchState; selected: number; backdrop: NsSearchBackdropVM }
export const NS_SEARCH_SCENARIOS = ["initial", "no-history", "name", "semantic", "empty", "loading", "failed", "ask", "prefill"] as const;
export type NsSearchScenario = typeof NS_SEARCH_SCENARIOS[number];
export function searchScenario(raw: string | null): NsSearchScenario | null {
 return NS_SEARCH_SCENARIOS.find((value) => value === raw) ?? null;
}
export function searchGroups(result: GlobalSearchResponse | null, filter: SearchFilter) {
 return {
  people: filter === "all" || filter === "people" ? result?.people.items ?? [] : [],
  events: filter === "all" || filter === "events" ? result?.events.items ?? [] : [],
  conversations: filter === "all" || filter === "conversations" ? result?.conversations?.items ?? [] : [],
 };
}

/** Project one answer for both the visible groups and keyboard/empty-state logic. */
export function searchResultForFilter(result: GlobalSearchResponse | null, filter: SearchFilter): GlobalSearchResponse | null {
 if (!result || filter === "all") return result;
 const groups = searchGroups(result, filter);
 return {
  ...result,
  people: { ...result.people, items: groups.people },
  events: { ...result.events, items: groups.events },
  ...(result.conversations ? { conversations: { ...result.conversations, items: groups.conversations } } : {}),
 };
}

export interface NsSearchBackdropVM {
 total:number; added:number; goal:number; follow:number; contextInitials:string[]; contextNames:string[]; contextMore:number; range:string; pages:number[]; analysis:string[];
 people:{initial:string; name:string; company:string; density:number; kind:"goal"|"offer"|"todo"|"ask"|"plain"; point:string; icon:string; meta:number; when:string}[];
}
