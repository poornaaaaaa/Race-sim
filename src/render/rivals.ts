import type * as THREE from "three";
import { blend } from "../carStatus";
import type { CarState } from "../sim/car";
import type { DriverInput } from "../sim/driverInput";
import { addCar, type CarLook } from "./carModel";

/** One other car at the last two physics steps. */
export interface Rival {
  before: CarState;
  now: CarState;
  input: DriverInput;
}

export interface Rivals {
  /** Draws them a fraction alpha between the steps. None hides them all. */
  place: (rivals: Rival[], alpha: number, frameTime: number) => void;
}

/** Adds the cars of the computer drivers, one for every look. */
export function addRivals(
  scene: THREE.Scene,
  axles: { frontAxleDistance: number; rearAxleDistance: number },
  looks: CarLook[],
): Rivals {
  const cars = looks.map((look) => {
    const car = addCar(scene, axles, { ...look, isSimple: true });
    car.setArrows(false);
    car.setVisible(false);
    return car;
  });

  function place(rivals: Rival[], alpha: number, frameTime: number): void {
    cars.forEach((car, i) => {
      const rival = rivals[i];
      car.setVisible(rival !== undefined);
      if (!rival) return;

      const { before, now, input } = rival;
      const { x, z, heading, wheelAngle, acceleration } = blend(before, now, alpha);
      car.place(x, z, heading, wheelAngle);
      const speed = now.vx * Math.sin(heading) + now.vz * Math.cos(heading);
      car.roll(speed, frameTime);
      car.tilt(acceleration);
      car.setBrakes(input.brake > 0);
    });
  }
  return { place };
}
