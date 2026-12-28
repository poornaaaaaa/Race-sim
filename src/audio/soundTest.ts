// A test page for shaping the sound. Open /sound-test.html while `npm run dev`
// is running. It is not part of the game.
import soundData from "../data/sound.json";
import { addCopyButton, addSlider } from "../ui/slider";
import { createSoundPlayer } from "./player";
import type { SoundInput, SoundSettings } from "./engineSound";

const settings: SoundSettings = structuredClone(soundData);
const input: SoundInput = { rpm: 2000, throttle: 0, squeal: 0 };
const player = createSoundPlayer(settings);
const update = (): void => player.update(input);

function add(
  label: string,
  max: number,
  step: number,
  value: number,
  change: (value: number) => void,
  min = 0,
): void {
  const show = addSlider(document.body, { label, min, max, step }, (next) => {
    change(next);
    update();
  });
  show(value);
}

add("rpm", 10500, 50, input.rpm, (value) => (input.rpm = value), 2000);
add("throttle", 1, 0.01, input.throttle, (value) => (input.throttle = value));
add("tyre squeal", 1, 0.01, input.squeal, (value) => (input.squeal = value));

for (const harmonic of settings.harmonics) {
  add(`harmonic ${harmonic.order}`, 1, 0.05, harmonic.level, (value) => {
    harmonic.level = value;
  });
}
add("air noise", 1, 0.05, settings.noise, (value) => (settings.noise = value));
add("squeal level", 1, 0.05, settings.squeal, (value) => (settings.squeal = value));
add("volume", 1, 0.05, settings.volume, (value) => (settings.volume = value));
addCopyButton(document.body, "Copy sound as JSON", "sound.json", settings);

// The sound only exists after the first click, so give it its first values then.
window.addEventListener("click", update);
window.addEventListener("keydown", (event) => {
  if (event.code === "KeyM" && !event.repeat) player.toggleMute();
  update();
});
