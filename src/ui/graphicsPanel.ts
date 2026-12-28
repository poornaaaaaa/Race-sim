import { createPanel } from "./panel";
import { addCopyButton } from "./slider";

/** How much work the graphics card gets, and which effects are shown. */
export interface Graphics {
  pixelRatio: number; // the most pixels drawn for every point of the screen
  shadowPixels: number; // width of the picture that holds the shadows
  glow: boolean;
  smoke: boolean;
  skidMarks: boolean;
  ghost: boolean;
}

/** What src/data/graphics.json holds. */
export interface GraphicsFile {
  chosen: string;
  levels: Record<string, Graphics>;
}

const EFFECTS = [
  { effect: "glow", label: "glow" },
  { effect: "smoke", label: "tyre smoke" },
  { effect: "skidMarks", label: "skid marks" },
  { effect: "ghost", label: "ghost car" },
] as const;

/**
 * Adds the graphics panel, which starts hidden. The G key shows and hides it. Its
 * buttons choose a level, and its boxes switch single effects on and off.
 */
export function createGraphicsPanel(
  container: HTMLElement,
  file: GraphicsFile,
  onChange: (graphics: Graphics) => void,
): void {
  const panel = createPanel(container, "graphics-panel", "KeyG");

  const buttons = Object.keys(file.levels).map((level) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = level;
    button.addEventListener("click", () => choose(level));
    panel.appendChild(button);
    return button;
  });

  const boxes = EFFECTS.map(({ effect, label }) => {
    const row = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.addEventListener("change", () => {
      const graphics = file.levels[file.chosen];
      graphics[effect] = checkbox.checked;
      onChange(graphics);
    });
    row.append(label, checkbox);
    panel.appendChild(row);
    return { effect, checkbox };
  });

  addCopyButton(panel, "Copy graphics as JSON", "graphics.json", file);

  function choose(level: string): void {
    file.chosen = level;
    const graphics = file.levels[level];
    for (const button of buttons) {
      const isChosen = button.textContent === level;
      button.setAttribute("aria-pressed", String(isChosen));
    }
    for (const { effect, checkbox } of boxes) checkbox.checked = graphics[effect];
    onChange(graphics);
  }

  choose(file.chosen);
}
