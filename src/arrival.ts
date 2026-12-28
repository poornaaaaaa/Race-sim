import type { RaceChoice } from "./game";

/** What the player chose, before the page opened with another track. */
export interface Arrival extends RaceChoice {
  mode: "alone" | "race" | "championship";
}

const KEY = "arrival";

/**
 * Opens another track. The page loads again, because everything in the scene
 * belongs to one track. A note in the session storage survives that: it lasts as
 * long as the tab.
 */
export function goToTrack(trackId: string, arrival: Arrival): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(arrival));
  } catch {
    // Not allowed to save. Then the other track opens with its menu.
  }
  location.assign(`?track=${encodeURIComponent(trackId)}`);
}

/**
 * Reads the note and throws it away. So reloading the page later opens the menu,
 * and does not start the race again.
 */
export function takeArrival(
  getStorage: () => Pick<Storage, "getItem" | "removeItem">,
): Arrival | undefined {
  try {
    const storage = getStorage();
    const arrival = JSON.parse(storage.getItem(KEY) ?? "null");
    storage.removeItem(KEY);
    return arrival ?? undefined;
  } catch {
    return undefined;
  }
}
