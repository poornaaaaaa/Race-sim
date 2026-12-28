import * as THREE from "three";
import { drawTexture } from "./canvas";
import { createRandom } from "./random";
import type { TyreSpot } from "./tyreSpots";

export const MAX_PUFFS = 700;
const PUFFS_PER_SECOND = 130; // from one tyre that slides completely
const LIFE = 1.3; // seconds
const START_SIZE = 1.1; // metres
const GROWTH = 3.6; // metres per second
const RISE = 0.7; // m/s
const SPREAD = 0.9; // m/s, in every direction
const SCATTER = 0.35; // metres
const CARRIED = 0.2; // the share of the car's speed that the smoke keeps
const THICKNESS = 0.13; // 0 to 1, how much one new puff hides

const DAY_COLOUR = "#e4e8ef";
const NIGHT_COLOUR = "#b4bccd"; // it does not glow, so it has to be darker

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number; // seconds
  thickness: number;
}

export interface Smoke {
  update: (
    tyres: TyreSpot[],
    car: { vx: number; vz: number },
    dt: number,
  ) => void;
  setNight: (isNight: boolean) => void;
  points: THREE.Points;
}

/**
 * Tyre smoke from many soft round pictures: a particle system. Each one drifts,
 * grows and fades. Together they look like a cloud.
 */
export function createSmoke(picture: THREE.Texture | null): Smoke {
  const random = createRandom(9);
  const around = () => 2 * random() - 1; // -1 to 1
  let puffs: Puff[] = [];
  const due: number[] = []; // for every tyre, the part of a puff still to come

  const attribute = (size: number) =>
    new THREE.BufferAttribute(
      new Float32Array(MAX_PUFFS * size),
      size,
    ).setUsage(THREE.DynamicDrawUsage);
  const positions = attribute(3);
  const colours = attribute(4); // the fourth number is how thick the puff is
  const sizes = attribute(1);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", positions);
  shape.setAttribute("color", colours);
  shape.setAttribute("puffSize", sizes);

  const material = new THREE.PointsMaterial({
    map: picture,
    vertexColors: true,
    transparent: true,
    depthWrite: false, // or the corners of a puff would hide the ones behind it
  });
  // Three.js gives all points one size. This small change to its program for the
  // graphics card reads a size for every point instead.
  material.onBeforeCompile = (program) => {
    program.vertexShader = program.vertexShader.replace(
      "uniform float size;",
      "attribute float puffSize;\n#define size puffSize",
    );
  };
  const points = new THREE.Points(shape, material);
  points.frustumCulled = false;
  points.renderOrder = 1; // in front of the marks and the light patches

  function update(
    tyres: TyreSpot[],
    car: { vx: number; vz: number },
    dt: number,
  ): void {
    puffs = puffs.filter((puff) => (puff.age += dt) < LIFE);
    for (const puff of puffs) {
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.z += puff.vz * dt;
    }

    tyres.forEach((tyre, i) => {
      if (tyre.isOnGrass) return; // grass does not burn rubber
      // At 120 fps this is less than one puff per frame, so save up the parts.
      due[i] = (due[i] ?? 0) + tyre.slide * PUFFS_PER_SECOND * dt;
      for (; due[i] >= 1; due[i]--) {
        if (puffs.length >= MAX_PUFFS) puffs.shift();
        puffs.push({
          // Not all at one place, or you would see the single puffs in a row.
          x: tyre.x + SCATTER * around(),
          y: 0.25,
          z: tyre.z + SCATTER * around(),
          vx: car.vx * CARRIED + SPREAD * around(),
          vy: RISE * (0.5 + random()),
          vz: car.vz * CARRIED + SPREAD * around(),
          age: 0,
          thickness: THICKNESS * (0.4 + 0.6 * tyre.slide),
        });
      }
    });
    draw();
  }

  function draw(): void {
    puffs.forEach((puff, i) => {
      positions.setXYZ(i, puff.x, puff.y, puff.z);
      sizes.setX(i, START_SIZE + GROWTH * puff.age);
      const left = 1 - puff.age / LIFE;
      colours.setXYZW(i, 1, 1, 1, puff.thickness * left * left);
    });
    shape.setDrawRange(0, puffs.length);
    for (const changed of [positions, sizes, colours]) changed.needsUpdate = true;
  }
  shape.setDrawRange(0, 0);

  function setNight(isNight: boolean): void {
    material.color.set(isNight ? NIGHT_COLOUR : DAY_COLOUR);
  }
  return { update, setNight, points };
}

/** A round spot that gets thinner towards its edge. */
export function drawPuff(): THREE.Texture {
  return drawTexture(64, 64, (pen) => {
    const gradient = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgb(255 255 255 / 100%)");
    gradient.addColorStop(0.35, "rgb(255 255 255 / 55%)");
    gradient.addColorStop(0.7, "rgb(255 255 255 / 12%)");
    gradient.addColorStop(1, "rgb(255 255 255 / 0%)");
    pen.fillStyle = gradient;
    pen.fillRect(0, 0, 64, 64);
  });
}
