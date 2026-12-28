import { besideTrack, type Track } from "./track";

/**
 * A flat band that follows the track, as plain lists of numbers. This is a mesh:
 * a list of corners (vertices) and a list of which three make each triangle.
 */
export interface Strip {
  positions: number[]; // x, y, z of every corner
  uvs: number[]; // metres across and along, so that textures do not stretch
  indices: number[]; // three corner numbers for every triangle
}

/** Makes a band between two offsets from the centre line. Left is positive. */
export function makeStrip(
  track: Track,
  leftOffset: number,
  rightOffset: number,
  height: number,
): Strip {
  const strip: Strip = { positions: [], uvs: [], indices: [] };
  const { samples } = track;

  samples.forEach((sample, i) => {
    const left = besideTrack(sample, leftOffset);
    const right = besideTrack(sample, rightOffset);
    strip.positions.push(left.x, height, left.z, right.x, height, right.z);
    strip.uvs.push(leftOffset, sample.distance, rightOffset, sample.distance);

    // Every sample adds two corners: left is even and right is odd. The last
    // sample joins back to the first, which closes the loop.
    const next = (i + 1) % samples.length;
    const [leftHere, rightHere] = [2 * i, 2 * i + 1];
    const [leftNext, rightNext] = [2 * next, 2 * next + 1];

    // The order matters. A triangle can only be seen from the side where its
    // corners run anticlockwise, and that has to be from above.
    strip.indices.push(leftHere, rightHere, leftNext);
    strip.indices.push(rightHere, rightNext, leftNext);
  });

  return strip;
}
