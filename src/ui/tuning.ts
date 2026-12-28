import type { CarParams } from "../sim/car";

/** The settings that have a slider. They are all plain numbers. */
type TunableSetting =
  | "frontGrip"
  | "rearGrip"
  | "frontPedalGrip"
  | "rearPedalGrip"
  | "frontBrakeShare"
  | "centreOfMassHeight"
  | "steerFadeSpeed"
  | "yawInertia";

interface Slider {
  setting: TunableSetting;
  label: string;
  min: number;
  max: number;
  step: number;
}

export const SLIDERS: Slider[] = [
  { setting: "frontGrip", label: "front grip", min: 0.8, max: 2.5, step: 0.05 },
  { setting: "rearGrip", label: "rear grip", min: 0.8, max: 2.5, step: 0.05 },
  { setting: "frontPedalGrip", label: "front pedal limit", min: 0, max: 1, step: 0.05 },
  { setting: "rearPedalGrip", label: "rear pedal limit", min: 0, max: 1, step: 0.05 },
  { setting: "frontBrakeShare", label: "front brake share", min: 0, max: 1, step: 0.01 },
  { setting: "centreOfMassHeight", label: "mass height (m)", min: 0, max: 1, step: 0.05 },
  { setting: "steerFadeSpeed", label: "steer fade (m/s)", min: 5, max: 100, step: 5 },
  { setting: "yawInertia", label: "yaw inertia (kg·m²)", min: 300, max: 3000, step: 100 },
];

/**
 * Adds sliders that change params directly, so the next physics step already
 * uses the new value. onChange runs after every change.
 */
export function addTuning(
  container: HTMLElement,
  params: CarParams,
  onChange: () => void,
): void {
  for (const { setting, label, min, max, step } of SLIDERS) {
    const row = document.createElement("label");
    const name = document.createElement("span");
    const value = document.createElement("output");
    const slider = document.createElement("input");

    name.textContent = label;
    slider.type = "range";
    // The limits go first: the browser forces the value to fit inside them.
    slider.min = String(min);
    slider.max = String(max);
    slider.step = String(step);
    slider.value = String(params[setting]);
    value.textContent = slider.value;

    slider.addEventListener("input", () => {
      params[setting] = Number(slider.value);
      value.textContent = slider.value;
      onChange();
    });

    row.append(name, value, slider);
    container.appendChild(row);
  }

  container.appendChild(createCopyButton(params));
}

/** Copies every setting in the same shape as the car's JSON file. */
function createCopyButton(params: CarParams): HTMLButtonElement {
  const label = "Copy settings as JSON";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;

  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(params, null, 2));
      button.textContent = "Copied. Paste into car01.json";
    } catch (error) {
      // The browser may refuse, for example if the page is not in front.
      console.error("Could not copy the settings:", error);
      button.textContent = "Could not copy";
    }
    setTimeout(() => (button.textContent = label), 2000);
  });

  return button;
}
