import type { CarParams, CarState } from "../sim/car";
import type { DriverInput } from "../sim/driverInput";
import { GRAVITY, type CarForces } from "../sim/forces";
import { createRateMeter } from "./rate";
import { addTyreGraph } from "./tyreGraph";
import { toDegrees, toKmh } from "./units";

// Text that changes 60 times a second is unreadable, so refresh less often.
const REFRESH_INTERVAL = 0.1; // seconds
const AVERAGE_OVER = 1; // seconds

export interface DebugPanel {
  /** Call once per physics step. */
  countStep: () => void;
  /** Call once per drawn frame. */
  update: (
    state: CarState,
    input: DriverInput,
    forces: CarForces,
  ) => void;
}

/** Adds the debug panel to the page. The backtick key shows and hides it. */
export function createDebugPanel(
  container: HTMLElement,
  params: CarParams,
): DebugPanel {
  const panel = document.createElement("div");
  panel.className = "debug-panel";
  container.appendChild(panel);

  const text = document.createElement("pre");
  panel.appendChild(text);
  addTyreGraph(panel, params);

  window.addEventListener("keydown", (event) => {
    // Some Mac keyboards report a different code for this key, so also accept
    // whichever key types a backtick.
    const isBacktick = event.code === "Backquote" || event.key === "`";
    if (isBacktick && !event.repeat) panel.hidden = !panel.hidden;
  });

  const frames = createRateMeter(AVERAGE_OVER);
  const steps = createRateMeter(AVERAGE_OVER);
  let lastRefresh = -Infinity; // so the first frame fills the panel

  function update(
    state: CarState,
    input: DriverInput,
    forces: CarForces,
  ): void {
    frames.tick();

    const now = performance.now() / 1000;
    if (now - lastRefresh < REFRESH_INTERVAL) return;
    lastRefresh = now;

    const speed = Math.hypot(state.vx, state.vz);
    const sidewaysG = forces.left / params.mass / GRAVITY;

    // These are the raw physics values, not the blended ones used for drawing.
    text.textContent = [
      `FPS       ${format(frames.measure(now), 0)}`,
      `physics   ${format(steps.measure(now), 0)} steps/s`,
      `speed     ${format(toKmh(speed), 0)} km/h`,
      `heading   ${format(toDegrees(state.heading), 0)}°`,
      `position  x ${format(state.x, 1)}  z ${format(state.z, 1)} m`,
      `throttle  ${format(input.throttle, 2)}`,
      `brake     ${format(input.brake, 2)}`,
      `steer     ${format(input.steer, 2)}`,
      `wheels    ${format(toDegrees(state.wheelAngle), 1)}°`,
      `slip      front ${format(toDegrees(forces.front.slip), 1)}°`,
      `          rear  ${format(toDegrees(forces.rear.slip), 1)}°`,
      `yaw rate  ${format(toDegrees(state.yawRate), 0)}°/s`,
      `sideways  ${format(sidewaysG, 2)} g`,
      `engine    ${format(forces.engine, 0)} N`,
      `air drag  ${format(-forces.drag, 0)} N`,
      `total     ${format(forces.forward, 0)} N forward`,
    ].join("\n");
  }

  return { countStep: steps.tick, update };
}

function format(value: number, decimals: number): string {
  const text = value.toFixed(decimals);
  // A tiny negative number rounds to "-0", which looks like a mistake.
  return Number(text) === 0 ? (0).toFixed(decimals) : text;
}
