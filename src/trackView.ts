// A test page that draws the track from above. Open /track-view.html while
// `npm run dev` is running. It is not part of the game.
import track01 from "./data/tracks/track01.json";
import { besideTrack, buildTrack } from "./sim/track/track";

const MARGIN = 50; // CSS pixels around the track

const track = buildTrack(track01);
const canvas = document.createElement("canvas");
document.body.appendChild(canvas);

function draw(): void {
  const { innerWidth: width, innerHeight: height, devicePixelRatio } = window;
  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw on a canvas");
  context.scale(devicePixelRatio, devicePixelRatio);

  const xs = track.samples.map(({ x }) => x);
  const zs = track.samples.map(({ z }) => z);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minZ, maxZ] = [Math.min(...zs), Math.max(...zs)];
  const scale = Math.min(
    (width - 2 * MARGIN) / (maxX - minX),
    (height - 2 * MARGIN) / (maxZ - minZ),
  );
  // With +X to the right, +Z has to point down the screen. Drawing it upwards
  // would show a mirror image, with every left corner turned into a right one.
  const toScreen = ({ x, z }: { x: number; z: number }): [number, number] => [
    width / 2 + (x - (minX + maxX) / 2) * scale,
    height / 2 + (z - (minZ + maxZ) / 2) * scale,
  ];

  const dot = (point: { x: number; z: number }, radius: number): void => {
    context.beginPath();
    context.arc(...toScreen(point), radius, 0, 2 * Math.PI);
    context.fill();
  };

  // One dot for each sample, so that uneven spacing would be easy to see.
  context.fillStyle = "#e8e8e8";
  for (const sample of track.samples) dot(sample, 1.5);

  context.fillStyle = "#ffb000";
  context.font = "12px ui-monospace, Menlo, Consolas, monospace";
  track01.points.forEach(([x, z], i) => {
    dot({ x, z }, 5);
    const [screenX, screenY] = toScreen({ x, z });
    context.fillText(String(i), screenX + 9, screenY - 7);
  });

  // The start line, and an arrow from it in the driving direction.
  const [start] = track.samples;
  const halfRoad = track01.roadWidth / 2;
  const tip = {
    x: start.x + Math.sin(start.heading) * 25,
    z: start.z + Math.cos(start.heading) * 25,
  };
  context.strokeStyle = "#ff5c5c";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(...toScreen(besideTrack(start, halfRoad)));
  context.lineTo(...toScreen(besideTrack(start, -halfRoad)));
  context.moveTo(...toScreen(start));
  context.lineTo(...toScreen(tip));
  context.stroke();

  context.fillStyle = "#e8e8e8";
  const samples = `${track.samples.length} samples`;
  context.fillText(`${track01.name}: ${track.length.toFixed(0)} m, ${samples}`, 16, 24);
}

window.addEventListener("resize", draw);
draw();
