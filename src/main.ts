import { hear } from "./audio/hearing";
import { createSoundPlayer } from "./audio/player";
import { goToTrack, takeArrival, type Arrival } from "./arrival";
import { createBestLap } from "./bestLap";
import { blend, statusOf, type CarStatus } from "./carStatus";
import { createChampionship } from "./championship";
import cameraData from "./data/camera.json";
import carParams from "./data/cars/car01.json";
import championshipData from "./data/championship.json";
import gamepadData from "./data/gamepad.json";
import graphicsData from "./data/graphics.json";
import lightData from "./data/light.json";
import practiceArea from "./data/practice.json";
import raceData from "./data/race.json";
import soundData from "./data/sound.json";
import worldData from "./data/world.json";
import { createGame, startOf, type RaceChoice } from "./game";
import { combine, createGamepad, type PadButton } from "./input/gamepad";
import { createKeyboard } from "./input/keyboard";
import { createReverseAssist } from "./input/reverse";
import { createLapSession } from "./lapSession";
import { lookOf } from "./looks";
import { FIXED_DT, startLoop } from "./loop";
import { addCar } from "./render/carModel";
import { addCones } from "./render/cones";
import { addGhostCar } from "./render/ghostCar";
import { addRivals } from "./render/rivals";
import { createView } from "./render/scene";
import { addTrack } from "./render/track";
import { addTrackside, type Trackside } from "./render/trackside";
import { addTyreEffects } from "./render/tyreEffects";
import type { CarParams, CarState } from "./sim/car";
import type { DriverInput } from "./sim/driverInput";
import {
  driveToEnd,
  litRedLights,
  qualifyingOrder,
  standings,
  withShelter,
} from "./sim/race/race";
import { locate } from "./sim/track/locate";
import { buildTrack } from "./sim/track/track";
import type { World } from "./sim/world";
import { chooseTrack, TRACKS } from "./tracks";
import { createCameraPanel } from "./ui/cameraPanel";
import { createChampionshipTable } from "./ui/championshipTable";
import { createDebugPanel } from "./ui/debug";
import { createGraphicsPanel } from "./ui/graphicsPanel";
import { createHud } from "./ui/hud";
import { createLapTimes } from "./ui/lapTimes";
import { createLightPanel } from "./ui/lightPanel";
import { createMiniMap } from "./ui/miniMap";
import { createNotice } from "./ui/notice";
import { pressInMenu } from "./ui/padMenu";
import { createRaceBoard } from "./ui/raceBoard";
import { createResults, type ResultKind } from "./ui/results";
import { createStartLights } from "./ui/startLights";
import { createStartMenu } from "./ui/startMenu";
import { toKmh } from "./ui/units";

// A copy, because the tuning sliders change it while the car drives.
const params: CarParams = { ...carParams };

// The cones would stand on the road, so they have their own page: /?practice
const isPractice = new URLSearchParams(location.search).has("practice");
const trackId = chooseTrack(location.search);
const tracks = Object.fromEntries(
  Object.entries(TRACKS).map(([id, data]) => [id, buildTrack(data)]),
);
const track = tracks[trackId];
const look = lookOf(trackId);
// The practice area is all dry road, without any barriers.
const world: World | undefined = isPractice ? undefined : { track, ...worldData };
const game = createGame(startOf(world), params, world, raceData, Math.random);
// In the order of the grid: the fastest driver first, and the player last.
const drivers = [...raceData.drivers].sort((a, b) => b.skill - a.skill);
const everyone = [...drivers, raceData.player];
const playerIndex = drivers.length;
const championship = createChampionship(
  () => localStorage,
  championshipData,
  everyone.map(({ name }) => name),
);
// What the player chose before this track opened.
const arrival = takeArrival(() => sessionStorage);
const isRound = arrival?.mode === "championship";

const bestLap = createBestLap(() => localStorage, track.data.name, [
  carParams,
  worldData,
  track.data,
]);
// Laps with changed tuning sliders do not count for the next visit.
const isOriginalCar = () => JSON.stringify(params) === JSON.stringify(carParams);
const lapSession = world && createLapSession(track, bestLap, isOriginalCar);

const cameraSettings = { ...cameraData }; // its sliders change this copy
const view = createView(document.body, cameraSettings, isPractice, look);
createCameraPanel(document.body, cameraSettings);
const car = addCar(view.scene, params, raceData.player);
const rivals = addRivals(view.scene, params, drivers);
const ghostCar = addGhostCar(view.scene, params);
const tyreEffects = addTyreEffects(view.scene, params);

// What a new championship begins with, until the menu says something else.
let menuChoice: RaceChoice = arrival ?? raceData;

let trackside: Trackside | undefined;
if (isPractice) {
  addCones(view.scene, practiceArea);
} else {
  addTrack(view.scene, track, look);
  trackside = addTrackside(view.scene, track, look);
}

const time = (isRound && championship.nextRound()?.time) || look.time;
const light = structuredClone(lightData);
light.chosen = time ?? light.chosen;
createLightPanel(document.body, light, (daylight) => {
  view.setDaylight(daylight);
  trackside?.setNight(daylight.isNight);
  tyreEffects.setNight(daylight.isNight);
});
createGraphicsPanel(document.body, structuredClone(graphicsData), (graphics) => {
  view.setQuality(graphics);
  tyreEffects.show(graphics);
  ghostCar.setVisible(graphics.ghost);
});
const sound = createSoundPlayer(soundData, drivers.length);
const hud = createHud(document.body, params.shiftUpRpm);
const colours = drivers.map(({ colour }) => colour);
const miniMap = world && createMiniMap(document.body, world.track, colours);
const lapTimes = world && createLapTimes(document.body);
const raceBoard = createRaceBoard(document.body, everyone, playerIndex);
const startLights = createStartLights(document.body);
const notice = createNotice(document.body);
// Buttons of a gamepad that do something while driving. In a menu, they use that.
const padCommands: Partial<Record<PadButton, () => void>> = {
  start: () => openMenu(true),
  select: () => begin(game.restart),
  y: view.toggleCamera,
};
const gamepad = createGamepad(
  gamepadData,
  (button) => {
    sound.wake();
    if (!pressInMenu(button)) padCommands[button]?.();
  },
  () => {
    // The battery is empty or the cable is out. Do not let the car drive on.
    if (!document.querySelector("dialog[open]")) openMenu(true);
  },
);
const menu =
  world &&
  createStartMenu(
    document.body,
    tracks,
    trackId,
    { ...raceData, ...arrival, levels: Object.keys(raceData.levels) },
    gamepad.isConnected,
    {
      startRace: (id, choice) => open(id, { mode: "race", ...choice }),
      driveAlone: (id, choice) => open(id, { mode: "alone", ...choice }),
      openChampionship,
      continue: () => sound.setPaused(false),
    },
  );
const results = createResults(document.body, everyone, playerIndex, {
  next: (kind) => {
    if (kind === "race") begin(game.restart);
    if (kind === "qualifying") begin(game.startQualifiedRace);
    if (kind !== "championship") return;
    scoreRace();
    championshipTable.open();
  },
  openMenu: () => openMenu(false),
});
const championshipTable = createChampionshipTable(
  document.body,
  championship,
  championshipData.rounds,
  tracks,
  everyone,
  raceData.player.name,
  {
    startRace: () => {
      const round = championship.nextRound();
      const choice = championship.choice();
      if (round && choice) goToTrack(round.track, { mode: "championship", ...choice });
    },
    startOver: () => championship.startOver(menuChoice),
    openMenu: () => openMenu(false),
  },
);
// Closing the page after the finish must not lose the points.
window.addEventListener("pagehide", scoreRace);
const readKeys = createKeyboard({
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

if (arrival && world) start(arrival);
else if (menu) openMenu(false);

/** Starts here, or on another track. */
function open(id: string, choice: Arrival): void {
  if (id === trackId) start(choice);
  else goToTrack(id, choice);
}

function start({ mode, ...choice }: Arrival): void {
  championship.leaveRace();
  if (mode === "championship") championship.enterRace();
  begin(mode === "alone" ? game.driveAlone : () => game.startRace(choice));
}

/** Shows the table. The first time, it begins with what the menu says. */
function openChampionship(choice: RaceChoice): void {
  menuChoice = choice;
  if (championship.racesDone() === 0) championship.startOver(choice);
  championshipTable.open();
}

/** Gives the points, without waiting for the others to reach the finish. */
function scoreRace(): void {
  const race = game.race();
  if (!race || race.rules.isQualifying || !playerFinished()) return;
  if (!championship.isRacing()) return;
  const end = driveToEnd(race.now, race.rules, FIXED_DT);
  championship.record(standings(end).map(({ index }) => everyone[index].name));
}

function openMenu(canContinue: boolean): void {
  if (!menu) return;
  scoreRace();
  menu.open(canContinue);
  sound.setPaused(true);
}

/** Puts the cars somewhere new, and everything that follows them too. */
function begin(placeCars: () => void): void {
  placeCars();
  sound.setPaused(false);
  results.close();
  lapSession?.restart(game.race()?.rules.isQualifying);
  view.snapCamera();
  tyreEffects.lift();
}

function playerFinished(): boolean {
  const race = game.race();
  return race?.now.racers[race.player].finish !== undefined;
}

function step(dt: number): void {
  if (menu?.isOpen() || championshipTable.isOpen()) {
    game.hold();
    return;
  }
  // After the finish the computer drives, and its laps are not yours.
  const isFinished = playerFinished();
  const pedals = combine(readKeys(), gamepad.read());
  game.step(assistReverse(pedals, game.current(), dt), dt);
  if (!isFinished) lapSession?.step(game.current(), dt);
  debug.countStep();
}

function render(alpha: number, sinceLastFrame: number): void {
  gamepad.poll();
  const frameTime = menu?.isOpen() || championshipTable.isOpen() ? 0 : sinceLastFrame;
  const current = game.current();
  const input = game.input();
  const { x, z, heading, wheelAngle, acceleration } = blend(
    game.previous(),
    current,
    alpha,
  );
  const race = game.race();
  const shelter = race?.now.racers[race.player].shelter ?? 0;
  const status = statusOf(current, input, withShelter(params, shelter), world);
  const { forces, surfaces, front, rear } = status;

  // The car is drawn a little behind the last physics step, so the ghost has to
  // be drawn just as late.
  // In a race, the ghost would only be in the way.
  const isAlone = !race || (race.rules.isQualifying && !playerFinished());
  const ghost = isAlone ? lapSession : undefined;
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
  const isOnKerb = surfaces?.front === "kerb" || surfaces?.rear === "kerb";
  view.follow(
    { x, z, heading, forwardSpeed, leftSpeed, acceleration, isOnKerb },
    frameTime,
  );

  const { vx, vz } = current;
  const speed = Math.hypot(vx, vz);
  const others = rivalsNow();
  rivals.place(others, alpha, frameTime);
  const othersSliding = others.map(({ before, now, status }) => ({
    ...now,
    ...blend(before, now, alpha),
    front: status.front,
    rear: status.rear,
  }));
  const own = { x, z, heading, vx, vz, front, rear };
  tyreEffects.update([own, ...othersSliding], frameTime);
  view.render();

  hud.update({
    speedKmh: toKmh(speed),
    gear: current.gear,
    rpm: forces.rpm,
    throttle: input.throttle,
    brake: input.brake,
    isInSlipstream: shelter > NOTICEABLE && speed > FAST,
  });

  showRace();
  // On the grid the car is at the end of a lap, but has driven nothing yet.
  const isOnGrid = race && race.now.racers[race.player].driven < 0;
  const { distance } = locate(track, { x, z });
  const lapShare = isOnGrid ? 0 : distance / track.length;
  miniMap?.update({ x, z }, lapShare, others.map(({ now }) => now));

  sound.update(
    soundOf(current, input, status),
    others.map(({ now, input, status }) => ({
      ...soundOf(now, input, status),
      heard: hear(current, now),
    })),
  );
  debug.update(current, input, forces, world?.track);
}

const NOTICEABLE = 0.08; // the share of the air drag that a car ahead takes
const FAST = 25; // m/s. Slower than this the air hardly matters
const GO_TIME = 1; // seconds that the lights stay in view after the start

/** The other cars, or none when the player is alone. */
function rivalsNow() {
  const race = game.race();
  // In qualifying they drive too, but nobody meets them.
  if (!race || race.rules.isQualifying) return [];
  return drivers.map((_, i) => {
    const { car: now, input } = race.now.racers[i];
    const status = statusOf(now, input, params, world);
    return { before: race.before.racers[i].car, now, input, status };
  });
}

function soundOf(car: CarState, input: DriverInput, status: CarStatus) {
  // The engine goes quiet for a moment during a gear shift.
  const throttle = car.shiftTimer > 0 ? 0 : input.throttle;
  return { rpm: status.forces.rpm, throttle, squeal: status.squeal };
}

const RUN_UP_TEXT =
  "Qualifying: one lap decides your place on the grid. The clock starts at the line.";

function resultKind(): ResultKind {
  if (game.race()?.rules.isQualifying) return "qualifying";
  return championship.isRacing() ? "championship" : "race";
}

/** The order, the lights, the laps and the results. */
function showRace(): void {
  const race = game.race();
  const isQualifying = race?.rules.isQualifying;
  const order = race && (() => (isQualifying ? qualifyingOrder : standings)(race.now));
  // The menu and the results lie on the same side of the screen.
  const isMenuOpen = menu?.isOpen() || championshipTable.isOpen();
  const isCovered = isMenuOpen || results.isOpen();
  raceBoard.update(isCovered || isQualifying ? undefined : order);
  const areLightsUp = race && !isQualifying && race.now.clock < GO_TIME;
  startLights.show(areLightsUp ? litRedLights(race.now, race.rules) : undefined);
  if (order && playerFinished() && !isMenuOpen) {
    results.show(order(), resultKind());
  }
  const isRunUp = isQualifying && race && race.now.racers[race.player].driven < 0;
  notice.show(isRunUp && !isCovered ? RUN_UP_TEXT : undefined);

  if (lapSession) {
    const of = race?.rules.laps ?? 0;
    const driven = race?.now.racers[race.player].driven ?? 0;
    // Before the line it is already the first lap, and there is none after the last.
    const lap = Math.min(Math.max(Math.floor(driven / track.length) + 1, 1), of);
    const raceLap = race && { lap, of };
    const gap = playerFinished() ? undefined : lapSession.gap();
    lapTimes?.update(lapSession.laps(), gap, raceLap);
  }
}

startLoop(step, render);
