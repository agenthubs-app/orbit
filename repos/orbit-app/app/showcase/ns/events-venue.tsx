import { useLocalSearchParams } from "expo-router";
import {
  venueFixture,
  venueMeetingFixture,
} from "../../../fixtures/ns-events-venue-mobile";
import { NsEventsVenueView } from "../../../src/ns/pages/events-venue/NsEventsVenueView";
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
        } as Record<number, string>
      )[n] ?? "before",
    );
  return (
    <NsEventsVenueView
      key={String(p.board) + String(p.y)}
      vm={vm}
      fixture
      initialOffset={Number(p.y ?? 0)}
      initialTab={
        n === 16 ? "recs" : n === 17 ? "people" : (vm.table?.round ?? 1)
      }
      onBack={() => undefined}
      onExit={() => undefined}
      onPerson={() => undefined}
      {...(n === 20 ? { meeting: venueMeetingFixture } : {})}
    />
  );
}
