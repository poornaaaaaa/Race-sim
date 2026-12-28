import type { Standing } from "../sim/race/race";
import { addGap } from "./digits";
import "./raceBoard.css";

export interface Look {
  name: string;
  number: string;
  colour: string;
}

export interface RaceBoard {
  /** Call once per drawn frame. undefined hides the board. */
  update: (standings: (() => Standing[]) | undefined) => void;
  toggle: () => void;
}

// Often enough to see a pass at once, and rarely enough to read the gaps.
const REFRESH = 250; // milliseconds

/** Adds the list of who is where, with the gaps to the leader. */
export function createRaceBoard(
  container: HTMLElement,
  looks: Look[], // in the order of the racers
  player: number,
): RaceBoard {
  const board = document.createElement("ol");
  board.className = "race-board";
  board.setAttribute("aria-label", "Race order");
  container.appendChild(board);

  const rows = looks.map((look, i) => {
    const row = document.createElement("li");
    row.classList.toggle("player", i === player);
    const place = document.createElement("b");
    row.append(place, ...nameTag(look));
    const showGap = addGap(row, "race-gap");
    return { row, place, showGap };
  });

  let isWanted = true;
  let lastRefresh = -Infinity;
  let shownOrder = "";

  function update(getStandings: (() => Standing[]) | undefined): void {
    board.hidden = !isWanted || !getStandings;
    const now = performance.now();
    if (board.hidden || !getStandings || now - lastRefresh < REFRESH) return;
    lastRefresh = now;

    const standings = getStandings();
    standings.forEach(({ index, gap }, i) => {
      const { place, showGap } = rows[index];
      place.textContent = String(i + 1);
      showGap(i === 0 ? undefined : gap);
    });
    const order = standings.map(({ index }) => index).join();
    if (order === shownOrder) return;
    shownOrder = order;
    // Adding a row that is already there moves it.
    board.append(...standings.map(({ index }) => rows[index].row));
  }

  return { update, toggle: () => (isWanted = !isWanted) };
}

/** A strip in the colour of the car, and the driver's name. */
export function nameTag({ name, colour }: Look): HTMLElement[] {
  const strip = document.createElement("i");
  strip.style.background = colour;
  const text = document.createElement("span");
  text.textContent = name;
  return [strip, text];
}
