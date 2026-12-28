import * as THREE from "three";

/** Where the practice cones stand, in metres. Loaded from src/data/. */
export interface PracticeArea {
  slalom: { x: number; z: number; cones: number; spacing: number };
  circle: { x: number; z: number; cones: number; radius: number };
}

const CONE_HEIGHT = 0.7; // metres
const CONE_RADIUS = 0.25;

/** Adds the cones. They are only drawn: the car drives straight through them. */
export function addCones(scene: THREE.Scene, area: PracticeArea): void {
  const { slalom, circle } = area;
  const places: { x: number; z: number }[] = [];

  // A straight row ahead of the car, which starts at (0, 0) facing +Z.
  for (let i = 0; i < slalom.cones; i++) {
    places.push({ x: slalom.x, z: slalom.z + i * slalom.spacing });
  }

  for (let i = 0; i < circle.cones; i++) {
    const angle = (i / circle.cones) * 2 * Math.PI;
    places.push({
      x: circle.x + Math.sin(angle) * circle.radius,
      z: circle.z + Math.cos(angle) * circle.radius,
    });
  }

  // "Instancing" draws one shape in many places in a single go, which is much
  // cheaper than a separate object for each cone.
  const cones = new THREE.InstancedMesh(
    new THREE.ConeGeometry(CONE_RADIUS, CONE_HEIGHT, 16),
    new THREE.MeshStandardMaterial({ color: "#ffb000" }),
    places.length,
  );
  places.forEach(({ x, z }, i) => {
    // A cone's origin is halfway up, so lift it to stand on the ground.
    cones.setMatrixAt(
      i,
      new THREE.Matrix4().makeTranslation(x, CONE_HEIGHT / 2, z),
    );
  });
  cones.castShadow = true;
  scene.add(cones);
}
