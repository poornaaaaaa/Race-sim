import * as THREE from "three";
import type { CarForces } from "../sim/forces";
import { FRONT_COLOUR, REAR_COLOUR } from "../ui/colours";
import { createArrow, type Arrow } from "./arrow";
import {
  createBody,
  createWheel,
  FIN_SIGN,
  FRONT_WHEEL,
  REAR_WHEEL,
  WHEEL_RADIUS,
  WING_SIGN,
} from "./carShapes";
import { drawLivery, drawNumber, drawSponsor } from "./livery";

// Above the body, so the car never hides them.
const ARROW_HEIGHT = 1.15; // metres
const NEWTONS_PER_METRE = 1500; // of arrow: full front grip is about 3.4 m
// Radians of tilt per m/s² of acceleration, so 1 g tilts the body about 2°.
const TILT = 0.004;
// Far above white, so that the light glows at night when the driver brakes.
const BRAKE_LIGHT = 14;
const REAR_LIGHT = 0.8;

const TRAVEL_SECONDS = 0.3; // the line reaches where the car will be by then

export interface CarModel {
  /** Positive wheelAngle points the front wheels left, like in the sim. */
  place: (x: number, z: number, heading: number, wheelAngle: number) => void;
  /** Rolls the wheels for the time since the last frame. */
  roll: (forwardSpeed: number, dt: number) => void;
  /** Lifts the nose when accelerating and dips it when braking. */
  tilt: (acceleration: number) => void;
  /** Lights up the rear light. */
  setBrakes: (areOn: boolean) => void;
  /** Draws each axle's sideways force and the direction the car travels in. */
  showForces: (forces: CarForces) => void;
  /** Shows or hides the arrows and the travel line. */
  setArrows: (areVisible: boolean) => void;
}

/** Adds an open-wheel car, with the axles where the physics has them. */
export function addCar(
  scene: THREE.Scene,
  axles: { frontAxleDistance: number; rearAxleDistance: number },
): CarModel {
  // Everything goes in one group, so moving the group moves the whole car. Its
  // origin is the car's centre of mass, at ground level.
  const car = new THREE.Group();
  scene.add(car);

  const materials = createMaterials();
  const add = (
    parent: THREE.Object3D,
    shape: THREE.BufferGeometry,
    material: THREE.Material,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // A scene graph: parts inside a group move with it. The body can tilt without
  // the wheels, and the whole car moves with everything in it.
  const body = new THREE.Group();
  car.add(body);
  const shapes = createBody(axles);
  add(body, shapes.paint, materials.paint);
  add(body, shapes.carbon, materials.carbon);
  add(body, shapes.accent, materials.accent);
  add(body, shapes.dark, materials.dark);
  add(body, shapes.helmet, materials.accent);
  add(body, shapes.light, materials.light);
  addSigns(body);

  function addWheels(z: number, size: { width: number; offset: number }) {
    const { tyre, rim, ring } = createWheel(size.width);
    return [1, -1].map((side) => {
      const wheel = new THREE.Group();
      add(wheel, tyre, materials.rubber);
      add(wheel, rim, materials.metal);
      add(wheel, ring, materials.ring);
      wheel.position.set(side * size.offset, WHEEL_RADIUS, z);
      // Steer first and then roll. In the usual order a turned wheel wobbles.
      wheel.rotation.order = "YXZ";
      car.add(wheel);
      return wheel;
    });
  }
  const frontWheels = addWheels(axles.frontAxleDistance, FRONT_WHEEL);
  const wheels = [...frontWheels, ...addWheels(-axles.rearAxleDistance, REAR_WHEEL)];

  // Everything that explains the physics, so that it can be hidden together.
  const explanation = new THREE.Group();
  car.add(explanation);

  const frontArrow = addArrow(FRONT_COLOUR, axles.frontAxleDistance);
  const rearArrow = addArrow(REAR_COLOUR, -axles.rearAxleDistance);

  function addArrow(colour: string, z: number): Arrow {
    const arrow = createArrow(colour);
    arrow.object.position.set(0, ARROW_HEIGHT, z);
    explanation.add(arrow.object);
    return arrow;
  }

  // One metre long and starting at its own origin, so that stretching it makes
  // it grow forwards only.
  const travelGeometry = new THREE.BoxGeometry(0.08, 0.04, 1);
  travelGeometry.translate(0, 0, 0.5);
  const travelLine = new THREE.Mesh(
    travelGeometry,
    new THREE.MeshBasicMaterial({ color: "#ffffff" }),
  );
  travelLine.position.y = ARROW_HEIGHT;
  explanation.add(travelLine);

  function showForces(forces: CarForces): void {
    // In the car's own directions +X is left, which is also what a positive
    // force means. The front force acts across the wheels, so it turns with them.
    const wheelAngle = frontWheels[0].rotation.y;
    frontArrow.set(forces.front.sideways / NEWTONS_PER_METRE, wheelAngle);
    rearArrow.set(forces.rear.sideways / NEWTONS_PER_METRE, 0);

    const { forwardSpeed, leftSpeed } = forces;
    const length = Math.hypot(forwardSpeed, leftSpeed) * TRAVEL_SECONDS;
    travelLine.visible = length > 0.1; // a car standing still goes nowhere
    travelLine.scale.z = length;
    travelLine.rotation.y = Math.atan2(leftSpeed, forwardSpeed);
  }

  function setBrakes(areOn: boolean): void {
    materials.light.emissiveIntensity = areOn ? BRAKE_LIGHT : REAR_LIGHT;
  }

  function setArrows(areVisible: boolean): void {
    explanation.visible = areVisible;
  }

  let rolled = 0; // radians

  function roll(forwardSpeed: number, dt: number): void {
    // One radian of turning moves the car by one wheel radius. The whole turns
    // are thrown away, because a very large number would lose precision.
    rolled = (rolled + (forwardSpeed / WHEEL_RADIUS) * dt) % (2 * Math.PI);
    for (const wheel of wheels) wheel.rotation.x = rolled;
  }

  function tilt(acceleration: number): void {
    // Positive rotation.x is nose down. The body is inside the car's group, so
    // it tilts along the car whatever way the car faces.
    body.rotation.x = -acceleration * TILT;
  }

  function place(
    x: number,
    z: number,
    heading: number,
    wheelAngle: number,
  ): void {
    car.position.set(x, 0, z);
    car.rotation.y = heading;
    // Relative to the car, because the wheels are inside its group.
    for (const wheel of frontWheels) wheel.rotation.y = wheelAngle;
  }

  return { place, roll, tilt, setBrakes, showForces, setArrows };
}

function createMaterials() {
  return {
    paint: new THREE.MeshPhysicalMaterial({
      map: drawLivery(),
      metalness: 0.15,
      roughness: 0.35,
      clearcoat: 1, // a layer of varnish, which has its own sharp reflection
      clearcoatRoughness: 0.05,
    }),
    // Both sides, because the floor and the wings are thin.
    carbon: new THREE.MeshStandardMaterial({
      color: "#15171c",
      roughness: 0.4,
      side: THREE.DoubleSide,
    }),
    accent: new THREE.MeshPhysicalMaterial({
      color: "#dfe4ee",
      roughness: 0.3,
      clearcoat: 1,
    }),
    dark: new THREE.MeshStandardMaterial({ color: "#050608", roughness: 0.8 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#1b1c1f", roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({
      color: "#8b919e",
      metalness: 1,
      roughness: 0.3,
    }),
    ring: new THREE.MeshStandardMaterial({ color: "#19c8ff", roughness: 0.7 }),
    light: new THREE.MeshStandardMaterial({
      color: "#400000",
      emissive: "#ff0010",
      emissiveIntensity: REAR_LIGHT,
    }),
  };
}

/** The number on both sides of the fin, and the name on the rear wing. */
function addSigns(body: THREE.Group): void {
  function addSign(
    picture: THREE.Texture,
    { width, height }: { width: number; height: number },
  ): THREE.Mesh {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      // A cut-out instead of real transparency, which is slower.
      new THREE.MeshStandardMaterial({ map: picture, alphaTest: 0.5 }),
    );
    body.add(sign);
    return sign;
  }

  const number = drawNumber();
  for (const side of [1, -1]) {
    const sign = addSign(number, FIN_SIGN);
    sign.position.set(side * FIN_SIGN.x, FIN_SIGN.y, FIN_SIGN.z);
    sign.rotation.y = (side * Math.PI) / 2; // each faces its own way: not mirrored
  }
  const sponsor = addSign(drawSponsor(), WING_SIGN);
  sponsor.position.set(0, WING_SIGN.y, WING_SIGN.z);
  sponsor.rotation.y = Math.PI; // towards the camera behind the car
}
