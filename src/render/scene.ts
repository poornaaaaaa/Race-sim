import * as THREE from "three";
import {
  createChaseCamera,
  FIELD_OF_VIEW,
  type CameraSettings,
  type CameraTarget,
} from "./chaseCamera";
import { addDaylight, type Daylight } from "./daylight";
import { createPicture } from "./glow";

export interface Quality {
  pixelRatio: number;
  shadowPixels: number;
  glow: boolean;
}

/** What the rest of the app needs in order to add objects and draw them. */
export interface View {
  scene: THREE.Scene;
  /** Moves the camera after the car. dt is the time since the last frame. */
  follow: (car: CameraTarget, dt: number) => void;
  /** Puts the camera straight behind the car, without a smooth turn. */
  snapCamera: () => void;
  /** Switches between the chase camera and the top-down one. */
  toggleCamera: () => void;
  /** Changes the time of day. */
  setDaylight: (daylight: Daylight) => void;
  /** Changes how much work the graphics card gets. */
  setQuality: (quality: Quality) => void;
  render: () => void;
}

// Reaching top speed takes well over 1 km, so leave plenty of room.
const GROUND_SIZE = 10_000; // metres
const GROUND_BY_DAY = "#4a5a4a";
const GROUND_BY_NIGHT = "#0c0e18"; // the floodlights do not reach it
const GRID_SQUARE = 5; // metres, so the 5 m car is exactly one square long

const TOP_DOWN_HEIGHT = 40; // metres above the ground

/** The grid shows speed and position in a place with nothing else to see. */
export function createView(
  container: HTMLElement,
  cameraSettings: CameraSettings,
  hasGrid: boolean,
): View {
  const scene = new THREE.Scene();

  // Field of view in degrees, aspect ratio, then the nearest and farthest
  // distances (in metres) that get drawn. resize() sets the real aspect ratio.
  // A nearest distance much below 0.5 makes the road flicker far away.
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.5, 1000);
  const chase = createChaseCamera(cameraSettings);

  // Smooth edges are made in glow.ts, before the picture reaches the screen.
  const renderer = new THREE.WebGLRenderer();
  container.appendChild(renderer.domElement);

  const groundMaterial = addGround(scene);
  if (hasGrid) addGrid(scene);
  const daylight = addDaylight(scene, renderer);
  const picture = createPicture(renderer, scene, camera);
  let maxPixelRatio = 1; // setQuality() sets the real one

  function setDaylight(settings: Daylight): void {
    daylight.set(settings);
    picture.setGlow(settings);
    groundMaterial.color.set(settings.isNight ? GROUND_BY_NIGHT : GROUND_BY_DAY);
  }

  function setQuality(quality: Quality): void {
    maxPixelRatio = quality.pixelRatio;
    daylight.setShadowPixels(quality.shadowPixels);
    picture.showGlow(quality.glow);
    setSize();
  }

  let isTopDown = false;

  function toggleCamera(): void {
    isTopDown = !isTopDown;
  }

  function follow(car: CameraTarget, dt: number): void {
    // Also from above, so that it is in the right place when switching back.
    const view = chase.update(car, dt);
    camera.fov = isTopDown ? FIELD_OF_VIEW : view.fieldOfView;
    // The camera caches its projection maths, so it must be told to redo it.
    camera.updateProjectionMatrix();

    if (isTopDown) {
      // Looking straight down, "up" cannot also be the up direction on screen,
      // so use +Z. The view does not turn with the car, which shows its path.
      camera.up.set(0, 0, 1);
      camera.position.set(car.x, TOP_DOWN_HEIGHT, car.z);
      camera.lookAt(car.x, 0, car.z);
      return;
    }

    camera.up.set(0, 1, 0);
    camera.position.set(view.x, view.y, view.z);
    camera.lookAt(car.x, 1, car.z);
  }

  function render(): void {
    daylight.follow(camera.position);
    picture.render();
  }

  function setSize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    const pixelRatio = Math.min(window.devicePixelRatio, maxPixelRatio);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    picture.setSize(width, height, pixelRatio);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  setSize();
  window.addEventListener("resize", () => {
    setSize();
    render(); // resizing clears the canvas, so avoid a blank flash
  });

  return {
    scene,
    follow,
    snapCamera: chase.snap,
    toggleCamera,
    setDaylight,
    setQuality,
    render,
  };
}

function addGround(scene: THREE.Scene): THREE.MeshStandardMaterial {
  // Nothing is ever below the ground, so draw it first (just after the sky) and
  // let everything else cover it. Water and grass then never flicker with it.
  const material = new THREE.MeshStandardMaterial({
    color: GROUND_BY_DAY,
    depthWrite: false,
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE),
    material,
  );
  ground.renderOrder = -1;
  // A plane is created standing upright, so tip it back to lie flat.
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  return material;
}

function addGrid(scene: THREE.Scene): void {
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
