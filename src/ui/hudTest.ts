// A test page for the race display. Open /hud-test.html while `npm run dev` is
// running. It is not part of the game.
import carParams from "../data/cars/car01.json";
import { createHud, type HudValues } from "./hud";
import { addSlider } from "./slider";

const hud = createHud(document.body, carParams.shiftUpRpm);
const values: Omit<HudValues, "isInSlipstream"> = {
  speedKmh: 214,
  gear: 4,
  rpm: 8600,
  throttle: 1,
  brake: 0,
};

const RANGES: [keyof typeof values, string, number, number, number][] = [
  ["speedKmh", "speed (km/h)", 0, 300, 1],
  ["gear", "gear (-1 is R)", -1, 6, 1],
  ["rpm", "rpm", 2000, 10_500, 50],
  ["throttle", "throttle", 0, 1, 0.01],
  ["brake", "brake", 0, 1, 0.01],
];
for (const [name, label, min, max, step] of RANGES) {
  const show = addSlider(document.body, { label, min, max, step }, (value) => {
    values[name] = value;
  });
  show(values[name]);
}

let slipstream = 0;
addSlider(
  document.body,
  { label: "slipstream", min: 0, max: 1, step: 1 },
  (value) => (slipstream = value),
)(slipstream);

function draw(): void {
  hud.update({ ...values, isInSlipstream: slipstream === 1 });
  requestAnimationFrame(draw);
}
draw();
