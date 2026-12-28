import type { Standing } from "../sim/race/race";
import { formatGap, formatTime } from "./digits";
import { placeName } from "./places";
import { nameTag, type Look } from "./raceBoard";
import { addButton, createDialog } from "./startMenu";

/**
 * What comes next depends on it. A race of the championship leads to the points
 * and cannot be driven again.
 */
export type ResultKind = "race" | "championship" | "qualifying";

const NEXT: Record<ResultKind, string> = {
  race: "Race again",
  championship: "Championship points",
  qualifying: "Start race",
};

export interface Results {
  isOpen: () => boolean;
  /** Opens the results, or updates them while the others still drive. */
  show: (standings: Standing[], kind: ResultKind) => void;
  close: () => void;
}

/** Adds the list that appears when the player reaches the finish. */
export function createResults(
  container: HTMLElement,
  looks: Look[],
  player: number,
  actions: { next: (kind: ResultKind) => void; openMenu: () => void },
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
  let shownKind: ResultKind = "race";
  const next = addButton("", () => {
    close();
    actions.next(shownKind);
  });
  next.className = "main";
  const menu = addButton("Menu", () => {
    close();
    actions.openMenu();
  });
  buttons.append(next, menu);
  plate.append(title, list, buttons);

  // Esc closes the dialog by itself, and then the menu follows.
  dialog.addEventListener("cancel", actions.openMenu);

  let shown = "";

  function show(standings: Standing[], kind: ResultKind): void {
    const state = standings.map(({ index, finish }) => `${index} ${finish}`).join();
    if (dialog.open && state === shown) return;
    shown = state;

    const place = standings.findIndex(({ index }) => index === player);
    title.textContent = titleFor(place, kind);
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
    shownKind = kind;
    next.textContent = NEXT[kind];
    dialog.showModal();
    next.focus();
  }

  return { isOpen: () => dialog.open, show, close };
}

function titleFor(place: number, kind: ResultKind): string {
  if (kind === "qualifying") return `You start ${placeName(place)}`;
  return place === 0 ? "You won" : `You finished ${placeName(place)}`;
}
