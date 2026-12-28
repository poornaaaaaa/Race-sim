// The track editor. It only changes the list of control points. The road that it
// draws comes from the same code as the road in the game.
import { closedCurve, type Point } from "../sim/track/spline";
import {
  barrierOffset,
  besideTrack,
  buildTrack,
  type Track,
  type TrackData,
} from "../sim/track/track";
import { TRACKS } from "../tracks";
import {
  fitView,
  pointAt,
  toScreen,
  toWorld,
  zoomAt,
  type Screen,
  type Size,
  type View,
} from "./view";

const REACH = 12; // pixels between the mouse and a point that still count
const MARGIN = 60; // pixels around the track when it is first shown

function find<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`editor.html has no #${id}`);
  return element;
}

const trackSelect = find("track", HTMLSelectElement);
const nameInput = find("name", HTMLInputElement);
const undoButton = find("undo", HTMLButtonElement);
const info = find("info", HTMLPreElement);
const problem = find("problem", HTMLPreElement);
const pictureWidth = find("picture-width", HTMLInputElement);

const canvas = document.createElement("canvas");
document.body.prepend(canvas);
const context = canvas.getContext("2d");
if (!context) throw new Error("This browser cannot draw on a canvas");
const pen = context;

let data: TrackData = structuredClone(Object.values(TRACKS)[0]);
let track: Track = buildTrack(data);
let view: View = { x: 0, z: 0, scale: 1 };
let picture: { image: HTMLImageElement; middle: Point } | undefined;
const history: number[][][] = []; // older lists of points, for undo

const size = (): Size => ({ width: innerWidth, height: innerHeight });
const controls = (): Point[] => data.points.map(([x, z]) => ({ x, z }));

/** Shows other points. If they make no valid track, everything stays as it was. */
function change(points: number[][]): boolean {
  try {
    const next = { ...data, points };
    track = buildTrack(next);
    data = next;
    problem.textContent = "";
  } catch (error) {
    problem.textContent = error instanceof Error ? error.message : String(error);
    return false;
  }
  draw();
  return true;
}

/** Opens a whole track, such as a file. Throws if it is not a valid one. */
function open(next: TrackData): void {
  track = buildTrack(next); // first, because this is what can fail
  data = structuredClone(next);
  history.length = 0;
  nameInput.value = data.name;
  problem.textContent = "";
  view = fitView(track.samples, size(), MARGIN);
  draw();
}

function undo(): void {
  const points = history.pop();
  if (points) change(points);
}

function draw(): void {
  const { width, height } = size();
  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  pen.scale(devicePixelRatio, devicePixelRatio);

  drawPicture();

  const barrier = barrierOffset(data);
  const edge = data.roadWidth / 2;
  drawBand(barrier, "#35523a");
  drawBand(edge, "#5a5f68");

  // Inside a corner tighter than this, the barrier would fold over itself.
  const tooTight = track.samples.filter(
    ({ curvature }) => Math.abs(curvature) > 1 / barrier,
  );
  pen.strokeStyle = "#ff3b3b";
  pen.lineWidth = Math.max(4, 3 * view.scale);
  for (const sample of tooTight) {
    line([besideTrack(sample, barrier), besideTrack(sample, -barrier)]);
  }

  const [start] = track.samples;
  pen.strokeStyle = "#ffffff";
  pen.lineWidth = 3;
  line([besideTrack(start, edge), besideTrack(start, -edge)]);
  // A short line from the start in the driving direction.
  const ahead = 30 / view.scale;
  line([
    start,
    {
      x: start.x + Math.sin(start.heading) * ahead,
      z: start.z + Math.cos(start.heading) * ahead,
    },
  ]);

  pen.fillStyle = "#ffb000";
  for (const point of controls()) {
    const { x, y } = toScreen(point, view, size());
    pen.beginPath();
    pen.arc(x, y, 5, 0, 2 * Math.PI);
    pen.fill();
  }

  const sharpest = Math.max(
    ...track.samples.map(({ curvature }) => Math.abs(curvature)),
  );
  info.textContent = [
    `length    ${track.length.toFixed(0)} m`,
    `points    ${data.points.length}`,
    `tightest  ${(1 / sharpest).toFixed(0)} m radius`,
    tooTight.length > 0
      ? `TOO TIGHT: the red corners need a radius of ${barrier} m`
      : "every corner is wide enough",
  ].join("\n");
  undoButton.disabled = history.length === 0;
}

function drawPicture(): void {
  if (!picture) return;
  const { image, middle } = picture;
  const width = Number(pictureWidth.value) * view.scale;
  const height = (width * image.naturalHeight) / image.naturalWidth;
  const { x, y } = toScreen(middle, view, size());
  pen.globalAlpha = 0.5;
  pen.drawImage(image, x - width / 2, y - height / 2, width, height);
  pen.globalAlpha = 1;
}

/** Fills the ground between this offset on the left and on the right. */
function drawBand(offset: number, colour: string): void {
  pen.fillStyle = colour;
  track.samples.forEach((sample, i) => {
    const next = track.samples[(i + 1) % track.samples.length];
    path([
      besideTrack(sample, offset),
      besideTrack(sample, -offset),
      besideTrack(next, -offset),
      besideTrack(next, offset),
    ]);
    pen.fill();
  });
}

function line(points: Point[]): void {
  path(points);
  pen.stroke();
}

function path(points: Point[]): void {
  pen.beginPath();
  for (const point of points) {
    const { x, y } = toScreen(point, view, size());
    pen.lineTo(x, y);
  }
}

// What the mouse is dragging: a control point, or the ground.
// A point is rarely grabbed exactly in its middle, so grip remembers how far off
// the mouse was. Otherwise the point would jump to it.
type Drag =
  | { point: number; before: number[][]; grip: Point }
  | { ground: Point };
let drag: Drag | undefined;

const mouseOf = (event: MouseEvent): Screen => ({
  x: event.clientX,
  y: event.clientY,
});
const pointUnder = (event: MouseEvent): number =>
  pointAt(mouseOf(event), controls(), view, size(), REACH);
const round = (metres: number): number => Math.round(metres * 10) / 10;

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId); // keeps working outside the page
  const point = pointUnder(event);
  const mouse = toWorld(mouseOf(event), view, size());
  if (point < 0) {
    drag = { ground: mouse };
    return;
  }
  const [x, z] = data.points[point];
  const grip = { x: x - mouse.x, z: z - mouse.z };
  drag = { point, before: data.points, grip };
});

canvas.addEventListener("pointermove", (event) => {
  if (!drag) {
    canvas.style.cursor = pointUnder(event) >= 0 ? "grab" : "default";
    return;
  }
  const mouse = toWorld(mouseOf(event), view, size());
  if ("ground" in drag) {
    // Move the view so that the same place stays under the mouse.
    view = {
      ...view,
      x: view.x + drag.ground.x - mouse.x,
      z: view.z + drag.ground.z - mouse.z,
    };
    draw();
    return;
  }
  const { point, grip } = drag;
  const moved = [round(mouse.x + grip.x), round(mouse.z + grip.z)];
  change(data.points.map((old, i) => (i === point ? moved : old)));
});

function endDrag(): void {
  // One undo step for a whole drag, and none for a click without moving.
  if (drag && "point" in drag && drag.before !== data.points) {
    history.push(drag.before);
    undoButton.disabled = false;
  }
  drag = undefined;
}
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

canvas.addEventListener("dblclick", (event) => {
  if (pointUnder(event) >= 0) return;
  const { x, z } = toWorld(mouseOf(event), view, size());
  const after = nearestPiece({ x, z });
  const before = data.points;
  const points = [
    ...before.slice(0, after + 1),
    [round(x), round(z)],
    ...before.slice(after + 1),
  ];
  if (change(points)) {
    history.push(before);
    undoButton.disabled = false;
  }
});

canvas.addEventListener("contextmenu", (event) => {
  event.preventDefault(); // no browser menu
  const point = pointUnder(event);
  if (point < 0) return;
  const before = data.points;
  if (change(before.filter((_, i) => i !== point))) {
    history.push(before);
    undoButton.disabled = false;
  }
});

canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault(); // the page itself must not scroll or zoom
    const factor = Math.exp(-event.deltaY * 0.002);
    view = zoomAt(mouseOf(event), factor, view, size());
    draw();
  },
  { passive: false },
);

/** The number of the control point just before the place on the curve. */
function nearestPiece({ x, z }: Point): number {
  const steps = 20;
  const curve = closedCurve(controls(), steps);
  const gaps = curve.map((point) => Math.hypot(point.x - x, point.z - z));
  return Math.floor(gaps.indexOf(Math.min(...gaps)) / steps);
}

undoButton.addEventListener("click", undo);
window.addEventListener("keydown", (event) => {
  const isTyping = event.target instanceof HTMLInputElement;
  if (event.code !== "KeyZ" || !(event.metaKey || event.ctrlKey) || isTyping) {
    return;
  }
  event.preventDefault();
  undo();
});

nameInput.addEventListener("input", () => {
  data = { ...data, name: nameInput.value };
});

find("export", HTMLButtonElement).addEventListener("click", () => {
  const file = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `${data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  problem.textContent = "";
});

find("import", HTMLInputElement).addEventListener("change", async (event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = ""; // so that choosing the same file again also works
  if (!file) return;
  try {
    const parsed: Partial<TrackData> = JSON.parse(await file.text());
    if (!Array.isArray(parsed.points)) throw new Error("it has no points");
    // Settings that the file does not have keep their current value.
    open({ ...data, ...parsed });
  } catch (error) {
    problem.textContent = `Could not open ${file.name}: ${error}`;
  }
});

find("picture", HTMLInputElement).addEventListener("change", (event) => {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const image = new Image();
  image.onload = () => {
    picture = { image, middle: { x: view.x, z: view.z } };
    URL.revokeObjectURL(image.src);
    draw();
  };
  image.onerror = () => {
    problem.textContent = `Could not open the picture ${file.name}`;
  };
  image.src = URL.createObjectURL(file);
});
pictureWidth.addEventListener("input", draw);

for (const [file, { name }] of Object.entries(TRACKS)) {
  trackSelect.add(new Option(`${name} (${file})`, file));
}
trackSelect.addEventListener("change", () => open(TRACKS[trackSelect.value]));

window.addEventListener("resize", draw);
open(TRACKS[trackSelect.value]);
