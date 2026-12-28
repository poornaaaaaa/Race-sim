const PLACES = ["1st", "2nd", "3rd"];

/** The name of a place, where 0 is the best one. */
export function placeName(place: number): string {
  return PLACES[place] ?? `${place + 1}th`;
}
