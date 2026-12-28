import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const GLOW_WIDTH = 0.35; // 0 to 1, how far the glow reaches
// The sun is thousands of times brighter than a lamp. Its glow would cover half
// of the screen, so nothing counts as brighter than this.
const BRIGHTEST = 30;
const SMOOTH_EDGES = 4; // places that are measured in every pixel (MSAA)

export interface GlowSettings {
  glowStrength: number;
  glowStart: number; // how bright something must be to glow. White paper is 1
}

export interface Picture {
  setGlow: (settings: GlowSettings) => void;
  /** Without the glow the picture is faster to make. */
  showGlow: (isShown: boolean) => void;
  setSize: (width: number, height: number, pixelRatio: number) => void;
  render: () => void;
}

/**
 * Draws the scene and then changes the finished picture: post-processing. Very
 * bright places are blurred and added on top, like light inside a camera. This is
 * called bloom.
 */
export function createPicture(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): Picture {
  // A normal picture stops at white. Half floats keep numbers far above it, so
  // that a lamp can still be told apart from white paint.
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: SMOOTH_EDGES,
  });
  const composer = new EffectComposer(renderer, target);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0, GLOW_WIDTH, 1);
  limitBrightness(bloom.materialHighPassFilter);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  // Last, because it squeezes the light into what a screen can show.
  composer.addPass(new OutputPass());

  return {
    setGlow({ glowStrength, glowStart }) {
      bloom.strength = glowStrength;
      bloom.threshold = glowStart;
    },
    showGlow: (isShown) => (bloom.enabled = isShown),
    setSize(width, height, pixelRatio) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
    },
    render: () => composer.render(),
  };
}

/** A small change to the program that picks out the bright places. */
function limitBrightness(material: THREE.ShaderMaterial): void {
  const original = material.fragmentShader;
  material.fragmentShader = original.replace(
    "mix( outputColor, texel, alpha )",
    `mix( outputColor, min( texel, vec4( ${BRIGHTEST.toFixed(1)} ) ), alpha )`,
  );
  if (material.fragmentShader === original) {
    // An update of Three.js could rename things in there.
    console.warn("Could not limit the glow: the sun will be too bright");
  }
}
