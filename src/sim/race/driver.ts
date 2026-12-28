import type { CarParams, CarState } from "../car";
import type { DriverInput } from "../driverInput";
import { GRAVITY } from "../forces";
import { angleBetween, clamp, moveTowards } from "../math";
import type { TrackPlace } from "../track/locate";
import { besideTrack, type Track } from "../track/track";

/** What makes one computer driver different from another. */
export interface DriverStyle {
  speeds: number[]; // m/s at every sample of the track, from planSpeeds()
  pace: number; // the share of those speeds that they drive, normally 1
  lane: number; // metres left of the centre line, where they like to drive
  braking: number; // m/s², how hard they brake behind another car
}

/** What a driver remembers from one step to the next. */
export interface DriverMemory {
  lane: number; // metres left of the centre line, where they steer to now
  stuckFor: number; // seconds
  backingFor: number; // seconds of driving backwards still to come
}

/** Another car, seen from the driver. */
export interface OtherCar {
  ahead: number; // metres along the track, negative is behind
  offset: number; // metres left of the centre line
  speed: number; // m/s
  halfWidth: number; // metres it takes up on each side, more when it is sideways
}

const LOOK_AHEAD = 6; // metres, and a bit more for every m/s
const LOOK_AHEAD_TIME = 0.35; // seconds
const SIDE_ROOM = 1.65; // metres from my middle to the side of another car
const EDGE_ROOM = 1.3; // metres from the middle of the car to the road's edge
const CAR_LENGTH = 6; // metres, with a little air
const LANE_SPEED = 3; // m/s, how fast they move to another lane
const PASSING_TIME = 1.6; // seconds before reaching a car, to start moving over
const MOVING_OVER = 0.93; // the share of the corner speed while they do
const CREEP = 2; // m/s, to get past a car that stands still
const FOLLOWING_TIME = 0.12; // seconds of extra room behind another car
const PEDAL = 0.5; // how much pedal for every m/s of difference
const SAFE_SHARE = 0.85; // of the grip, because nobody drives perfectly
const LEAST_PEDAL = 0.1; // always a little, or a sliding car would only roll
const GRASS_SPEED = 14; // m/s
const GRASS_THROTTLE = 0.35; // more only spins the wheels

const STUCK_SPEED = 1; // m/s
const STUCK_TIME = 1.5; // seconds, before they try driving backwards
const BACKING_TIME = 1.6; // seconds

/**
 * Drives one car like a person would: with two pedals and a steering wheel. The
 * physics is the same as for everybody else.
 */
export function drive(
  car: CarState,
  place: TrackPlace,
  others: OtherCar[],
  style: DriverStyle,
  memory: DriverMemory,
  params: CarParams,
  track: Track,
  dt: number,
): { input: DriverInput; memory: DriverMemory } {
  const speed = car.vx * Math.sin(car.heading) + car.vz * Math.cos(car.heading);

  const half = track.data.roadWidth / 2 - EDGE_ROOM;
  const wanted = chooseLane(place.offset, speed, others, style.lane, half);
  const lane = moveTowards(memory.lane, wanted, LANE_SPEED * dt);

  const isOffRoad =
    Math.abs(place.offset) > track.data.roadWidth / 2 + track.data.kerbWidth;
  const steer = steerTo(car, place, lane, speed, params, track);
  // Moving over uses up some of the grip that the corner needs.
  const isMovingOver = Math.abs(wanted - lane) > 0.3;
  const target = Math.min(
    cornerSpeed(place, style, track) * (isMovingOver ? MOVING_OVER : 1),
    speedBehind(place.offset, speed, wanted, others, style.braking),
    isOffRoad ? GRASS_SPEED : Infinity,
  );

  // Nose against a wall or a car: drive backwards for a moment, with the wheels
  // turned the other way. That turns the nose to where they want to go.
  const isStuck = Math.abs(speed) < STUCK_SPEED;
  const stuckFor = isStuck ? memory.stuckFor + dt : 0;
  const backingFor =
    stuckFor > STUCK_TIME ? BACKING_TIME : Math.max(memory.backingFor - dt, 0);
  if (backingFor > 0) {
    return {
      input: { throttle: 0.5, brake: 0, steer: -Math.sign(steer), reverse: true },
      memory: { lane: place.offset, stuckFor: 0, backingFor },
    };
  }

  const next = { lane, stuckFor, backingFor };
  if (speed < -0.5) {
    return { input: { throttle: 0, brake: 1, steer }, memory: next };
  }
  const pedal = (target - speed) * PEDAL;
  const { curvature } = track.samples[place.sample];
  const spare = spareGrip(speed, car.yawRate, curvature, params);
  const throttle = clamp(pedal, 0, isOffRoad ? GRASS_THROTTLE : spare);
  return {
    input: { throttle, brake: clamp(-pedal, 0, spare), steer },
    memory: next,
  };
}

/**
 * The share of the grip that the corner leaves for the pedals. This is the
 * friction circle: a tyre that turns at its limit has nothing left for braking,
 * and trying it anyway spins the car.
 */
function spareGrip(
  speed: number,
  yawRate: number,
  curvature: number,
  params: CarParams,
): number {
  // How fast the car turns now, or how fast the road will soon make it turn.
  const turning = Math.max(Math.abs(yawRate), Math.abs(speed * curvature));
  const limit = params.frontGrip * GRAVITY * SAFE_SHARE;
  const sideways = (speed * turning) / limit;
  return Math.max(Math.sqrt(Math.max(1 - sideways ** 2, 0)), LEAST_PEDAL);
}

/** The planned speed here. The inside of a corner is tighter, so slower. */
function cornerSpeed(
  { sample, offset }: TrackPlace,
  { speeds, pace }: DriverStyle,
  { samples }: Track,
): number {
  const tighter = 1 - samples[sample].curvature * offset;
  return pace * speeds[sample] * Math.sqrt(clamp(tighter, 0.5, 1.2));
}

/**
 * Steers along a circle that starts here and passes through a point further on.
 * This is called pure pursuit: like a dog that always runs towards the rabbit.
 */
function steerTo(
  car: CarState,
  place: TrackPlace,
  lane: number,
  speed: number,
  params: CarParams,
  track: Track,
): number {
  const distance = LOOK_AHEAD + LOOK_AHEAD_TIME * Math.max(speed, 0);
  const { samples, spacing } = track;
  const next = place.sample + Math.round(distance / spacing);
  const target = besideTrack(samples[next % samples.length], lane);

  const direction = Math.atan2(target.x - car.x, target.z - car.z);
  const turn = angleBetween(car.heading, direction);
  const wheelbase = params.frontAxleDistance + params.rearAxleDistance;
  const angle = Math.atan((2 * wheelbase * Math.sin(turn)) / distance);

  // The input is a share of the largest angle that this speed allows. The wheel
  // angle is positive to the left, and the input is positive to the right.
  const limit =
    params.maxWheelAngle / (1 + Math.abs(speed) / params.steerFadeSpeed);
  return clamp(-angle / limit, -1, 1);
}

/** Moves over for slower cars ahead, and leaves room for cars alongside. */
function chooseLane(
  offset: number,
  speed: number,
  others: OtherCar[],
  home: number,
  half: number, // how far from the centre line the car may go
): number {
  let lane = home;

  const isSlowerAhead = (car: OtherCar) => {
    const closing = speed - car.speed;
    const reach = CAR_LENGTH + 8 + Math.max(closing, 0) * PASSING_TIME;
    return car.ahead > 0 && car.ahead < reach && closing > -1;
  };
  const [slower] = others
    .filter(isSlowerAhead)
    .sort((a, b) => a.ahead - b.ahead);
  if (slower && Math.abs(slower.offset - lane) < roomBeside(slower)) {
    const room = roomBeside(slower);
    const [free] = [slower.offset + room, slower.offset - room]
      .filter((side) => Math.abs(side) <= half)
      .sort((a, b) => Math.abs(a - offset) - Math.abs(b - offset));
    lane = free ?? lane;
  }

  for (const car of others) {
    if (Math.abs(car.ahead) > CAR_LENGTH) continue;
    lane =
      car.offset > offset
        ? Math.min(lane, car.offset - roomBeside(car))
        : Math.max(lane, car.offset + roomBeside(car));
  }
  return clamp(lane, -half, half);
}

/** How far apart the middles of the two cars must be, side by side. */
function roomBeside(car: OtherCar): number {
  return car.halfWidth + SIDE_ROOM;
}

/** Slow enough to not hit a car in the same lane, even if it brakes hard. */
function speedBehind(
  offset: number,
  speed: number,
  lane: number, // where they want to go
  others: OtherCar[],
  braking: number,
): number {
  let slowest = Infinity;
  for (const car of others) {
    const isInTheWay = Math.abs(car.offset - offset) < roomBeside(car) - 0.5;
    if (car.ahead <= 0 || !isInTheWay) continue;
    const keepAway = CAR_LENGTH + FOLLOWING_TIME * Math.max(speed, 0);
    const room = Math.max(car.ahead - keepAway, 0);
    // The same formula as for the corners: v² = v² there + 2 × braking × room.
    const safe = Math.sqrt(Math.max(car.speed, 0) ** 2 + 2 * braking * room);
    // Without moving a car cannot steer, so keep creeping towards a free lane.
    const isPassing = Math.abs(car.offset - lane) >= roomBeside(car) - 0.1;
    slowest = Math.min(slowest, isPassing ? Math.max(safe, CREEP) : safe);
  }
  return slowest;
}
