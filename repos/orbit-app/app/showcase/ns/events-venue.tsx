import { useLocalSearchParams } from "expo-router";
import {
  venueFixture,
  venueMeetingFixture,
  venueMapFixture,
  venuePersonFixture,
  venueAgendaFixture,
} from "../../../fixtures/ns-events-venue-mobile";
import { NsEventsVenueView } from "../../../src/ns/pages/events-venue/NsEventsVenueView";
import { NsVenuePersonView } from "../../../src/ns/pages/events-venue/NsVenuePersonView";
export default function Showcase() {
  const p = useLocalSearchParams<{
    board?: string;
    y?: string;
  }>();
  const n = Number(p.board ?? 14),
    vm = venueFixture(
      (
        {
          14: "before",
          15: "r1",
          16: "recs",
          17: "all",
          18: "r2",
          19: "late",
          20: "r1",
          46: "all",
          49: "r1",
        } as Record<number, string>
      )[n] ?? "before",
    );
  if (n === 47) return <NsVenuePersonView person={venuePersonFixture} initialOffset={Number(p.y ?? 0)} onBack={() => undefined} onAdd={() => undefined} />;
  return (
    <NsEventsVenueView
      key={String(p.board) + String(p.y)}
      vm={{ ...vm, ...(n === 46 ? { map: venueMapFixture } : {}), ...(n === 49 ? { agenda: venueAgendaFixture } : {}) }}
      initialMap={n === 46}
      agendaOpen={n === 49}
      fixture
      initialOffset={Number(p.y ?? 0)}
      initialTab={
        n === 16 ? "recs" : (n === 17 || n === 46) ? "people" : (vm.table?.round ?? 1)
      }
      onBack={() => undefined}
      onExit={() => undefined}
      onPerson={() => undefined}
      {...(n === 20 ? { meeting: venueMeetingFixture } : {})}
    />
  );
}
