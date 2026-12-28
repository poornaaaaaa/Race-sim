/** Settings that give the tyre its behaviour. */
export interface TyreParams {
  tyreB: number; // how quickly force builds up with slip angle
  tyreC: number; // the shape: how far force drops after the peak
  minSlipSpeed: number; // m/s, the least forward speed used in slipAngle
}

/**
 * The angle between where a tyre points and where it is really going, in
 * radians. Speeds are measured along and across the wheel, not the car.
 *
 * It has the opposite sign to the slide, so that the force it leads to pushes
 * back: a tyre sliding left is pushed right.
 */
export function slipAngle(
  forwardSpeed: number,
  leftSpeed: number,
  tyre: TyreParams,
): number {
  // Near a standstill, tiny speeds in any direction would give huge angles that
  // jump around, and a parked car would shake.
  const alongWheel = Math.max(Math.abs(forwardSpeed), tyre.minSlipSpeed);
  return -Math.atan2(leftSpeed, alongWheel);
}

/**
 * The sideways force from a tyre in newtons, positive to the left. This is a
 * short version of the Pacejka magic formula: force rises with slip, peaks,
 * then drops. grip * load is the most the tyre can give.
 */
export function sidewaysForce(
  slip: number, // radians, from slipAngle
  grip: number, // no unit
  load: number, // N, the weight pressing the tyre onto the ground
  tyre: TyreParams,
): number {
  return grip * load * Math.sin(tyre.tyreC * Math.atan(tyre.tyreB * slip));
}
