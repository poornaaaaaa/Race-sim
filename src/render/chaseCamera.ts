import { angleBetween } from "../sim/math";
import { smooth } from "./smooth";

/** How the chase camera behaves. Loaded from src/data/camera.json. */
export interface CameraSettings {
  distance: number; // metres behind the car
  height: number; // metres above the ground
  turnRate: number; // per second, how quickly it turns after the car
  slide: number; // 0 looks where the car points, 1 looks where it is going
  pull: number; // metres it moves back for every g of acceleration
  widen: number; // degrees the view gets wider at high speed
  kerbShake: number; // metres
}

/** What the camera needs to know about the car. */
export interface CameraTarget {
  x: number;
  z: number;
  heading: number;
  forwardSpeed: number; // m/s
  leftSpeed: number; // m/s
  acceleration: number; // m/s²
  isOnKerb: boolean;
}

/** Where the camera is. It always looks at the car. */
export interface CameraView {
  x: number;
  y: number;
  z: number;
  fieldOfView: number; // degrees
}

export interface ChaseCamera {
  /** Call once per drawn frame. dt is the time since the last one. */
  update: (car: CameraTarget, dt: number) => CameraView;
  /** Goes straight behind the car next time, such as after a reset. */
  snap: () => void;
}

export const FIELD_OF_VIEW = 60; // degrees, when standing still
const FAST = 75; // m/s, where the view is at its widest
const PULL_RATE = 5; // per second
const SHAKE_RATE = 20; // per second, so it starts and stops quickly
const SHAKE_FULL_SPEED = 20; // m/s, slower than this shakes less
const GRAVITY = 9.81; // m/s²

// Below about this speed the direction of travel jumps around.
const MIN_TRAVEL_SPEED = 3; // m/s

/**
 * The angle from where the car points to where it is going, in radians. It uses
 * the size of the forward speed. So for a car that rolls backwards, such as after
 * hitting a wall, the camera stays behind it instead of flying round to its nose.
 */
export function slideAngle(forwardSpeed: number, leftSpeed: number): number {
  const along = Math.max(Math.abs(forwardSpeed), MIN_TRAVEL_SPEED);
  return Math.atan2(leftSpeed, along);
}

/** Follows the car. The settings may change while it runs. */
export function createChaseCamera(settings: CameraSettings): ChaseCamera {
  let angle: number | undefined; // the direction it looks in, seen from above
  let pull = 0; // metres
  let shake = 0; // 0 to 1
  let time = 0; // seconds

  function update(car: CameraTarget, dt: number): CameraView {
    const speed = Math.hypot(car.forwardSpeed, car.leftSpeed);

    const slide = slideAngle(car.forwardSpeed, car.leftSpeed);
    const target = car.heading + settings.slide * slide;
    // Smooth the gap instead of the angle itself, to always turn the short way.
    // The position is never smoothed: the camera would trail further behind the
    // faster the car goes.
    angle ??= target;
    angle += smooth(0, angleBetween(angle, target), settings.turnRate, dt);

    const wantedPull = (settings.pull * car.acceleration) / GRAVITY;
    pull = smooth(pull, wantedPull, PULL_RATE, dt);
    const distance = settings.distance + pull;

    const wantedShake = car.isOnKerb ? Math.min(speed / SHAKE_FULL_SPEED, 1) : 0;
    shake = smooth(shake, wantedShake, SHAKE_RATE, dt);
    time += dt;
    // Two waves that do not fit together never repeat in an obvious way.
    const wave = (Math.sin(time * 71) + Math.sin(time * 47)) / 2;

    return {
      // (sin, cos) of the angle points forwards, so subtracting it goes back.
      x: car.x - Math.sin(angle) * distance,
      y: settings.height + settings.kerbShake * shake * wave,
      z: car.z - Math.cos(angle) * distance,
      fieldOfView: FIELD_OF_VIEW + settings.widen * Math.min(speed / FAST, 1),
    };
  }

  function snap(): void {
    angle = undefined;
    pull = 0;
    shake = 0;
  }

  return { update, snap };
}
