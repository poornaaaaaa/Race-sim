import type { Stretch } from "../looks";
import { lerp } from "../sim/math";
import { locate } from "../sim/track/locate";
import type { Point } from "../sim/track/spline";
import { barrierOffset, besideTrack, type Track } from "../sim/track/track";
import { isWithin } from "./placement";
import { createRandom } from "./random";

/** Where one rock or plant stands. Sizes are in metres. */
export interface RockSpot extends Point {
  turn: number; // radians
  radius: number;
  height: number;
}

export interface Rocks {
  towers: RockSpot[]; // wide, high and flat on top
  boulders: RockSpot[];
  shrubs: RockSpot[];
}

const NEAR_TOWERS = 60;
const FAR_TOWERS = 45;
const BOULDERS = 260;
const SHRUBS = 420;
const TOWER_FOOT = 1.4; // the foot is this much wider than the radius

// The rock beside the road: metres behind the barrier, and height.
const GORGE_SHAPE = [
  [3, 0],
  [3.6, 2.4],
  [4.5, 5],
  [7.5, 6],
  [8, 9],
  [8.5, 12],
  [13, 13.5],
  [13.6, 17],
  [14.5, 21],
  [20, 23],
  [30, 20],
  [48, 0],
];
export const GORGE_WIDTH = 48; // metres behind the barrier
const GORGE_STEP = 6; // metres along the track
const GORGE_FADE = 70; // metres over which the walls rise and end

/** Decides where all rocks go. The same track always gives the same ones. */
export function placeRocks(track: Track, gorge?: Stretch): Rocks {
  const random = createRandom(71);
  const { samples } = track;
  const barrier = barrierOffset(track.data);

  /** Tries random places until enough of them have room. */
  function scatter(
    count: number,
    make: () => { away: number; radius: number; height: number },
    footprint: number, // how much wider the foot is than the radius
    margin: number,
  ): RockSpot[] {
    const spots: RockSpot[] = [];
    for (let tries = 0; tries < count * 20 && spots.length < count; tries++) {
      const sample = samples[Math.floor(random() * samples.length)];
      const side = random() < 0.5 ? 1 : -1;
      const { away, radius, height } = make();
      const place = besideTrack(sample, side * (barrier + away));
      const turn = random() * 2 * Math.PI;
      const needed = barrier + margin + radius * footprint;
      const { offset, sample: nearest } = locate(track, place);
      // The place may be close to another part of the lap, or inside the gorge.
      const isInGorge =
        isWithin(samples[nearest].distance, gorge) &&
        Math.abs(offset) < barrier + GORGE_WIDTH + radius * footprint;
      if (Math.abs(offset) < needed || isInGorge) continue;
      spots.push({ ...place, turn, radius, height });
    }
    return spots;
  }

  const near = () => {
    const share = random();
    const radius = lerp(18, 60, share) * (0.8 + 0.4 * random());
    // Low close to the road and higher further away, to keep the view open.
    return { away: 60 + 420 * share, radius, height: lerp(14, 60, share) };
  };
  const far = () => ({
    away: 700 + 1300 * random(),
    radius: 90 + 190 * random(),
    height: 80 + 130 * random(),
  });
  const boulder = () => {
    const radius = 0.4 + 2.4 * random() ** 2;
    return { away: 3 + 70 * random() ** 2, radius, height: radius * 0.8 };
  };
  const shrub = () => {
    const radius = 0.4 + 0.7 * random();
    return { away: 2 + 60 * random() ** 1.5, radius, height: radius * 0.8 };
  };
  return {
    towers: [
      ...scatter(NEAR_TOWERS, near, TOWER_FOOT, 25),
      ...scatter(FAR_TOWERS, far, TOWER_FOOT, 300),
    ],
    boulders: scatter(BOULDERS, boulder, 1, 1),
    shrubs: scatter(SHRUBS, shrub, 1, 0.5),
  };
}

/** The rock walls, as triangles. Every layer of the rock is a list of corners. */
export function gorgeWalls(track: Track, { from, to }: Stretch): number[][][] {
  const random = createRandom(29);
  const barrier = barrierOffset(track.data);
  const every = Math.max(Math.round(GORGE_STEP / track.spacing), 1);
  const along = track.samples.filter(
    ({ distance }, i) => i % every === 0 && isWithin(distance, { from, to }),
  );
  const layers: number[][][] = GORGE_SHAPE.slice(1).map(() => []);

  for (const side of [1, -1]) {
    let tall = 1;
    const slices = along.map((sample) => {
      // Each slice is a bit like the one before, so the top edge goes up and down
      // slowly. Fully random heights would look like a saw.
      tall = Math.min(Math.max(tall + (random() - 0.5) * 0.35, 0.7), 1.35);
      const toEnd = Math.min(sample.distance - from, to - sample.distance);
      const share = Math.min(toEnd / GORGE_FADE, 1);
      const rise = share * share * (3 - 2 * share); // starts and ends softly
      return GORGE_SHAPE.map(([behind, height]) => {
        // Only ever away from the road, never closer to it.
        const rough = height === 0 ? 0 : 2 * random();
        const { x, z } = besideTrack(sample, side * (barrier + behind + rough));
        return [x, height * tall * rise, z];
      });
    });
    slices.slice(1).forEach((next, i) => {
      const last = slices[i];
      for (let row = 1; row < GORGE_SHAPE.length; row++) {
        const [a, b, c, d] = [last[row - 1], last[row], next[row - 1], next[row]];
        // A triangle is only seen from the side where its corners run
        // counterclockwise, and that is the other way round on the right.
        layers[row - 1].push(...(side === 1 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    });
  }
  return layers;
}
