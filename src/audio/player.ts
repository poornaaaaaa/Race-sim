import {
  createEngineSound,
  type EngineSound,
  type SoundInput,
  type SoundSettings,
} from "./engineSound";
import { createMixer, type Mixer } from "./mixer";
import { createRivalSound, type RivalInput, type RivalSound } from "./rivalSound";

export interface SoundPlayer {
  /** Your own car, and the others in an order that never changes. */
  update: (input: SoundInput, rivals?: RivalInput[]) => void;
  toggleMute: () => void;
  /**
   * Tries to start the sound. Keys and clicks do that by themselves, but the
   * buttons of a gamepad send no events.
   */
  wake: () => void;
  /** Silent while the game waits, or one long note would be left. */
  setPaused: (isPaused: boolean) => void;
}

// Every engine is a little higher than the one before, so you can tell them apart.
const TUNE_STEP = 0.025;

/**
 * Plays the sound of your car and of the rivals. Browsers block sound until the user does something, so
 * it starts at the first key or click.
 */
export function createSoundPlayer(
  settings: SoundSettings,
  rivalCount = 0,
): SoundPlayer {
  let context: AudioContext | undefined;
  let mixer: Mixer | undefined;
  let engine: EngineSound | undefined;
  let rivalSounds: RivalSound[] = [];
  let isMuted = false;
  let isPaused = false;

  function start(): void {
    if (context) {
      // Not every key counts for the browser, so the first try may have failed.
      if (context.state === "suspended") void context.resume();
      return;
    }
    const created = new AudioContext();
    context = created;
    mixer = createMixer(created);
    const { input } = mixer;
    engine = createEngineSound(created, settings, input);
    rivalSounds = Array.from({ length: rivalCount }, (_, i) => {
      const tune = 1 + (i - (rivalCount - 1) / 2) * TUNE_STEP;
      return createRivalSound(created, settings, input, tune);
    });
    mixer.setMuted(isMuted || isPaused);
  }
  window.addEventListener("keydown", start);
  window.addEventListener("pointerdown", start);

  // The game stops drawing in a hidden tab, and one long note would be left.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void context?.suspend();
    else void context?.resume();
  });

  return {
    update(input, rivals = []) {
      engine?.update(input);
      rivalSounds.forEach((sound, i) => sound.update(rivals[i]));
    },
    toggleMute: () => {
      isMuted = !isMuted;
      mixer?.setMuted(isMuted || isPaused);
    },
    wake: start,
    setPaused: (value) => {
      isPaused = value;
      mixer?.setMuted(isMuted || isPaused);
    },
  };
}
