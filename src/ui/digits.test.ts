import { describe, expect, it } from "vitest";
import { splitDigits } from "./digits";

/** Unlit digits in brackets, such as "(0)47". */
const show = (value: number, count = 3) =>
  splitDigits(value, count)
    .map(({ digit, isLit }) => (isLit ? `${digit}` : `(${digit})`))
    .join("");

describe("splitDigits", () => {
  it("always gives the same number of digits", () => {
    expect(show(214)).toBe("214");
    expect(show(47)).toBe("(0)47");
    expect(show(205)).toBe("205");
  });

  it("shows a lit zero when the car stands still", () => {
    expect(show(0)).toBe("(0)(0)0");
  });

  it("rounds, and never shows something impossible", () => {
    expect(show(99.6)).toBe("100");
    expect(show(-3)).toBe("(0)(0)0");
    expect(show(1234)).toBe("999");
    expect(show(6, 1)).toBe("6");
  });
});
