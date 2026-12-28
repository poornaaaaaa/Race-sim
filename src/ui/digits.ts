// Our own numbers, drawn as strips of light on a grid 10 wide and 16 high. They
// need no font file, and they are all equally wide, so that a number does not
// shake while it changes. M is "move to", L, H and V draw lines, Z closes.
const SHAPES = [
  "M2.5 0H7.5L10 2.5V13.5L7.5 16H2.5L0 13.5V2.5Z",
  "M2.5 3L5.5 0V16",
  "M0 3.5V2.5L2.5 0H7.5L10 2.5V6L0 16H10",
  "M0 0H10L5 6.5H7.5L10 9V13.5L7.5 16H2.5L0 13.5",
  "M7.5 16V0L0 11H10",
  "M10 0H0V6.5H7.5L10 9V13.5L7.5 16H0",
  "M8 0L0 8V13.5L2.5 16H7.5L10 13.5V9.5L7.5 7H1",
  "M0 0H10L3.5 16",
  "M2.5 7.5L0.5 5.5V2L2.5 0H7.5L9.5 2V5.5L7.5 7.5H2.5L0 10V13.5L2.5 16H7.5L10 13.5V10L7.5 7.5",
  "M2 16L10 8V2.5L7.5 0H2.5L0 2.5V6.5L2.5 9H9",
];
// R, for reverse gear.
const LETTER_R = "M0 16V0H7.5L10 2.5V6L7.5 8.5H0M5.5 8.5L10 16";
const COLON = "M0 4V6M0 10V12";
const POINT = "M0 15V17";
const PLUS = "M1 8H9M5 4V12";
const MINUS = "M1 8H9";
const SVG = "http://www.w3.org/2000/svg";
const MARGIN = 1.5; // room for the thickness of the strips
const DIGIT_WIDTH = 10 + 2 * MARGIN + 1; // from one digit to the next
const MARK_WIDTH = 2 * MARGIN + 2; // the same for a colon or a point

/**
 * The digits to show for a whole number, always the same amount of them. A digit
 * is unlit when it is only there to fill up the space: 47 becomes (0)47.
 */
export function splitDigits(
  value: number,
  count: number,
): { digit: number; isLit: boolean }[] {
  const highest = 10 ** count - 1;
  const whole = Math.min(Math.max(Math.round(value), 0), highest);
  const text = String(whole);
  return [...text.padStart(count, "0")].map((digit, i) => ({
    digit: Number(digit),
    isLit: i >= count - text.length,
  }));
}

/**
 * Adds a number of a fixed width. Returns a function that changes it. It can also
 * show the letter R.
 */
export function addNumber(
  container: HTMLElement,
  className: string,
  count: number,
): (value: number | "R") => void {
  const widths = Array.from({ length: count }, () => DIGIT_WIDTH);
  const paths = addPaths(container, className, widths);

  let shown: number | "R" | undefined;
  return (value) => {
    // Most frames change nothing, and changing the page is slow.
    const rounded = value === "R" ? value : Math.round(value);
    if (rounded === shown) return;
    shown = rounded;

    const digits = splitDigits(value === "R" ? 0 : value, count);
    digits.forEach(({ digit, isLit }, i) => {
      const shape = value === "R" && isLit ? LETTER_R : SHAPES[digit];
      paths[i].setAttribute("d", shape);
      paths[i].setAttribute("class", isLit ? "lit" : "");
    });
  };
}

/**
 * A time as text, such as 1:02.345. It is cut off and not rounded, like on a real
 * timing screen: 59.9996 has not reached a minute yet.
 */
export function formatTime(seconds: number, decimals: number): string {
  const scale = 10 ** decimals;
  // The tiny extra repairs numbers such as 1.001, which is stored a hair lower.
  const parts = Math.floor(Math.min(seconds, 599.999) * scale + 1e-6);
  const minutes = Math.floor(parts / (60 * scale));
  const rest = String(parts % (60 * scale)).padStart(2 + decimals, "0");
  return `${minutes}:${rest.slice(0, 2)}.${rest.slice(2)}`;
}

/**
 * Adds a time of up to 9:59.999. Returns a function that changes it. Without a
 * time all its strips are unlit.
 */
export function addTime(
  container: HTMLElement,
  className: string,
  decimals: number,
): (seconds: number | undefined) => void {
  const isMark = (sign: string) => sign === ":" || sign === ".";
  const widths = [...formatTime(0, decimals)].map((sign) =>
    isMark(sign) ? MARK_WIDTH : DIGIT_WIDTH,
  );
  const paths = addPaths(container, className, widths);

  let shown: string | undefined;
  return (seconds) => {
    const text = formatTime(seconds ?? 0, decimals);
    const state = seconds === undefined ? "none" : text;
    if (state === shown) return;
    shown = state;

    [...text].forEach((sign, i) => {
      const mark = sign === ":" ? COLON : POINT;
      paths[i].setAttribute("d", isMark(sign) ? mark : SHAPES[Number(sign)]);
      paths[i].setAttribute("class", seconds === undefined ? "" : "lit");
    });
  };
}

/**
 * A gap in seconds as six signs, such as + 0 0 . 2 1 4. A minus means ahead, as in
 * real racing. It is cut off, and not rounded.
 */
export function formatGap(seconds: number): string {
  const limit = 99.999;
  const thousandths = Math.trunc(
    Math.min(Math.max(seconds, -limit), limit) * 1000 + 1e-6 * Math.sign(seconds),
  );
  const digits = String(Math.abs(thousandths)).padStart(5, "0");
  const sign = thousandths < 0 ? "-" : "+";
  return `${sign}${digits.slice(0, 2)}.${digits.slice(2)}`;
}

/** Adds a gap. Returns a function that changes it. Without one it is unlit. */
export function addGap(
  container: HTMLElement,
  className: string,
): (seconds: number | undefined) => void {
  const widths = [...formatGap(0)].map((sign) =>
    sign === "." ? MARK_WIDTH : DIGIT_WIDTH,
  );
  const paths = addPaths(container, className, widths);
  const signs: Record<string, string> = { "+": PLUS, "-": MINUS, ".": POINT };

  return (seconds) => {
    const text = formatGap(seconds ?? 0);
    [...text].forEach((sign, i) => {
      // The tens stay unlit until they are needed, like at the speed.
      const isLit = seconds !== undefined && !(i === 1 && sign === "0");
      paths[i].setAttribute("d", signs[sign] ?? SHAPES[Number(sign)]);
      paths[i].setAttribute("class", isLit ? "lit" : "");
    });
  };
}

/** Adds a drawing with one empty path for every sign, next to each other. */
function addPaths(
  container: HTMLElement,
  className: string,
  widths: number[],
): SVGPathElement[] {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", className);
  container.appendChild(svg);

  let x = MARGIN;
  const paths = widths.map((width) => {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("transform", `translate(${x} ${MARGIN})`);
    svg.appendChild(path);
    x += width;
    return path;
  });
  svg.setAttribute("viewBox", `0 0 ${x - MARGIN - 1} ${16 + 2 * MARGIN}`);
  return paths;
}
