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
import { createGame, startOf } from "./game";
import { createKeyboard } from "./input/keyboard";
import { createReverseAssist } from "./input/reverse";
import { createLapSession } from "./lapSession";
import { FIXED_DT, startLoop } from "./loop";
import { addCar } from "./render/carModel";
import { addCones } from "./render/cones";
import { addGhostCar } from "./render/ghostCar";
import { addRivals } from "./render/rivals";
import { createView } from "./render/scene";
import { addTrack } from "./render/track";
import { addTrackside, type Trackside } from "./render/trackside";
import { addTyreEffects } from "./render/tyreEffects";
import type { CarParams } from "./sim/car";
import { carForces } from "./sim/forces";
import { lerp } from "./sim/math";
import { litRedLights, standings } from "./sim/race/race";
import { locate } from "./sim/track/locate";
import { buildTrack } from "./sim/track/track";
import { groundUnder, surfacesUnder, type World } from "./sim/world";
import { chooseTrack } from "./tracks";
import { createCameraPanel } from "./ui/cameraPanel";
import { createDebugPanel } from "./ui/debug";
import { createGraphicsPanel } from "./ui/graphicsPanel";
import { createHud } from "./ui/hud";
import { createLapTimes } from "./ui/lapTimes";
import { createLightPanel } from "./ui/lightPanel";
import { createMiniMap } from "./ui/miniMap";
import { createRaceBoard } from "./ui/raceBoard";
import { createResults } from "./ui/results";
import { createStartLights } from "./ui/startLights";
import { createStartMenu } from "./ui/startMenu";
import { toKmh } from "./ui/units";

// A copy, because the tuning sliders change it while the car drives.
const params: CarParams = { ...carParams };

// The cones would stand on the road, so they have their own page: /?practice
const isPractice = new URLSearchParams(location.search).has("practice");
const track = buildTrack(chooseTrack(location.search));
// The practice area is all dry road, without any barriers.
const world: World | undefined = isPractice ? undefined : { track, ...worldData };
const game = createGame(startOf(world), params, world, raceData, Math.random);
// In the order of the grid: the fastest driver first, and the player last.
const drivers = [...raceData.drivers].sort((a, b) => b.skill - a.skill);
const everyone = [...drivers, raceData.player];
const playerIndex = drivers.length;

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
const rivals = addRivals(view.scene, params, drivers);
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
const colours = drivers.map(({ colour }) => colour);
const miniMap = world && createMiniMap(document.body, world.track, colours);
const lapTimes = world && createLapTimes(document.body);
const raceBoard = createRaceBoard(document.body, everyone, playerIndex);
const startLights = createStartLights(document.body);
const menu =
  world &&
  createStartMenu(
    document.body,
    world.track,
    { ...raceData, levels: Object.keys(raceData.levels) },
    {
      startRace: (choice) => begin(() => game.startRace(choice)),
      driveAlone: () => begin(game.driveAlone),
      continue: () => sound.setPaused(false),
    },
  );
const results = createResults(document.body, everyone, playerIndex, {
  raceAgain: () => begin(game.restart),
  openMenu: () => openMenu(false),
});
const readInput = createKeyboard({
  KeyR: () => begin(game.restart),
  Escape: () => openMenu(true),
  KeyC: view.toggleCamera,
  KeyM: sound.toggleMute,
  KeyH: () => {
    hud.toggle();
    miniMap?.toggle();
    lapTimes?.toggle();
    raceBoard.toggle();
  },
});
const assistReverse = createReverseAssist();
const debug = createDebugPanel(document.body, params, isPractice);
if (menu) openMenu(false);

function openMenu(canContinue: boolean): void {
  if (!menu) return;
  menu.open(canContinue);
  sound.setPaused(true);
}

/** Puts the cars somewhere new, and everything that follows them too. */
function begin(placeCars: () => void): void {
  placeCars();
  sound.setPaused(false);
  results.close();
  lapSession?.restart();
  view.snapCamera();
  tyreEffects.lift();
}

function playerFinished(): boolean {
  const race = game.race();
  return race?.now.racers[race.player].finish !== undefined;
}

function step(dt: number): void {
  if (menu?.isOpen()) {
    game.hold();
    return;
  }
  // After the finish the computer drives, and its laps are not yours.
  const isFinished = playerFinished();
  game.step(assistReverse(readInput(), game.current(), dt), dt);
  if (!isFinished) lapSession?.step(game.current(), dt);
  debug.countStep();
}

function render(alpha: number, sinceLastFrame: number): void {
  const frameTime = menu?.isOpen() ? 0 : sinceLastFrame;
  const previous = game.previous();
  const current = game.current();
  const input = game.input();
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
  const race = game.race();
  const ghost = race ? undefined : lapSession;
  ghostCar.place(ghost?.ghost((1 - alpha) * FIXED_DT), { x, z });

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

  const others = drawRace(alpha, frameTime);
  // On the grid the car is at the end of a lap, but has driven nothing yet.
  const isOnGrid = race && race.now.racers[race.player].driven < 0;
  const { distance } = locate(track, { x, z });
  const lapShare = isOnGrid ? 0 : distance / track.length;
  miniMap?.update({ x, z }, lapShare, others);

  sound.update({
    rpm: forces.rpm,
    // The engine goes quiet for a moment during a gear shift.
    throttle: current.shiftTimer > 0 ? 0 : input.throttle,
    squeal: Math.max(front.slide, rear.slide),
  });
  debug.update(current, input, forces, world?.track);
}

const GO_TIME = 1; // seconds that the lights stay in view after the start

/** Everything that a race adds. Returns where the other cars are. */
function drawRace(alpha: number, frameTime: number): { x: number; z: number }[] {
  const race = game.race();
  const others = race
    ? drivers.map((_, i) => ({
        before: race.before.racers[i].car,
        now: race.now.racers[i].car,
        input: race.now.racers[i].input,
      }))
    : [];
  rivals.place(others, alpha, frameTime);

  const order = race && (() => standings(race.now));
  // The menu and the results lie on the same side of the screen.
  const isCovered = menu?.isOpen() || results.isOpen();
  raceBoard.update(isCovered ? undefined : order);
  const areLightsUp = race && race.now.clock < GO_TIME;
  startLights.show(areLightsUp ? litRedLights(race.now, race.rules) : undefined);
  if (order && playerFinished() && !menu?.isOpen()) results.show(order());

  if (lapSession) {
    const of = race?.rules.laps ?? 0;
    const driven = race?.now.racers[race.player].driven ?? 0;
    // Before the line it is already the first lap, and there is none after the last.
    const lap = Math.min(Math.max(Math.floor(driven / track.length) + 1, 1), of);
    const raceLap = race && { lap, of };
    const gap = playerFinished() ? undefined : lapSession.gap();
    lapTimes?.update(lapSession.laps(), gap, raceLap);
  }
  return others.map(({ now }) => now);
}

startLoop(step, render);
