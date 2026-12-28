import * as THREE from "three";

/** What the rest of the app needs in order to add objects and draw them. */
export interface View {
  scene: THREE.Scene;
  /** Puts the camera behind an object at (x, z) that faces heading. */
  follow: (x: number, z: number, heading: number) => void;
  render: () => void;
}

// Reaching top speed takes well over 1 km, so leave plenty of room.
const GROUND_SIZE = 10_000; // metres
const GRID_SQUARE = 5; // metres, so the 5 m box is exactly one square long

const CAMERA_DISTANCE = 10; // metres behind the box
const CAMERA_HEIGHT = 4; // metres above the ground

export function createView(container: HTMLElement): View {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#9ec5e8");

  // Field of view in degrees, aspect ratio, then the nearest and farthest
  // distances (in metres) that get drawn. resize() sets the real aspect ratio.
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

  addGround(scene);
  addLights(scene);

  function follow(x: number, z: number, heading: number): void {
    // (sin, cos) of the heading points forwards, so subtracting it goes back.
    camera.position.set(
      x - Math.sin(heading) * CAMERA_DISTANCE,
      CAMERA_HEIGHT,
      z - Math.cos(heading) * CAMERA_DISTANCE,
    );
    camera.lookAt(x, 1, z);
  }

  function render(): void {
    renderer.render(scene, camera);
  }

  function resize(): void {
    // Capped at 2 because sharper than that costs a lot and is hard to see.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    camera.aspect = window.innerWidth / window.innerHeight;
    // The camera caches its projection maths, so it must be told to redo it.
    camera.updateProjectionMatrix();

    // Resizing clears the canvas, so redraw now to avoid a blank flash.
    render();
  }

  follow(0, 0, 0);
  window.addEventListener("resize", resize);
  resize();

  return { scene, follow, render };
}

function addGround(scene: THREE.Scene): void {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    new THREE.MeshStandardMaterial({ color: "#4a5a4a" }),
  );
  // A plane is created standing upright, so tip it back to lie flat.
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const grid = new THREE.GridHelper(
    GROUND_SIZE,
    GROUND_SIZE / GRID_SQUARE,
    "#ffffff",
    "#8a9a8a",
  );
  // Two surfaces at the same height flicker ("z-fighting"), so lift it 1 cm.
  grid.position.y = 0.01;
  scene.add(grid);
}

function addLights(scene: THREE.Scene): void {
  // Shines from this position towards (0, 0, 0), like the sun. The uneven
  // numbers give each visible side of the box a different brightness.
  const sun = new THREE.DirectionalLight("#ffffff", 2);
  sun.position.set(5, 10, -3);
  scene.add(sun);

  // Soft light from every direction. With the sun alone, any side of the box
  // facing away from it is completely black.
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a9a8a", 1.5));
}
