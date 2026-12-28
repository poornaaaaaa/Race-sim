import * as THREE from "three";

// Only for looks, in metres. The physics does not use any of these. The body is
// narrow so that it does not hide the front wheels from the chase camera.
const BODY = { width: 1.2, height: 0.6, length: 5 };
const GROUND_CLEARANCE = 0.15;
const WHEEL_RADIUS = 0.33;
const WHEEL_WIDTH = 0.3;
const WHEEL_OFFSET = 0.9; // from the middle of the car to the middle of a wheel

export interface CarModel {
  /** Positive wheelAngle points the front wheels left, like in the sim. */
  place: (x: number, z: number, heading: number, wheelAngle: number) => void;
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
    car.add(wheel);
    return wheel;
  }

  const frontWheels = [
    addWheel(WHEEL_OFFSET, axles.frontAxleDistance),
    addWheel(-WHEEL_OFFSET, axles.frontAxleDistance),
  ];
  addWheel(WHEEL_OFFSET, -axles.rearAxleDistance);
  addWheel(-WHEEL_OFFSET, -axles.rearAxleDistance);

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

  return { place };
}
