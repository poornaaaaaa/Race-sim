import { describe, expect, it } from "vitest";
import { barrierOffset, buildTrack } from "./sim/track/track";
import { chooseTrack, TRACKS } from "./tracks";

describe("chooseTrack", () => {
  it("uses the name in the address, or the default track", () => {
    expect(chooseTrack("?track=track01")).toBe(TRACKS.track01);
    expect(chooseTrack("")).toBe(TRACKS.harbour);
  });
});

describe.each(Object.entries(TRACKS))("%s", (_, data) => {
  const track = buildTrack(data);

  it("has no corner so tight that its inside edge folds over", () => {
    const sharpest = Math.max(
      ...track.samples.map(({ curvature }) => Math.abs(curvature)),
    );
    expect(1 / sharpest).toBeGreaterThan(barrierOffset(data));
  });

  it("never comes so close to itself that the barriers would touch", () => {
    const { samples, length } = track;
    const needed = 2 * barrierOffset(data);
    for (const a of samples) {
      for (const b of samples) {
        const along = Math.abs(a.distance - b.distance);
        // Places that are near each other along the lap are allowed to be close.
        if (Math.min(along, length - along) < 3 * needed) continue;
        // One expect for each pair would take seconds, so only report failures.
        const gap = Math.hypot(a.x - b.x, a.z - b.z);
        if (gap < needed) expect(gap).toBeGreaterThan(needed);
      }
    }
  });
});
