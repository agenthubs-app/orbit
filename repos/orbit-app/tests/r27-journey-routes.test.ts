// B1 switches the event detail, registration, preparation and people routes to NS.
// B2 switches venue/after; the /register code-entry redirect remains covered.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("journey routes render their B1/B2 screens behind the existing private and online gates", () => {
  for (const [route, screen] of [
    ["app/events/[id].tsx", "NsEventDetailScreen"],
    ["app/events/[id]/register.tsx", "NsEventRegisterScreen"],
    ["app/events/[id]/prep.tsx", "NsEventPrepScreen"],
    ["app/events/[id]/people.tsx", "NsEventPeopleScreen"],
    ["app/events/[id]/live.tsx", "NsEventsVenueScreen"],
    ["app/events/[id]/after.tsx", "NsEventsAfterScreen"],
    ["app/register/[code].tsx", "NsEventRegisterCodeScreen"],
  ] as const) {
    const source = read(route);
    const directory =
      screen === "NsEventsVenueScreen"
        ? "src/ns/pages/events-venue"
        : screen === "NsEventsAfterScreen"
          ? "src/ns/pages/events-after"
          : "src/ns/pages/event-detail";
    assert.match(
      source,
      new RegExp(`import \\{ ${screen} \\} from "[./]+${directory}/${screen}"`),
      route,
    );
    if (
      route === "app/events/[id].tsx" ||
      route === "app/events/[id]/live.tsx"
    ) {
      // LF2: readable offline from the per-event page copy (event-overview / event-venue).
      assert.match(
        source,
        /withOrbitPrivateRoute\((EventDetailRoute|EventVenueRoute)\)/,
        route,
      );
      assert.doesNotMatch(source, /withOnlineOnlyRoute/, route);
    } else
      assert.match(
        source,
        /withOrbitPrivateRoute\(withOnlineOnlyRoute\(/,
        route,
      );
  }
  assert.match(
    read("app/register.tsx"),
    /<Redirect href=\{"\/events\/assess\?mode=code" as Href\} \/>/,
  );
});

test("pre-R27 journey screens remain removed", () => {
  for (const file of [
    "src/screens/events/EventDetailScreen.tsx",
    "src/screens/events/EventRegistrationScreen.tsx",
    "src/screens/register/RegisterInviteScreen.tsx",
    "src/screens/events/live/EventLiveScreen.tsx",
  ]) {
    assert.equal(
      existsSync(new URL(`../${file}`, import.meta.url)),
      false,
      file,
    );
  }
});
