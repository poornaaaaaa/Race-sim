import type { Laps } from "../sim/track/laps";
import { addTime } from "./digits";
import "./lapTimes.css";

export interface LapTimes {
  /** Call once per drawn frame. */
  update: (laps: Laps) => void;
  toggle: () => void;
}

/** Adds the times of this lap, the last one and the best one. */
export function createLapTimes(container: HTMLElement): LapTimes {
  const board = document.createElement("div");
  board.className = "lap-times";
  // A screen reader would read out the clock many times a second.
  board.setAttribute("aria-hidden", "true");
  container.appendChild(board);

  // Faster than tenths, the last digits of a running clock are only a blur.
  const current = addRow("current", 1);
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

  let shownLap = 0;

  function update(laps: Laps): void {
    current.show(laps.time);
    last.show(laps.last);
    best.show(laps.best);

    const isNewBest = laps.last !== undefined && laps.last === laps.best;
    last.row.classList.toggle("new-best", isNewBest);

    const lap = laps.done + 1;
    if (lap === shownLap) return; // changing text is slow
    shownLap = lap;
    current.name.textContent = `Lap ${lap}`;
  }

  return { update, toggle: () => (board.hidden = !board.hidden) };
}
