import type { EventVenuePerson, EventVenueResponse } from "../../../api/contract/event-venue";
import { hm } from "../../../screens/events/v2/journey-model";
import type { NsVenueAgenda, NsVenueMap, NsVenueMapKind } from "./events-venue-types";
import { venueCopy } from "./venue-copy";

const relationOrder = { in: 0, mate: 1, want: 2 } as const;
const mapCap = 12;

export function venueRelationshipMap(data: EventVenueResponse): NsVenueMap {
  const mates = new Set([
    ...(data.rounds ?? []).flatMap(r => r.tablemates.map(p => p.attendeeId)),
    ...(data.mySeat?.tablemates ?? []).map(p => p.attendeeId),
  ]);
  const kind = (p: EventVenuePerson): Exclude<NsVenueMapKind, "me"> => {
    if (p.contactId || p.relation === "known" || p.relation === "exchanged") return "in";
    if (mates.has(p.attendeeId)) return "mate";
    return p.wanted || p.relation === "wanted" ? "want" : "other";
  };
  const attendees = [...new Map(data.attendees.map(p => [p.attendeeId, p])).values()];
  const related = attendees.flatMap(p => {
    const k = kind(p);
    return k === "other" ? [] : [{ p, k }];
  }).sort((a, b) => relationOrder[a.k] - relationOrder[b.k]);
  const total = Math.max(data.attendeeTotal, attendees.length);
  const legend = { in: 0, mate: 0, want: 0, other: total - related.length };
  for (const { k } of related) legend[k]++;
  const drawn = related.slice(0, mapCap);
  const nodes: NsVenueMap["nodes"] = [
    { id: "", x: 179, y: 150, initial: data.me?.initial ?? "", kind: "me", name: data.me?.name ?? "" },
    ...drawn.map(({ p, k }, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(drawn.length, 6);
      return { id: p.attendeeId, x: Math.round(179 + 140 * Math.cos(angle)), y: Math.round(150 + 108 * Math.sin(angle)), initial: p.initial, kind: k, name: p.name };
    }),
  ];
  const links: NsVenueMap["links"] = drawn.map(({ k }, i) => ({ from: 0, to: i + 1, kind: k }));
  const name = data.mutualHint?.name.trim();
  const via = data.mutualHint?.via.trim();
  const mutual = name && via ? { name, via } : null;
  if (mutual) {
    const from = nodes.flatMap((n, i) => i && n.kind === "in" && n.name === mutual.via ? [i] : []);
    const to = nodes.flatMap((n, i) => i && n.kind === "in" && n.name === mutual.name ? [i] : []);
    if (from.length === 1 && to.length === 1 && from[0] !== to[0]) links.push({ from: from[0]!, to: to[0]!, kind: "mutual" });
  }
  return { total, nodes, links, legend, mutual };
}

function minuteOf(value: string) {
  const match = /^(\d{1,2}):(\d{2})/u.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function venueAgenda(data: EventVenueResponse, language: "ja" | "zh" | "en"): NsVenueAgenda | null {
  if (!data.agenda.length) return null;
  let current = data.agenda.findIndex(row => row.now);
  const minutes = minuteOf(hm(data.now));
  if (current < 0 && minutes !== null) {
    data.agenda.forEach((row, index) => {
      const time = minuteOf(row.at);
      if (time !== null && time <= minutes) current = index;
    });
  }
  return {
    subtitle: [hm(data.startsAt), hm(data.endsAt)].filter(Boolean).join("–"),
    rows: data.agenda.map((row, index) => ({
      at: row.at.trim(),
      title: row.title,
      detail: row.detail?.trim() || null,
      table: row.myTable ? venueCopy(language, "tableN", { n: row.myTable }) : null,
      state: index < current ? "done" : index === current ? "now" :
        row.myTable || /round|ラウンド|テーブル/iu.test(row.title) ? "round" : "later",
    })),
  };
}
