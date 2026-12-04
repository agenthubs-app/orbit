import { useLocalSearchParams } from "expo-router";
import { afterFixture } from "../../../fixtures/ns-events-after-mobile";
import { NsEventsAfterView } from "../../../src/ns/pages/events-after/NsEventsAfterView";
export default function Showcase() {
  const p = useLocalSearchParams<{
    board?: string;
    y?: string;
  }>();
  const variant =
    (
      { 22: "empty", 23: "few", 25: "many", 26: "draft" } as Record<
        number,
        string
      >
    )[Number(p.board ?? 22)] ?? "empty";
  return (
    <NsEventsAfterView
      key={String(p.board) + String(p.y)}
      vm={afterFixture(variant)}
      fixture
      initialOffset={Number(p.y ?? 0)}
      onBack={() => undefined}
      onPick={() => undefined}
      onScan={() => undefined}
      onPerson={() => undefined}
      onConfirm={() => undefined}
      onCopy={() => undefined}
      onMail={() => undefined}
    />
  );
}
