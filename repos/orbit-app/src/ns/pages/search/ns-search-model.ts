import type { GlobalSearchResponse, SearchHighlight } from "../../../api/contract/global-search";
import type { OrbitLanguage } from "../../../api/contract/language";
import { searchNs as ja } from "../../../i18n/ja/searchNs";
import { searchNs as zh } from "../../../i18n/zh/searchNs";
import { searchNs as en } from "../../../i18n/en/searchNs";

const copy = { ja, zh, en };
export const searchNsCopy = (language: OrbitLanguage) => copy[language];

export type NsSearchStatus = "idle" | "pending" | "searching" | "ready" | "failed" | "rate_limited";

export type NsSearchRow = {
  id: string;
  href: string;
  title: string;
  detail?: string;
  organization?: string | undefined;
  status?: string | undefined;
  initial?: string | undefined;
  avatarSeed?: string;
  icon?: "ticket" | "sparkle" | "note" | "task" | "calendar";
  highlights?: readonly SearchHighlight[];
};

export type NsSearchGroup = { label: string; rows: NsSearchRow[] };

export function searchResultGroups(result: GlobalSearchResponse, text: (key: string) => string): NsSearchGroup[] {
  const semantic = result.semantic.enabled;
  return [
    {
      label: text("search.typePeople"),
      rows: result.people.items.map(hit => {
        const identity = [hit.org, hit.role].filter(Boolean).join(" · ");
        const reason = hit.org && hit.reason?.includes(hit.org) ? hit.role : hit.reason;
        const statusKey = hit.status === "in_progress" ? "search.statusInProgress" : "search.statusAcquaintance";
        return {
          id: hit.contactId, avatarSeed: hit.contactId, href: hit.href, title: hit.name, initial: hit.initial,
          highlights: hit.highlights, organization: semantic ? hit.org ?? undefined : undefined,
          detail: semantic ? reason || identity : identity,
          status: hit.status ? text(statusKey) : undefined,
        };
      }),
    },
    {
      label: text("search.typeEvents"),
      rows: result.events.items.map(hit => ({
        id: hit.eventId, href: hit.href, title: hit.title, icon: "ticket" as const,
        highlights: hit.highlights,
        detail: [hit.note, hit.via === "attendees" ? text("search.viaAttendees") : ""].filter(Boolean).join(" · "),
      })),
    },
    {
      label: text("search.typeConversations"),
      rows: (result.conversations?.items ?? []).map(hit => ({
        id: hit.id, href: hit.href, title: hit.title, icon: "sparkle" as const, highlights: hit.highlights, detail: hit.subtitle,
      })),
    },
  ];
}
