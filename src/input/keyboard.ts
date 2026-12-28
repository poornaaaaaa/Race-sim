import type { DriverInput } from "../sim/driverInput";

// These codes name a key's place on the keyboard, not the letter printed on it,
// so WASD keeps its shape on keyboards with a different layout.
const THROTTLE_KEYS = ["KeyW", "ArrowUp"];
const BRAKE_KEYS = ["KeyS", "ArrowDown"];
const LEFT_KEYS = ["KeyA", "ArrowLeft"];
const RIGHT_KEYS = ["KeyD", "ArrowRight"];

const DRIVING_KEYS = new Set([
  ...THROTTLE_KEYS,
  ...BRAKE_KEYS,
  ...LEFT_KEYS,
  ...RIGHT_KEYS,
]);

/** Turns the set of held keys into what the driver wants. */
export function toDriverInput(heldKeys: ReadonlySet<string>): DriverInput {
  // 1 if any of the keys is held, otherwise 0.
  const pressed = (keys: string[]): number =>
    keys.some((key) => heldKeys.has(key)) ? 1 : 0;

  return {
    throttle: pressed(THROTTLE_KEYS),
    brake: pressed(BRAKE_KEYS),
    // Subtracting makes left and right cancel out when both are held.
    steer: pressed(RIGHT_KEYS) - pressed(LEFT_KEYS),
  };
}

/**
 * Starts listening to the keyboard. Returns a function that gives the driver's
 * input at the moment it is called. commands maps a key code to something that
 * runs once each time that key is pressed.
 */
export function createKeyboard(
  commands: Readonly<Record<string, () => void>>,
): () => DriverInput {
  const heldKeys = new Set<string>();

  window.addEventListener("keydown", (event) => {
    // Leave shortcuts such as Cmd+S to the browser. Forget held keys too,
    // because macOS does not report keys released while Cmd is down.
    if (event.metaKey || event.ctrlKey || event.altKey) {
      heldKeys.clear();
      return;
    }
    // Not part of DriverInput: resetting, for example, is not driving.
    if (!event.repeat) commands[event.code]?.();
    if (!DRIVING_KEYS.has(event.code)) return;

    event.preventDefault(); // stops the arrow keys scrolling the page
    heldKeys.add(event.code);
  });

  window.addEventListener("keyup", (event) => {
    heldKeys.delete(event.code);
  });

  // Another window gets the keyup if we lose focus while a key is held, so we
  // would never hear about it and the key would stay stuck down.
  window.addEventListener("blur", () => heldKeys.clear());

  return () => toDriverInput(heldKeys);
}
