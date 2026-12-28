import * as THREE from "three";
import type { TrackLook } from "../looks";
import { locate } from "../sim/track/locate";
import { makeStrip } from "../sim/track/strip";
import { barrierOffset, besideTrack, type Track } from "../sim/track/track";
import { drawTexture } from "./canvas";
import { addCanyon } from "./canyon";
import { insideOf, placeScenery } from "./placement";
import { createRandom } from "./random";
import { addHarbourExtras, addScenery, type Glow } from "./scenery";

const LAMP_SPACING = 40; // metres along the track
const LAMP_HEIGHT = 14;
const POOL_SIZE = 44; // metres across, the light on the ground under a lamp
const POOL_HEIGHT = 0.09; // just above the road and its lines
const BUILDINGS = 170;
const BOATS = 45;

export interface Trackside {
  /** Switches the lamps, windows and light strips on or off. */
  setNight: (isNight: boolean) => void;
}

/** Adds everything beside the track, for the kind of place that the look names. */
export function addTrackside(
  scene: THREE.Scene,
  track: Track,
  look: TrackLook,
): Trackside {
  const places = placeScenery(track, look.gorge);
  const glowing = addScenery(scene, track, places);
  if (look.place === "canyon") {
    addCanyon(scene, track, places.trees, look.gorge);
  } else {
    glowing.push(...addHarbour(scene, track), ...addHarbourExtras(scene, places));
  }

  function setNight(isNight: boolean): void {
    for (const glow of glowing) glow(isNight);
  }
  return { setNight };
}

/** The water, the floodlights, the city and the boats. */
function addHarbour(scene: THREE.Scene, track: Track): Glow[] {
  addWater(scene, track);
  return [
    ...addLamps(scene, track),
    ...addLightStrips(scene, track),
    addBuildings(scene, track),
    addBoats(scene, track),
  ];
}

function addWater(scene: THREE.Scene, track: Track): void {
  // Just behind the barrier, all the way round the inside of the lap.
  const offset = insideOf(track) * (barrierOffset(track.data) + 0.5);
  const shore = track.samples.map((sample) => {
    const { x, z } = besideTrack(sample, offset);
    return new THREE.Vector2(x, -z); // rotating it flat turns -z back into z
  });
  const geometry = new THREE.ShapeGeometry(new THREE.Shape(shore));
  geometry.rotateX(-Math.PI / 2);

  const water = new THREE.Mesh(
    geometry,
    // Smooth, so that it reflects the sky and the glow of the city.
    new THREE.MeshStandardMaterial({
      color: "#0b2a3a",
      roughness: 0.12,
      metalness: 0.6,
    }),
  );
  water.position.y = 0.02;
  scene.add(water);
}

/** Floodlights on tall poles, taking turns on both sides of the track. */
function addLamps(scene: THREE.Scene, track: Track): Glow[] {
  const every = Math.round(LAMP_SPACING / track.spacing);
  const places = track.samples
    .filter((_, i) => i % every === 0)
    .map((sample, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      const { x, z } = besideTrack(
        sample,
        side * (barrierOffset(track.data) + 1.2),
      );
      return { x, z, turn: sample.heading, side };
    });

  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.2, LAMP_HEIGHT, 8),
    new THREE.MeshStandardMaterial({ color: "#5b6270", metalness: 0.6 }),
    places.length,
  );
  const lampMaterial = new THREE.MeshStandardMaterial({ color: "#dfe6f2" });
  const lamps = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.4, 0.9, 3),
    lampMaterial,
    places.length,
  );

  const matrix = new THREE.Matrix4();
  const heads: number[] = [];
  places.forEach(({ x, z, turn, side }, i) => {
    poles.setMatrixAt(i, matrix.makeTranslation(x, LAMP_HEIGHT / 2, z));
    // The lamps lean over the barrier, towards the road.
    const headX = x - Math.cos(turn) * side * 0.6;
    const headZ = z + Math.sin(turn) * side * 0.6;
    matrix.makeRotationY(turn).setPosition(headX, LAMP_HEIGHT, headZ);
    lamps.setMatrixAt(i, matrix);
    heads.push(headX, LAMP_HEIGHT, headZ);
  });
  scene.add(poles, lamps);

  const glowTexture = createGlowTexture();

  // Real lights would be far too slow for this many lamps. Bright patches on the
  // ground look nearly the same.
  const poolShape = new THREE.PlaneGeometry(POOL_SIZE, POOL_SIZE);
  poolShape.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(
    poolShape,
    new THREE.MeshBasicMaterial({
      map: glowTexture,
      color: "#cfe0ff",
      transparent: true,
      opacity: 0.06,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
    places.length,
  );
  places.forEach(({ x, z, turn, side }, i) => {
    // From the pole to the middle of its own half of the road.
    const reach = barrierOffset(track.data) - 2;
    const poolX = x - Math.cos(turn) * side * reach;
    const poolZ = z + Math.sin(turn) * side * reach;
    pools.setMatrixAt(i, matrix.makeTranslation(poolX, POOL_HEIGHT, poolZ));
  });
  scene.add(pools);

  // A soft round glow in front of every lamp, always turned to the camera.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(heads, 3));
  const glow = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map: glowTexture,
      color: "#dce8ff",
      size: 9, // metres
      transparent: true,
      opacity: 0.3, // the rest of the glow comes from glow.ts
      depthWrite: false,
      blending: THREE.AdditiveBlending, // light adds up
      fog: false,
    }),
  );
  scene.add(glow);

  return [
    (isOn) => {
      glow.visible = isOn;
      pools.visible = isOn;
      lampMaterial.emissive.set(isOn ? "#f4f8ff" : "#000000");
      lampMaterial.emissiveIntensity = 4;
    },
  ];
}

/** A thin line of light on top of both barriers. */
function addLightStrips(scene: THREE.Scene, track: Track): Glow[] {
  const offset = barrierOffset(track.data);
  return [
    // Brighter than white, so that they glow. Our eyes see pink as darker than
    // cyan, and so does the glow, so pink needs more to look the same.
    { side: insideOf(track), colour: "#19c8ff", strength: 2.7 }, // the water side
    { side: -insideOf(track), colour: "#ff4fa0", strength: 4.4 },
  ].map(({ side, colour, strength }) => {
    const middle = side * offset;
    const strip = makeStrip(track, middle + 0.12, middle - 0.12, 1.02);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(strip.positions, 3),
    );
    geometry.setIndex(strip.indices);
    const material = new THREE.MeshBasicMaterial();
    material.color.set(colour).multiplyScalar(strength);
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    return (isOn: boolean) => (mesh.visible = isOn);
  });
}

/** Simple towers around the outside of the lap, with some windows lit. */
function addBuildings(scene: THREE.Scene, track: Track): Glow {
  const random = createRandom(42);
  const material = new THREE.MeshStandardMaterial({
    color: "#4a5068",
    roughness: 0.7,
    map: createFacadeTexture(),
    emissive: "#ffffff",
    emissiveMap: createWindowTexture(random),
  });
  const buildings = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    material,
    BUILDINGS,
  );

  const matrix = new THREE.Matrix4();
  const { samples } = track;
  let placed = 0;
  // The limit only matters for a track with no room around it.
  for (let tries = 0; tries < BUILDINGS * 40 && placed < BUILDINGS; tries++) {
    const sample = samples[Math.floor(random() * samples.length)];
    const away = 60 + 260 * random() ** 1.5;
    const spot = besideTrack(sample, -insideOf(track) * away);
    const width = 14 + 22 * random();
    const depth = 14 + 22 * random();
    // The spot may be close to another part of the lap.
    if (Math.abs(locate(track, spot).offset) < 35 + Math.max(width, depth)) {
      continue;
    }
    // Low near the track and taller behind, like a skyline.
    const height = 8 + (away / 320) * 70 * random();
    matrix
      .makeRotationY(sample.heading)
      .scale(new THREE.Vector3(width, height, depth))
      .setPosition(spot.x, height / 2, spot.z);
    buildings.setMatrixAt(placed, matrix);
    placed++;
  }
  buildings.count = placed;
  scene.add(buildings);
  return (isOn) => (material.emissiveIntensity = isOn ? 1.1 : 0);
}

/** White boats on the water beside the barrier, with lit cabins. */
function addBoats(scene: THREE.Scene, track: Track): Glow {
  const random = createRandom(11);
  // Seen from above: a pointed bow at +Z and a flat back.
  const outline = new THREE.Shape([
    new THREE.Vector2(-1.8, 5),
    new THREE.Vector2(1.8, 5),
    new THREE.Vector2(1.8, -2),
    new THREE.Vector2(0, -7),
    new THREE.Vector2(-1.8, -2),
  ]);
  const hullShape = new THREE.ExtrudeGeometry(outline, {
    depth: 1.4,
    bevelEnabled: false,
  });
  hullShape.rotateX(-Math.PI / 2);
  const cabinShape = new THREE.BoxGeometry(2.4, 1.3, 4);
  cabinShape.translate(0, 2, -1.5);

  const hulls = new THREE.InstancedMesh(
    hullShape,
    new THREE.MeshStandardMaterial({ color: "#e9edf3", roughness: 0.3 }),
    BOATS,
  );
  const cabinMaterial = new THREE.MeshStandardMaterial({ color: "#39465c" });
  const cabins = new THREE.InstancedMesh(cabinShape, cabinMaterial, BOATS);

  const matrix = new THREE.Matrix4();
  const { samples } = track;
  let placed = 0;
  for (let tries = 0; tries < BOATS * 40 && placed < BOATS; tries++) {
    const sample = samples[Math.floor(random() * samples.length)];
    const away = barrierOffset(track.data) + 12 + 45 * random();
    const spot = besideTrack(sample, insideOf(track) * away);
    if (Math.abs(locate(track, spot).offset) < away - 1) continue;

    const size = 0.8 + 1.1 * random();
    matrix
      .makeRotationY(sample.heading + Math.PI / 2 + (random() - 0.5) * 0.4)
      .scale(new THREE.Vector3(size, size, size))
      .setPosition(spot.x, 0, spot.z);
    hulls.setMatrixAt(placed, matrix);
    cabins.setMatrixAt(placed, matrix);
    placed++;
  }
  hulls.count = placed;
  cabins.count = placed;
  scene.add(hulls, cabins);
  return (isOn) => {
    cabinMaterial.emissive.set(isOn ? "#ffcf87" : "#000000");
  };
}

function createGlowTexture(): THREE.Texture {
  return drawTexture(64, 64, (pen) => {
    const gradient = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgb(255 255 255 / 90%)");
    gradient.addColorStop(0.2, "rgb(255 255 255 / 35%)");
    gradient.addColorStop(1, "rgb(255 255 255 / 0%)");
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, 64, 64);
  });
}

// The windows of one side of a building. A window is one cell, in pixels.
const [columns, rows, cell] = [8, 16, 16];

/** Pale walls with dark windows, for the day. */
function createFacadeTexture(): THREE.Texture {
  return drawTexture(columns * cell, rows * cell, (pen) => {
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, columns * cell, rows * cell);
    pen.fillStyle = "#6f86a8";
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        pen.fillRect(column * cell + 3, row * cell + 4, cell - 6, cell - 8);
      }
    }
  });
}

/** A grid of windows. About a third are lit, in a few warm and cool colours. */
function createWindowTexture(random: () => number): THREE.Texture {
  const colours = ["#ffd9a0", "#ffe9c9", "#bcd4ff", "#ffb566"];
  return drawTexture(columns * cell, rows * cell, (pen) => {
    pen.fillStyle = "#000000";
    pen.fillRect(0, 0, columns * cell, rows * cell);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        if (random() > 0.35) continue;
        pen.fillStyle = colours[Math.floor(random() * colours.length)];
        pen.fillRect(column * cell + 3, row * cell + 4, cell - 6, cell - 8);
      }
    }
  });
}
