import * as THREE from "three";
import { makeStrip, makeWall, type Strip } from "../sim/track/strip";
import { barrierOffset, type Track } from "../sim/track/track";

// Two surfaces at the same height flicker, so each one gets its own, in metres.
// The ground is at 0 and its grid at 0.01.
const GRASS_HEIGHT = 0.03;
const ROAD_HEIGHT = 0.05;
const KERB_HEIGHT = 0.06;
const LINE_HEIGHT = 0.07;

const GRASS_COLOUR = "#39633a";
const LINE_LENGTH = 0.5; // metres, along the road
const EDGE_LINE_WIDTH = 0.15; // metres
const BARRIER_HEIGHT = 1; // metres

/** Adds the road and everything along it: grass, kerbs, barriers and lines. */
export function addTrack(scene: THREE.Scene, track: Track): void {
  const { roadWidth, kerbWidth } = track.data;
  const edge = roadWidth / 2;
  const barrier = barrierOffset(track.data);

  addStrip(scene, makeStrip(track, barrier, edge, GRASS_HEIGHT), GRASS_COLOUR);
  addStrip(scene, makeStrip(track, -edge, -barrier, GRASS_HEIGHT), GRASS_COLOUR);
  addStrip(scene, makeStrip(track, edge, -edge, ROAD_HEIGHT), "#3c3f44");

  for (const side of [1, -1]) {
    // The left offset always comes first, or the band would face the ground.
    const band = (from: number, to: number): [number, number] =>
      side === 1 ? [to, from] : [-from, -to];

    const [lineLeft, lineRight] = band(edge - EDGE_LINE_WIDTH, edge);
    addStrip(scene, makeStrip(track, lineLeft, lineRight, KERB_HEIGHT), "#ffffff");

    // Red and white take turns, one piece each.
    const [kerbLeft, kerbRight] = band(edge, edge + kerbWidth);
    for (const [turn, color] of ["#d02020", "#ffffff"].entries()) {
      const kerb = makeStrip(track, kerbLeft, kerbRight, KERB_HEIGHT, (i) => {
        return track.samples[i].hasKerb && i % 2 === turn;
      });
      addStrip(scene, kerb, color);
    }

    const wall = makeWall(track, side * barrier, BARRIER_HEIGHT);
    addStrip(scene, wall, "#c9ced6", THREE.DoubleSide);
  }
  addStartLine(scene, track);
}

function addStrip(
  scene: THREE.Scene,
  strip: Strip,
  color: string,
  side: THREE.Side = THREE.FrontSide,
): void {
  const geometry = new THREE.BufferGeometry();
  // The numbers say how many values belong to one corner: x, y, z and u, v.
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(strip.positions, 3),
  );
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(strip.uvs, 2));
  geometry.setIndex(strip.indices);
  // A "normal" is the direction a surface faces. The light needs it.
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({ color, side });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

function addStartLine(scene: THREE.Scene, track: Track): void {
  const geometry = new THREE.PlaneGeometry(track.data.roadWidth, LINE_LENGTH);
  geometry.rotateX(-Math.PI / 2); // planes are created standing upright

  const line = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color: "#ffffff" }),
  );
  const start = track.samples[0];
  line.position.set(start.x, LINE_HEIGHT, start.z);
  line.rotation.y = start.heading;
  line.receiveShadow = true;
  scene.add(line);
}
