import type { Standing } from "../sim/race/race";
import { formatGap, formatTime } from "./digits";
import { placeName } from "./places";
import { nameTag, type Look } from "./raceBoard";
import { addButton, createDialog } from "./startMenu";

export interface Results {
  isOpen: () => boolean;
  /**
   * Opens the results, or updates them while the others still drive. A race of the
   * championship leads to the points and cannot be driven again.
   */
  show: (standings: Standing[], isChampionship: boolean) => void;
  close: () => void;
}

/** Adds the list that appears when the player reaches the finish. */
export function createResults(
  container: HTMLElement,
  looks: Look[],
  player: number,
  actions: { raceAgain: () => void; showPoints: () => void; openMenu: () => void },
): Results {
  const { dialog, plate } = createDialog(container, "results");
  const title = document.createElement("h1");
  const list = document.createElement("ol");
  const rows = looks.map((look, i) => {
    const row = document.createElement("li");
    row.classList.toggle("player", i === player);
    const place = document.createElement("b");
    const time = document.createElement("time");
    row.append(place, ...nameTag(look), time);
    list.appendChild(row);
    return { row, place, time };
  });

  const buttons = document.createElement("div");
  buttons.className = "menu-buttons";
  const close = () => dialog.close();
  const again = addButton("Race again", () => {
    close();
    actions.raceAgain();
  });
  again.className = "main";
  const points = addButton("Championship points", () => {
    close();
    actions.showPoints();
  });
  points.className = "main";
  const menu = addButton("Menu", () => {
    close();
    actions.openMenu();
  });
  buttons.append(again, points, menu);
  plate.append(title, list, buttons);

  // Esc closes the dialog by itself, and then the menu follows.
  dialog.addEventListener("cancel", actions.openMenu);

  let shown = "";

  function show(standings: Standing[], isChampionship: boolean): void {
    const state = standings.map(({ index, finish }) => `${index} ${finish}`).join();
    if (dialog.open && state === shown) return;
    shown = state;

    const place = standings.findIndex(({ index }) => index === player);
    title.textContent =
      place === 0 ? "You won" : `You finished ${placeName(place)}`;
    standings.forEach(({ index, finish, gap }, i) => {
      const row = rows[index];
      row.place.textContent = String(i + 1);
      row.time.textContent =
        finish === undefined
          ? "still driving"
          : i === 0 || gap === undefined
            ? formatTime(finish, 3)
            : formatGap(gap).replace(/^\+0/, "+");
    });
    list.append(...standings.map(({ index }) => rows[index].row));
    if (dialog.open) return;
    again.hidden = isChampionship;
    points.hidden = !isChampionship;
    dialog.showModal();
    (isChampionship ? points : again).focus();
  }

  return { isOpen: () => dialog.open, show, close };
}
