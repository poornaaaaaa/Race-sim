import * as THREE from "three";
import type { CarForces } from "../sim/forces";
import { FRONT_COLOUR, REAR_COLOUR } from "../ui/colours";
import { createArrow, type Arrow } from "./arrow";

// Only for looks, in metres. The physics does not use any of these. The body is
// narrow so that it does not hide the front wheels from the chase camera.
const BODY = { width: 1.2, height: 0.6, length: 5 };
const GROUND_CLEARANCE = 0.15;
const WHEEL_RADIUS = 0.33;
const WHEEL_WIDTH = 0.3;
const WHEEL_OFFSET = 0.9; // from the middle of the car to the middle of a wheel

// Above the body, so the car never hides them.
const ARROW_HEIGHT = 0.9; // metres
const NEWTONS_PER_METRE = 1500; // of arrow: full front grip is about 3.4 m
// Radians of tilt per m/s² of acceleration, so 1 g tilts the body about 2°.
const TILT = 0.004;
const TRAVEL_SECONDS = 0.3; // the line reaches where the car will be by then

export interface CarModel {
  /** Positive wheelAngle points the front wheels left, like in the sim. */
  place: (x: number, z: number, heading: number, wheelAngle: number) => void;
  /** Lifts the nose when accelerating and dips it when braking. */
  tilt: (acceleration: number) => void;
  /** Draws each axle's sideways force and the direction the car travels in. */
  showForces: (forces: CarForces) => void;
}

/** Adds a box with four wheels, with the axles where the physics has them. */
export function addCar(
  scene: THREE.Scene,
  axles: { frontAxleDistance: number; rearAxleDistance: number },
): CarModel {
  // Everything goes in one group, so moving the group moves the whole car. Its
  // origin is the car's centre of mass, at ground level.
  const car = new THREE.Group();
  scene.add(car);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(BODY.width, BODY.height, BODY.length),
    new THREE.MeshStandardMaterial({ color: "tomato" }),
  );
  body.position.y = GROUND_CLEARANCE + BODY.height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  const wheelGeometry = new THREE.CylinderGeometry(
    WHEEL_RADIUS,
    WHEEL_RADIUS,
    WHEEL_WIDTH,
    24,
  );
  // A cylinder is created standing up, so tip it over to roll forwards.
  wheelGeometry.rotateZ(Math.PI / 2);
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: "#1c1c1c" });

  function addWheel(x: number, z: number): THREE.Mesh {
    const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.position.set(x, WHEEL_RADIUS, z);
    wheel.castShadow = true;
    wheel.receiveShadow = true;
    car.add(wheel);
    return wheel;
  }

  const frontWheels = [
    addWheel(WHEEL_OFFSET, axles.frontAxleDistance),
    addWheel(-WHEEL_OFFSET, axles.frontAxleDistance),
  ];
  addWheel(WHEEL_OFFSET, -axles.rearAxleDistance);
  addWheel(-WHEEL_OFFSET, -axles.rearAxleDistance);

  const frontArrow = addArrow(FRONT_COLOUR, axles.frontAxleDistance);
  const rearArrow = addArrow(REAR_COLOUR, -axles.rearAxleDistance);

  function addArrow(colour: string, z: number): Arrow {
    const arrow = createArrow(colour);
    arrow.object.position.set(0, ARROW_HEIGHT, z);
    car.add(arrow.object);
    return arrow;
  }

  // One metre long and starting at its own origin, so that stretching it makes
  // it grow forwards only.
  const travelGeometry = new THREE.BoxGeometry(0.08, 0.04, 1);
  travelGeometry.translate(0, 0, 0.5);
  const travelLine = new THREE.Mesh(
    travelGeometry,
    new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
  );
  travelLine.position.y = ARROW_HEIGHT;
  car.add(travelLine);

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

  return { place, tilt, showForces };
}
