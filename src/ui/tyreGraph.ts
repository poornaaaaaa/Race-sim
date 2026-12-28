import type { CarParams } from "../sim/car";
import { axleLoads } from "../sim/forces";
import { sidewaysForce } from "../sim/tyre";
import { FRONT_COLOUR, REAR_COLOUR } from "./colours";
import { toDegrees } from "./units";

// Size and space around the plot, in CSS pixels.
const WIDTH = 260;
const HEIGHT = 170;
const PLOT = { left: 26, right: 218, top: 28, bottom: 138 };

const MAX_SLIP = (25 * Math.PI) / 180; // radians
const SAMPLES = 250; // one every 0.1 degrees

const TEXT = "#efefef";
const FAINT_TEXT = "#b4b4b4";
const GRID = "rgb(255 255 255 / 14%)";

/**
 * Plots sideways force against slip angle for both axles, with the weight
 * they carry at a steady speed. It calls the same sidewaysForce as the sim. The
 * curve only depends on the settings, so it is not drawn every frame. Returns a
 * function that draws it again, for when a setting changes.
 */
export function addTyreGraph(
  container: HTMLElement,
  params: CarParams,
): () => void {
  const canvas = document.createElement("canvas");
  const scale = window.devicePixelRatio;
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  canvas.style.width = `${WIDTH}px`;
  canvas.style.height = `${HEIGHT}px`;
  container.appendChild(canvas);

  const context = canvas.getContext("2d");
  if (!context) return () => {}; // the panel still works without its graph
  context.scale(scale, scale);
  context.font = "11px ui-monospace, Menlo, Consolas, monospace";

  const draw = () => drawGraph(context, params);
  draw();
  return draw;
}

function drawGraph(context: CanvasRenderingContext2D, params: CarParams): void {
  context.clearRect(0, 0, WIDTH, HEIGHT);

  const loads = axleLoads(0, params);
  const curves = [
    sampleCurve("front", FRONT_COLOUR, params.frontGrip, loads.front, params),
    sampleCurve("rear", REAR_COLOUR, params.rearGrip, loads.rear, params),
  ];

  // Leave some room above the highest peak, up to a whole kilonewton.
  const highest = Math.max(...curves.map((curve) => curve.forces[curve.peak]));
  const maxForce = Math.max(Math.ceil((highest * 1.1) / 1000), 1) * 1000;

  // Strongest first, so the labels can be placed from top to bottom.
  curves.sort((a, b) => b.forces[SAMPLES] - a.forces[SAMPLES]);

  drawAxes(context, maxForce);
  let lastLabelY = -Infinity;
  for (const curve of curves) {
    drawCurve(context, curve, maxForce);

    // Push a label down if the one above it is too close to read.
    const y = Math.max(toY(curve.forces[SAMPLES], maxForce), lastLabelY + 12);
    context.fillStyle = TEXT;
    context.textAlign = "left";
    context.fillText(curve.name, PLOT.right + 6, y + 4);
    lastLabelY = y;
  }

  // Both axles share the tyre shape, so they peak at the same slip angle and
  // one label is enough. With some shapes the force never drops: no peak.
  const { peak } = curves[0];
  if (peak > 0 && peak < SAMPLES) {
    context.textAlign = "center";
    const label = `peak ${toDegrees(slipAt(peak)).toFixed(1)}°`;
    context.fillText(label, Math.max(toX(peak), 56), toY(highest, maxForce) - 8);
  }
}

interface Curve {
  name: string;
  colour: string;
  forces: number[]; // N, one for each sample
  peak: number; // which sample has the most force
}

function sampleCurve(
  name: string,
  colour: string,
  grip: number,
  load: number,
  params: CarParams,
): Curve {
  const forces: number[] = [];
  let peak = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    forces.push(sidewaysForce(slipAt(i), grip, load, params));
    if (forces[i] > forces[peak]) peak = i;
  }
  return { name, colour, forces, peak };
}

function slipAt(sample: number): number {
  return (sample / SAMPLES) * MAX_SLIP;
}

function toX(sample: number): number {
  return PLOT.left + (sample / SAMPLES) * (PLOT.right - PLOT.left);
}

function toY(force: number, maxForce: number): number {
  return PLOT.bottom - (force / maxForce) * (PLOT.bottom - PLOT.top);
}

function drawAxes(context: CanvasRenderingContext2D, maxForce: number): void {
  context.fillStyle = TEXT;
  context.textAlign = "left";
  context.fillText("Sideways force per axle (kN)", 0, 12);

  context.strokeStyle = GRID;
  context.lineWidth = 1;
  context.fillStyle = FAINT_TEXT;

  // At most about four lines, however strong the tyres are.
  const step = Math.ceil(maxForce / 4000) * 1000;
  context.textAlign = "right";
  for (let force = 0; force <= maxForce; force += step) {
    const y = toY(force, maxForce);
    context.beginPath();
    context.moveTo(PLOT.left, y);
    context.lineTo(PLOT.right, y);
    context.stroke();
    context.fillText(`${force / 1000}`, PLOT.left - 6, y + 4);
  }

  context.textAlign = "center";
  for (let sample = 0; sample <= SAMPLES; sample += SAMPLES / 5) {
    const degrees = Math.round(toDegrees(slipAt(sample)));
    context.fillText(`${degrees}°`, toX(sample), PLOT.bottom + 15);
  }
  context.fillText("slip angle", (PLOT.left + PLOT.right) / 2, PLOT.bottom + 29);
}

function drawCurve(
  context: CanvasRenderingContext2D,
  { colour, forces, peak }: Curve,
  maxForce: number,
): void {
  context.strokeStyle = colour;
  context.lineWidth = 2;
  context.beginPath();
  forces.forEach((force, i) => context.lineTo(toX(i), toY(force, maxForce)));
  context.stroke();

  if (peak === 0 || peak === SAMPLES) return;
  context.fillStyle = colour;
  context.beginPath();
  context.arc(toX(peak), toY(forces[peak], maxForce), 4, 0, 2 * Math.PI);
  context.fill();
}
