import { createStore, type Store } from "../../src/store.js";

/** Fixed "now" for API tests: 2026-12-23 12:00 in Moscow. Window: 2026-12-24 … 2027-01-06. */
const NOW = Date.parse("2026-12-23T12:00:00+03:00");
export const FIRST_DAY = "2026-12-24";
export const LAST_DAY = "2027-01-06";

export const fixedClock = () => NOW;

export const at = (iso: string): number => Date.parse(iso);

/** Store with a 60-minute and a 30-minute event type. */
export function storeWithTypes(): Store {
  const store = createStore();
  store.addEventType({ id: "long", title: "Час", description: "", durationMinutes: 60 });
  store.addEventType({ id: "short", title: "Полчаса", description: "", durationMinutes: 30 });
  return store;
}
