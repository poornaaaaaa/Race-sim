import type { CarParams } from "../car";
import type { World } from "../world";
import type { RaceRules } from "./race";
import type { SlipstreamParams } from "./slipstream";
import { planSpeeds, type Limits } from "./speedPlan";

/** One computer driver, as written in src/data/race.json. */
export interface DriverData {
  skill: number; // 1 is normal, and more is faster
  lane: number; // metres left of the centre line
}

/**
 * Turns the drivers into a race. Without a qualifying, the fastest one starts at
 * the front and the player at the back, so there is always somebody to catch.
 */
export function createRules(
  world: World,
  carParams: CarParams, // the same car for every computer driver
  drivers: DriverData[],
  limits: Limits,
  player: CarParams,
  laps: number,
  lightsOut: number,
  slipstream: SlipstreamParams,
): RaceRules {
  const styleOf = ({ skill, lane }: DriverData) => {
    const own = {
      cornering: limits.cornering * skill,
      braking: limits.braking * skill,
    };
    const speeds = planSpeeds(world.track, own);
    return { speeds, pace: 1, lane, braking: own.braking };
  };

  const rivals = [...drivers]
    .sort((a, b) => b.skill - a.skill)
    .map((data) => ({
      params: carParams,
      style: styleOf(data),
      isPlayer: false,
    }));
  // The computer needs a style for the player's car too, for after the finish.
  const style = styleOf({ skill: 1, lane: 0 });
  const entrants = [...rivals, { params: player, style, isPlayer: true }];
  const grid = [...entrants.keys()];
  return { world, entrants, grid, laps, lightsOut, slipstream };
}
