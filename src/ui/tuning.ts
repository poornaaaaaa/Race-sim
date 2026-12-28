import type { CarParams } from "../sim/car";
import { addCopyButton, addSlider, type SliderRange } from "./slider";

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

export const SLIDERS: (SliderRange & { setting: TunableSetting })[] = [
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
  for (const { setting, ...range } of SLIDERS) {
    const show = addSlider(container, range, (value) => {
      params[setting] = value;
      onChange();
    });
    show(params[setting]);
  }

  addCopyButton(container, "Copy settings as JSON", "car01.json", params);
}
