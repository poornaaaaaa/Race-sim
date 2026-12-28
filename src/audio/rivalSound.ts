import {
  createEngineSound,
  type SoundInput,
  type SoundSettings,
} from "./engineSound";
import type { Heard } from "./hearing";
import { GLIDE } from "./mixer";

export interface RivalSound {
  /** undefined is silence, for a rival that is not there. */
  update: (rival: RivalInput | undefined) => void;
}

export interface RivalInput extends SoundInput {
  heard: Heard;
}

/**
 * The engine and the tyres of another car. It is the same sound as your own, but
 * with a place: louder when near, and from the left or the right.
 */
export function createRivalSound(
  context: BaseAudioContext,
  settings: SoundSettings,
  output: AudioNode,
  tune: number, // near 1, so that no two engines sound exactly the same
): RivalSound {
  const side = context.createStereoPanner();
  side.connect(output);
  const distance = context.createGain();
  distance.gain.value = 0;
  distance.connect(side);
  const engine = createEngineSound(context, settings, distance);

  const glide = (param: AudioParam, value: number) =>
    param.setTargetAtTime(value, context.currentTime, GLIDE);

  function update(rival: RivalInput | undefined): void {
    if (!rival) {
      glide(distance.gain, 0);
      return;
    }
    const { heard, rpm, throttle, squeal } = rival;
    glide(distance.gain, heard.volume * settings.rivals);
    glide(side.pan, heard.pan);
    engine.update({ rpm: rpm * tune * heard.pitch, throttle, squeal });
  }
  return { update };
}
