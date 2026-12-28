import type * as THREE from "three";
import { createSkidMarks } from "./skidMarks";
import { createSmoke, drawPuff } from "./smoke";
import { tyreSpots, type AxleSlide } from "./tyreSpots";

export interface SlidingCar {
  x: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  front: AxleSlide;
  rear: AxleSlide;
}

export interface TyreEffects {
  /** Call once per drawn frame, always with the cars in the same order. */
  update: (cars: SlidingCar[], dt: number) => void;
  setNight: (isNight: boolean) => void;
  show: (effects: { smoke: boolean; skidMarks: boolean }) => void;
  /** Call it when the cars are put somewhere else. */
  lift: () => void;
}

/** Adds the smoke and the skid marks that show where the tyres slide. */
export function addTyreEffects(
  scene: THREE.Scene,
  axles: { frontAxleDistance: number; rearAxleDistance: number },
): TyreEffects {
  const marks = createSkidMarks();
  const smoke = createSmoke(drawPuff());
  scene.add(marks.mesh, smoke.points);

  return {
    update(cars, dt) {
      const tyres = cars.flatMap((car) =>
        tyreSpots(car, axles, car.front, car.rear),
      );
      marks.update(tyres);
      smoke.update(tyres, dt);
    },
    setNight: smoke.setNight,
    show(effects) {
      marks.mesh.visible = effects.skidMarks;
      smoke.points.visible = effects.smoke;
    },
    lift: marks.lift,
  };
}
