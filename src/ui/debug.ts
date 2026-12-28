import type { CarParams, CarState } from "../sim/car";
import type { DriverInput } from "../sim/driverInput";
import { REVERSE } from "../sim/engine";
import { GRAVITY, type CarForces } from "../sim/forces";
import { locate } from "../sim/track/locate";
import type { Track } from "../sim/track/track";
import { surfacesUnder } from "../sim/world";
import { createRateMeter, createSlowestMeter } from "./rate";
import { addTuning } from "./tuning";
import { addTyreGraph } from "./tyreGraph";
import { toDegrees, toKmh } from "./units";

// Text that changes 60 times a second is unreadable, so refresh less often.
const REFRESH_INTERVAL = 0.1; // seconds
const AVERAGE_OVER = 1; // seconds
const SLOWEST_OF = 5; // seconds, long enough to notice the number
const BAR_LENGTH = 12; // characters, for an axle that carries the whole car

export interface DebugPanel {
  isVisible: () => boolean;
  /** Call once per physics step. */
  countStep: () => void;
  /** Call once per drawn frame. */
  update: (
    state: CarState,
    input: DriverInput,
    forces: CarForces,
    track?: Track,
  ) => void;
}

/**
 * Adds the debug panel to the page, with the tuning sliders on the other side.
 * The sliders change params. The backtick key shows and hides both. isOpen says
 * whether they start visible.
 */
export function createDebugPanel(
  container: HTMLElement,
  params: CarParams,
  isOpen: boolean,
): DebugPanel {
  const overlay = document.createElement("div");
  overlay.hidden = !isOpen;
  container.appendChild(overlay);

  const panel = document.createElement("div");
  panel.className = "debug-panel";
  overlay.appendChild(panel);

  const text = document.createElement("pre");
  panel.appendChild(text);
  const redrawGraph = addTyreGraph(panel, params);

  const tuning = document.createElement("div");
  tuning.className = "debug-panel tuning-panel";
  overlay.appendChild(tuning);
  addTuning(tuning, params, redrawGraph);

  window.addEventListener("keydown", (event) => {
    // Some Mac keyboards report a different code for this key, so also accept
    // whichever key types a backtick.
    const isBacktick = event.code === "Backquote" || event.key === "`";
    if (isBacktick && !event.repeat) overlay.hidden = !overlay.hidden;
  });

  const frames = createRateMeter(AVERAGE_OVER);
  const steps = createRateMeter(AVERAGE_OVER);
  const slowest = createSlowestMeter(SLOWEST_OF);
  let lastRefresh = -Infinity; // so the first frame fills the panel

  function update(
    state: CarState,
    input: DriverInput,
    forces: CarForces,
    track?: Track,
  ): void {
    frames.tick();
    const now = performance.now() / 1000;
    const slowestFrame = slowest.tick(now) * 1000;

    if (now - lastRefresh < REFRESH_INTERVAL) return;
    lastRefresh = now;

    const speed = Math.hypot(state.vx, state.vz);
    const weight = params.mass * GRAVITY;
    const sidewaysG = forces.left / weight;
    const { front, rear } = forces;

    // These are the raw physics values, not the blended ones used for drawing.
    text.textContent = [
      `FPS       ${format(frames.measure(now), 0)} (slowest ${format(slowestFrame, 0)} ms)`,
      `physics   ${format(steps.measure(now), 0)} steps/s`,
      `speed     ${format(toKmh(speed), 0)} km/h`,
      `gear      ${state.gear === REVERSE ? "R" : state.gear}${state.shiftTimer > 0 ? " (shifting)" : ""}`,
      `rpm       ${format(forces.rpm, 0)}`,
      `heading   ${format(toDegrees(state.heading), 0)}°`,
      `position  x ${format(state.x, 1)}  z ${format(state.z, 1)} m`,
      `throttle  ${format(input.throttle, 2)}`,
      `brake     ${format(input.brake, 2)}`,
      `steer     ${format(input.steer, 2)}`,
      `wheels    ${format(toDegrees(state.wheelAngle), 1)}°`,
      `slip      front ${format(toDegrees(front.slip), 1)}°`,
      `          rear  ${format(toDegrees(rear.slip), 1)}°`,
      `load      front ${format(front.load, 0)} N ${bar(front.load / weight)}`,
      `          rear  ${format(rear.load, 0)} N ${bar(rear.load / weight)}`,
      `yaw rate  ${format(toDegrees(state.yawRate), 0)}°/s`,
      `sideways  ${format(sidewaysG, 2)} g`,
      `engine    ${format(forces.engine, 0)} N`,
      `air drag  ${format(-forces.drag, 0)} N`,
      `total     ${format(forces.forward, 0)} N forward`,
      ...(track ? describePlace(track, state, params) : []),
    ].join("\n");
  }

  return { isVisible: () => !overlay.hidden, countStep: steps.tick, update };
}

/** The rows that say where on the track the car is. */
function describePlace(
  track: Track,
  car: CarState,
  params: CarParams,
): string[] {
  const place = locate(track, car);
  const { front, rear } = surfacesUnder(car, params, track);
  return [
    `lap       ${format(place.distance, 0)} of ${format(track.length, 0)} m`,
    `offset    ${format(place.offset, 1)} m`,
    `ground    front ${front}, rear ${rear}`,
  ];
}

/** Draws a share from 0 to 1 as a bar of text. */
function bar(share: number): string {
  // These characters are 1/8 to 8/8 of a block wide, so the bar moves smoothly.
  const eighths = Math.round(share * BAR_LENGTH * 8);
  const partial = " ▏▎▍▌▋▊▉"[eighths % 8].trim();
  return "█".repeat(Math.floor(eighths / 8)) + partial;
}

function format(value: number, decimals: number): string {
  const text = value.toFixed(decimals);
  // A tiny negative number rounds to "-0", which looks like a mistake.
  return Number(text) === 0 ? (0).toFixed(decimals) : text;
}
