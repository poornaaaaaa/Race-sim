import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Stretch } from "../looks";
import type { Track } from "../sim/track/track";
import type { Spot } from "./placement";
import { createRandom } from "./random";
import { gorgeWalls, placeRocks, type RockSpot } from "./rockPlaces";

// Rock that was laid down in layers, from the bottom to the top.
const LAYERS = ["#8a4327", "#a9552f", "#c57442", "#9c4c2c", "#d79a63", "#b5613a"];

const TOWER_SHAPES = 4; // different ones. More would hardly be noticed
const TOWER_SIDES = 13;
// The outline of a tower from the ground up: [radius, height], both as a share.
const TOWER_OUTLINE = [
  [1.4, 0],
  [1.12, 0.22],
  [1, 0.42],
  [0.97, 0.6],
  [0.86, 0.64],
  [0.84, 0.86],
  [0.74, 0.9],
  [0.7, 1],
  [0, 1.01],
];

/** Adds rock towers, the walls of the gorge, boulders, shrubs and cactuses. */
export function addCanyon(
  scene: THREE.Scene,
  track: Track,
  cactuses: (Spot & { size: number })[],
  gorge?: Stretch,
): void {
  const { towers, boulders, shrubs } = placeRocks(track, gorge);
  const rock = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
  });

  const shapes = Array.from({ length: TOWER_SHAPES }, (_, i) => createTower(i));
  shapes.forEach((shape, i) => {
    addRocks(scene, shape, rock, towers.filter((_, k) => k % TOWER_SHAPES === i));
  });
  if (gorge) scene.add(new THREE.Mesh(createRock(gorgeWalls(track, gorge)), rock));

  addRocks(scene, createLump(3, 0.3), plain("#a7603a"), boulders);
  addRocks(scene, createLump(8, 0.45), plain("#7d7a48"), shrubs);

  const cactusSpots = cactuses.map(({ x, z, heading, size }) => {
    return { x, z, turn: heading, radius: size, height: size };
  });
  addRocks(scene, createCactus(), plain("#5f7a48"), cactusSpots);
}

function plain(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 1 });
}

/** One shape at many places, in a single draw call. */
function addRocks(
  scene: THREE.Scene,
  shape: THREE.BufferGeometry,
  material: THREE.Material,
  spots: RockSpot[],
): void {
  const mesh = new THREE.InstancedMesh(shape, material, spots.length);
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  spots.forEach(({ x, z, turn, radius, height }, i) => {
    matrix.makeRotationY(turn).scale(size.set(radius, height, radius));
    mesh.setMatrixAt(i, matrix.setPosition(x, 0, z));
  });
  scene.add(mesh);
}

/**
 * Every layer has one colour, and every triangle its own direction. That gives the
 * rock hard edges.
 */
function createRock(layers: number[][][]): THREE.BufferGeometry {
  const colours = layers.flatMap((corners, i) => {
    const { r, g, b } = new THREE.Color(LAYERS[i % LAYERS.length]);
    return corners.flatMap(() => [r, g, b]);
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(layers.flat(2), 3),
  );
  shape.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  // No corner is shared, so this gives flat triangles.
  shape.computeVertexNormals();
  return shape;
}

/** A flat-topped tower of radius 1 and height 1. */
function createTower(seed: number): THREE.BufferGeometry {
  const random = createRandom(100 + seed);
  // The same bumps at every height, so that they become ridges.
  const ridges = Array.from({ length: TOWER_SIDES }, () => 0.8 + 0.4 * random());
  const rings = TOWER_OUTLINE.map(([radius, height]) =>
    ridges.map((ridge, i) => {
      const angle = (i / TOWER_SIDES) * 2 * Math.PI;
      const out = radius * ridge * (0.95 + 0.1 * random());
      return [Math.sin(angle) * out, height, Math.cos(angle) * out];
    }),
  );
  const layers = rings.slice(1).map((upper, ring) => {
    const lower = rings[ring];
    return ridges.flatMap((_, i) => {
      const next = (i + 1) % TOWER_SIDES;
      return [
        ...[lower[i], lower[next], upper[i]],
        ...[upper[i], lower[next], upper[next]],
      ];
    });
  });
  return createRock(layers);
}

/** A bumpy ball that sits in the ground, for boulders and shrubs. */
function createLump(seed: number, roughness: number): THREE.BufferGeometry {
  const random = createRandom(seed);
  const shape = new THREE.IcosahedronGeometry(1, 1);
  const position = shape.getAttribute("position");
  // The corners of neighbouring triangles lie on the same spot. They must move
  // together, or the ball would fall apart.
  const moved = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const key = [x, y, z].map((value) => value.toFixed(3)).join();
    const size = moved.get(key) ?? 1 - roughness * random();
    moved.set(key, size);
    position.setXYZ(i, x * size, y * size + 0.35, z * size);
  }
  shape.computeVertexNormals();
  return shape;
}

/** A tall cactus with two arms, 5 m high. */
function createCactus(): THREE.BufferGeometry {
  const stem = (radius: number, height: number, z: number, y: number) =>
    new THREE.CapsuleGeometry(radius, height, 3, 8).translate(0, y + height / 2, z);
  const elbow = (length: number, z: number, y: number) =>
    new THREE.CylinderGeometry(0.2, 0.2, length, 8)
      .rotateX(Math.PI / 2)
      .translate(0, y, z);
  return mergeGeometries([
    stem(0.32, 4.6, 0, 0),
    elbow(0.9, 0.55, 2),
    stem(0.2, 1.5, 0.95, 2.05),
    elbow(0.8, -0.5, 2.7),
    stem(0.2, 1.1, -0.85, 2.75),
  ].map((part) => part.toNonIndexed()));
}
