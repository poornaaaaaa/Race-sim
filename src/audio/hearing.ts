/** Where a car is and how it moves, as the ear needs it. */
export interface MovingCar {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

/** How another car sounds from where you sit. */
export interface Heard {
  volume: number; // 0 to 1
  pan: number; // -1 is the left ear and 1 is the right one
  pitch: number; // 1 is the true note, and more is higher
}

const SPEED_OF_SOUND = 343; // m/s
const FULL_WITHIN = 5; // metres, nearer than this it does not get louder
const GONE_AT = 180; // metres
const WIDEST = 0.85; // a real sound always reaches both ears a little

/** Works out how one car sounds to the driver of another one. */
export function hear(
  me: MovingCar & { heading: number },
  other: MovingCar,
): Heard {
  const awayX = other.x - me.x;
  const awayZ = other.z - me.z;
  const distance = Math.max(Math.hypot(awayX, awayZ), 0.01);

  // Twice as far away is half as loud. The second part ends it completely, or
  // you would hear every car on the whole track.
  const near = Math.min(FULL_WITHIN / distance, 1);
  const volume = near * Math.max(1 - distance / GONE_AT, 0);

  // How much of the way there points to my left. When both cars almost touch,
  // tiny movements would throw the sound from ear to ear, so it stays calmer.
  const left = awayX * Math.cos(me.heading) - awayZ * Math.sin(me.heading);
  const pan = (-left / Math.max(distance, FULL_WITHIN / 2)) * WIDEST;

  // The Doppler effect. Each wave from a car that comes closer has a shorter way
  // than the one before it, so they arrive faster: a higher note.
  const [dirX, dirZ] = [awayX / distance, awayZ / distance];
  const iComeCloser = me.vx * dirX + me.vz * dirZ;
  const itComesCloser = -(other.vx * dirX + other.vz * dirZ);
  const pitch =
    (SPEED_OF_SOUND + iComeCloser) / (SPEED_OF_SOUND - itComesCloser);
  return { volume, pan, pitch };
}
