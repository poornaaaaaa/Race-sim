import { REVERSE } from "../sim/engine";
import { addNumber } from "./digits";
import "./hud.css";
import { litLights } from "./shiftLights";

/** Everything the display shows, as plain numbers. */
export interface HudValues {
  speedKmh: number;
  gear: number;
  rpm: number;
  throttle: number; // 0 to 1
  brake: number; // 0 to 1
  isInSlipstream: boolean;
}

export interface Hud {
  /** Call once per drawn frame. */
  update: (values: HudValues) => void;
  toggle: () => void;
}

const LIGHTS = 8; // on each side of the gear

// Faster than this the last digit of the speed is only a blur.
const SPEED_INTERVAL = 100; // milliseconds

/** Adds the race display: shift lights, gear, speed and pedals. */
export function createHud(container: HTMLElement, shiftRpm: number): Hud {
  const hud = document.createElement("div");
  hud.className = "hud";
  // A screen reader would read out every change, many times a second.
  hud.setAttribute("aria-hidden", "true");
  container.appendChild(hud);

  const top = addPart(hud, "div", "hud-top");
  const water = addLights(top, "water");
  const showGear = addNumber(top, "hud-gear", 1);
  const city = addLights(top, "city");

  // The pedals are where the driver's feet are: brake left, throttle right.
  const main = addPart(hud, "div", "hud-main");
  const brake = addPart(addPart(main, "div", "hud-pedal"), "i");
  const showSpeed = addNumber(main, "hud-speed", 3);
  const throttle = addPart(addPart(main, "div", "hud-pedal"), "i");
  const unit = addPart(hud, "div", "hud-unit");
  unit.textContent = "km/h";
  addPart(unit, "span").textContent = "slipstream";

  let lastSpeedChange = -Infinity;

  function update(values: HudValues): void {
    const lit = litLights(values.rpm, shiftRpm, LIGHTS);
    for (const side of [water, city]) {
      side.forEach((light, i) => light.classList.toggle("on", i < lit));
    }
    hud.classList.toggle("shift", lit === LIGHTS);
    hud.classList.toggle("sheltered", values.isInSlipstream);

    showGear(values.gear === REVERSE ? "R" : values.gear);
    brake.style.transform = `scaleY(${values.brake})`;
    throttle.style.transform = `scaleY(${values.throttle})`;

    const now = performance.now();
    if (now - lastSpeedChange >= SPEED_INTERVAL) {
      lastSpeedChange = now;
      showSpeed(values.speedKmh);
    }
  }

  return { update, toggle: () => (hud.hidden = !hud.hidden) };
}

/** A row of lights. The first one is the furthest from the gear. */
function addLights(container: HTMLElement, side: string): HTMLElement[] {
  const row = addPart(container, "div", `hud-lights ${side}`);
  return Array.from({ length: LIGHTS }, () => addPart(row, "i"));
}

function addPart(
  container: HTMLElement,
  tag: string,
  className = "",
): HTMLElement {
  const part = document.createElement(tag);
  part.className = className;
  container.appendChild(part);
  return part;
}
