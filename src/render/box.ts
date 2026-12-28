import * as THREE from "three";

/**
 * Adds the box we will drive later.
 *
 * Input: the scene to add it to.
 * Result: a box 2 m wide (x), 1 m tall (y) and 5 m long (z), centred on
 * x = 0 and z = 0, with its underside touching the ground at y = 0.
 */
export function addBox(scene: THREE.Scene): void {
  const height = 1;
  const geometry = new THREE.BoxGeometry(2, height, 5);
  const material = new THREE.MeshStandardMaterial({ color: "tomato" });
  const box = new THREE.Mesh(geometry, material);

  // position is the box's centre, so raise it by half its height. Otherwise
  // the bottom half would be underground.
  box.position.set(0, height / 2, 0);

  scene.add(box);
}
