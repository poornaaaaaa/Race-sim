import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { loft, type Slice } from "./loft";

// The shapes of the car, in metres. The origin is the centre of mass at ground
// level, +Z is forwards and +X is left, as in the physics. The physics uses a car
// of 5 m by 2.1 m to hit the barriers, so nothing here may stick out of that.

export const WHEEL_RADIUS = 0.33;
export const FRONT_WHEEL = { width: 0.32, offset: 0.89 }; // offset to its middle
export const REAR_WHEEL = { width: 0.4, offset: 0.85 };

/** Pictures on flat surfaces. Each one lies just above the surface. */
export const FIN_SIGN = { width: 0.28, height: 0.2, x: 0.014, y: 0.75, z: -1.78 };
export const WING_SIGN = { width: 0.94, height: 0.15, y: 0.87, z: -2.473 };

/** All shapes of the body, one for each material. */
export interface BodyShapes {
  paint: THREE.BufferGeometry; // the picture of the livery fits round this
  carbon: THREE.BufferGeometry;
  accent: THREE.BufferGeometry;
  dark: THREE.BufferGeometry; // openings
  helmet: THREE.BufferGeometry;
  light: THREE.BufferGeometry;
}

const NOSE: Slice[] = [
  { z: 2.44, y: 0.2, halfWidth: 0.08, halfHeight: 0.035 },
  { z: 2.36, y: 0.215, halfWidth: 0.11, halfHeight: 0.055 },
  { z: 2.05, y: 0.265, halfWidth: 0.14, halfHeight: 0.085 },
  { z: 1.6, y: 0.345, halfWidth: 0.185, halfHeight: 0.135 },
  { z: 1.1, y: 0.41, halfWidth: 0.24, halfHeight: 0.19 },
  { z: 0.6, y: 0.43, halfWidth: 0.31, halfHeight: 0.23 },
  { z: 0.2, y: 0.435, halfWidth: 0.35, halfHeight: 0.255 },
  { z: -0.5, y: 0.43, halfWidth: 0.36, halfHeight: 0.27 },
  { z: -1.0, y: 0.38, halfWidth: 0.3, halfHeight: 0.24 },
  { z: -1.5, y: 0.33, halfWidth: 0.2, halfHeight: 0.17 },
  { z: -2.0, y: 0.31, halfWidth: 0.11, halfHeight: 0.1 },
  { z: -2.28, y: 0.31, halfWidth: 0.07, halfHeight: 0.07 },
];

const ENGINE_COVER: Slice[] = [
  { z: -0.55, y: 0.8, halfWidth: 0.13, halfHeight: 0.16 },
  { z: -0.75, y: 0.76, halfWidth: 0.16, halfHeight: 0.21 },
  { z: -1.1, y: 0.66, halfWidth: 0.17, halfHeight: 0.24 },
  { z: -1.5, y: 0.53, halfWidth: 0.13, halfHeight: 0.21 },
  { z: -1.9, y: 0.42, halfWidth: 0.07, halfHeight: 0.12 },
];

const SIDE_POD: Slice[] = [
  { z: 0.32, x: 0.53, y: 0.42, halfWidth: 0.19, halfHeight: 0.15, squareness: 4 },
  { z: 0.1, x: 0.53, y: 0.4, halfWidth: 0.23, halfHeight: 0.185, squareness: 4 },
  { z: -0.35, x: 0.51, y: 0.36, halfWidth: 0.23, halfHeight: 0.19, squareness: 3.4 },
  { z: -0.8, x: 0.42, y: 0.3, halfWidth: 0.19, halfHeight: 0.16, squareness: 3 },
  { z: -1.2, x: 0.28, y: 0.25, halfWidth: 0.13, halfHeight: 0.12, squareness: 2.6 },
  { z: -1.6, x: 0.16, y: 0.22, halfWidth: 0.07, halfHeight: 0.07, squareness: 2.6 },
];

export function createBody(axles: {
  frontAxleDistance: number;
  rearAxleDistance: number;
}): BodyShapes {
  const mirrored = (make: (side: 1 | -1) => THREE.BufferGeometry[]) => [
    ...make(1),
    ...make(-1),
  ];

  return {
    paint: merge([
      createLoft(NOSE),
      createLoft(ENGINE_COVER),
      ...mirrored((side) => [
        createLoft(SIDE_POD.map((s) => ({ ...s, x: side * (s.x ?? 0) }))),
      ]),
      createFin(),
    ]),
    carbon: merge([
      createFloor(),
      createHalo(),
      ...createFrontWing(),
      ...createRearWing(),
      ...mirrored((side) => [
        ...createArms(side, axles.frontAxleDistance, FRONT_WHEEL.offset, 0.17),
        ...createArms(side, -axles.rearAxleDistance, REAR_WHEEL.offset, 0.14),
        rod([side * 0.33, 0.62, 0.38], [side * 0.48, 0.7, 0.36], 0.012),
      ]),
    ]),
    accent: merge([
      // The flap of the rear wing, with a plate behind it for the name.
      createWing(0.96, 0.17, 0.5).translate(0, 0.9, -2.36),
      box(0.96, 0.17, 0.012, 0, 0.87, -2.463),
      ...mirrored((side) => [
        box(0.02, 0.2, 0.4, side * 1.01, 0.2, 2.28), // tip of the front wing
        box(0.12, 0.06, 0.07, side * 0.5, 0.71, 0.36), // mirror
      ]),
    ]),
    dark: merge([
      new THREE.SphereGeometry(1, 24, 12).scale(0.23, 0.05, 0.42).translate(0, 0.68, -0.14),
      new THREE.CircleGeometry(1, 24).scale(0.095, 0.115, 1).translate(0, 0.81, -0.545),
      ...mirrored((side) => [
        new THREE.CircleGeometry(1, 4, Math.PI / 4)
          .scale(0.21, 0.15, 1)
          .translate(side * 0.53, 0.42, 0.325),
      ]),
      box(0.27, 0.06, 0.02, 0, 0.84, -0.115), // visor
    ]),
    helmet: new THREE.SphereGeometry(0.145, 24, 16).translate(0, 0.83, -0.26),
    light: box(0.09, 0.13, 0.03, 0, 0.31, -2.285),
  };
}

/** Tyre, rim and the coloured ring. They are made lying along X, ready to roll. */
export function createWheel(width: number): {
  tyre: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  ring: THREE.BufferGeometry;
} {
  const half = width / 2;
  const inner = 0.2;
  // Half of the outline of a slice through the tyre. Turning it round makes the
  // tyre, like clay on a potter's wheel.
  const outline = [
    [inner, -half + 0.02],
    [inner + 0.03, -half],
    [WHEEL_RADIUS - 0.05, -half],
    [WHEEL_RADIUS - 0.015, -half + 0.02],
    [WHEEL_RADIUS, -half + 0.06],
    [WHEEL_RADIUS, half - 0.06],
    [WHEEL_RADIUS - 0.015, half - 0.02],
    [WHEEL_RADIUS - 0.05, half],
    [inner + 0.03, half],
    [inner, half - 0.02],
  ].map(([radius, along]) => new THREE.Vector2(radius, along));
  const onItsSide = Math.PI / 2; // from standing along Y to lying along X

  const spokes = Array.from({ length: 7 }, (_, i) =>
    box(width - 0.06, 0.17, 0.045, 0, 0.11, 0).rotateX((i / 7) * 2 * Math.PI),
  );
  const rings = [1, -1].map((side) =>
    // Three pieces with gaps, so that you can see the wheel turn.
    merge(
      [0, 1, 2].map((i) =>
        new THREE.RingGeometry(0.255, 0.275, 16, 1, (i * 2 * Math.PI) / 3, 1.5)
          .rotateY((side * Math.PI) / 2)
          .translate(side * (half + 0.002), 0, 0),
      ),
    ),
  );

  return {
    tyre: new THREE.LatheGeometry(outline, 48).rotateZ(onItsSide),
    rim: merge([
      ...spokes,
      new THREE.CylinderGeometry(0.05, 0.05, width - 0.02, 16).rotateZ(onItsSide),
      new THREE.CylinderGeometry(0.205, 0.205, 0.03, 32).rotateZ(onItsSide),
    ]),
    ring: merge(rings),
  };
}

/** The whole car as one shape, for a car that has only one colour. */
export function createWholeCar(axles: {
  frontAxleDistance: number;
  rearAxleDistance: number;
}): THREE.BufferGeometry {
  const wheelsAt = (z: number, size: { width: number; offset: number }) =>
    [1, -1].flatMap((side) =>
      Object.values(createWheel(size.width)).map((part) =>
        part.translate(side * size.offset, WHEEL_RADIUS, z),
      ),
    );
  return merge([
    ...Object.values(createBody(axles)),
    ...wheelsAt(axles.frontAxleDistance, FRONT_WHEEL),
    ...wheelsAt(-axles.rearAxleDistance, REAR_WHEEL),
  ]);
}

/** Joins shapes, so that everything with one material is one draw call. */
/**
 * Joins parts of different colours into one shape. Every corner remembers its
 * colour, so one material can draw them all, in a single order to the graphics
 * card.
 */
export function mergeColoured(
  parts: { shape: THREE.BufferGeometry; colour: string }[],
): THREE.BufferGeometry {
  return merge(
    parts.map(({ shape, colour }) => {
      const coloured = shape.clone();
      const { r, g, b } = new THREE.Color(colour);
      const { count } = shape.getAttribute("position");
      const colours = Array.from({ length: count }, () => [r, g, b]).flat();
      const attribute = new THREE.Float32BufferAttribute(colours, 3);
      coloured.setAttribute("color", attribute);
      return coloured;
    }),
  );
}

function merge(shapes: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Some shapes share corners between triangles and some do not. They can only
  // be joined if they all work in the same way.
  return mergeGeometries(
    shapes.map((shape) => (shape.index ? shape.toNonIndexed() : shape)),
  );
}

function createLoft(slices: Slice[]): THREE.BufferGeometry {
  const { positions, uvs, indices } = loft(slices);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function box(
  width: number,
  height: number,
  length: number,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry {
  return new THREE.BoxGeometry(width, height, length).translate(x, y, z);
}

/** A thin round bar between two places. */
function rod(from: number[], to: number[], radius: number): THREE.BufferGeometry {
  const start = new THREE.Vector3(...from);
  const way = new THREE.Vector3(...to).sub(start);
  const up = new THREE.Vector3(0, 1, 0); // how a cylinder is created
  const turn = new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize());
  const middle = start.addScaledVector(way, 0.5);
  return new THREE.CylinderGeometry(radius, radius, way.length(), 8)
    .applyQuaternion(turn)
    .translate(middle.x, middle.y, middle.z);
}

/** A flat outline seen from the side, made thick across the car. */
function sideways(outline: number[][], width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
    .translate(0, 0, -width / 2)
    .rotateY(-Math.PI / 2); // from thick along Z to thick along X
}

/** A wing with a round front edge. A larger angle lifts its back edge more. */
function createWing(span: number, chord: number, angle: number): THREE.BufferGeometry {
  const half = chord / 2;
  const thickness = 0.022;
  const outline = [
    [half, 0],
    [half - 0.01, thickness / 2],
    [0, thickness * 0.6],
    [-half, 0.003],
    [-half, -0.003],
    [0, -thickness * 0.8],
    [half - 0.01, -thickness / 2],
  ];
  return sideways(outline, span).rotateX(angle);
}

function createFin(): THREE.BufferGeometry {
  return sideways([[-0.9, 0.86], [-1.95, 0.86], [-1.95, 0.5], [-1.2, 0.55]], 0.02);
}

function createFloor(): THREE.BufferGeometry {
  // Seen from above, for the left half. It gets narrow to leave room for tyres.
  const edge = [[0.95, 0.2], [0.55, 0.68], [0.3, 0.76], [-0.85, 0.76], [-1.02, 0.6], [-1.95, 0.55]];
  const right = [...edge].reverse().map(([z, x]) => [z, -x]);
  const outline = [...edge, ...right].map(([z, x]) => new THREE.Vector2(x, -z));
  const floor = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth: 0.035,
    bevelEnabled: false,
  });
  return floor.rotateX(-Math.PI / 2).translate(0, 0.05, 0);
}

/** The bar that protects the head of the driver. */
function createHalo(): THREE.BufferGeometry {
  const hoop = new THREE.TorusGeometry(0.27, 0.025, 10, 28, Math.PI)
    .rotateX(Math.PI / 2)
    .scale(1, 1, 2)
    .translate(0, 0.93, -0.42);
  return merge([
    hoop,
    rod([0, 0.93, 0.12], [0, 0.64, 0.34], 0.018),
    rod([0.27, 0.93, -0.42], [0.24, 0.62, -0.62], 0.025),
    rod([-0.27, 0.93, -0.42], [-0.24, 0.62, -0.62], 0.025),
  ]);
}

function createFrontWing(): THREE.BufferGeometry[] {
  return [
    createWing(2.0, 0.24, 0.05).translate(0, 0.11, 2.36),
    ...[1, -1].flatMap((side) => [
      // The flaps leave the nose free.
      createWing(0.82, 0.15, 0.3).translate(side * 0.59, 0.155, 2.22),
      createWing(0.8, 0.13, 0.55).translate(side * 0.6, 0.215, 2.11),
      box(0.02, 0.12, 0.06, side * 0.1, 0.16, 2.36), // hangs from the nose
    ]),
  ];
}

function createRearWing(): THREE.BufferGeometry[] {
  return [
    createWing(0.96, 0.26, 0.2).translate(0, 0.84, -2.22),
    createWing(0.8, 0.15, 0.3).translate(0, 0.42, -2.2),
    sideways([[-2.02, 0.36], [-2.14, 0.36], [-2.26, 0.83], [-2.16, 0.83]], 0.025),
    ...[1, -1].map((side) =>
      sideways(
        [[-2.06, 0.97], [-2.47, 0.97], [-2.47, 0.6], [-2.34, 0.34], [-2.12, 0.34], [-2.06, 0.6]],
        0.02,
      ).translate(side * 0.49, 0, 0),
    ),
  ];
}

/** The bars that hold one wheel. */
function createArms(
  side: 1 | -1,
  axle: number, // z of the wheel
  offset: number, // x of the wheel
  body: number, // x where the bars leave the body
): THREE.BufferGeometry[] {
  const hub = side * (offset - 0.12);
  const inside = side * body;
  return [
    rod([inside, 0.42, axle + 0.2], [hub, 0.43, axle], 0.013),
    rod([inside, 0.42, axle - 0.2], [hub, 0.43, axle], 0.013),
    rod([inside, 0.24, axle + 0.22], [hub, 0.22, axle], 0.013),
    rod([inside, 0.24, axle - 0.22], [hub, 0.22, axle], 0.013),
    rod([inside, 0.44, axle], [hub, 0.24, axle], 0.013),
  ];
}
