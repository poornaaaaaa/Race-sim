import * as THREE from "three";
import { createRandom } from "./random";

const RADIUS = 900; // metres. It moves along with the camera
const STARS = 700;

export const NIGHT_HORIZON = new THREE.Color("#2b2550"); // the glow of a city
const NIGHT_TOP = new THREE.Color("#03040c");

/** A dark sky that glows near the horizon, with stars. */
export function createNightSky(): THREE.Group {
  const dome = new THREE.SphereGeometry(RADIUS, 32, 24);
  const heights = dome.getAttribute("position");
  const colours: number[] = [];
  const colour = new THREE.Color();
  for (let i = 0; i < heights.count; i++) {
    // 0 at the horizon and 1 straight up. The root makes the glow stay low.
    const height = Math.max(heights.getY(i) / RADIUS, 0) ** 0.5;
    colour.lerpColors(NIGHT_HORIZON, NIGHT_TOP, height);
    colours.push(colour.r, colour.g, colour.b);
  }
  dome.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));

  const sky = new THREE.Group();
  sky.add(
    new THREE.Mesh(
      dome,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide, // we look at it from the inside
        depthWrite: false, // everything else is in front of the sky
        fog: false,
      }),
    ),
  );

  const random = createRandom(7);
  const places: number[] = [];
  for (let i = 0; i < STARS; i++) {
    const round = random() * 2 * Math.PI;
    const up = 0.12 + 0.88 * random(); // none in the glow at the horizon
    const flat = Math.sqrt(1 - up ** 2);
    places.push(
      Math.cos(round) * flat * RADIUS * 0.98,
      up * RADIUS * 0.98,
      Math.sin(round) * flat * RADIUS * 0.98,
    );
  }
  const stars = new THREE.BufferGeometry();
  stars.setAttribute("position", new THREE.Float32BufferAttribute(places, 3));
  sky.add(
    new THREE.Points(
      stars,
      new THREE.PointsMaterial({
        color: "#aab4d8",
        size: 1.6,
        sizeAttenuation: false, // stars are the same size however far away
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  return sky;
}
