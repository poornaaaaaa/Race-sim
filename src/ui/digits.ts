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
const SVG = "http://www.w3.org/2000/svg";
const MARGIN = 1.5; // room for the thickness of the strips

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
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", className);
  const advance = 10 + 2 * MARGIN + 1; // from one digit to the next
  svg.setAttribute("viewBox", `0 0 ${advance * count - 1} ${16 + 2 * MARGIN}`);
  container.appendChild(svg);

  const paths = Array.from({ length: count }, (_, i) => {
    const path = document.createElementNS(SVG, "path");
    const x = MARGIN + i * advance;
    path.setAttribute("transform", `translate(${x} ${MARGIN})`);
    svg.appendChild(path);
    return path;
  });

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
