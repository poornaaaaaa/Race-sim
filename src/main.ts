import { createKeyboard } from "./input/keyboard";
import { startLoop } from "./loop";
import { addBox } from "./render/box";
import { createView } from "./render/scene";
import { lerp } from "./sim/math";

const view = createView(document.body);
const box = addBox(view.scene);
const readInput = createKeyboard();

// Temporary Step 2 test: slide the box back and forth between 0 m and 50 m at
// 5 m/s, so each trip should take 10 s. Step 4 replaces this with stepCar.
const SPEED = 5; // m/s
const TRACK_LENGTH = 50; // metres
let z = 0;
let previousZ = 0; // z before the latest step, so render can blend the two
let direction = 1; // 1 = away from the camera, -1 = back towards it
let tripStartMs = performance.now();

// Temporary Step 3 test: print the driver input whenever it changes. Step 4
// passes it to stepCar instead.
let lastPrinted = "";

function printInput(): void {
  const { throttle, brake, steer } = readInput();
  const text = `throttle ${throttle}  brake ${brake}  steer ${steer}`;
  if (text === lastPrinted) return;
  console.log(text);
  lastPrinted = text;
}

function step(dt: number): void {
  printInput();

  previousZ = z;
  z += SPEED * direction * dt;

  const reachedEnd = direction === 1 ? z >= TRACK_LENGTH : z <= 0;
  if (reachedEnd) {
    direction = -direction;

    // Timed with the real clock, so it checks the loop from the outside.
    const nowMs = performance.now();
    const seconds = (nowMs - tripStartMs) / 1000;
    console.log(`${TRACK_LENGTH} m in ${seconds.toFixed(2)} s`);
    tripStartMs = nowMs;
  }
}

function render(alpha: number): void {
  // Frames rarely line up with physics steps. Drawing z itself would make the
  // box move by uneven amounts, so draw it between the last two states.
  box.position.z = lerp(previousZ, z, alpha);
  view.render();
}

startLoop(step, render);
