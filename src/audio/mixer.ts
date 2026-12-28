export interface Mixer {
  /** Connect every sound to this. */
  input: AudioNode;
  setMuted: (isMuted: boolean) => void;
}

// Changing a value in one jump makes a click. Gliding to it over about this
// long is too short to notice and too slow to click.
export const GLIDE = 0.02; // seconds

// The browser's limiter makes everything louder again afterwards. This keeps the
// loudest possible sound below 1, where it would start to crackle.
const CEILING = 0.55;

/**
 * The end of the line for every sound. One volume limit for all of them together,
 * because six engines at once are louder than one.
 */
export function createMixer(context: BaseAudioContext): Mixer {
  const ceiling = context.createGain();
  ceiling.gain.value = CEILING;
  ceiling.connect(context.destination);

  // It turns loud moments down, whatever the settings are.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -12; // decibels
  limiter.ratio.value = 20;
  limiter.connect(ceiling);

  function setMuted(isMuted: boolean): void {
    const level = isMuted ? 0 : CEILING;
    ceiling.gain.setTargetAtTime(level, context.currentTime, GLIDE);
  }
  return { input: limiter, setMuted };
}
