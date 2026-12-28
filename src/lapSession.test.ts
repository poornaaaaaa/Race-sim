import { describe, expect, it } from "vitest";
import type { BestLap, SavedLap } from "./bestLap";
import { createLapSession } from "./lapSession";
import { PARKED } from "./sim/car";
import { buildTrack } from "./sim/track/track";
import { TRACKS } from "./tracks";

const track = buildTrack(TRACKS.track01);
const DT = 1 / 120;

function start(saved?: SavedLap, mayBeSaved = true) {
  const saves: SavedLap[] = [];
  const bestLap: BestLap = { load: () => saved, save: (lap) => saves.push(lap) };
  const session = createLapSession(track, bestLap, () => mayBeSaved);
  let distance = 0;

  /** Follows the centre line at one speed. */
  function drive(metres: number, speed: number): void {
    for (const end = distance + metres; distance < end; ) {
      distance += speed * DT;
      const place = (distance / track.spacing) % track.samples.length;
      const from = track.samples[Math.floor(place)];
      const to = track.samples[(Math.floor(place) + 1) % track.samples.length];
      const share = place % 1;
      const x = from.x + (to.x - from.x) * share;
      const z = from.z + (to.z - from.z) * share;
      session.step({ ...PARKED, x, z, heading: from.heading, vz: speed }, DT);
    }
  }
  return { session, saves, drive };
}

describe("lap session", () => {
  it("has no ghost before the first lap is finished", () => {
    const { session, drive } = start();
    drive(200, 40);
    expect(session.gap()).toBeUndefined();
    expect(session.ghost(0)).toBeUndefined();
  });

  it("races against the lap that was just driven", () => {
    const { session, saves, drive } = start();
    drive(track.length + 1, 40);
    expect(saves).toHaveLength(1);
    drive(400, 50); // 8 s instead of 10 s
    expect(session.gap()).toBeCloseTo(-2, 1);
    // The ghost is 8 s into its lap at 40 m/s, so 80 m behind.
    const ghost = session.ghost(0);
    const expected = track.samples[Math.round(320 / track.spacing)];
    expect(ghost?.x).toBeCloseTo(expected.x, -1);
    expect(ghost?.z).toBeCloseTo(expected.z, -1);
  });

  it("keeps the faster ghost and does not save a slower lap", () => {
    const { session, saves, drive } = start();
    drive(track.length + 1, 40);
    drive(track.length, 20);
    drive(400, 40);
    expect(saves).toHaveLength(1);
    expect(session.gap()).toBeCloseTo(0, 1);
  });

  it("starts with the ghost of the last visit", () => {
    const first = start();
    first.drive(track.length + 1, 40);
    const { session, drive } = start(first.saves[0]);
    expect(session.ghost(0)).toBeUndefined(); // not before the car moves off
    drive(100, 40);
    expect(session.gap()).toBeCloseTo(0, 2);
  });

  it("makes a ghost even if the best lap has no recording", () => {
    const { session, saves, drive } = start({ seconds: 5 });
    drive(track.length + 100, 40);
    expect(session.laps().best).toBe(5);
    expect(session.gap()).toBeCloseTo(0, 1);
    expect(saves).toHaveLength(0);
  });

  it("does not save laps of a tuned car", () => {
    const { saves, drive } = start(undefined, false);
    drive(track.length + 1, 40);
    expect(saves).toHaveLength(0);
  });
});
