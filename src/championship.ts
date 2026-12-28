import type { RaceChoice } from "./game";
import {
  championshipTable,
  type RaceResult,
  type TableRow,
} from "./sim/race/championship";

/** What src/data/championship.json holds. */
export interface ChampionshipData {
  points: number[]; // for the 1st place, the 2nd, and so on
  rounds: Round[];
}

export interface Round {
  track: string; // a file name in src/data/tracks/
  time: string; // a time of day in src/data/light.json
}

/** Everything that is saved. The points are worked out from the results. */
interface Progress extends RaceChoice {
  results: RaceResult[];
}

export interface Championship {
  /** Forgets the old races. */
  startOver: (choice: RaceChoice) => void;
  /** The laps and the rivals of this championship, if there is one. */
  choice: () => RaceChoice | undefined;
  racesDone: () => number;
  /** undefined after the last race. */
  nextRound: () => Round | undefined;
  table: () => TableRow[];
  /** From now on, a race counts. */
  enterRace: () => void;
  /** The race that is running does not count, or no longer. */
  leaveRace: () => void;
  isRacing: () => boolean;
  /** Saves who finished where. A race can only count once. */
  record: (result: RaceResult) => void;
}

const KEY = "championship";

/** Keeps the championship when the page is closed or another track opens. */
export function createChampionship(
  getStorage: () => Pick<Storage, "getItem" | "setItem">,
  { points, rounds }: ChampionshipData,
  names: string[],
): Championship {
  // Other rounds or other drivers make it another championship.
  const setup = JSON.stringify([rounds, names]);
  let progress = load();
  let isRacing = false;

  function load(): Progress | undefined {
    try {
      const saved = JSON.parse(getStorage().getItem(KEY) ?? "null");
      return saved?.setup === setup ? saved.progress : undefined;
    } catch {
      return undefined; // damaged, or the browser does not allow saving
    }
  }

  function save(next: Progress): void {
    progress = next;
    try {
      getStorage().setItem(KEY, JSON.stringify({ setup, progress }));
    } catch (error) {
      console.warn("Could not save the championship:", error);
    }
  }

  const results = () => progress?.results ?? [];
  return {
    startOver: ({ laps, level, qualifying }) =>
      save({ laps, level, qualifying, results: [] }),
    choice() {
      if (!progress) return undefined;
      const { laps, level, qualifying } = progress;
      // A championship from before there was a qualifying goes on without it.
      return { laps, level, qualifying: !!qualifying };
    },
    racesDone: () => results().length,
    nextRound: () => rounds[results().length],
    table: () => championshipTable(names, results(), points),
    enterRace: () => (isRacing = true),
    leaveRace: () => (isRacing = false),
    isRacing: () => isRacing,
    record(result) {
      if (!isRacing || !progress) return;
      isRacing = false;
      save({ ...progress, results: [...progress.results, result] });
    },
  };
}
