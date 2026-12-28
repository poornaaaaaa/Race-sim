import { LIGHTS } from "../sim/race/race";
import "./startLights.css";

export interface StartLights {
  /** lit is how many are on. undefined hides them. */
  show: (lit: number | undefined) => void;
}

/** Adds the five red lights above the grid. */
export function createStartLights(container: HTMLElement): StartLights {
  const gantry = document.createElement("div");
  gantry.className = "start-lights";
  gantry.setAttribute("role", "img");
  gantry.setAttribute("aria-label", "Start lights");
  gantry.hidden = true;
  container.appendChild(gantry);
  const lamps = Array.from({ length: LIGHTS }, () => {
    const lamp = document.createElement("i");
    gantry.appendChild(lamp);
    return lamp;
  });

  return {
    show(lit) {
      gantry.hidden = lit === undefined;
      lamps.forEach((lamp, i) => lamp.classList.toggle("on", i < (lit ?? 0)));
    },
  };
}
