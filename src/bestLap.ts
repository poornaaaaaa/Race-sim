/** Keeps the best lap when the page is closed. */
export interface BestLap {
  load: () => number | undefined;
  save: (seconds: number) => void;
}

/**
 * setup is everything that decides how fast a lap can be: the car and the track.
 * It is saved together with the time. After a change to the car, an old time would
 * be unfair, so it is ignored.
 *
 * getStorage is a function, because a browser that blocks saving already refuses
 * when you ask for its storage. In here, that error is caught.
 */
export function createBestLap(
  getStorage: () => Pick<Storage, "getItem" | "setItem">,
  trackName: string,
  setup: unknown,
): BestLap {
  const key = `best-lap: ${trackName}`;
  const currentSetup = JSON.stringify(setup);

  function load(): number | undefined {
    try {
      const saved = JSON.parse(getStorage().getItem(key) ?? "null");
      if (saved?.setup !== currentSetup) return undefined;
      return Number.isFinite(saved.seconds) ? saved.seconds : undefined;
    } catch {
      return undefined; // damaged, or the browser does not allow saving
    }
  }

  function save(seconds: number): void {
    try {
      getStorage().setItem(key, JSON.stringify({ seconds, setup: currentSetup }));
    } catch (error) {
      // The game works without it, for example in a private window.
      console.warn("Could not save the best lap:", error);
    }
  }
  return { load, save };
}
