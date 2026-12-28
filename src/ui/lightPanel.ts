import type { Daylight } from "../render/daylight";
import { addCopyButton, addSlider, type SliderRange } from "./slider";

/** What src/data/light.json holds. */
export interface LightFile {
  chosen: string; // the time of day that the game uses
  times: Record<string, Daylight>;
}

// At night, "sun" means the floodlights.
type LightSetting = Exclude<keyof Daylight, "isNight">; // that is not a number

const SLIDERS: (SliderRange & { setting: LightSetting })[] = [
  { setting: "sunHeight", label: "sun height (°)", min: 0, max: 90, step: 1 },
  { setting: "sunCompass", label: "sun compass (°)", min: 0, max: 360, step: 5 },
  { setting: "sunStrength", label: "sun strength", min: 0, max: 10, step: 0.1 },
  { setting: "sunWarmth", label: "sun warmth", min: 0, max: 1, step: 0.05 },
  { setting: "skyStrength", label: "sky strength", min: 0, max: 1, step: 0.05 },
  { setting: "haze", label: "haze", min: 1, max: 20, step: 0.5 },
  { setting: "exposure", label: "exposure", min: 0.1, max: 1.5, step: 0.05 },
];

/**
 * Adds the light panel, which starts hidden. The L key shows and hides it. Its
 * buttons choose a time of day, and its sliders change the one that is chosen.
 */
export function createLightPanel(
  container: HTMLElement,
  light: LightFile,
  onChange: (daylight: Daylight) => void,
): void {
  const panel = document.createElement("div");
  panel.className = "debug-panel light-panel";
  panel.hidden = true;
  container.appendChild(panel);

  window.addEventListener("keydown", (event) => {
    const isShortcut = event.metaKey || event.ctrlKey || event.altKey;
    if (event.code === "KeyL" && !event.repeat && !isShortcut) {
      panel.hidden = !panel.hidden;
    }
  });

  const buttons = Object.keys(light.times).map((time) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = time;
    button.addEventListener("click", () => choose(time));
    panel.appendChild(button);
    return button;
  });

  const showValues = SLIDERS.map(({ setting, ...range }) => {
    const show = addSlider(panel, range, (value) => {
      const daylight = light.times[light.chosen];
      daylight[setting] = value;
      onChange(daylight);
    });
    return (daylight: Daylight) => show(daylight[setting]);
  });

  addCopyButton(panel, "Copy light as JSON", "light.json", light);

  function choose(time: string): void {
    light.chosen = time;
    const daylight = light.times[time];
    for (const button of buttons) {
      const isChosen = button.textContent === time;
      button.setAttribute("aria-pressed", String(isChosen));
    }
    for (const show of showValues) show(daylight);
    onChange(daylight);
  }

  choose(light.chosen);
}
