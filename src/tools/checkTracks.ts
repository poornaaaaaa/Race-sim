import carParams from "../data/cars/car01.json";
import worldData from "../data/world.json";
import { FIXED_DT } from "../loop";
import { PARKED, type CarState } from "../sim/car";
import { checkLayout } from "../sim/track/check";
import { barrierOffset, besideTrack, buildTrack } from "../sim/track/track";
import { stepWorld, type World } from "../sim/world";
import { TRACKS } from "../tracks";

const FRAME = 1000 / 60; // milliseconds that one frame at 60 fps may take
const TIMED_STEPS = 2400; // 20 seconds of driving

/** Checks every track in src/data/tracks/. Run it with `npm run check-tracks`. */
export function checkTracks(): { text: string; hasProblems: boolean } {
  const lines: string[] = [];
  let hasProblems = false;

  for (const [file, data] of Object.entries(TRACKS)) {
    const track = buildTrack(data);
    const report = checkLayout(track);
    const cost = physicsCost({ ...worldData, track });

    lines.push(
      `${data.name} (${file}.json)`,
      `  length            ${report.length.toFixed(0)} m`,
      `  tightest corner   ${report.tightestRadius.toFixed(0)} m radius, at ` +
        `${report.tightestAt.toFixed(0)} m`,
      `  longest straight  ${report.longestStraight.toFixed(0)} m`,
      `  physics           ${cost.toFixed(2)} ms of the ` +
        `${FRAME.toFixed(1)} ms in a 60 fps frame`,
      ...report.problems.map((problem) => `  PROBLEM: ${problem}`),
      report.problems.length === 0 ? "  No problems found" : "",
      "",
    );
    hasProblems ||= report.problems.length > 0;
  }
  return { text: lines.join("\n"), hasProblems };
}

/**
 * How many milliseconds the physics needs for one frame at 60 fps. The car
 * scrapes along a barrier, because that is the most work.
 */
function physicsCost(world: World): number {
  const [startLine] = world.track.samples;
  const beside = barrierOffset(world.track.data) - carParams.width / 2;
  let car: CarState = {
    ...PARKED,
    ...besideTrack(startLine, beside),
    heading: startLine.heading,
  };

  const before = performance.now();
  for (let i = 0; i < TIMED_STEPS; i++) {
    const input = { throttle: 0.3, brake: 0, steer: -0.2 };
    car = stepWorld(car, input, carParams, world, FIXED_DT);
  }
  const perStep = (performance.now() - before) / TIMED_STEPS;
  return perStep / (60 * FIXED_DT);
}
