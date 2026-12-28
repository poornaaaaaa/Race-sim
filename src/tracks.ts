import type { TrackData } from "./sim/track/track";

const DEFAULT_TRACK = "harbour";

// Vite finds every file in the folder, so a new track needs no code change.
const files = import.meta.glob<TrackData>("./data/tracks/*.json", {
  eager: true,
  import: "default",
});

/** Every track, by file name without .json. */
export const TRACKS: Record<string, TrackData> = Object.fromEntries(
  Object.entries(files).map(([path, data]) => [
    path.replace(/^.*\/|\.json$/g, ""),
    data,
  ]),
);

/** The track named in the address, such as /?track=track01. */
export function chooseTrack(search: string): TrackData {
  const name = new URLSearchParams(search).get("track") ?? DEFAULT_TRACK;
  if (TRACKS[name]) return TRACKS[name];

  console.warn(`No track "${name}". There are: ${Object.keys(TRACKS).join(", ")}`);
  return TRACKS[DEFAULT_TRACK];
}
