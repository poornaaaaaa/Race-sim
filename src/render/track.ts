import * as THREE from "three";
import { makeStrip, type Strip } from "../sim/track/strip";
import type { Track } from "../sim/track/track";

// Two surfaces at the same height flicker, so each one gets its own, in metres.
// The ground is at 0 and its grid at 0.01.
const GRASS_HEIGHT = 0.03;
const ROAD_HEIGHT = 0.05;
const LINE_HEIGHT = 0.07;

const LINE_LENGTH = 0.5; // metres, along the road

/** Adds the road, the grass beside it and the start line. */
export function addTrack(scene: THREE.Scene, track: Track): void {
  const { roadWidth, grassWidth } = track.data;
  const edge = roadWidth / 2;
  const barrier = edge + grassWidth;

  addStrip(scene, makeStrip(track, barrier, edge, GRASS_HEIGHT), "#5f8a4e");
  addStrip(scene, makeStrip(track, -edge, -barrier, GRASS_HEIGHT), "#5f8a4e");
  addStrip(scene, makeStrip(track, edge, -edge, ROAD_HEIGHT), "#3c3f44");
  addStartLine(scene, track);
}

function addStrip(scene: THREE.Scene, strip: Strip, color: string): void {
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

  const material = new THREE.MeshStandardMaterial({ color });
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
