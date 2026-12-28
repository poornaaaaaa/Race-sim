/** One slice through a body. Lengths are in metres. */
export interface Slice {
  z: number; // where it is along the car, forwards is positive
  x?: number; // the middle of the slice, 0 if left out
  y: number;
  halfWidth: number;
  halfHeight: number;
  /** 2 is an ellipse. Higher numbers are closer to a rectangle. */
  squareness?: number;
}

export interface Skin {
  positions: number[]; // x, y, z of every corner
  uvs: number[]; // round the slice from 0 to 1, and from front (0) to back (1)
  indices: number[]; // three corner numbers for every triangle
}

/**
 * Stretches a skin over slices that go from front to back: lofting. Each slice
 * gets the same number of corners, so corner 5 of one slice is always joined to
 * corner 5 of the next one. Both ends are closed.
 */
export function loft(slices: Slice[], around = 28): Skin {
  const skin: Skin = { positions: [], uvs: [], indices: [] };
  const front = slices[0].z;
  const length = front - slices[slices.length - 1].z;

  slices.forEach((slice, row) => {
    const { z, x = 0, y, halfWidth, halfHeight, squareness = 2.6 } = slice;
    // One corner more than needed. The last one is at the same place as the
    // first, but there the picture on the skin ends instead of starting.
    for (let i = 0; i <= around; i++) {
      // Starting at the bottom hides the seam under the car.
      const angle = (i / around) * 2 * Math.PI - Math.PI / 2;
      skin.positions.push(
        x + halfWidth * bulge(Math.cos(angle), squareness),
        y + halfHeight * bulge(Math.sin(angle), squareness),
        z,
      );
      skin.uvs.push(i / around, (front - z) / length);
    }
    if (row === 0) return;

    const here = row * (around + 1);
    const before = here - (around + 1);
    for (let i = 0; i < around; i++) {
      skin.indices.push(before + i, here + i, before + i + 1);
      skin.indices.push(before + i + 1, here + i, here + i + 1);
    }
  });

  closeEnd(skin, 0, around, true);
  closeEnd(skin, slices.length - 1, around, false);
  return skin;
}

/** Superellipse: pushes a circle out towards the corners of a square. */
function bulge(value: number, squareness: number): number {
  // Math.cos never gives exactly 0, and a small power makes a tiny number large.
  // The first and the last corner would then be at different places.
  if (Math.abs(value) < 1e-9) return 0;
  return Math.sign(value) * Math.abs(value) ** (2 / squareness);
}

/** Closes one end with triangles that all share the first corner. */
function closeEnd(
  skin: Skin,
  row: number,
  around: number,
  isFront: boolean,
): void {
  // Its own copy of the corners, or the light would bend round the sharp edge.
  const from = row * (around + 1);
  const start = skin.positions.length / 3;
  for (let i = 0; i < around; i++) {
    skin.positions.push(...skin.positions.slice(3 * (from + i), 3 * (from + i) + 3));
    skin.uvs.push(...skin.uvs.slice(2 * (from + i), 2 * (from + i) + 2));
  }
  for (let i = 1; i < around - 1; i++) {
    const [a, b] = isFront ? [i, i + 1] : [i + 1, i];
    skin.indices.push(start, start + a, start + b);
  }
}
