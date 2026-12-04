// B1 switches the event detail, registration, preparation and people routes to NS.
// Existing venue/after screens and the /register code-entry redirect remain covered.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("journey routes render their B1/legacy screens behind the existing private and online gates", () => {
  for (const [route, screen] of [
    ["app/events/[id].tsx", "NsEventDetailScreen"],
    ["app/events/[id]/register.tsx", "NsEventRegisterScreen"],
    ["app/events/[id]/prep.tsx", "NsEventPrepScreen"],
    ["app/events/[id]/people.tsx", "NsEventPeopleScreen"],
    ["app/events/[id]/live.tsx", "VenuePage"],
    ["app/events/[id]/after.tsx", "AfterPage"],
    ["app/register/[code].tsx", "NsEventRegisterCodeScreen"],
  ] as const) {
    const source = read(route);
    const directory = screen.startsWith("Ns")
      ? "src/ns/pages/event-detail"
      : "src/screens/events/v2";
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
