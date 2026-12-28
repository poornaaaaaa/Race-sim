import { squealLevel } from "./audio/pitch";
import { createSoundPlayer } from "./audio/player";
import { createBestLap } from "./bestLap";
import cameraData from "./data/camera.json";
import carParams from "./data/cars/car01.json";
import graphicsData from "./data/graphics.json";
import lightData from "./data/light.json";
import practiceArea from "./data/practice.json";
import raceData from "./data/race.json";
import soundData from "./data/sound.json";
import worldData from "./data/world.json";
import { createKeyboard } from "./input/keyboard";
import { createReverseAssist } from "./input/reverse";
import { createLapSession } from "./lapSession";
import { FIXED_DT, startLoop } from "./loop";
import { addCar } from "./render/carModel";
import { addCones } from "./render/cones";
import { addGhostCar } from "./render/ghostCar";
import { createView } from "./render/scene";
import { addTrack } from "./render/track";
import { addTrackside, type Trackside } from "./render/trackside";
import { addTyreEffects } from "./render/tyreEffects";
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
import { createGraphicsPanel } from "./ui/graphicsPanel";
import { createHud } from "./ui/hud";
import { createLapTimes } from "./ui/lapTimes";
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

const bestLap = createBestLap(() => localStorage, track.data.name, [
  carParams,
  worldData,
  track.data,
]);
// Laps with changed tuning sliders do not count for the next visit.
const isOriginalCar = () => JSON.stringify(params) === JSON.stringify(carParams);
const lapSession = world && createLapSession(track, bestLap, isOriginalCar);

const cameraSettings = { ...cameraData }; // its sliders change this copy
const view = createView(document.body, cameraSettings, isPractice);
createCameraPanel(document.body, cameraSettings);
const car = addCar(view.scene, params, raceData.player);
const ghostCar = addGhostCar(view.scene, params);
const tyreEffects = addTyreEffects(view.scene, params);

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
  tyreEffects.setNight(daylight.isNight);
});
createGraphicsPanel(document.body, structuredClone(graphicsData), (graphics) => {
  view.setQuality(graphics);
  tyreEffects.show(graphics);
  ghostCar.setVisible(graphics.ghost);
});
const sound = createSoundPlayer(soundData);
const hud = createHud(document.body, params.shiftUpRpm);
const miniMap = world && createMiniMap(document.body, world.track, []);
const lapTimes = world && createLapTimes(document.body);
const readInput = createKeyboard({
  KeyR: reset,
  KeyC: view.toggleCamera,
  KeyM: sound.toggleMute,
  KeyH: () => {
    hud.toggle();
    miniMap?.toggle();
    lapTimes?.toggle();
  },
});
const assistReverse = createReverseAssist();
const debug = createDebugPanel(document.body, params);

function reset(): void {
  // Both, or the car would be drawn sliding back to the start for one step.
  previous = start;
  current = start;
  lapSession?.restart();
  view.snapCamera();
  tyreEffects.lift();
}

function step(dt: number): void {
  previous = current;
  input = assistReverse(readInput(), current, dt);
  current = world
    ? stepWorld(current, input, params, world, dt)
    : stepCar(current, input, params, dt);
  lapSession?.step(current, dt);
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

  // The car is drawn a little behind the last physics step, so the ghost has to
  // be drawn just as late.
  ghostCar.place(lapSession?.ghost((1 - alpha) * FIXED_DT), { x, z });

  car.place(x, z, heading, wheelAngle);
  car.roll(forces.forwardSpeed, frameTime);
  car.tilt(acceleration);
  car.setBrakes(input.brake > 0);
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

  const { vx, vz } = current;
  const speed = Math.hypot(vx, vz);
  const slideOf = (axle: "front" | "rear") => ({
    slide: squealLevel(forces[axle].slip, speed),
    isOnGrass: surfaces?.[axle] === "grass",
  });
  const front = slideOf("front");
  const rear = slideOf("rear");
  tyreEffects.update({ x, z, heading, vx, vz, front, rear }, frameTime);
  view.render();

  hud.update({
    speedKmh: toKmh(speed),
    gear: current.gear,
    rpm: forces.rpm,
    throttle: input.throttle,
    brake: input.brake,
  });

  if (lapSession) lapTimes?.update(lapSession.laps(), lapSession.gap());
  miniMap?.update({ x, z }, locate(track, { x, z }).distance / track.length, []);

  sound.update({
    rpm: forces.rpm,
    // The engine goes quiet for a moment during a gear shift.
    throttle: current.shiftTimer > 0 ? 0 : input.throttle,
    squeal: Math.max(front.slide, rear.slide),
  });
  debug.update(current, input, forces, world?.track);
}

startLoop(step, render);
