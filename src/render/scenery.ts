import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Track } from "../sim/track/track";
import { drawTexture } from "./canvas";
import {
  BOARD_SPACING,
  STAND_SPACING,
  type Scenery,
  type Spot,
} from "./placement";
import { createRandom } from "./random";

// Every shape is made with +X towards the track and +Z along it. Its origin is
// on the ground. faceTrack() then turns it to fit its place.

const ROWS = 7; // of seats
const ROW_DEPTH = 1.3; // metres
const ROW_HEIGHT = 0.6;
const STAND_DEPTH = 10;
const ROOF_HEIGHT = 9;

const BOARD_HEIGHT = 1.2; // metres
const BOARD_BOTTOM = 1.08; // just above the barrier and its light strip

const START_ARCH_DISTANCE = 16; // metres after the start line
const START_ARCH_HEIGHT = 8;

// Invented names, for boards along the track.
const BRANDS = [
  { name: "TIDEWIRE", back: "#0b1030", front: "#19c8ff" },
  { name: "MOTH & MAST", back: "#f4f8ff", front: "#1a1440" },
  { name: "QUAY NINE RADIO", back: "#ff4fa0", front: "#14081a" },
  { name: "SALTLIGHT", back: "#0b1030", front: "#f4f8ff" },
];

export type Glow = (isOn: boolean) => void;

/**
 * Adds what every track has: grandstands, boards, tyres and marshal posts.
 * Returns functions that switch their lights on and off.
 */
export function addScenery(
  scene: THREE.Scene,
  track: Track,
  { boards, tyres, stands, marshals }: Scenery,
): Glow[] {
  addMany(scene, createTyres(), matte("#23252b"), tyres);
  addMany(scene, createStand(), matte("#6d7388"), stands);

  return [
    addBoards(scene, boards),
    addStartArch(scene, track),
    addPeople(scene, stands),
    addMarshals(scene, marshals),
  ];
}

/** Palms, and thin lights on the water side and under the roofs. */
export function addHarbourExtras(
  scene: THREE.Scene,
  { trees, posts, stands }: Scenery,
): Glow[] {
  addMany(scene, createTrunk(), matte("#6b5a48"), trees);
  addMany(scene, createLeaves(), matte("#3f7a4a", THREE.DoubleSide), trees);
  return [
    addLights(scene, createRoofLight(), "#ff4fa0", stands),
    addLights(scene, box(0.1, 0.9, 0.1, 0, 1.5), "#19c8ff", posts),
  ];
}

function matte(
  color: string,
  side: THREE.Side = THREE.FrontSide,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, side, roughness: 0.9 });
}

/** Puts something at a spot, with its +X side towards the track. */
function faceTrack(spot: Spot, size = 1): THREE.Matrix4 {
  const turn = spot.side === 1 ? spot.heading + Math.PI : spot.heading;
  return new THREE.Matrix4()
    .makeRotationY(turn)
    .scale(new THREE.Vector3(size, size, size))
    .setPosition(spot.x, 0, spot.z);
}

/**
 * Draws one shape at many places. The graphics card gets the shape once and a
 * list of places, so hundreds of them cost a single draw call: instancing.
 */
function addMany(
  scene: THREE.Scene,
  shape: THREE.BufferGeometry,
  material: THREE.Material,
  spots: (Spot & { size?: number })[],
): void {
  const mesh = new THREE.InstancedMesh(shape, material, spots.length);
  spots.forEach((spot, i) => mesh.setMatrixAt(i, faceTrack(spot, spot.size)));
  scene.add(mesh);
}

/** The same for things that only glow. They are gone when the lights are off. */
function addLights(
  scene: THREE.Scene,
  shape: THREE.BufferGeometry,
  color: string,
  spots: Spot[],
): Glow {
  const material = new THREE.MeshBasicMaterial({ color });
  addMany(scene, shape, material, spots);
  return (isOn) => material.color.set(isOn ? color : "#8d93a3");
}

function box(
  width: number,
  height: number,
  length: number,
  x: number,
  y: number,
  z = 0,
): THREE.BufferGeometry {
  return new THREE.BoxGeometry(width, height, length).translate(x, y, z);
}

/** Three piles of tyres. */
function createTyres(): THREE.BufferGeometry {
  const radius = 0.34;
  const piles = [-1, 0, 1].flatMap((pile) =>
    [0, 1, 2, 3, 4].map((level) =>
      new THREE.CylinderGeometry(radius, radius, 0.26, 12).translate(
        0,
        0.14 + level * 0.29, // a small gap shows where one tyre ends
        pile * 0.7,
      ),
    ),
  );
  return mergeGeometries(piles);
}

function createTrunk(): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(0.14, 0.26, 7, 7).translate(0, 3.5, 0);
}

/** Leaves that rise from the top of the trunk and then hang down. */
function createLeaves(): THREE.BufferGeometry {
  const leaves = 11;
  const corners: number[] = [];
  for (let i = 0; i < leaves; i++) {
    const turn = (i / leaves) * 2 * Math.PI;
    const place = (out: number, height: number, across: number) => [
      Math.cos(turn) * out - Math.sin(turn) * across,
      7 + height,
      Math.sin(turn) * out + Math.cos(turn) * across,
    ];
    const lift = i % 2 === 0 ? 0.9 : 0.4; // two layers look fuller than one
    const base = place(0, 0, 0);
    const left = place(1.4, lift, 0.38);
    const right = place(1.4, lift, -0.38);
    const tip = place(3, lift - 1.6, 0);
    corners.push(...base, ...left, ...right, ...left, ...tip, ...right);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(corners, 3));
  shape.computeVertexNormals();
  return shape;
}

/** Steps for the seats, a back wall and a roof. */
function createStand(): THREE.BufferGeometry {
  const back = -STAND_DEPTH / 2;
  const steps = Array.from({ length: ROWS }, (_, row) => {
    const depth = STAND_DEPTH - row * ROW_DEPTH;
    const y = (row + 1) * ROW_HEIGHT;
    return box(depth, ROW_HEIGHT, STAND_SPACING, back + depth / 2, y);
  });
  return mergeGeometries([
    ...steps,
    box(STAND_DEPTH, ROW_HEIGHT, STAND_SPACING, 0, ROW_HEIGHT / 2 - 0.3),
    box(0.3, ROOF_HEIGHT, STAND_SPACING, back + 0.15, ROOF_HEIGHT / 2),
    box(8, 0.3, STAND_SPACING, back + 4, ROOF_HEIGHT),
  ]);
}

function createRoofLight(): THREE.BufferGeometry {
  return box(0.15, 0.2, STAND_SPACING, -STAND_DEPTH / 2 + 8.1, ROOF_HEIGHT);
}

/** People as flat pictures, one long strip of them on every row of seats. */
function addPeople(scene: THREE.Scene, stands: Spot[]): Glow {
  const rows = Array.from({ length: ROWS }, (_, row) => {
    const strip = new THREE.PlaneGeometry(STAND_SPACING, 1.1);
    strip.rotateY(Math.PI / 2); // from facing +Z to facing +X
    const x = STAND_DEPTH / 2 - row * ROW_DEPTH - 0.8;
    strip.translate(x, (row + 1.5) * ROW_HEIGHT + 0.5, 0);
    // Every row uses its own part of the picture.
    const uv = strip.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setY(i, (row + uv.getY(i)) / ROWS);
    }
    return strip;
  });

  const picture = drawPeople();
  const material = new THREE.MeshStandardMaterial({
    map: picture,
    emissiveMap: picture,
    emissive: "#ffffff",
    alphaTest: 0.5, // cuts out the empty parts, without slow transparency
    roughness: 1,
  });
  addMany(scene, mergeGeometries(rows), material, stands);
  return (isOn) => (material.emissiveIntensity = isOn ? 0.15 : 0);
}

function drawPeople(): THREE.Texture {
  const random = createRandom(5);
  // Quiet colours. The bright ones are for things that matter to the driver.
  const clothes = ["#a9aebd", "#6d7796", "#4d7f94", "#94587a", "#3a4168", "#8f7358"];
  const skin = ["#f0c9a4", "#c68f63", "#8a5a3a", "#5c3b27"];
  const pick = (list: string[]) => list[Math.floor(random() * list.length)];
  const rowHeight = 32;

  return drawTexture(512, ROWS * rowHeight, (pen) => {
    for (let row = 0; row < ROWS; row++) {
      for (let x = 4; x < 500; x += 28) {
        if (random() < 0.15) continue; // an empty seat
        const top = row * rowHeight + 2 + 6 * random();
        pen.fillStyle = pick(clothes);
        pen.fillRect(x, top + 12, 20, (row + 1) * rowHeight - top - 12);
        pen.fillStyle = pick(skin);
        pen.fillRect(x + 5, top, 10, 12);
      }
    }
  });
}

/** All boards in one shape, because each one shows another part of the picture. */
function addBoards(scene: THREE.Scene, boards: Spot[]): Glow {
  const shapes = boards.map((spot, i) => {
    const board = new THREE.PlaneGeometry(BOARD_SPACING - 1, BOARD_HEIGHT);
    board.rotateY(Math.PI / 2);
    board.translate(0, BOARD_BOTTOM + BOARD_HEIGHT / 2, 0);
    board.applyMatrix4(faceTrack(spot));
    // Three of the same in a row, because at speed one is gone too quickly.
    const brand = Math.floor(i / 3) % BRANDS.length;
    const uv = board.getAttribute("uv");
    for (let corner = 0; corner < uv.count; corner++) {
      uv.setY(corner, 1 - (brand + 1 - uv.getY(corner)) / BRANDS.length);
    }
    return board;
  });
  if (shapes.length === 0) return () => {};

  const picture = drawTexture(1024, 160 * BRANDS.length, (pen) => {
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "italic 800 100px system-ui, sans-serif";
    BRANDS.forEach(({ name, back, front }, i) => {
      pen.fillStyle = back;
      pen.fillRect(0, 160 * i, 1024, 160);
      pen.fillStyle = front;
      pen.fillText(name, 512, 160 * i + 84, 960);
    });
  });
  return addSign(scene, mergeGeometries(shapes), picture);
}

/** A picture that glows at night. */
function addSign(
  scene: THREE.Scene,
  shape: THREE.BufferGeometry,
  picture: THREE.Texture,
): Glow {
  picture.anisotropy = 8; // keeps it sharp when seen from the side
  const material = new THREE.MeshStandardMaterial({
    map: picture,
    emissiveMap: picture,
    emissive: "#ffffff",
    side: THREE.DoubleSide,
  });
  scene.add(new THREE.Mesh(shape, material));
  return (isOn) => (material.emissiveIntensity = isOn ? 0.55 : 0);
}

/** An arch over the road with the name of the track. Its legs stand outside. */
function addStartArch(scene: THREE.Scene, track: Track): Glow {
  const sample = track.samples[Math.round(START_ARCH_DISTANCE / track.spacing)];
  const { roadWidth, grassWidth, name } = track.data;
  const legs = roadWidth / 2 + grassWidth + 2;

  // Made across the road along X, facing the cars that come from -Z.
  const frame = mergeGeometries([
    box(0.7, START_ARCH_HEIGHT, 0.7, legs, START_ARCH_HEIGHT / 2),
    box(0.7, START_ARCH_HEIGHT, 0.7, -legs, START_ARCH_HEIGHT / 2),
    box(2 * legs + 0.7, 2.4, 0.9, 0, START_ARCH_HEIGHT),
  ]);
  const sign = new THREE.PlaneGeometry(2 * legs - 2, 1.9);
  sign.rotateY(Math.PI);
  sign.translate(0, START_ARCH_HEIGHT, -0.5);

  const place = new THREE.Matrix4()
    .makeRotationY(sample.heading)
    .setPosition(sample.x, 0, sample.z);
  frame.applyMatrix4(place);
  sign.applyMatrix4(place);
  scene.add(new THREE.Mesh(frame, matte("#2a2f45")));

  const picture = drawTexture(2048, 128, (pen) => {
    pen.fillStyle = "#070a1c";
    pen.fillRect(0, 0, 2048, 128);
    pen.fillStyle = "#f4f8ff";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = "italic 800 92px system-ui, sans-serif";
    pen.fillText(name, 1024, 68, 1500);
    pen.fillStyle = "#19c8ff";
    pen.fillRect(0, 44, 230, 40);
    pen.fillStyle = "#ff4fa0";
    pen.fillRect(2048 - 230, 44, 230, 40);
  });
  return addSign(scene, sign, picture);
}

/** Small huts for the people who wave the flags, with a lit window. */
function addMarshals(scene: THREE.Scene, marshals: Spot[]): Glow {
  const hut = mergeGeometries([
    box(2.2, 2.3, 2.2, 0, 1.15),
    box(2.8, 0.15, 2.8, 0, 2.4),
  ]);
  addMany(scene, hut, matte("#dfe4ee"), marshals);
  return addLights(scene, box(0.05, 0.8, 1.6, 1.12, 1.6), "#ffcf87", marshals);
}
