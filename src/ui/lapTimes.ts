import type { Laps } from "../sim/track/laps";
import { addGap, addTime } from "./digits";
import "./lapTimes.css";

export interface LapTimes {
  /** Call once per drawn frame. A race also has a number of laps to drive. */
  update: (laps: Laps, gap: number | undefined, race?: RaceLap) => void;
  toggle: () => void;
}

export interface RaceLap {
  lap: number; // starting at 1
  of: number;
}

// Changing it more often would make its last digits a blur.
const GAP_INTERVAL = 100; // milliseconds

/** Adds the times of this lap, the last one and the best one, and the gap. */
export function createLapTimes(container: HTMLElement): LapTimes {
  const board = document.createElement("div");
  board.className = "lap-times";
  // A screen reader would read out the clock many times a second.
  board.setAttribute("aria-hidden", "true");
  container.appendChild(board);

  // Faster than tenths, the last digits of a running clock are only a blur.
  const current = addRow("current", 1);
  const gapRow = document.createElement("div");
  gapRow.className = "gap";
  const gapName = document.createElement("span");
  gapName.textContent = "Gap";
  gapRow.appendChild(gapName);
  board.appendChild(gapRow);
  const showGap = addGap(gapRow, "lap-time");

  const last = addRow("last", 3);
  const best = addRow("best", 3);
  last.name.textContent = "Last";
  best.name.textContent = "Best";

  function addRow(className: string, decimals: number) {
    const row = document.createElement("div");
    row.className = className;
    const name = document.createElement("span");
    row.appendChild(name);
    board.appendChild(row);
    return { row, name, show: addTime(row, "lap-time", decimals) };
  }

  let shownLap = "";
  let lastGapChange = -Infinity;

  function update(
    laps: Laps,
    gap: number | undefined,
    race?: RaceLap,
  ): void {
    current.show(laps.time);

    const now = performance.now();
    if (now - lastGapChange >= GAP_INTERVAL) {
      lastGapChange = now;
      showGap(gap);
      gapRow.classList.toggle("ahead", gap !== undefined && gap < 0);
      gapRow.classList.toggle("behind", gap !== undefined && gap >= 0);
    }
    last.show(laps.last);
    best.show(laps.best);

    const isNewBest = laps.last !== undefined && laps.last === laps.best;
    last.row.classList.toggle("new-best", isNewBest);

    const lap = race ? `Lap ${race.lap}/${race.of}` : `Lap ${laps.done + 1}`;
    if (lap === shownLap) return; // changing text is slow
    shownLap = lap;
    current.name.textContent = lap;
  }

  return { update, toggle: () => (board.hidden = !board.hidden) };
}
