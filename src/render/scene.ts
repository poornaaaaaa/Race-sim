import * as THREE from "three";

/** What the rest of the app needs in order to add objects and draw them. */
export interface View {
  scene: THREE.Scene;
  render: () => void;
}

const GROUND_SIZE = 200; // metres
const GRID_SQUARE = 5; // metres, so the 5 m box is exactly one square long

export function createView(container: HTMLElement): View {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#9ec5e8");

  // Field of view in degrees, aspect ratio, then the nearest and farthest
  // distances (in metres) that get drawn. resize() sets the real aspect ratio.
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  // Heading 0 faces +Z, so a negative z puts the camera behind the box.
  camera.position.set(6, 5, -10);
  camera.lookAt(0, 0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

  addGround(scene);
  addLight(scene);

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

    // Resizing clears the canvas, and there is no game loop yet to redraw it.
    render();
  }

  window.addEventListener("resize", resize);
  resize();

  return { scene, render };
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

function addLight(scene: THREE.Scene): void {
  // Shines from this position towards (0, 0, 0), like the sun. The uneven
  // numbers give each visible side of the box a different brightness.
  const sun = new THREE.DirectionalLight("#ffffff", 3);
  sun.position.set(5, 10, -3);
  scene.add(sun);
}
