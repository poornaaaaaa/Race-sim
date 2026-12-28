import {
  createEngineSound,
  type EngineSound,
  type SoundInput,
  type SoundSettings,
} from "./engineSound";

export interface SoundPlayer {
  update: (input: SoundInput) => void;
  toggleMute: () => void;
  /** Silent while the game waits, or one long note would be left. */
  setPaused: (isPaused: boolean) => void;
}

/**
 * Plays the engine sound. Browsers block sound until the user does something, so
 * it starts at the first key or click.
 */
export function createSoundPlayer(settings: SoundSettings): SoundPlayer {
  let context: AudioContext | undefined;
  let engine: EngineSound | undefined;
  let isMuted = false;
  let isPaused = false;

  function start(): void {
    if (context) {
      // Not every key counts for the browser, so the first try may have failed.
      if (context.state === "suspended") void context.resume();
      return;
    }
    context = new AudioContext();
    engine = createEngineSound(context, settings);
    engine.setMuted(isMuted || isPaused);
  }
  window.addEventListener("keydown", start);
  window.addEventListener("pointerdown", start);

  // The game stops drawing in a hidden tab, and one long note would be left.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void context?.suspend();
    else void context?.resume();
  });

  return {
    update: (input) => engine?.update(input),
    toggleMute: () => {
      isMuted = !isMuted;
      engine?.setMuted(isMuted || isPaused);
    },
    setPaused: (value) => {
      isPaused = value;
      engine?.setMuted(isMuted || isPaused);
    },
  };
}
