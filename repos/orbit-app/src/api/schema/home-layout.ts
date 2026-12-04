import { z } from "zod";
import { tolerantEnum } from "./tolerant";
import type { HomeLayoutContract, HomeLayoutUpdateInput, HomeWidgetSlot } from "../contract/home-layout";

// R08 contract 1 (owner 乙 / R10). Each widget at most once per surface.
// Responses are read tolerantly (unknown keys are dropped, so an older client keeps
// working after a later Sprint adds an optional field); request bodies stay strict.
// The *Object exports are the uncast schemas for the TS ⇔ zod parity check.
export const HOME_LAYOUT_SCHEMA_VERSION = 2;
export const LEGACY_HOME_WIDGET_KEYS = ["today", "planScore", "nextEvent", "network", "secretary", "pending", "week", "eventPick", "memo", "deadline"] as const;
export const NEW_HOME_WIDGET_KEYS = ["pastEvents", "growNetwork", "intro", "askOrbit", "nextAction"] as const;
export const HOME_WIDGET_KEYS = [...LEGACY_HOME_WIDGET_KEYS, ...NEW_HOME_WIDGET_KEYS] as const;
const KEYS = HOME_WIDGET_KEYS;
const key = z.enum(KEYS);
const slot = z.object({ key, size: z.enum(["s", "m"]), hidden: z.boolean().optional() });
// Read: a widget this client does not know is skipped, an unknown size reads as "s".
const knownKey = new Set<string>(KEYS);
const slots = z.array(z.object({ key: z.string(), size: tolerantEnum(["s", "m"], "s"), hidden: z.boolean().optional() }))
  .transform((items) => items.filter((item): item is HomeWidgetSlot => knownKey.has(item.key)))
  .refine((items) => new Set(items.map((item) => item.key)).size === items.length, { message: "a widget appears once" });

export const homeLayoutObject = z.object({
  revision: z.number().int().min(0),
  schemaVersion: z.number().int().min(1).optional(),
  app: slots,
  web: slots,
  hintDismissedAt: z.string().datetime({ offset: true }).optional(),
  webCustomizedAt: z.string().datetime({ offset: true }).optional(),
});
/** Read migration is pure: never write merely because a layout was opened. */
export function completeHomeWidgetSlots(items: readonly HomeWidgetSlot[], surface: "app" | "web", legacy = false): HomeWidgetSlot[] {
  if (surface === "app") return items.map(item => ({...item}));
  const result: HomeWidgetSlot[] = items.map(item => ({ ...item, hidden: item.hidden ?? false }));
  for (const key of NEW_HOME_WIDGET_KEYS) {
    if (result.some(item => item.key === key)) continue;
    const predecessor = { pastEvents: "nextEvent", growNetwork: "today", intro: "growNetwork", askOrbit: "intro", nextAction: "askOrbit" }[key];
    const at = result.findIndex(item => item.key === predecessor);
    const slot: HomeWidgetSlot = { key, size: "m", hidden: key === "nextAction" || !legacy };
    const position = key === "pastEvents" ? Math.max(0, result.findIndex(item => item.key === "today")) : at < 0 ? result.length : at + 1;
    result.splice(position, 0, slot);
  }
  for (const key of LEGACY_HOME_WIDGET_KEYS) if (!result.some(item => item.key === key)) result.push({ key, size: "s", hidden: true });
  return result;
}
export function migrateHomeLayout(layout: HomeLayoutContract): HomeLayoutContract {
  return { ...layout, schemaVersion: HOME_LAYOUT_SCHEMA_VERSION,
    app: completeHomeWidgetSlots(layout.app, "app", (layout.schemaVersion ?? 1) < HOME_LAYOUT_SCHEMA_VERSION),
    web: completeHomeWidgetSlots(layout.web, "web", (layout.schemaVersion ?? 1) < HOME_LAYOUT_SCHEMA_VERSION) };
}
export const homeLayoutSchema = (homeLayoutObject as z.ZodType<HomeLayoutContract>).transform(migrateHomeLayout);

export const homeLayoutUpdateInputObject = z.object({
  expectedRevision: z.number().int().min(0),
  schemaVersion: z.number().int().min(1).max(HOME_LAYOUT_SCHEMA_VERSION).optional(),
  mutationId: z.string().min(1).max(200),
  app: z.array(slot.strict()).max(KEYS.length).refine((items) => new Set(items.map((item) => item.key)).size === items.length, { message: "a widget appears once" }),
  web: z.array(slot.strict()).max(KEYS.length).refine((items) => new Set(items.map((item) => item.key)).size === items.length, { message: "a widget appears once" }),
  hintDismissedAt: z.string().datetime({ offset: true }).optional(),
}).strict();
export const homeLayoutUpdateInputSchema = homeLayoutUpdateInputObject as z.ZodType<HomeLayoutUpdateInput>;

/** The layout a person starts with (and the UI's fallback when the endpoint is not implemented yet). */
export const DEFAULT_HOME_LAYOUT: HomeLayoutContract = {
  revision: 0,
  app: [
    { key: "today", size: "m" },
    { key: "planScore", size: "s" },
    { key: "nextEvent", size: "s" },
    { key: "network", size: "m" },
    { key: "secretary", size: "m" },
  ] satisfies HomeWidgetSlot[],
  web: [
    { key: "today", size: "m" },
    { key: "planScore", size: "s" },
    { key: "nextEvent", size: "s" },
    { key: "network", size: "s" },
    { key: "secretary", size: "m" },
  ] satisfies HomeWidgetSlot[],
};
