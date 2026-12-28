/** The names of the drivers in the order in which they finished one race. */
export type RaceResult = string[];

/** One line of the championship table. */
export interface TableRow {
  name: string;
  points: number[]; // for every race so far
  total: number;
}

/**
 * Works out the table from the results. The table itself is never saved, so it
 * can never disagree with the races.
 */
export function championshipTable(
  names: string[],
  results: RaceResult[],
  pointsFor: number[], // for the 1st place, the 2nd, and so on
): TableRow[] {
  const rows = names.map((name) => {
    const places = results.map((result) => result.indexOf(name));
    const points = places.map((place) => pointsFor[place] ?? 0);
    const total = points.reduce((sum, won) => sum + won, 0);
    return { name, points, total, places };
  });
  rows.sort((a, b) => b.total - a.total || countBack(a.places, b.places));
  return rows.map(({ name, points, total }) => ({ name, points, total }));
}

/**
 * Decides between two drivers with the same points: whoever has more wins is
 * ahead. If that is equal too, more second places count, and so on.
 */
function countBack(a: number[], b: number[]): number {
  const count = (places: number[], wanted: number) =>
    places.filter((place) => place === wanted).length;
  const worst = Math.max(...a, ...b);
  for (let place = 0; place <= worst; place++) {
    const difference = count(b, place) - count(a, place);
    if (difference !== 0) return difference;
  }
  return 0;
}
