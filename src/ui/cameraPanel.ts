import type { CameraSettings } from "../render/chaseCamera";
import { createPanel } from "./panel";
import { addCopyButton, addSlider, type SliderRange } from "./slider";

const SLIDERS: (SliderRange & { setting: keyof CameraSettings })[] = [
  { setting: "distance", label: "distance (m)", min: 4, max: 20, step: 0.5 },
  { setting: "height", label: "height (m)", min: 1, max: 10, step: 0.25 },
  { setting: "turnRate", label: "turn rate (1/s)", min: 1, max: 20, step: 0.5 },
  { setting: "slide", label: "show slides", min: 0, max: 1, step: 0.05 },
  { setting: "pull", label: "pull (m per g)", min: 0, max: 2, step: 0.1 },
  { setting: "widen", label: "widen with speed (°)", min: 0, max: 40, step: 1 },
  { setting: "kerbShake", label: "kerb shake (m)", min: 0, max: 0.3, step: 0.01 },
];

/** Adds the camera panel, which starts hidden. Its sliders change settings. */
export function createCameraPanel(
  container: HTMLElement,
  settings: CameraSettings,
): void {
  const panel = createPanel(container, "camera-panel", "KeyV");
  for (const { setting, ...range } of SLIDERS) {
    const show = addSlider(panel, range, (value) => (settings[setting] = value));
    show(settings[setting]);
  }
  addCopyButton(panel, "Copy camera as JSON", "camera.json", settings);
}
