import * as THREE from "three";
import { drawTexture } from "./canvas";

// The body has the colour of the dot on the mini-map. The rest is from STYLE.md.
const PAINT = "#ff5a3c";
const NIGHT = "#0c0f26";
const WHITE = "#f4f8ff";

const NUMBER = "58";
const SPONSOR = "SALTLIGHT"; // invented

/**
 * The picture that is wrapped round every part of the body. Its left and right
 * edges meet under the car, and its middle is the top. This is UV mapping: every
 * corner of the shape knows which place of the picture belongs to it.
 */
export function drawLivery(): THREE.Texture {
  const [width, height] = [512, 512];
  const texture = drawTexture(width, height, (pen) => {
    pen.fillStyle = PAINT;
    pen.fillRect(0, 0, width, height);
    // The same on both sides: dark underneath, with a thin white line above it.
    for (const isRight of [false, true]) {
      const band = (from: number, to: number, colour: string) => {
        const [left, right] = isRight ? [1 - to, 1 - from] : [from, to];
        pen.fillStyle = colour;
        pen.fillRect(left * width, 0, (right - left) * width, height);
      };
      band(0, 0.2, NIGHT);
      band(0.2, 0.212, WHITE);
    }
  });
  texture.anisotropy = 8;
  return texture;
}

/** The start number, for the fin. */
export function drawNumber(): THREE.Texture {
  return drawSign(256, 180, NUMBER, WHITE, 170);
}

/** The name on the back of the rear wing, which is what you see all the time. */
export function drawSponsor(): THREE.Texture {
  return drawSign(1024, 160, SPONSOR, NIGHT, 130);
}

/** Letters on a see-through background. */
function drawSign(
  width: number,
  height: number,
  text: string,
  colour: string,
  size: number,
): THREE.Texture {
  const texture = drawTexture(width, height, (pen) => {
    pen.fillStyle = colour;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.font = `italic 800 ${size}px system-ui, sans-serif`;
    pen.fillText(text, width / 2, height / 2 + size * 0.05, width * 0.96);
  });
  texture.anisotropy = 8;
  return texture;
}
