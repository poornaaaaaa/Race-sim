import * as THREE from "three";
import { SunLight } from "three/addons/lights/SunLight.js";
import { Sky } from "three/addons/objects/Sky.js";
import type { TrackLook } from "../looks";
import type { GlowSettings } from "./glow";
import { createNightSky, NIGHT_HORIZON } from "./nightSky";
import { sunDirection } from "./sun";

/** How one time of day looks. Loaded from src/data/light.json. */
export interface Daylight extends GlowSettings {
  isNight: boolean; // floodlights take the place of the sun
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

// At night, everything far away fades into the glow at the horizon.
const NIGHT_FOG = new THREE.Fog(NIGHT_HORIZON, 150, 900); // metres

// Drawn before everything else, because the skies are behind everything.
const SKY_ORDER = -2;

export interface DaylightControls {
  set: (daylight: Daylight) => void;
  /** More pixels make sharper shadows, and more work. */
  setShadowPixels: (pixels: number) => void;
  /** Keeps the night sky around the camera. Call it before drawing. */
  follow: (camera: THREE.Vector3) => void;
}

/** Adds a sky and a sun that casts shadows. */
export function addDaylight(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  haze: TrackLook["dayHaze"], // dust in the air that hides what is far away
): DaylightControls {
  const dayFog = haze ? new THREE.Fog(haze.colour, haze.from, haze.to) : null;

  // Real light has a far wider range than a screen. Tone mapping squeezes it in,
  // so that bright places fade towards white instead of being cut off.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;

  const sky = new Sky();
  sky.scale.setScalar(SKY_SIZE);
  sky.renderOrder = SKY_ORDER;
  scene.add(sky);

  const sun = new SunLight();
  sun.castShadow = true;
  sun.shadow.camera.far = SHADOW_DISTANCE;
  scene.add(sun);

  // The same sky again, alone in its own scene. A picture of it in every
  // direction becomes the "environment", which lights and reflects in objects.
  const skyOnly = new THREE.Scene();
  const skyCopy = new Sky();
  skyCopy.material = sky.material;
  skyCopy.scale.copy(sky.scale);
  skyOnly.add(skyCopy);

  const nightSky = createNightSky();
  for (const part of nightSky.children) part.renderOrder = SKY_ORDER;
  scene.add(nightSky);
  const nightOnly = new THREE.Scene();
  nightOnly.add(createNightSky(), createCeilingLights());

  const generator = new THREE.PMREMGenerator(renderer);
  let environment: THREE.WebGLRenderTarget | undefined;

  function set(daylight: Daylight): void {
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
    environment = daylight.isNight
      ? generator.fromScene(nightOnly, 0, 0.1, 2000)
      : generator.fromScene(skyOnly);
    showSunDisc.value = 1;

    sky.visible = !daylight.isNight;
    nightSky.visible = daylight.isNight;
    scene.fog = daylight.isNight ? NIGHT_FOG : dayFog;

    scene.environment = environment.texture;
    scene.environmentIntensity = daylight.skyStrength;
    previous?.dispose(); // graphics memory is not freed automatically
  }

  function setShadowPixels(pixels: number): void {
    sun.shadow.mapSize.set(pixels, pixels);
    // The old picture keeps its size. Without one, a new one is made.
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }

  return {
    set,
    setShadowPixels,
    follow: (camera) => nightSky.position.copy(camera),
  };
}

/** Bright panels overhead. Only seen as reflections of floodlights in the car. */
function createCeilingLights(): THREE.Group {
  const lights = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ fog: false });
  material.color.set("#e8f0ff").multiplyScalar(12); // brighter than white
  for (const x of [-9, 9]) {
    for (const z of [-30, -10, 10, 30]) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(1, 0.5, 5), material);
      light.position.set(x, 12, z);
      lights.add(light);
    }
  }
  return lights;
}
