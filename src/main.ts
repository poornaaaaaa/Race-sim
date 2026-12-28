import carParams from "./data/cars/car01.json";
import lightData from "./data/light.json";
import practiceArea from "./data/practice.json";
import { createKeyboard } from "./input/keyboard";
import { FIXED_DT, startLoop } from "./loop";
import { addCar } from "./render/carModel";
import { addCones } from "./render/cones";
import { createView } from "./render/scene";
import { PARKED, stepCar, type CarParams } from "./sim/car";
import type { DriverInput } from "./sim/driverInput";
import { carForces } from "./sim/forces";
import { lerp } from "./sim/math";
import { createDebugPanel } from "./ui/debug";
import { createLightPanel } from "./ui/lightPanel";

// A copy, because the tuning sliders change it while the car drives.
const params: CarParams = { ...carParams };

// The two latest physics states. render() draws the car between them.
let previous = PARKED;
let current = PARKED;
let input: DriverInput = { throttle: 0, brake: 0, steer: 0 };

const view = createView(document.body);
const car = addCar(view.scene, params);
addCones(view.scene, practiceArea);
const readInput = createKeyboard({ KeyR: reset, KeyC: view.toggleCamera });
const debug = createDebugPanel(document.body, params);
createLightPanel(document.body, structuredClone(lightData), view.setDaylight);

function reset(): void {
  // Both, or the car would be drawn sliding back to the start for one step.
  previous = PARKED;
  current = PARKED;
}

function step(dt: number): void {
  previous = current;
  input = readInput();
  current = stepCar(current, input, params, dt);
  debug.countStep();
}

function render(alpha: number): void {
  const x = lerp(previous.x, current.x, alpha);
  const z = lerp(previous.z, current.z, alpha);
  const heading = lerp(previous.heading, current.heading, alpha);
  const wheelAngle = lerp(previous.wheelAngle, current.wheelAngle, alpha);

  const acceleration = lerp(
    previous.acceleration,
    current.acceleration,
    alpha,
  );
  const forces = carForces(current, input, params, FIXED_DT);

  car.place(x, z, heading, wheelAngle);
  car.tilt(acceleration);
  car.showForces(forces);

  // The camera uses the same blended values as the car. Following the raw
  // physics state instead would make the car shake on screen.
  view.follow(x, z, heading);
  view.render();
  debug.update(current, input, forces);
}

startLoop(step, render);
