import * as THREE from "three";
import type { TyreSpot } from "./tyreSpots";

export const MAX_PIECES = 4000; // for all tyres together. The oldest go first
const PIECE_LENGTH = 0.25; // metres
const HEIGHT = 0.075; // just above the road and its lines
const DARKNESS = 0.5; // 0 to 1, for a tyre that slides completely
const TOO_LITTLE = 0.02; // slide, below this nothing can be seen

/** The end of a mark, where the next piece joins on. */
interface End {
  x: number;
  z: number;
  corners?: number[]; // left x, y, z and right x, y, z
  slide: number;
}

export interface SkidMarks {
  /** Call once per drawn frame, always with the tyres in the same order. */
  update: (tyres: TyreSpot[]) => void;
  /** Ends all marks, so that no line is drawn to where the car appears next. */
  lift: () => void;
  mesh: THREE.Mesh;
}

/**
 * Dark ribbons behind sliding tyres. All of them share one shape with room for a
 * fixed number of pieces. When it is full, the oldest piece is overwritten: a
 * ring buffer. So the memory and the drawing time never grow.
 */
export function createSkidMarks(): SkidMarks {
  const positions = dynamic(new Float32Array(MAX_PIECES * 4 * 3), 3);
  // The fourth number is how dark the mark is at that corner.
  const colours = dynamic(new Float32Array(MAX_PIECES * 4 * 4), 4);
  const indices: number[] = [];
  for (let piece = 0; piece < MAX_PIECES; piece++) {
    const [oldLeft, oldRight, left, right] = [0, 1, 2, 3].map((i) => 4 * piece + i);
    indices.push(oldLeft, oldRight, left, left, oldRight, right);
  }

  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", positions);
  shape.setAttribute("color", colours);
  shape.setIndex(indices);
  const mesh = new THREE.Mesh(
    shape,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  mesh.frustumCulled = false; // its size changes all the time
  mesh.renderOrder = -1; // under the light patches of the lamps

  let next = 0; // the piece that is written next
  let ends: (End | undefined)[] = [];

  function update(tyres: TyreSpot[]): void {
    ends = tyres.map((tyre, i) => extend(ends[i], tyre));
  }

  function extend(end: End | undefined, tyre: TyreSpot): End | undefined {
    const { x, z, width, slide } = tyre;
    if (slide < TOO_LITTLE) return undefined;
    if (!end) return { x, z, slide };

    const alongX = x - end.x;
    const alongZ = z - end.z;
    const length = Math.hypot(alongX, alongZ);
    if (length < PIECE_LENGTH) return end; // wait until it is worth a piece

    // Across the way it moves, and not across the car: the car may be sideways.
    const acrossX = ((alongZ / length) * width) / 2;
    const acrossZ = ((-alongX / length) * width) / 2;
    const edge = (at: { x: number; z: number }) => [
      at.x + acrossX,
      HEIGHT,
      at.z + acrossZ,
      at.x - acrossX,
      HEIGHT,
      at.z - acrossZ,
    ];
    // Starting where the last piece ended leaves no gaps in a bend.
    const corners = edge(tyre);
    const start = end.corners ?? edge(end);
    write([...start, ...corners], end.corners ? end.slide : 0, slide);
    return { x, z, corners, slide };
  }

  function write(corners: number[], oldSlide: number, slide: number): void {
    positions.array.set(corners, next * 12);
    [oldSlide, oldSlide, slide, slide].forEach((s, corner) => {
      colours.array[next * 16 + corner * 4 + 3] = s * DARKNESS;
    });
    // Only this piece is sent to the graphics card, not all 4000.
    positions.addUpdateRange(next * 12, 12);
    colours.addUpdateRange(next * 16, 16);
    positions.needsUpdate = true;
    colours.needsUpdate = true;
    next = (next + 1) % MAX_PIECES;
  }

  return { update, lift: () => (ends = []), mesh };
}

function dynamic(array: Float32Array, size: number): THREE.BufferAttribute {
  return new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
}
