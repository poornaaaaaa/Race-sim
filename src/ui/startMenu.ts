import type { RaceChoice } from "../game";
import type { Track } from "../sim/track/track";
import { drawCircuit } from "./circuit";
import "./menu.css";

export interface StartMenu {
  isOpen: () => boolean;
  open: (canContinue: boolean) => void;
}

export interface MenuActions {
  startRace: (trackId: string, choice: RaceChoice) => void;
  driveAlone: (trackId: string, choice: RaceChoice) => void;
  openChampionship: (choice: RaceChoice) => void;
  continue: () => void;
}

const QUALIFYING = "qualifying";
const KEY_HELP =
  "Drive with W A S D or the arrow keys. R restarts, and Esc opens this menu.";

function padHelp(): string {
  // Browsers do not count a gamepad as "the user did something".
  const needsKey = !navigator.userActivation?.hasBeenActive;
  return (
    "Steer with the left stick, and use the triggers as pedals. Y changes the " +
    "camera, Select restarts, and Start opens this menu." +
    (needsKey ? " For sound, press any key once." : "")
  );
}

/** Adds the menu. The game waits while it is open. */
export function createStartMenu(
  container: HTMLElement,
  tracks: Record<string, Track>,
  trackId: string, // the one that is open now
  options: RaceChoice & { lapChoices: number[]; levels: string[] },
  hasGamepad: () => boolean,
  actions: MenuActions,
): StartMenu {
  // A dialog keeps the Tab key inside it and gives the focus back afterwards.
  const { dialog, plate } = createDialog(container, "start-menu");

  const title = document.createElement("h1");
  const length = document.createElement("p");
  function describe(track: Track): void {
    title.textContent = track.data.name;
    length.textContent = `${(track.length / 1000).toFixed(1)} km`;
  }
  describe(tracks[trackId]);

  const form = document.createElement("form");
  form.method = "dialog"; // sending it only closes the dialog
  // It stands above the name, but it still belongs to the form.
  form.id = "race-choice";
  const circuits = addTrackChoice(tracks, trackId, form.id, (id) => describe(tracks[id]));
  const laps = options.lapChoices.map(String);
  form.append(
    addChoice("Laps", "laps", laps, String(options.laps)),
    addChoice("Rivals", "level", options.levels, options.level),
    addChoice(
      "Grid",
      "grid",
      [QUALIFYING, "start last"],
      options.qualifying ? QUALIFYING : "start last",
    ),
  );

  const buttons = document.createElement("div");
  buttons.className = "menu-buttons";
  const goOn = addButton("Continue", actions.continue);
  const chosen = () => {
    const data = new FormData(form);
    const choice = {
      laps: Number(data.get("laps")),
      level: String(data.get("level")),
      qualifying: data.get("grid") === QUALIFYING,
    };
    return { id: String(data.get("track")), choice };
  };
  const race = addButton("Start race", () => {
    const { id, choice } = chosen();
    actions.startRace(id, choice);
  });
  race.className = "main";
  const alone = addButton("Drive alone", () => {
    const { id, choice } = chosen();
    actions.driveAlone(id, choice);
  });
  const championship = addButton("Championship", () => {
    actions.openChampionship(chosen().choice);
  });
  buttons.append(goOn, race, alone, championship);
  form.appendChild(buttons);

  const help = document.createElement("p");
  help.className = "menu-help";
  const showHelp = () => (help.textContent = hasGamepad() ? padHelp() : KEY_HELP);
  // A browser only shows a gamepad once one of its buttons was pressed.
  window.addEventListener("gamepadconnected", showHelp);
  window.addEventListener("gamepaddisconnected", showHelp);
  plate.append(circuits, title, length, form, help);

  // Esc closes a dialog by itself. That means "continue", if there is a game.
  dialog.addEventListener("cancel", (event) => {
    if (goOn.hidden) event.preventDefault();
    else actions.continue();
  });

  return {
    isOpen: () => dialog.open,
    open(canContinue) {
      goOn.hidden = !canContinue;
      showHelp();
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

/** A drawing of every track, of which exactly one is chosen. */
function addTrackChoice(
  tracks: Record<string, Track>,
  chosen: string,
  formId: string,
  onChoose: (id: string) => void,
): HTMLElement {
  const group = document.createElement("fieldset");
  group.className = "circuits";
  group.setAttribute("aria-label", "Track");
  for (const [id, track] of Object.entries(tracks)) {
    const option = document.createElement("label");
    option.title = track.data.name;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "track";
    input.value = id;
    input.checked = id === chosen;
    input.setAttribute("form", formId);
    input.setAttribute("aria-label", track.data.name);
    input.addEventListener("change", () => onChoose(id));
    const picture = document.createElement("span");
    picture.appendChild(drawCircuit(track));
    option.append(input, picture);
    group.appendChild(option);
  }
  return group;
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
