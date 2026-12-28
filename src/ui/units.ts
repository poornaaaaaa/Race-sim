// The sim works in metres, seconds and radians. These conversions are only for
// showing values to people.

/** 1 m/s is 3600 metres an hour, which is 3.6 km/h. */
export function toKmh(metresPerSecond: number): number {
  return metresPerSecond * 3.6;
}

/** Half a turn is pi radians, or 180 degrees. */
export function toDegrees(radians: number): number {
  return (radians * 180) / Math.PI;
}
