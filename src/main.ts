import carParams from "./data/cars/car01.json";
import { createKeyboard } from "./input/keyboard";
import { FIXED_DT, startLoop } from "./loop";
import { addCar } from "./render/carModel";
import { createView } from "./render/scene";
import { forwardForces, stepCar, type CarState } from "./sim/car";
import type { DriverInput } from "./sim/driverInput";
import { lerp } from "./sim/math";
import { createDebugPanel } from "./ui/debug";

const START: CarState = { x: 0, z: 0, heading: 0, speed: 0, wheelAngle: 0 };

// The two latest physics states. render() draws the car between them.
let previous = START;
let current = START;
let input: DriverInput = { throttle: 0, brake: 0, steer: 0 };

const view = createView(document.body);
const car = addCar(view.scene, carParams);
const readInput = createKeyboard({ KeyR: reset, KeyC: view.toggleCamera });
const debug = createDebugPanel(document.body, carParams);

function reset(): void {
  // Both, or the car would be drawn sliding back to the start for one step.
  previous = START;
  current = START;
}

function step(dt: number): void {
  previous = current;
  input = readInput();
  current = stepCar(current, input, carParams, dt);
  debug.countStep();
}

function render(alpha: number): void {
  const x = lerp(previous.x, current.x, alpha);
  const z = lerp(previous.z, current.z, alpha);
  const heading = lerp(previous.heading, current.heading, alpha);
  const wheelAngle = lerp(previous.wheelAngle, current.wheelAngle, alpha);

  car.place(x, z, heading, wheelAngle);

  // The camera uses the same blended values as the car. Following the raw
  // physics state instead would make the car shake on screen.
  view.follow(x, z, heading);
  view.render();
  debug.update(
    current,
    input,
    forwardForces(current.speed, input, carParams, FIXED_DT),
  );
}

startLoop(step, render);
