import type { RaceChoice } from "../game";
import type { Track } from "../sim/track/track";
import { fitMap } from "./miniMap";
import "./menu.css";

export interface StartMenu {
  isOpen: () => boolean;
  open: (canContinue: boolean) => void;
}

export interface MenuActions {
  startRace: (choice: RaceChoice) => void;
  driveAlone: () => void;
  continue: () => void;
}

/** Adds the menu. The game waits while it is open. */
export function createStartMenu(
  container: HTMLElement,
  track: Track,
  options: { lapChoices: number[]; laps: number; levels: string[]; level: string },
  actions: MenuActions,
): StartMenu {
  // A dialog keeps the Tab key inside it and gives the focus back afterwards.
  const { dialog, plate } = createDialog(container, "start-menu");

  plate.appendChild(drawCircuit(track));
  const title = document.createElement("h1");
  title.textContent = track.data.name;
  const length = document.createElement("p");
  length.textContent = `${(track.length / 1000).toFixed(1)} km`;

  const form = document.createElement("form");
  form.method = "dialog"; // sending it only closes the dialog
  const laps = options.lapChoices.map(String);
  form.append(
    addChoice("Laps", "laps", laps, String(options.laps)),
    addChoice("Rivals", "level", options.levels, options.level),
  );

  const buttons = document.createElement("div");
  buttons.className = "menu-buttons";
  const goOn = addButton("Continue", actions.continue);
  const race = addButton("Start race", () => {
    const chosen = new FormData(form);
    actions.startRace({
      laps: Number(chosen.get("laps")),
      level: String(chosen.get("level")),
    });
  });
  race.className = "main";
  const alone = addButton("Drive alone", actions.driveAlone);
  buttons.append(goOn, race, alone);
  form.appendChild(buttons);

  const help = document.createElement("p");
  help.className = "menu-help";
  help.textContent =
    "Drive with W A S D or the arrow keys. R restarts, and Esc opens this menu.";
  plate.append(title, length, form, help);

  // Esc closes a dialog by itself. That means "continue", if there is a game.
  dialog.addEventListener("cancel", (event) => {
    if (goOn.hidden) event.preventDefault();
    else actions.continue();
  });

  return {
    isOpen: () => dialog.open,
    open(canContinue) {
      goOn.hidden = !canContinue;
      if (!dialog.open) dialog.showModal();
      (canContinue ? goOn : race).focus();
    },
  };
}

/** A dialog on the dark plate. Its keys do not reach the game. */
export function createDialog(container: HTMLElement, className: string) {
  const dialog = document.createElement("dialog");
  dialog.className = `menu ${className}`;
  const plate = document.createElement("div");
  plate.className = "menu-plate";
  dialog.appendChild(plate);
  container.appendChild(dialog);
  // The arrow keys choose an option here, and must not steer the car.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  return { dialog, plate };
}

export function addButton(text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.textContent = text;
  button.addEventListener("click", onClick);
  return button;
}

/** A row of options, of which exactly one is chosen. */
function addChoice(
  label: string,
  name: string,
  values: string[],
  chosen: string,
): HTMLElement {
  const group = document.createElement("fieldset");
  const legend = document.createElement("legend");
  legend.textContent = label;
  group.appendChild(legend);
  for (const value of values) {
    const option = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = name;
    input.value = value;
    input.checked = value === chosen;
    const text = document.createElement("span");
    text.textContent = value;
    option.append(input, text);
    group.appendChild(option);
  }
  return group;
}

const SVG = "http://www.w3.org/2000/svg";

/** The lap as a strip of light, drawn like the mini-map. */
function drawCircuit(track: Track): SVGElement {
  const { size, place } = fitMap(track.samples);
  const picture = document.createElementNS(SVG, "svg");
  picture.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
  picture.setAttribute("aria-hidden", "true");
  const points = track.samples.map((sample) => {
    const { x, y } = place(sample);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  for (const className of ["glow", "strip"]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("class", className);
    path.setAttribute("d", `M${points.join("L")}Z`);
    picture.appendChild(path);
  }
  return picture;
}
