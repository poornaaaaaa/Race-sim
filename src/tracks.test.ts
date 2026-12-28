import { describe, expect, it } from "vitest";
import { checkLayout } from "./sim/track/check";
import { buildTrack } from "./sim/track/track";
import { chooseTrack, TRACKS } from "./tracks";

describe("chooseTrack", () => {
  it("uses the name in the address, or the default track", () => {
    expect(chooseTrack("?track=track01")).toBe(TRACKS.track01);
    expect(chooseTrack("")).toBe(TRACKS.harbour);
  });
});

describe.each(Object.entries(TRACKS))("%s", (_, data) => {
  it("has no corner that is too tight and no parts that touch", () => {
    expect(checkLayout(buildTrack(data)).problems).toEqual([]);
  });
});
