import type { DriverInput } from "../sim/driverInput";

/** How the sticks and triggers feel. Loaded from src/data/gamepad.json. */
export interface GamepadSettings {
  deadZone: number; // the share of the stick's way that does nothing
  steeringCurve: number; // 1 is even, and more is finer near the middle
  triggerDeadZone: number;
}

/** The part of the browser's Gamepad that we use. */
export interface PadState {
  axes: readonly number[]; // -1 to 1
  buttons: readonly { pressed: boolean; value: number }[]; // value is 0 to 1
}

// The places of the "standard" layout, which browsers use for most gamepads.
const STEER_AXIS = 0;
const BRAKE_TRIGGER = 6;
const THROTTLE_TRIGGER = 7;
const STICK_Y = 1;

/** The buttons that do something, under the names that they have on most pads. */
export type PadButton =
  | "a"
  | "b"
  | "y"
  | "select"
  | "start"
  | "up"
  | "down"
  | "left"
  | "right";

const BUTTONS: Record<PadButton, number> = {
  a: 0,
  b: 1,
  y: 3,
  select: 8,
  start: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
};
const STICK_PUSHED = 0.6; // far enough to count as a direction in a menu

/**
 * Turns the stick and the triggers into what the driver wants. A stick never
 * comes to rest exactly in the middle, so the first bit does nothing: that is the
 * dead zone. The rest is stretched, so that steering still starts at 0.
 */
export function readPad(pad: PadState, settings: GamepadSettings): DriverInput {
  const { deadZone, steeringCurve, triggerDeadZone } = settings;
  const stick = pad.axes[STEER_AXIS] ?? 0;
  const trigger = (index: number) =>
    withoutDeadZone(pad.buttons[index]?.value ?? 0, triggerDeadZone);
  const steer = withoutDeadZone(Math.abs(stick), deadZone) ** steeringCurve;
  return {
    throttle: trigger(THROTTLE_TRIGGER),
    brake: trigger(BRAKE_TRIGGER),
    steer: steer === 0 ? 0 : Math.sign(stick) * steer,
  };
}

function withoutDeadZone(value: number, deadZone: number): number {
  return Math.min(Math.max((value - deadZone) / (1 - deadZone), 0), 1);
}

/** The buttons that are down now. In a menu, the stick works like the arrows. */
export function heldButtons(pad: PadState): Set<PadButton> {
  const held = new Set<PadButton>();
  for (const [name, index] of Object.entries(BUTTONS)) {
    if (pad.buttons[index]?.pressed) held.add(name as PadButton);
  }
  const x = pad.axes[STEER_AXIS] ?? 0;
  const y = pad.axes[STICK_Y] ?? 0;
  if (x < -STICK_PUSHED) held.add("left");
  if (x > STICK_PUSHED) held.add("right");
  if (y < -STICK_PUSHED) held.add("up");
  if (y > STICK_PUSHED) held.add("down");
  return held;
}

/** Both work at the same time, so nobody has to choose one first. */
export function combine(keys: DriverInput, pad: DriverInput): DriverInput {
  return {
    throttle: Math.max(keys.throttle, pad.throttle),
    brake: Math.max(keys.brake, pad.brake),
    steer: keys.steer !== 0 ? keys.steer : pad.steer,
  };
}

export interface GamepadControls {
  isConnected: () => boolean;
  read: () => DriverInput;
  /** Call once per drawn frame. Reports every button once when it goes down. */
  poll: () => void;
}

const NOTHING: DriverInput = { throttle: 0, brake: 0, steer: 0 };

/**
 * A gamepad sends no events for its buttons, so we have to ask for its state again
 * and again. This is called polling.
 */
export function createGamepad(
  settings: GamepadSettings,
  onPress: (button: PadButton) => void,
  onDisconnect: () => void,
): GamepadControls {
  let held = new Set<PadButton>();
  window.addEventListener("gamepaddisconnected", onDisconnect);

  // Other layouts have their buttons in unknown places. Guessing would be worse.
  const find = () =>
    navigator.getGamepads().find((pad) => pad?.mapping === "standard");

  return {
    isConnected: () => !!find(),
    read() {
      const pad = find();
      return pad ? readPad(pad, settings) : NOTHING;
    },
    poll() {
      const pad = find();
      const now = pad ? heldButtons(pad) : new Set<PadButton>();
      const pressed = [...now].filter((button) => !held.has(button));
      held = now; // first, because a button may open a menu or another page
      for (const button of pressed) onPress(button);
    },
  };
}
