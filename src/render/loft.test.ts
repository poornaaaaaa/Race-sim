import { describe, expect, it } from "vitest";
import { loft, type Skin } from "./loft";

/** Only right for a closed skin. It is negative if the faces point inwards. */
function volume({ positions, indices }: Skin): number {
  const corner = (i: number) => positions.slice(3 * i, 3 * i + 3);
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3).map(corner);
    sum +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return sum / 6;
}

describe("loft", () => {
  const round = { x: 0.4, y: 0.5, halfWidth: 0.3, halfHeight: 0.2, squareness: 2 };

  it("makes a closed pipe with its faces pointing outwards", () => {
    const pipe = loft([{ ...round, z: 1 }, { ...round, z: -1 }], 200);
    // The area of an ellipse is pi * a * b, times 2 m of length.
    expect(volume(pipe)).toBeCloseTo(Math.PI * 0.3 * 0.2 * 2, 3);
  });

  it("gets closer to a box when it is more square", () => {
    const boxy = { ...round, squareness: 40 };
    const pipe = loft([{ ...boxy, z: 1 }, { ...boxy, z: -1 }], 200);
    expect(volume(pipe)).toBeGreaterThan(0.6 * 0.4 * 2 * 0.97);
    expect(volume(pipe)).toBeLessThan(0.6 * 0.4 * 2);
  });

  it("runs the picture from the front to the back", () => {
    const { uvs, positions } = loft([
      { ...round, z: 1 },
      { ...round, z: 0.5 },
      { ...round, z: -1 },
    ]);
    positions.forEach((z, i) => {
      if (i % 3 !== 2) return;
      expect(uvs[2 * ((i - 2) / 3) + 1]).toBeCloseTo((1 - z) / 2, 9);
    });
  });
});
