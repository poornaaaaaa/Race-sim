import { describe, expect, it } from "vitest";
import { formatGap, formatTime, splitDigits } from "./digits";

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

describe("formatTime", () => {
  it.each([
    [0, 3, "0:00.000"],
    [62.345, 3, "1:02.345"],
    [1.001, 3, "0:01.001"],
    [59.9996, 3, "0:59.999"], // not a minute yet
    [102.39, 1, "1:42.3"],
    [5000, 3, "9:59.999"],
  ])("shows %f with %i decimals as %s", (seconds, decimals, text) => {
    expect(formatTime(seconds, decimals)).toBe(text);
  });
});

describe("formatGap", () => {
  it.each([
    [0.214, "+00.214"],
    [-0.214, "-00.214"],
    [-12.5, "-12.500"],
    [-0.0004, "+00.000"], // never a minus in front of nothing
    [250, "+99.999"],
  ])("shows %f as %s", (seconds, text) => {
    expect(formatGap(seconds)).toBe(text);
  });
});
