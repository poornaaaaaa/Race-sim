import { squealLevel } from "./audio/pitch";
import { createSoundPlayer } from "./audio/player";
import cameraData from "./data/camera.json";
import carParams from "./data/cars/car01.json";
import lightData from "./data/light.json";
import practiceArea from "./data/practice.json";
import soundData from "./data/sound.json";
import worldData from "./data/world.json";
import { createKeyboard } from "./input/keyboard";
import { createReverseAssist } from "./input/reverse";
import { FIXED_DT, startLoop } from "./loop";
import { addCar } from "./render/carModel";
import { addCones } from "./render/cones";
import { createView } from "./render/scene";
import { addTrack } from "./render/track";
import { addTrackside, type Trackside } from "./render/trackside";
import { PARKED, stepCar, type CarParams, type CarState } from "./sim/car";
import type { DriverInput } from "./sim/driverInput";
import { carForces } from "./sim/forces";
import { lerp } from "./sim/math";
import { locate } from "./sim/track/locate";
import { buildTrack } from "./sim/track/track";
import {
  groundUnder,
  stepWorld,
  surfacesUnder,
  type World,
} from "./sim/world";
import { chooseTrack } from "./tracks";
import { createCameraPanel } from "./ui/cameraPanel";
import { createDebugPanel } from "./ui/debug";
import { createHud } from "./ui/hud";
import { createLightPanel } from "./ui/lightPanel";
import { createMiniMap } from "./ui/miniMap";
import { toKmh } from "./ui/units";

// A copy, because the tuning sliders change it while the car drives.
const params: CarParams = { ...carParams };

// The cones would stand on the road, so they have their own page: /?practice
const isPractice = new URLSearchParams(location.search).has("practice");
const track = buildTrack(chooseTrack(location.search));
// The practice area is all dry road, without any barriers.
const world: World | undefined = isPractice ? undefined : { track, ...worldData };
const [{ x, z, heading }] = track.samples; // the start line
const start: CarState = isPractice ? PARKED : { ...PARKED, x, z, heading };

// The two latest physics states. render() draws the car between them.
let previous = start;
let current = start;
let input: DriverInput = { throttle: 0, brake: 0, steer: 0 };

const cameraSettings = { ...cameraData }; // its sliders change this copy
const view = createView(document.body, cameraSettings, isPractice);
createCameraPanel(document.body, cameraSettings);
const car = addCar(view.scene, params);

let trackside: Trackside | undefined;
if (isPractice) {
  addCones(view.scene, practiceArea);
} else {
  addTrack(view.scene, track);
  trackside = addTrackside(view.scene, track);
}

createLightPanel(document.body, structuredClone(lightData), (daylight) => {
  view.setDaylight(daylight);
  trackside?.setNight(daylight.isNight);
});
const sound = createSoundPlayer(soundData);
const hud = createHud(document.body, params.shiftUpRpm);
const miniMap = world && createMiniMap(document.body, world.track);
const readInput = createKeyboard({
  KeyR: reset,
  KeyC: view.toggleCamera,
  KeyM: sound.toggleMute,
  KeyH: () => {
    hud.toggle();
    miniMap?.toggle();
  },
});
const assistReverse = createReverseAssist();
const debug = createDebugPanel(document.body, params);

function reset(): void {
  // Both, or the car would be drawn sliding back to the start for one step.
  previous = start;
  current = start;
  view.snapCamera();
}

function step(dt: number): void {
  previous = current;
  input = assistReverse(readInput(), current, dt);
  current = world
    ? stepWorld(current, input, params, world, dt)
    : stepCar(current, input, params, dt);
  debug.countStep();
}

function render(alpha: number, frameTime: number): void {
  const x = lerp(previous.x, current.x, alpha);
  const z = lerp(previous.z, current.z, alpha);
  const heading = lerp(previous.heading, current.heading, alpha);
  const wheelAngle = lerp(previous.wheelAngle, current.wheelAngle, alpha);

  const acceleration = lerp(
    previous.acceleration,
    current.acceleration,
    alpha,
  );
  const ground = world && groundUnder(current, params, world);
  const forces = carForces(current, input, params, FIXED_DT, ground);

  car.place(x, z, heading, wheelAngle);
  car.roll(forces.forwardSpeed, frameTime);
  car.tilt(acceleration);
  car.showForces(forces);
  car.setArrows(debug.isVisible());

  // The camera uses the same blended values as the car. Following the raw
  // physics state instead would make the car shake on screen.
  const { forwardSpeed, leftSpeed } = forces;
  const surfaces = world && surfacesUnder(current, params, world.track);
  const isOnKerb = surfaces?.front === "kerb" || surfaces?.rear === "kerb";
  view.follow(
    { x, z, heading, forwardSpeed, leftSpeed, acceleration, isOnKerb },
    frameTime,
  );
  view.render();
  const speed = Math.hypot(current.vx, current.vz);
  hud.update({
    speedKmh: toKmh(speed),
    gear: current.gear,
    rpm: forces.rpm,
    throttle: input.throttle,
    brake: input.brake,
  });

  miniMap?.update({ x, z }, locate(track, { x, z }).distance / track.length);

  const slip = Math.max(
    Math.abs(forces.front.slip),
    Math.abs(forces.rear.slip),
  );
  sound.update({
    rpm: forces.rpm,
    // The engine goes quiet for a moment during a gear shift.
    throttle: current.shiftTimer > 0 ? 0 : input.throttle,
    squeal: squealLevel(slip, speed),
  });
  debug.update(current, input, forces, world?.track);
}

startLoop(step, render);
