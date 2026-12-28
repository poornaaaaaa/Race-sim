import { describe, expect, it } from "vitest";
import harbour from "../../data/tracks/harbour.json";
import { checkLayout } from "./check";
import { buildTrack } from "./track";

const withPoints = (points: number[][]) =>
  buildTrack({ ...harbour, name: "Test", points });

/** Points on a circle, driven anticlockwise. */
const circle = (radius: number) =>
  Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * 2 * Math.PI;
    return [radius * Math.cos(angle), -radius * Math.sin(angle)];
  });

describe("checkLayout", () => {
  it("measures a circle and finds nothing wrong", () => {
    const report = checkLayout(withPoints(circle(200)));
    expect(report.problems).toEqual([]);
    expect(report.length).toBeCloseTo(2 * Math.PI * 200, -1);
    expect(report.tightestRadius).toBeGreaterThan(180);
    expect(report.longestStraight).toBe(0);
  });

  it("finds a corner that is too tight, and says where", () => {
    const { problems } = checkLayout(withPoints(circle(12)));
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^The corner at \d+ m .* more than 14 m\.$/);
  });

  it("finds two parts of the lap that are too close", () => {
    // A long loop whose two sides are squeezed together in the middle.
    const { problems, tightestRadius } = checkLayout(
      withPoints([
        [0, 0], [60, 150], [90, 300], [60, 450], [0, 600],
        [-60, 750], [40, 860], [140, 750], [105, 600], [100, 450],
        [110, 300], [120, 150], [130, 0], [65, -90],
      ]),
    );
    expect(tightestRadius).toBeGreaterThan(14);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/m apart\. The barriers need 28 m\.$/);
  });

  it("finds a straight that runs across the start line", () => {
    const { longestStraight } = checkLayout(buildTrack(harbour));
    expect(longestStraight).toBeGreaterThan(300);
  });
});
