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
