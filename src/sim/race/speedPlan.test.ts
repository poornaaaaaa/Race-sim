import { describe, expect, it } from "vitest";
import harbour from "../../data/tracks/harbour.json";
import { buildTrack } from "../track/track";
import { planSpeeds } from "./speedPlan";

const track = buildTrack(harbour);
const limits = { cornering: 9, braking: 8 };
const speeds = planSpeeds(track, limits);

describe("planSpeeds", () => {
  it("never needs more sideways grip than allowed", () => {
    speeds.forEach((speed, i) => {
      const sideways = speed ** 2 * Math.abs(track.samples[i].curvature);
      expect(sideways).toBeLessThanOrEqual(limits.cornering + 1e-9);
    });
  });

  it("never needs more braking than allowed, also over the start line", () => {
    speeds.forEach((speed, i) => {
      const next = speeds[(i + 1) % speeds.length];
      const braking = (speed ** 2 - next ** 2) / (2 * track.spacing);
      expect(braking).toBeLessThanOrEqual(limits.braking + 1e-9);
    });
  });

  it("is faster for a driver who dares more", () => {
    const brave = planSpeeds(track, { cornering: 12, braking: 8 });
    brave.forEach((speed, i) => expect(speed).toBeGreaterThanOrEqual(speeds[i]));
  });
});
