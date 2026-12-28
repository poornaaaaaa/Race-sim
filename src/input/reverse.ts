import type { CarState } from "../sim/car";
import type { DriverInput } from "../sim/driverInput";
import { REVERSE } from "../sim/engine";

const STOPPED = 0.5; // m/s
// Without waiting a moment, braking hard to a stop would throw the car back.
const HOLD_TIME = 0.4; // seconds
const TOP_SPEED = 8; // m/s, about 29 km/h
const EASE_OFF = 3; // m/s, the throttle closes over the last part of that
const THROTTLE = 0.5; // backing up needs care, not power

/**
 * Lets two pedals control three things. Holding the brake of a car that stands
 * still makes it drive backwards. From then on the pedals swap: the brake drives
 * backwards and the throttle brakes, until the car stands still again.
 *
 * Call the function it returns once per physics step.
 */
export function createReverseAssist(): (
  pedals: DriverInput,
  car: CarState,
  dt: number,
) => DriverInput {
  let heldFor = 0; // seconds

  return (pedals, car, dt) => {
    const speed = Math.hypot(car.vx, car.vz);
    const wantsBack = pedals.brake > 0 && pedals.throttle === 0;

    if (car.gear !== REVERSE) {
      heldFor = wantsBack && speed < STOPPED ? heldFor + dt : 0;
      if (heldFor < HOLD_TIME) return pedals;
    } else if (pedals.throttle > 0) {
      heldFor = 0;
      if (speed < STOPPED) return pedals; // stopped, so drive forwards again
      return { ...pedals, throttle: 0, brake: pedals.throttle, reverse: true };
    }

    const room = Math.min(Math.max((TOP_SPEED - speed) / EASE_OFF, 0), 1);
    const throttle = wantsBack ? pedals.brake * THROTTLE * room : 0;
    return { ...pedals, throttle, brake: 0, reverse: true };
  };
}
