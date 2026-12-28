// Shares of the rpm where the car shifts up. Below the first one everything is
// dark, and from the last one on everything is lit. That is a little early, to
// leave time to react.
const FIRST = 0.6;
const LAST = 0.97;

/** How many of the shift lights are on, from 0 to count. */
export function litLights(rpm: number, shiftRpm: number, count: number): number {
  const share = rpm / shiftRpm;
  if (share < FIRST) return 0;
  // The first light is on at FIRST already, so only the others are spread out.
  const step = (LAST - FIRST) / (count - 1);
  // The tiny extra makes up for rounding, or the last light could come on late.
  const lit = 1 + Math.floor((share - FIRST) / step + 1e-9);
  return Math.min(lit, count);
}
