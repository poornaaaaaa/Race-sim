import { fitView, toScreen, type Screen, type Size } from "../editor/view";
import type { Point } from "../sim/track/spline";
import { besideTrack, type Track } from "../sim/track/track";
import "./miniMap.css";

export interface MiniMap {
  /**
   * Moves the car. lapShare is how much of the lap is done, from 0 to 1. The
   * rivals are in the order of their colours, and there are none without a race.
   */
  update: (car: Point, lapShare: number, rivals: Point[]) => void;
  toggle: () => void;
}

const SVG = "http://www.w3.org/2000/svg";
const HEIGHT = 200; // drawing units, not pixels: CSS decides the real size
const MARGIN = 10; // room for the thickness of the lines and the dot
const START_LINE = 28; // metres. Longer than in the game, or it is too small

/**
 * The scale of the map and a function from the world to the map. The editor draws
 * +Z downwards. Turning everything half a turn makes it match the top-down camera.
 */
export function fitMap(points: Point[]): {
  size: Size;
  place: (point: Point) => Screen;
} {
  const turn = ({ x, z }: Point): Point => ({ x: -x, z: -z });
  const turned = points.map(turn);
  // Fit the height first, and then make the map just as wide as it needs to be.
  const tall = { width: Infinity, height: HEIGHT };
  const view = fitView(turned, tall, MARGIN);
  const xs = turned.map(({ x }) => x);
  const width = (Math.max(...xs) - Math.min(...xs)) * view.scale + 2 * MARGIN;
  const size = { width, height: HEIGHT };
  return { size, place: (point) => toScreen(turn(point), view, size) };
}

/** Adds a small map of the track with the car on it. */
export function createMiniMap(
  container: HTMLElement,
  track: Track,
  rivalColours: string[],
): MiniMap {
  const { size, place } = fitMap(track.samples);

  const map = document.createElementNS(SVG, "svg");
  map.setAttribute("class", "mini-map");
  map.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
  map.setAttribute("aria-hidden", "true");
  container.appendChild(map);

  function add(shape: string, className: string): SVGElement {
    const element = document.createElementNS(SVG, shape);
    element.setAttribute("class", className);
    map.appendChild(element);
    return element;
  }
  const toText = ({ x, y }: Screen) => `${x.toFixed(1)} ${y.toFixed(1)}`;

  // The whole lap once: move to the first sample, and then lines to the others.
  const lap = `M${track.samples.map((s) => toText(place(s))).join("L")}Z`;
  add("path", "edge").setAttribute("d", lap);
  add("path", "road").setAttribute("d", lap);
  const driven = add("path", "driven");
  driven.setAttribute("d", lap);
  // Pretend that the path is 1 long, so that the lap share fits directly.
  driven.setAttribute("pathLength", "1");

  const [line] = track.samples;
  const ends = [START_LINE, -START_LINE].map((o) => place(besideTrack(line, o)));
  add("path", "start").setAttribute("d", `M${ends.map(toText).join("L")}`);

  const rivalDots = rivalColours.map((colour) => {
    const rival = add("circle", "rival");
    rival.setAttribute("r", "4");
    rival.setAttribute("fill", colour);
    return rival;
  });
  const dot = add("circle", "car"); // last, so that it lies on top
  dot.setAttribute("r", "5");

  function update(car: Point, lapShare: number, rivals: Point[]): void {
    const move = (element: SVGElement, to: Point) =>
      element.setAttribute("transform", `translate(${toText(place(to))})`);
    move(dot, car);
    rivalDots.forEach((rival, i) => {
      rival.toggleAttribute("hidden", !rivals[i]);
      if (rivals[i]) move(rival, rivals[i]);
    });
    // One dash as long as the driven part, and then a gap for the rest.
    driven.setAttribute("stroke-dasharray", `${lapShare.toFixed(4)} 1`);
  }

  function toggle(): void {
    map.toggleAttribute("hidden");
  }
  return { update, toggle };
}
