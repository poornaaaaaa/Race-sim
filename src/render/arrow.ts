import * as THREE from "three";

const HEAD_LENGTH = 0.5; // metres
const HEAD_RADIUS = 0.22;
const SHAFT_WIDTH = 0.1;

export interface Arrow {
  object: THREE.Object3D;
  /** Points along +X, turned left by angle. A negative length points back. */
  set: (length: number, angle: number) => void;
}

/** An arrow with a solid shaft. Three.js's own arrows are too thin to see. */
export function createArrow(colour: string): Arrow {
  const object = new THREE.Group();
  // This material ignores light, so the colour matches the graph exactly.
  const material = new THREE.MeshBasicMaterial({
    color: colour,
    toneMapped: false, // keep the exact colour that the graph uses
  });

  // One metre long and starting at the origin, so scaling sets its length.
  const shaftGeometry = new THREE.BoxGeometry(1, SHAFT_WIDTH, SHAFT_WIDTH);
  shaftGeometry.translate(0.5, 0, 0);
  const shaft = new THREE.Mesh(shaftGeometry, material);

  // A cone is created pointing up, so tip it over to point along +X.
  const headGeometry = new THREE.ConeGeometry(HEAD_RADIUS, HEAD_LENGTH, 16);
  headGeometry.rotateZ(-Math.PI / 2);
  const head = new THREE.Mesh(headGeometry, material);
  object.add(shaft, head);

  function set(length: number, angle: number): void {
    const size = Math.abs(length);
    object.visible = size > 0.05; // too small to see, and it would flicker
    if (!object.visible) return;

    // Short arrows get a smaller head, so the head never outgrows the arrow.
    const headScale = Math.min(1, size / (2 * HEAD_LENGTH));
    const headLength = HEAD_LENGTH * headScale;
    head.scale.setScalar(headScale);
    head.position.x = size - headLength / 2;
    shaft.scale.x = size - headLength;
    object.rotation.y = length < 0 ? angle + Math.PI : angle;
  }

  return { object, set };
}
