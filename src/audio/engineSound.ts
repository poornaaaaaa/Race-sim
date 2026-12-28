import { firingFrequency } from "./pitch";

/** How the car sounds. Loaded from src/data/sound.json. Levels are 0 to 1. */
export interface SoundSettings {
  cylinders: number;
  volume: number;
  // Order 1 is the main note. Order 2 is twice as high, and so on.
  harmonics: { order: number; level: number }[];
  noise: number; // rushing air
  squeal: number; // sliding tyres
}

export interface SoundInput {
  rpm: number;
  throttle: number; // 0 to 1
  squeal: number; // 0 to 1
}

export interface EngineSound {
  /** Call as often as you like, such as once per drawn frame. */
  update: (input: SoundInput) => void;
  setMuted: (isMuted: boolean) => void;
}

// Changing a value in one jump makes a click. Gliding to it over about this
// long is too short to notice and too slow to click.
const GLIDE = 0.02; // seconds

// The browser's limiter makes everything louder again afterwards. This keeps the
// loudest possible sound below 1, where it would start to crackle.
const CEILING = 0.55;

/**
 * Builds the sound out of simple parts and connects it to the output. There are
 * no recordings: the engine is a few pure tones and some noise.
 */
export function createEngineSound(
  context: BaseAudioContext,
  settings: SoundSettings,
): EngineSound {
  const glide = (param: AudioParam, value: number): void => {
    param.setTargetAtTime(value, context.currentTime, GLIDE);
  };
  const createGain = (value: number, output: AudioNode): GainNode => {
    const gain = context.createGain();
    gain.gain.value = value;
    gain.connect(output);
    return gain;
  };

  // The volume limit: it turns loud moments down, whatever the settings are.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -12; // decibels
  limiter.ratio.value = 20;
  limiter.connect(createGain(CEILING, context.destination));
  const master = createGain(0, limiter); // silent until the first update

  // More throttle opens this filter, so the sound gets brighter and harder.
  const brightness = context.createBiquadFilter();
  brightness.type = "lowpass";
  brightness.frequency.value = 500;
  brightness.connect(master);

  const tones = settings.harmonics.map((harmonic) => {
    const tone = context.createOscillator();
    tone.type = "triangle";
    const gain = createGain(0, brightness);
    tone.connect(gain);
    tone.start();
    return { harmonic, tone, gain };
  });

  const noise = context.createBufferSource();
  noise.buffer = createNoise(context);
  noise.loop = true;
  noise.start();

  const air = context.createBiquadFilter();
  air.type = "bandpass";
  air.Q.value = 0.8;
  const airGain = createGain(0, brightness);
  noise.connect(air).connect(airGain);

  // Noise through a very narrow filter sounds almost like a note: a squeal.
  const squeal = context.createBiquadFilter();
  squeal.type = "bandpass";
  squeal.frequency.value = 950;
  squeal.Q.value = 14;
  const squealGain = createGain(0, master);
  noise.connect(squeal).connect(squealGain);

  let isMuted = false;

  function update(input: SoundInput): void {
    const frequency = firingFrequency(input.rpm, settings.cylinders);
    const load = 0.45 + 0.55 * input.throttle; // quieter with no throttle
    // The levels together never pass 1, however many harmonics there are.
    const total = settings.harmonics.reduce((sum, { level }) => sum + level, 0);

    glide(master.gain, isMuted ? 0 : settings.volume);
    glide(brightness.frequency, 500 + frequency * (1.5 + 6 * input.throttle));
    for (const { harmonic, tone, gain } of tones) {
      glide(tone.frequency, frequency * harmonic.order);
      glide(gain.gain, (load * harmonic.level) / Math.max(total, 1));
    }
    glide(air.frequency, frequency * 3);
    glide(airGain.gain, settings.noise * load);
    // The narrow filter lets very little through, so make up for that.
    glide(squealGain.gain, settings.squeal * input.squeal * 5);
  }

  function setMuted(value: boolean): void {
    isMuted = value;
    glide(master.gain, isMuted ? 0 : settings.volume);
  }

  return { update, setMuted };
}

/** Two seconds of random values: the hiss of an untuned radio. */
function createNoise(context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(
    1,
    2 * context.sampleRate,
    context.sampleRate,
  );
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}
