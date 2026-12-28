import type { Track } from "../sim/track/track";
import { fitMap } from "./miniMap";

const SVG = "http://www.w3.org/2000/svg";

/** The lap as a strip of light, drawn like the mini-map. */
export function drawCircuit(track: Track): SVGElement {
  const { size, place } = fitMap(track.samples);
  const picture = document.createElementNS(SVG, "svg");
  picture.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
  picture.setAttribute("aria-hidden", "true");
  const points = track.samples.map((sample) => {
    const { x, y } = place(sample);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  for (const className of ["glow", "strip"]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("class", className);
    path.setAttribute("d", `M${points.join("L")}Z`);
    picture.appendChild(path);
  }
  return picture;
}
