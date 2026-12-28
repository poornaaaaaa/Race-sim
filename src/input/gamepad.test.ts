import { describe, expect, it } from "vitest";
import settings from "../data/gamepad.json";
import { combine, heldButtons, readPad, type PadState } from "./gamepad";

/** A pad with everything released, except what is given. */
function pad(
  { x = 0, y = 0 }: { x?: number; y?: number },
  buttons: Record<number, number> = {},
): PadState {
  return {
    axes: [x, y, 0, 0],
    buttons: Array.from({ length: 17 }, (_, i) => {
      const value = buttons[i] ?? 0;
      return { value, pressed: value > 0.5 };
    }),
  };
}
const steer = (x: number) => readPad(pad({ x }), settings).steer;

describe("readPad", () => {
  it("ignores a stick that rests a little off the middle", () => {
    expect(steer(0.05)).toBe(0);
    expect(steer(-0.07)).toBe(0);
  });

  it("starts at nothing after the dead zone and still reaches the full lock", () => {
    expect(steer(settings.deadZone + 0.001)).toBeLessThan(0.001);
    expect(steer(1)).toBe(1);
    expect(steer(-1)).toBe(-1);
  });

  it("steers the same to both sides, and finer near the middle", () => {
    expect(steer(-0.5)).toBeCloseTo(-steer(0.5), 12);
    expect(steer(0.3)).toBeLessThan(0.3 * steer(1));
  });

  it("reads half a trigger as half a pedal", () => {
    const { throttle, brake } = readPad(pad({}, { 7: 0.52, 6: 0.02 }), settings);
    expect(throttle).toBeCloseTo(0.5);
    expect(brake).toBe(0);
  });

  it("does nothing for a pad with missing parts", () => {
    const input = readPad({ axes: [], buttons: [] }, settings);
    expect(input).toEqual({ throttle: 0, brake: 0, steer: 0 });
  });
});

describe("heldButtons", () => {
  it("gives the names of the buttons, and the stick as arrows", () => {
    expect([...heldButtons(pad({}, { 0: 1, 9: 1 }))]).toEqual(["a", "start"]);
    expect([...heldButtons(pad({ x: -0.9, y: 0.8 }))]).toEqual(["left", "down"]);
    expect(heldButtons(pad({ x: 0.4 })).size).toBe(0);
  });
});

describe("combine", () => {
  it("lets keys and pad work together, and the keys win for steering", () => {
    const keys = { throttle: 1, brake: 0, steer: 0 };
    const stick = { throttle: 0.3, brake: 0.6, steer: -0.4 };
    expect(combine(keys, stick)).toEqual({ throttle: 1, brake: 0.6, steer: -0.4 });
    expect(combine({ ...keys, steer: 1 }, stick).steer).toBe(1);
  });
});
