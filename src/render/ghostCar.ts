import * as THREE from "three";
import { createWholeCar } from "./carShapes";

const COLOUR = "#19c8ff"; // the same as a new best lap on the display
const OPACITY = 0.4;
// Too close, the two cars would only be a mess of colours.
const HIDDEN_WITHIN = 3; // metres
const CLEAR_FROM = 9;

interface Pose {
  x: number;
  z: number;
  heading: number;
}

export interface GhostCar {
  /** Without a pose the ghost is hidden. */
  place: (ghost: Pose | undefined, car: { x: number; z: number }) => void;
  setVisible: (isVisible: boolean) => void;
}

/** Adds a see-through car. It has no shadow, because it is not really there. */
export function addGhostCar(
  scene: THREE.Scene,
  axles: { frontAxleDistance: number; rearAxleDistance: number },
): GhostCar {
  const shape = createWholeCar(axles);

  // You would see the far wheels and the inside through the near side. So draw
  // the car twice: first only how far away it is, and then its colour, but only
  // where it is the nearest surface.
  const depth = new THREE.Mesh(
    shape,
    new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }),
  );
  const material = new THREE.MeshStandardMaterial({
    color: COLOUR,
    emissive: COLOUR, // easy to see at night, but not bright enough to glow
    emissiveIntensity: 0.35,
    roughness: 0.5,
    transparent: true,
    depthWrite: false,
  });
  const surface = new THREE.Mesh(shape, material);
  depth.renderOrder = 2; // after the smoke, which is number 1
  surface.renderOrder = 3;

  const ghostCar = new THREE.Group();
  ghostCar.add(depth, surface);
  scene.add(ghostCar);

  let isAllowed = true;

  return {
    place(ghost, car) {
      const away = ghost ? Math.hypot(ghost.x - car.x, ghost.z - car.z) : 0;
      const fade = (away - HIDDEN_WITHIN) / (CLEAR_FROM - HIDDEN_WITHIN);
      ghostCar.visible = isAllowed && ghost !== undefined && fade > 0;
      if (!ghost) return;
      material.opacity = OPACITY * Math.min(Math.max(fade, 0), 1);
      ghostCar.position.set(ghost.x, 0, ghost.z);
      ghostCar.rotation.y = ghost.heading;
    },
    setVisible: (isVisible) => (isAllowed = isVisible),
  };
}
