import type { Championship, Round } from "../championship";
import type { Track } from "../sim/track/track";
import { drawCircuit } from "./circuit";
import { placeName } from "./places";
import { nameTag, type Look } from "./raceBoard";
import { addButton, createDialog } from "./startMenu";

export interface ChampionshipTable {
  isOpen: () => boolean;
  open: () => void;
}

const START_OVER = "Start over";
const REALLY = "Really start over?";

/** Adds the points table, with one column for every race. */
export function createChampionshipTable(
  container: HTMLElement,
  championship: Championship,
  rounds: Round[],
  tracks: Record<string, Track>,
  looks: Look[],
  player: string,
  actions: { startRace: () => void; startOver: () => void; openMenu: () => void },
): ChampionshipTable {
  const { dialog, plate } = createDialog(container, "championship");
  const title = document.createElement("h1");
  const table = document.createElement("table");
  const next = document.createElement("p");

  const head = table.createTHead().insertRow();
  const driver = addHeading(head, "Driver");
  driver.colSpan = 3;
  const columns = rounds.map(({ track, time }, i) => {
    const heading = addHeading(head, "");
    const { name } = tracks[track].data;
    heading.setAttribute("aria-label", `Race ${i + 1}: ${name}, ${time}`);
    heading.title = `${name}, ${time}`;
    heading.appendChild(drawCircuit(tracks[track]));
    return heading;
  });
  addHeading(head, "Points");
  const body = table.createTBody();

  const buttons = document.createElement("div");
  buttons.className = "menu-buttons";
  const leaveTo = (action: () => void) => () => {
    dialog.close();
    action();
  };
  const race = addButton("", () => {
    // After the last race, the same button begins a new championship.
    if (championship.nextRound()) leaveTo(actions.startRace)();
    else startOver();
  });
  race.className = "main";
  const again = addButton(START_OVER, () => {
    // One click too many must not throw away a whole championship.
    if (again.textContent === REALLY) startOver();
    else again.textContent = REALLY;
  });
  const menu = addButton("Menu", leaveTo(actions.openMenu));
  buttons.append(race, again, menu);
  plate.append(title, table, next, buttons);
  // Esc closes the dialog by itself, and then the menu follows.
  dialog.addEventListener("cancel", actions.openMenu);

  function startOver(): void {
    actions.startOver();
    show();
  }

  function show(): void {
    const done = championship.racesDone();
    const rows = championship.table();
    const place = rows.findIndex(({ name }) => name === player);
    const round = championship.nextRound();

    title.textContent = titleFor(done, place, !round);
    columns.forEach((column, i) => {
      column.className = i < done ? "done" : i === done ? "next" : "";
    });
    body.replaceChildren(
      ...rows.map(({ name, points, total }, i) => {
        const row = document.createElement("tr");
        row.classList.toggle("player", name === player);
        const look = looks.find((one) => one.name === name);
        const [strip, text] = look ? nameTag(look) : [name, name];
        for (const content of [String(i + 1), strip, text]) {
          row.insertCell().append(content);
        }
        // Races that are still to come stay empty.
        for (const i of rounds.keys()) {
          row.insertCell().append(points[i] === undefined ? "" : `${points[i]}`);
        }
        row.insertCell().append(String(total));
        return row;
      }),
    );

    const choice = championship.choice();
    next.hidden = !round;
    if (round && choice) {
      const { name } = tracks[round.track].data;
      const laps = choice.laps === 1 ? "1 lap" : `${choice.laps} laps`;
      const qualifying = choice.qualifying ? ", with qualifying" : "";
      next.textContent = `Next: ${name} in the ${round.time}. ${laps}, ${choice.level} rivals${qualifying}.`;
    }
    race.textContent = round ? `Start race ${done + 1}` : "New championship";
    again.textContent = START_OVER;
    again.hidden = done === 0 || !round;
    race.focus();
  }

  return {
    isOpen: () => dialog.open,
    open() {
      if (!dialog.open) dialog.showModal();
      show();
    },
  };
}

function titleFor(done: number, place: number, isOver: boolean): string {
  if (done === 0) return "Championship";
  if (isOver) {
    return place === 0 ? "You are the champion" : `You finished ${placeName(place)}`;
  }
  const races = done === 1 ? "1 race" : `${done} races`;
  return `You are ${placeName(place)} after ${races}`;
}

function addHeading(row: HTMLTableRowElement, text: string) {
  const heading = document.createElement("th");
  heading.scope = "col";
  heading.textContent = text;
  row.appendChild(heading);
  return heading;
}
