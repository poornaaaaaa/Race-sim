import type { LapTrace } from "./sim/track/lapTrace";

export interface SavedLap {
  seconds: number;
  trace?: LapTrace; // the drive itself, for the ghost
}

/** Keeps the best lap when the page is closed. */
export interface BestLap {
  load: () => SavedLap | undefined;
  save: (lap: SavedLap) => void;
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

  function load(): SavedLap | undefined {
    try {
      const saved = JSON.parse(getStorage().getItem(key) ?? "null");
      if (saved?.setup !== currentSetup) return undefined;
      if (!Number.isFinite(saved.seconds)) return undefined;
      return { seconds: saved.seconds, trace: unpack(saved.trace) };
    } catch {
      return undefined; // damaged, or the browser does not allow saving
    }
  }

  function save({ seconds, trace }: SavedLap): void {
    const lap = { seconds, setup: currentSetup, trace: trace && pack(trace) };
    try {
      getStorage().setItem(key, JSON.stringify(lap));
    } catch (error) {
      // The game works without it, for example in a private window.
      console.warn("Could not save the best lap:", error);
    }
  }
  return { load, save };
}

/**
 * Only the numbers, without the name of each one, and no finer than a millimetre
 * or a tenth of a millisecond. That makes the saved text far shorter.
 */
function pack(trace: LapTrace): number[][] {
  return trace.map(({ time, progress, x, z, heading }) =>
    [time, progress, x, z, heading].map((value) => Number(value.toFixed(4))),
  );
}

/** Gives nothing back if the data is damaged or was never there. */
function unpack(rows: unknown): LapTrace | undefined {
  const isRow = (row: unknown): row is number[] =>
    Array.isArray(row) && row.length === 5 && row.every(Number.isFinite);
  if (!Array.isArray(rows) || rows.length < 2 || !rows.every(isRow)) {
    return undefined;
  }
  return rows.map(([time, progress, x, z, heading]) => ({
    time,
    progress,
    x,
    z,
    heading,
  }));
}
