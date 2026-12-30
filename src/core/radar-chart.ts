import type { RankedLevel } from './ranking';
import type { RatingSide } from './role-operations';
import type { Skill } from './schema';
import type { SkillsProfile } from './skills-profile';

/**
 * The levels of one skill in a chart: null when a side is not rated. A chart with one side has
 * `undefined` for the other side of every skill. A `SkillGap` is one with both sides.
 */
export interface AxisRatings {
  skill: Skill;
  from: RankedLevel | null | undefined;
  to: RankedLevel | null | undefined;
}

/** From the centre of the chart, with x to the right and y down, as in SVG. */
export interface Position {
  x: number;
  y: number;
}

/** The room for the name of a skill, and for the text that it is not rated. */
export interface AxisName extends Position {
  /** Which part of a line is at `x`. The other coordinate, `y`, is the middle of the room. */
  anchor: 'start' | 'middle' | 'end';
  /** In degrees clockwise around this position, from -90 to 90, so never upside down. */
  rotation: number;
  /** The room along a line. */
  width: number;
  /**
   * The room across the lines. A horizontal name has one line more than `maximumLines`, for the text
   * that the skill is not rated. A rotated name shares its only line with that text.
   */
  height: number;
  maximumLines: number;
  /**
   * How much of the height that is left over goes above the text, from 0 to 1. This keeps a short
   * name near its axis.
   */
  verticalShare: number;
}

export interface RadarAxis {
  skill: Skill;
  /** In degrees clockwise, where 0 points right. The first axis has -90 and points up. */
  angle: number;
  /** The start is the centre. */
  end: Position;
  /** Whether at least one of the sides in the chart has no rating. */
  isUnrated: boolean;
  name: AxisName;
}

export interface RadarPoint extends Position {
  /** The position of the axis in the list. */
  axis: number;
  rank: number;
}

/** Connects at least two axes that are next to each other. */
export interface RadarLine {
  points: RadarPoint[];
  /** Whether the last point also connects to the first one. */
  isClosed: boolean;
}

export interface RadarSide {
  /** Only for skills with a rating. Empty when the chart does not have this side. */
  points: RadarPoint[];
  lines: RadarLine[];
}

export interface RadarChart {
  axes: RadarAxis[];
  /** For each level the corners of a polygon, from low to high. */
  rings: Position[][];
  from: RadarSide;
  to: RadarSide;
  nameFontSize: number;
  nameLineHeight: number;
}

export type RadarChartResult =
  { ok: true; chart: RadarChart } | { ok: false; error: { code: 'too-few-axes' } };

export const minimumAxes = 3;
/** With more, names follow their axis on one line, and the chart gets hard to read. */
export const maximumAxesWithHorizontalNames = 24;
/** The lowest level is a ring instead of the centre, so that lines stay readable there. */
const innerShare = 0.2;

/** The room for the names around a chart. All sizes are relative to its radius. */
export interface NameProportions {
  largestFontSize: number;
  /** From the centre to the side. A name can be wider where it starts closer to the centre. */
  horizontalReach: number;
  largestWidth: number;
  /** Of a name that follows its axis. */
  rotatedWidth: number;
  horizontalLines: number;
}

export const spaciousNames: Readonly<NameProportions> = {
  largestFontSize: 0.045,
  horizontalReach: 1.67,
  largestWidth: 0.9,
  rotatedWidth: 0.8,
  horizontalLines: 3,
};

/** Relative to the radius of the chart. */
const nameDistance = 1.07;
/** Relative to the font size. */
const lineHeight = 1.25;

/** Which side of a chart a profile has the look of. */
export const profileChartSides = {
  current: 'from',
  desired: 'to',
} as const satisfies Record<RatingSide, 'from' | 'to'>;

/**
 * Turns a profile into the ratings for a chart with one side. A skill without a rating stays in the
 * list, so that the line has a gap there.
 */
export function listProfileRatings({ side, skills }: SkillsProfile): AxisRatings[] {
  return skills.map(({ skill, level }) => ({
    skill,
    from: profileChartSides[side] === 'from' ? level : undefined,
    to: profileChartSides[side] === 'to' ? level : undefined,
  }));
}

/**
 * Calculates a radar chart around the position 0,0.
 *
 * @param skills one for each axis, in this order
 * @param levelCount how many levels the mapping has
 * @param radius the distance from the centre to the ring of the highest level. Names are outside it.
 * @param proportions of the names around it
 * @returns the error `too-few-axes` with less than three skills, which cannot form a shape
 */
export function createRadarChart(
  skills: readonly AxisRatings[],
  levelCount: number,
  radius: number,
  proportions: Readonly<NameProportions> = spaciousNames,
): RadarChartResult {
  const count = skills.length;
  if (count < minimumAxes) return { ok: false, error: { code: 'too-few-axes' } };

  const angles = skills.map((_, index) => findAngle(index, count));
  const highestRank = levelCount - 1;
  const measureRank = (rank: number) =>
    radius * (innerShare + ((1 - innerShare) * rank) / highestRank);
  const createSide = (levels: AxisRatings['from'][]): RadarSide => {
    const points = angles.map((angle, axis) => {
      const rank = levels[axis]?.rank;
      return rank === undefined ? null : { axis, rank, ...findPosition(angle, measureRank(rank)) };
    });
    return { points: points.filter((point) => point !== null), lines: connectPoints(points) };
  };
  const { fontSize, placeName } = arrangeNames(count, radius, proportions);

  return {
    ok: true,
    chart: {
      axes: skills.map(({ skill, from, to }, index) => {
        const angle = findAngle(index, count);
        return {
          skill,
          angle,
          end: findPosition(angle, radius),
          isUnrated: from === null || to === null,
          name: placeName(index, angle),
        };
      }),
      rings: Array.from({ length: levelCount }, (_, rank) =>
        angles.map((angle) => findPosition(angle, measureRank(rank))),
      ),
      from: createSide(skills.map(({ from }) => from)),
      to: createSide(skills.map(({ to }) => to)),
      nameFontSize: fontSize,
      nameLineHeight: fontSize * lineHeight,
    },
  };
}

function findAngle(index: number, count: number): number {
  return -90 + (index * 360) / count;
}

function findPosition(angle: number, distance: number): Position {
  const radians = (angle * Math.PI) / 180;
  return { x: distance * Math.cos(radians), y: distance * Math.sin(radians) };
}

/** Never connects over a missing point, because a line there would suggest a rating. */
function connectPoints(points: readonly (RadarPoint | null)[]): RadarLine[] {
  const gap = points.indexOf(null);
  if (gap === -1) return [{ points: points.filter((point) => point !== null), isClosed: true }];

  // Starts at a gap, so that the line from the last axis to the first one stays in one piece.
  const runs: RadarPoint[][] = [];
  let run: RadarPoint[] = [];
  for (const point of [...points.slice(gap), ...points.slice(0, gap)]) {
    if (point === null) {
      run = [];
      runs.push(run);
    } else {
      run.push(point);
    }
  }
  return runs.filter(({ length }) => length > 1).map((line) => ({ points: line, isClosed: false }));
}

interface NameArrangement {
  fontSize: number;
  placeName: (index: number, angle: number) => AxisName;
}

function arrangeNames(
  count: number,
  radius: number,
  proportions: Readonly<NameProportions>,
): NameArrangement {
  return count <= maximumAxesWithHorizontalNames
    ? arrangeHorizontalNames(count, radius, proportions)
    : arrangeRotatedNames(count, radius, proportions);
}

/**
 * Names on the same half of the circle never share a height, so that each can use its full width.
 * Near the top and bottom the circle is too flat for that, and names move away from the chart.
 */
function arrangeHorizontalNames(
  count: number,
  radius: number,
  { largestFontSize, horizontalReach, largestWidth: widthShare, horizontalLines }: NameProportions,
): NameArrangement {
  const fontSize = radius * largestFontSize;
  const height = (horizontalLines + 1) * fontSize * lineHeight;
  const distance = radius * nameDistance;
  const heights = spreadHeights(count, distance + height / 2, height);

  // The names straight above and below fit between their neighbours, which start here.
  const neighbour = distance * Math.sin((2 * Math.PI) / count);
  const largestWidth = radius * widthShare;
  const centredWidth = Math.min(largestWidth, 2 * (neighbour - fontSize / 2));

  return {
    fontSize,
    placeName(index, angle) {
      const { x, y } = findPosition(angle, distance);
      const shared = {
        rotation: 0,
        height,
        maximumLines: horizontalLines,
        verticalShare: (1 - y / distance) / 2,
      };
      if (index === 0 || index * 2 === count) {
        const side = index === 0 ? -1 : 1;
        const middle = side * (distance + height / 2);
        return { ...shared, x: 0, y: middle, anchor: 'middle', width: centredWidth };
      }
      // Both halves are the same, and only the right one is in the list.
      const position = Math.min(index, count - index) - 1;
      const anchor = index * 2 < count ? 'start' : 'end';
      const width = Math.min(largestWidth, radius * horizontalReach - Math.abs(x));
      return { ...shared, x, y: heights[position] ?? y, anchor, width };
    },
  };
}

/**
 * Gives the height of each name on the right half, from top to bottom and without the names straight
 * above and below. Goes from the middle up and down, and moves a name when it would be too close to
 * the previous one.
 */
function spreadHeights(count: number, distance: number, minimumDifference: number): number[] {
  const middle = count / 4;
  const heights: number[] = [];
  const onHalf = Array.from({ length: Math.ceil(count / 2) - 1 }, (_, index) => index + 1);
  const findHeight = (index: number) => findPosition(findAngle(index, count), distance).y;

  for (const index of onHalf.filter((position) => position <= middle).toReversed()) {
    const [previous = Infinity] = heights;
    heights.unshift(Math.min(findHeight(index), previous - minimumDifference));
  }
  for (const index of onHalf.filter((position) => position > middle)) {
    const previous = heights.at(-1) ?? -Infinity;
    heights.push(Math.max(findHeight(index), previous + minimumDifference));
  }
  return heights;
}

/** Each name stays inside its own slice of the circle, which is narrowest where the name starts. */
function arrangeRotatedNames(
  count: number,
  radius: number,
  { largestFontSize, rotatedWidth }: NameProportions,
): NameArrangement {
  const distance = radius * nameDistance;
  const sliceHeight = 2 * distance * Math.tan(Math.PI / count);
  const fontSize = Math.min(radius * largestFontSize, sliceHeight / lineHeight);
  return {
    fontSize,
    placeName(_, angle) {
      const pointsLeft = angle > 90;
      return {
        ...findPosition(angle, distance),
        anchor: pointsLeft ? 'end' : 'start',
        rotation: pointsLeft ? angle - 180 : angle,
        width: radius * rotatedWidth,
        height: fontSize * lineHeight,
        maximumLines: 1,
        verticalShare: 0.5,
      };
    },
  };
}
