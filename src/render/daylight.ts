import * as THREE from "three";
import { SunLight } from "three/addons/lights/SunLight.js";
import { Sky } from "three/addons/objects/Sky.js";
import { sunDirection } from "./sun";

/** How one time of day looks. Loaded from src/data/light.json. */
export interface Daylight {
  sunHeight: number; // degrees above the horizon
  sunCompass: number; // degrees clockwise from north
  sunStrength: number;
  sunWarmth: number; // 0 is white, 1 is orange
  skyStrength: number; // how strongly the sky lights everything
  haze: number; // how dusty the air is
  exposure: number; // like the exposure of a camera: higher is brighter
}

const SKY_SIZE = 50_000; // metres, so that the car can never drive out of it
const WHITE = new THREE.Color("#ffffff");
const ORANGE = new THREE.Color("#ff8a3c");

// Shadows end this far from the camera. The picture that holds them has a fixed
// number of pixels, so a shorter distance makes sharper shadows.
const SHADOW_DISTANCE = 80; // metres
const SHADOW_PIXELS = 4096;

/**
 * Adds a sky and a sun that casts shadows. Returns a function that changes the
 * time of day.
 */
export function addDaylight(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
): (daylight: Daylight) => void {
  // Real light has a far wider range than a screen. Tone mapping squeezes it in,
  // so that bright places fade towards white instead of being cut off.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;

  const sky = new Sky();
  sky.scale.setScalar(SKY_SIZE);
  scene.add(sky);

  const sun = new SunLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_PIXELS, SHADOW_PIXELS);
  sun.shadow.camera.far = SHADOW_DISTANCE;
  scene.add(sun);

  // The same sky again, alone in its own scene. A picture of it in every
  // direction becomes the "environment", which lights and reflects in objects.
  const skyOnly = new THREE.Scene();
  const skyCopy = new Sky();
  skyCopy.material = sky.material;
  skyCopy.scale.copy(sky.scale);
  skyOnly.add(skyCopy);
  const generator = new THREE.PMREMGenerator(renderer);
  let environment: THREE.WebGLRenderTarget | undefined;

  return (daylight) => {
    const { x, y, z } = sunDirection(daylight.sunHeight, daylight.sunCompass);
    renderer.toneMappingExposure = daylight.exposure;

    sun.position.set(x, y, z); // only its direction counts
    sun.intensity = daylight.sunStrength;
    sun.color.lerpColors(WHITE, ORANGE, daylight.sunWarmth);

    const { sunPosition, turbidity, showSunDisc } = sky.material.uniforms;
    sunPosition.value.set(x, y, z);
    turbidity.value = daylight.haze;

    // Hide the sun while making the environment. The SunLight already gives its
    // light, so it would count twice and leave bright spots.
    showSunDisc.value = 0;
    const previous = environment;
    environment = generator.fromScene(skyOnly);
    showSunDisc.value = 1;

    scene.environment = environment.texture;
    scene.environmentIntensity = daylight.skyStrength;
    previous?.dispose(); // graphics memory is not freed automatically
  };
}
