import * as THREE from "three";
import { drawTexture } from "./canvas";
import { createRandom } from "./random";

// Both textures are nearly white, because they are multiplied with the colour of
// the ground. Their sizes are in metres: across the track, then along it.
const ASPHALT_TILE = [6, 6];
const VERGE_TILE = [8, 24];

/** Small stones in the road. */
export function createAsphalt(lapLength: number): THREE.Texture {
  const random = createRandom(3);
  const texture = drawTexture(256, 256, (pen) => {
    fill(pen, 215);
    for (let i = 0; i < 9000; i++) {
      const shade = 165 + 90 * random();
      pen.fillStyle = grey(shade);
      pen.fillRect(256 * random(), 256 * random(), 1.6, 1.6);
    }
  });
  return repeat(texture, ASPHALT_TILE, lapLength);
}

/**
 * Mown grass or raked sand, with lighter and darker stripes across the track. They
 * pass by at a steady beat, and that is what makes speed easy to see.
 */
export function createVerge(lapLength: number, darkStripe: number): THREE.Texture {
  const random = createRandom(4);
  const texture = drawTexture(128, 384, (pen) => {
    fill(pen, 250);
    pen.fillStyle = grey(250 * darkStripe);
    pen.fillRect(0, 0, 128, 192);
    for (let i = 0; i < 7000; i++) {
      pen.fillStyle = `rgb(0 0 0 / ${16 * random()}%)`;
      pen.fillRect(128 * random(), 384 * random(), 1.2, 3);
    }
  });
  return repeat(texture, VERGE_TILE, lapLength);
}

function grey(shade: number): string {
  return `rgb(${shade} ${shade} ${shade})`;
}

function fill(pen: CanvasRenderingContext2D, shade: number): void {
  pen.fillStyle = grey(shade);
  pen.fillRect(0, 0, pen.canvas.width, pen.canvas.height);
}

function repeat(
  texture: THREE.Texture,
  [across, along]: number[],
  lapLength: number,
): THREE.Texture {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  // A whole number of times per lap, so that it fits together at the start line.
  const times = Math.round(lapLength / along);
  texture.repeat.set(1 / across, times / lapLength);
  // We see the road at a very flat angle. Without this it turns into a blur.
  texture.anisotropy = 16;
  return texture;
}
