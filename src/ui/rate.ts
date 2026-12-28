interface Sample {
  time: number; // seconds
  count: number;
}

/**
 * Measures how often something happens per second, averaged over about the last
 * windowSeconds. Counting over a period gives a steady number. Working it out
 * from a single frame would make it jump around too much to read.
 */
export function createRateMeter(windowSeconds: number) {
  const samples: Sample[] = [];
  let count = 0;

  return {
    /** Call each time the thing happens. */
    tick(): void {
      count += 1;
    },

    /** Call regularly. Returns the average number of ticks per second. */
    measure(time: number): number {
      samples.push({ time, count });
      // Drop old samples, but keep one that is at least a full window old.
      while (samples.length > 2 && time - samples[1].time >= windowSeconds) {
        samples.shift();
      }

      const oldest = samples[0];
      const elapsed = time - oldest.time;
      return elapsed > 0 ? (count - oldest.count) / elapsed : 0;
    },
  };
}

/**
 * Finds the slowest frame of the last windowSeconds. An average of 60 fps can
 * hide one frame that takes 100 ms, but you do see that as a stutter.
 */
export function createSlowestMeter(windowSeconds: number) {
  const frames: { time: number; duration: number }[] = [];
  let last: number | undefined;

  return {
    /** Call once per frame. Returns the slowest frame in seconds. */
    tick(time: number): number {
      if (last !== undefined) frames.push({ time, duration: time - last });
      last = time;
      while (frames.length > 0 && time - frames[0].time > windowSeconds) {
        frames.shift();
      }
      return Math.max(0, ...frames.map(({ duration }) => duration));
    },
  };
}
