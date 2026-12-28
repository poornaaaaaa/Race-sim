/**
 * What the driver wants, with no mention of how they asked for it. The sim only
 * ever sees this, so a gamepad, AI driver or replay can replace the keyboard.
 */
export interface DriverInput {
  throttle: number; // 0 = off, 1 = fully pressed
  brake: number; // 0 = off, 1 = fully pressed
  steer: number; // -1 = full left, 0 = straight, 1 = full right
  reverse?: boolean; // asks for reverse gear, which needs a car that stands still
}
