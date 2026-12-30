import type { Position, RadarChart, RadarSide } from './radar-chart';

interface Size {
  width: number;
  height: number;
}

/** How far the drawing of a rating goes from its position. */
export interface RatingReach {
  marker: number;
  line: number;
}

const centre: Position = { x: 0, y: 0 };
/** Between a number and the axis that it stands at, so that a marker fits there. */
const axisGap = 12;

/** Gives the places for one number, best first. */
type Column = (rank: number, size: Size) => Position[];

/** A number that has no room in the column can stand this far from it, relative to the chart. */
const largestDetour = 0.4;

/**
 * How far a number can stand from its own ring, as a share of the distance between two rings. Well
 * below half, so that it is clear which ring it belongs to.
 */
const largestShift = 1 / 2.7;

/**
 * Finds a place for the numbers of the levels, each at its own ring. They stand in one column, along
 * an axis or between two axes: the one where most of them are free of ratings. When there are more,
 * an axis goes first, and then what is closest to the top. A number without room there moves to the
 * nearest free place on its ring, or just beside it.
 *
 * @param sizes of the number of each level, from low to high
 * @param connectors the lines from the axes to the names, which stay free too
 * @returns the middle of each number, or nothing for a number that has no free place nearby
 */
export function placeRankNumbers(
  chart: RadarChart,
  sizes: readonly Size[],
  reach: RatingReach,
  connectors: readonly [Position, Position][],
): (Position | null)[] {
  const isFree = (place: Position, size: Size) =>
    ![chart.from, chart.to].some((ratings) => isCovering(place, size, ratings, reach)) &&
    !connectors.some(([start, end]) => crossesBox(start, end, place, size, 0));
  /** Rings can be closer to each other than the height of a number. */
  const isApart = (place: Position, size: Size, others: readonly (Position | null)[]) =>
    others.every((other, otherRank) => {
      const { width, height } = sizes[otherRank] ?? size;
      return (
        !other ||
        Math.abs(place.x - other.x) >= (size.width + width) / 2 ||
        Math.abs(place.y - other.y) >= (size.height + height) / 2
      );
    });
  const columns = listColumns(chart);

  let best: { column: Column; places: (Position | null)[]; count: number } | undefined;
  for (const column of columns) {
    const places: (Position | null)[] = [];
    sizes.forEach((size, rank) => {
      const isPossible = (place: Position) => isFree(place, size) && isApart(place, size, places);
      places.push(column(rank, size).find(isPossible) ?? null);
    });
    const count = places.filter((place) => place !== null).length;
    if (!best || count > best.count) best = { column, places, count };
    if (count === sizes.length) return places;
  }
  if (!best) return [];

  const { column: chosen, places } = best;
  const [end = centre] = chart.rings.at(-1) ?? [];
  const nearby = Math.hypot(end.x, end.y) * largestDetour;
  sizes.forEach((size, rank) => {
    const [ideal] = chosen(rank, size);
    if (places[rank] || !ideal) return;
    const measureDetour = ({ x, y }: Position) => Math.hypot(x - ideal.x, y - ideal.y);
    const [nearest] = columns
      .flatMap((column) => column(rank, size))
      .flatMap((place) => [place, ...listPlacesBeside(chart, place, size, reach)])
      .filter((place) => measureDetour(place) <= nearby)
      .sort((one, other) => measureDetour(one) - measureDetour(other))
      .filter((place) => isApart(place, size, places) && isFree(place, size));
    places[rank] = nearest ?? null;
  });
  return places;
}

function listColumns(chart: RadarChart): Column[] {
  const count = chart.axes.length;
  const fromTop = (axis: number) => Math.min(axis, count - axis);
  const axes = [...chart.axes.keys()].sort((one, other) => fromTop(one) - fromTop(other));
  return [
    ...axes.map(
      (axis): Column =>
        (rank, size) =>
          [-1, 1].map((side) => findPlaceAtAxis(chart, axis, side, rank, size)),
    ),
    ...axes.map((axis): Column => (rank) => [findPlaceBetweenAxes(chart, axis, rank)]),
  ];
}

/**
 * Beside an axis, on the edge of the ring that starts there.
 *
 * @param side -1 for the edge to the axis before it, 1 for the edge to the next one
 */
function findPlaceAtAxis(
  { axes, rings }: RadarChart,
  axis: number,
  side: number,
  rank: number,
  { width, height }: Size,
): Position {
  const count = axes.length;
  const start = rings[rank]?.[axis] ?? centre;
  const end = rings[rank]?.[(axis + side + count) % count] ?? centre;
  const edge = Math.hypot(end.x - start.x, end.y - start.y);
  const radians = ((axes[axis]?.angle ?? 0) * Math.PI) / 180;
  const fromAxis =
    axisGap +
    (Math.abs(Math.sin(radians)) * width) / 2 +
    (Math.abs(Math.cos(radians)) * height) / 2;
  // With few axes the edge has a sharp angle with the axis, and goes away from it slowly.
  const share = fromAxis / Math.cos(Math.PI / count) / edge;
  return { x: start.x + (end.x - start.x) * share, y: start.y + (end.y - start.y) * share };
}

/** On the ring, halfway this axis and the next one. */
function findPlaceBetweenAxes({ axes, rings }: RadarChart, axis: number, rank: number): Position {
  const start = rings[rank]?.[axis] ?? centre;
  const end = rings[rank]?.[(axis + 1) % axes.length] ?? centre;
  return { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
}

/**
 * Gives the places just outside and inside a ring, for when a line follows the ring. Not when it
 * would then be unclear which ring the number belongs to.
 */
function listPlacesBeside(
  { axes, rings }: RadarChart,
  place: Position,
  { width, height }: Size,
  reach: RatingReach,
): Position[] {
  // The rings are the closest to each other halfway two axes.
  const measureRing = (ring: Position[] = []) => {
    const [{ x, y } = centre] = ring;
    return Math.hypot(x, y) * Math.cos(Math.PI / axes.length);
  };
  // Straight away from the edge that the number is on, by as much as its box needs.
  const sector = 360 / axes.length;
  const angle = (Math.atan2(place.y, place.x) * 180) / Math.PI + 90;
  const normal = ((Math.floor(angle / sector) + 0.5) * sector - 90) * (Math.PI / 180);
  const [across, down] = [Math.cos(normal), Math.sin(normal)];
  const shift =
    Math.abs(across) * (width / 2 + reach.line) + Math.abs(down) * (height / 2 + reach.line);
  const spacing = measureRing(rings[1]) - measureRing(rings[0]);
  if (shift > spacing * largestShift) return [];
  return [shift, -shift].map((moved) => ({
    x: place.x + across * moved,
    y: place.y + down * moved,
  }));
}

function isCovering(
  middle: Position,
  size: Size,
  { points, lines }: RadarSide,
  reach: RatingReach,
): boolean {
  return (
    points.some((point) => crossesBox(point, point, middle, size, reach.marker)) ||
    lines.some(({ points: corners, isClosed }) =>
      corners.some((start, index) => {
        const end = corners[index + 1] ?? (isClosed ? corners[0] : undefined);
        return end !== undefined && crossesBox(start, end, middle, size, reach.line);
      }),
    )
  );
}

/** Whether a line comes in a box, or closer to it than the margin. */
function crossesBox(
  start: Position,
  end: Position,
  middle: Position,
  { width, height }: Size,
  margin: number,
): boolean {
  // The part of the line, from 0 to 1, that is between the left and right side, and then also
  // between the top and bottom.
  let [first, last] = [0, 1];
  for (const [from, to, half] of [
    [start.x - middle.x, end.x - middle.x, width / 2 + margin],
    [start.y - middle.y, end.y - middle.y, height / 2 + margin],
  ] as const) {
    if (from === to) {
      if (Math.abs(from) >= half) return false;
    } else {
      const [one, other] = [(-half - from) / (to - from), (half - from) / (to - from)];
      first = Math.max(first, Math.min(one, other));
      last = Math.min(last, Math.max(one, other));
    }
  }
  return first < last;
}
