import { FRONT_WHEEL, REAR_WHEEL } from "./carShapes";

/** What one tyre does to the road at this moment. */
export interface TyreSpot {
  x: number;
  z: number;
  vx: number; // m/s, of the car
  vz: number;
  width: number; // metres
  slide: number; // 0 rolls cleanly, 1 slides completely
  isOnGrass: boolean;
}

export interface AxleSlide {
  slide: number;
  isOnGrass: boolean;
}

/** Where the four tyres touch the ground: front left, front right, rear ones. */
export function tyreSpots(
  car: { x: number; z: number; heading: number; vx: number; vz: number },
  axles: { frontAxleDistance: number; rearAxleDistance: number },
  front: AxleSlide,
  rear: AxleSlide,
): TyreSpot[] {
  const sin = Math.sin(car.heading);
  const cos = Math.cos(car.heading);
  const spot = (
    ahead: number,
    left: number,
    width: number,
    axle: AxleSlide,
  ): TyreSpot => ({
    // Forwards is (sin, cos) and left is (cos, -sin), as in the physics.
    x: car.x + sin * ahead + cos * left,
    z: car.z + cos * ahead - sin * left,
    vx: car.vx,
    vz: car.vz,
    width,
    ...axle,
  });
  return [
    [axles.frontAxleDistance, FRONT_WHEEL, front] as const,
    [-axles.rearAxleDistance, REAR_WHEEL, rear] as const,
  ].flatMap(([ahead, { offset, width }, axle]) => [
    spot(ahead, offset, width, axle),
    spot(ahead, -offset, width, axle),
  ]);
}
