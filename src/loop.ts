/** Physics always advances by exactly this much time: 120 steps a second. */
export const FIXED_DT = 1 / 120; // seconds

// After a pause (such as a hidden tab) one frame can seem to last many seconds.
// Without a limit, we would run thousands of steps at once to catch up.
const MAX_FRAME_TIME = 0.25; // seconds

/**
 * Starts the game loop.
 *
 * step(dt) advances the physics by dt seconds. It runs 0, 1 or many times per
 * drawn frame. render(alpha, frameTime) draws and runs once per frame. alpha is
 * how far we are towards the next physics step: 0 = just stepped, almost 1 =
 * nearly due. frameTime is the time since the last drawn frame in seconds.
 */
export function startLoop(
  step: (dt: number) => void,
  render: (alpha: number, frameTime: number) => void,
): void {
  const shouldSkipFrame = createFrameCap();

  let previousTime: number | undefined;
  let accumulator = 0; // seconds that have passed but have not been simulated

  function frame(nowMs: number): void {
    requestAnimationFrame(frame);
    if (shouldSkipFrame(nowMs)) return;

    const now = nowMs / 1000; // the browser gives milliseconds
    const frameTime = Math.min(now - (previousTime ?? now), MAX_FRAME_TIME);
    previousTime = now;

    accumulator += frameTime;

    // "while", not "if": a slow frame can owe several steps. Whatever is left
    // (less than one step) stays in the accumulator for the next frame.
    while (accumulator >= FIXED_DT) {
      step(FIXED_DT);
      accumulator -= FIXED_DT;
    }

    render(accumulator / FIXED_DT, frameTime);
  }

  requestAnimationFrame(frame);
}

/**
 * Development only: F switches a 30 fps cap on and off, which imitates a slow
 * computer. Returns a function that says whether to skip the current frame.
 */
function createFrameCap(): (nowMs: number) => boolean {
  if (!import.meta.env.DEV) return () => false;

  // 2 ms under a true 30 fps frame, because frame times wobble slightly and
  // arriving a hair early would otherwise cost us a whole extra frame.
  const minFrameMs = 1000 / 30 - 2;
  let capped = false;
  let lastDrawnMs = 0;

  window.addEventListener("keydown", (event) => {
    if (event.code !== "KeyF" || event.repeat) return;
    capped = !capped;
    console.log(`30 fps cap: ${capped ? "on" : "off"}`);
  });

  return (nowMs) => {
    if (capped && nowMs - lastDrawnMs < minFrameMs) return true;
    lastDrawnMs = nowMs;
    return false;
  };
}
