import { describe, expect, it } from 'vitest';
import { deepFreeze } from './fixtures/bakery';
import { createScale, roleA, type SkillPlan } from './fixtures/scale';
import { workshop, workshopIds } from './fixtures/workshop';
import { analyseGap, type SkillGap } from './gap-analysis';
import {
  type AxisName,
  type AxisRatings,
  createRadarChart,
  listProfileRatings,
  type Position,
  type RadarChart,
} from './radar-chart';
import type { Id, SkillsMap } from './schema';
import { buildProfile } from './skills-profile';

const radius = 100;

function compare(map: SkillsMap, roleId: Id): SkillGap[] {
  const result = analyseGap(map, { roleId, side: 'current' }, { roleId, side: 'desired' });
  if (!result.ok) throw new Error(result.error.code);
  return deepFreeze(result.analysis.skills);
}

function draw(skills: AxisRatings[], levelCount: number): RadarChart {
  const result = createRadarChart(skills, levelCount, radius);
  if (!result.ok) throw new Error(result.error.code);
  return result.chart;
}

/** Draws skills with these current ranks. The desired rank is always the lowest. */
function drawRanks(ranks: (number | null)[], levelCount = 6): RadarChart {
  const plans = ranks.map((current): SkillPlan => ({ current, desired: 0 }));
  return draw(compare(createScale(levelCount, plans), roleA), levelCount);
}

const drawAxes = (count: number) => drawRanks(Array.from({ length: count }, () => 1));

function expectPosition({ x, y }: Position, expectedX: number, expectedY: number) {
  expect(x).toBeCloseTo(expectedX);
  expect(y).toBeCloseTo(expectedY);
}

const measureRadius = ({ x, y }: Position) => Math.hypot(x, y);

describe('the axes', () => {
  it('start straight up and go clockwise', () => {
    const { axes } = drawAxes(4);
    expect(axes.map(({ angle }) => angle)).toEqual([-90, 0, 90, 180]);
    const [up, right, down, left] = axes.map(({ end }) => end);
    if (!up || !right || !down || !left) throw new Error('An axis is missing');
    expectPosition(up, 0, -100);
    expectPosition(right, 100, 0);
    expectPosition(down, 0, 100);
    expectPosition(left, -100, 0);
  });

  it.each([3, 7, 24, 25, 200])('divide the circle with %i skills', (count) => {
    const { axes } = drawAxes(count);
    expect(axes).toHaveLength(count);
    axes.forEach(({ angle, end }, index) => {
      expect(angle).toBeCloseTo(-90 + (index * 360) / count);
      const radians = (angle * Math.PI) / 180;
      expectPosition(end, 100 * Math.cos(radians), 100 * Math.sin(radians));
    });
  });

  it('belong to the skills, and tell which are not rated on one or both sides', () => {
    const skills = compare(workshop, workshopIds.planner);
    const { axes } = draw(skills, 6);
    expect(axes.map(({ skill }) => skill)).toEqual(skills.map(({ skill }) => skill));
    expect(axes.map(({ isUnrated }) => isUnrated)).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
    const map = createScale(6, [
      { current: null, desired: null },
      { current: 1, desired: null },
      { current: 0, desired: 0 },
    ]);
    const unrated = draw(compare(map, roleA), 6).axes.map(({ isUnrated }) => isUnrated);
    expect(unrated).toEqual([true, true, false]);
  });

  it.each([0, 1, 2])('are too few with %i skills', (count) => {
    const plans = Array.from({ length: count }, () => ({ current: 1, desired: 2 }));
    expect(createRadarChart(compare(createScale(6, plans), roleA), 6, radius)).toEqual({
      ok: false,
      error: { code: 'too-few-axes' },
    });
  });
});

describe('the rings', () => {
  it.each([
    [2, [20, 100]],
    [6, [20, 36, 52, 68, 84, 100]],
    [11, [20, 28, 36, 44, 52, 60, 68, 76, 84, 92, 100]],
  ])('are a polygon for each of %i levels, from low to high', (levelCount, radii) => {
    const { axes, rings } = drawRanks([0, 0, 0, 0, 0], levelCount);
    expect(rings).toHaveLength(levelCount);
    rings.forEach((ring, rank) => {
      const expected = radii[rank] ?? NaN;
      expect(ring).toHaveLength(5);
      ring.forEach((corner, index) => {
        const end = axes[index]?.end ?? { x: NaN, y: NaN };
        expectPosition(corner, (end.x * expected) / 100, (end.y * expected) / 100);
      });
    });
  });
});

describe('the sides', () => {
  /** Gives the axes that each line connects. */
  function listLines({ axes, from }: RadarChart) {
    return from.lines.map(({ points, isClosed }) => ({
      axes: points.map(({ axis }) => axis),
      isClosed,
      isOnAxes: points.every((point) => {
        const end = axes[point.axis]?.end ?? { x: NaN, y: NaN };
        return Math.abs(point.x * end.y - point.y * end.x) < 1e-6;
      }),
    }));
  }
  const open = (...axes: number[]) => ({ axes, isClosed: false, isOnAxes: true });

  it('have a point on the ring of the rank, also for the lowest', () => {
    const { from, to } = drawRanks([0, 1, 2, 3, 4, 5]);
    expect(from.points.map(({ rank }) => rank)).toEqual([0, 1, 2, 3, 4, 5]);
    [20, 36, 52, 68, 84, 100].forEach((expected, index) => {
      expect(measureRadius(from.points[index] ?? { x: NaN, y: NaN })).toBeCloseTo(expected);
    });
    expect(to.points.map(measureRadius).every((length) => Math.abs(length - 20) < 1e-6)).toBe(true);
  });

  it('are one closed line when everything is rated', () => {
    expect(listLines(drawRanks([0, 5, 2]))).toEqual([{ ...open(0, 1, 2), isClosed: true }]);
  });

  it.each<[string, (number | null)[], number[][]]>([
    ['one gap', [1, 1, null, 1, 1], [[3, 4, 0, 1]]],
    [
      'more gaps',
      [1, 1, null, 1, 1, 1, null, 1],
      [
        [3, 4, 5],
        [7, 0, 1],
      ],
    ],
    ['a gap on the first axis', [null, 1, 1, 1], [[1, 2, 3]]],
    ['a gap on the last axis', [1, 1, 1, null], [[0, 1, 2]]],
    ['a gap of two axes', [1, null, null, 1, 1], [[3, 4, 0]]],
    ['a single point between two gaps', [1, 1, null, 1, null], [[0, 1]]],
    ['a single point on the first axis', [1, null, 1, 1, null], [[2, 3]]],
    ['only single points', [1, null, 1, null], []],
    ['one point', [null, 3, null], []],
    ['three axes and one gap', [1, null, 1], [[2, 0]]],
    ['nothing rated', [null, null, null], []],
  ])('never have a line over a gap: %s', (_, ranks, lines) => {
    const chart = drawRanks(ranks);
    expect(listLines(chart)).toEqual(lines.map((axes) => open(...axes)));
    const rated = ranks.flatMap((rank, axis) => (rank === null ? [] : [{ axis, rank }]));
    expect(chart.from.points.map(({ axis, rank }) => ({ axis, rank }))).toEqual(rated);
    // The other side is complete, and has nothing to do with it.
    expect(chart.to.points).toHaveLength(ranks.length);
    expect(chart.to.lines).toMatchObject([{ isClosed: true }]);
  });

  it('draw the worked example, with a gap at Reporting', () => {
    const chart = draw(compare(workshop, workshopIds.planner), 6);
    expect(listLines(chart)).toEqual([open(4, 5, 0, 1, 2)]);
    expect(chart.to.lines).toMatchObject([{ isClosed: true }]);
  });
});

describe('a profile', () => {
  const nothing = { points: [], lines: [] };
  const { planner } = workshopIds;
  const both = draw(compare(workshop, planner), 6);
  const drawProfile = (side: 'current' | 'desired') =>
    draw(listProfileRatings(deepFreeze(buildProfile(workshop, planner, side))), 6);

  it('is only the line of its own side', () => {
    expect(drawProfile('desired')).toMatchObject({ from: nothing, to: both.to });
    expect(drawProfile('current')).toMatchObject({ from: both.from, to: nothing });
  });

  it('has the same axes and rings, and tells what is not rated on that side only', () => {
    const { axes, rings } = drawProfile('current');
    expect({ axes, rings }).toEqual({ axes: both.axes, rings: both.rings });
    // Reporting has a desired level, but no current one.
    expect(axes.map(({ isUnrated }) => isUnrated).indexOf(true)).toBe(3);
    expect(drawProfile('desired').axes.some(({ isUnrated }) => isUnrated)).toBe(false);
  });
});

describe('the names', () => {
  const middleOf = ({ width, anchor }: AxisName) =>
    ({ start: width / 2, middle: 0, end: -width / 2 })[anchor];

  /** Gives the corners of all the room that a name can use. */
  function listCorners(name: AxisName): Position[] {
    const radians = (name.rotation * Math.PI) / 180;
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([horizontal = 0, vertical = 0]) => {
      const x = middleOf(name) + (horizontal * name.width) / 2;
      const y = (vertical * name.height) / 2;
      return {
        x: name.x + x * Math.cos(radians) - y * Math.sin(radians),
        y: name.y + x * Math.sin(radians) + y * Math.cos(radians),
      };
    });
  }

  /** Two rectangles are apart when a line fits between them, along a side of one of the two. */
  function areApart(first: AxisName, second: AxisName): boolean {
    return [first, second]
      .flatMap(({ rotation }) => [rotation, rotation + 90])
      .some((degrees) => {
        const radians = (degrees * Math.PI) / 180;
        const [one, other] = [first, second].map((name) =>
          listCorners(name).map(({ x, y }) => x * Math.cos(radians) + y * Math.sin(radians)),
        );
        if (!one || !other) return false;
        const tolerance = 1e-6;
        return (
          Math.max(...one) <= Math.min(...other) + tolerance ||
          Math.max(...other) <= Math.min(...one) + tolerance
        );
      });
  }

  const counts = [...Array.from({ length: 22 }, (_, index) => index + 3), 25, 26, 60, 199, 200];

  it.each(counts)('have their own room with %i axes, also when they are long', (count) => {
    const names = drawAxes(count).axes.map(({ name }) => name);
    names.forEach((name, index) => {
      for (const other of names.slice(index + 1)) expect(areApart(name, other)).toBe(true);
    });
  });

  it.each(counts)('stay outside the outer ring with %i axes, but near their axis', (count) => {
    for (const { name, end } of drawAxes(count).axes) {
      const corners = listCorners(name);
      // A name straight above or below has its closest point between two corners.
      const isCentred = name.anchor === 'middle';
      const distances = corners.map((corner) =>
        isCentred ? Math.abs(corner.y) : measureRadius(corner),
      );
      expect(Math.min(...distances)).toBeGreaterThan(radius);
      const closest = Math.min(...corners.map(({ y }) => Math.abs(y - end.y)));
      if (name.rotation === 0) expect(closest).toBeLessThan(radius * 0.35);
    }
  });

  it.each(counts)('have room for a word with %i axes', (count) => {
    const { axes, nameFontSize } = drawAxes(count);
    for (const { name } of axes) expect(name.width / nameFontSize).toBeGreaterThan(10);
  });

  it('use the width that is free, without making the image wider', () => {
    for (const count of counts.filter((count) => count <= 24)) {
      for (const { name } of drawAxes(count).axes) {
        const reach = Math.abs(name.x + middleOf(name)) + name.width / 2;
        expect(reach).toBeLessThanOrEqual(radius * 1.67 + 1e-6);
        if (name.anchor === 'middle') continue;
        expect(name.width).toBeCloseTo(Math.min(radius * 0.9, radius * 1.67 - Math.abs(name.x)));
      }
    }
    expect(drawAxes(4).axes[0]?.name.width).toBeCloseTo(radius * 0.9);
  });

  it('are horizontal up to 24 axes, with three lines and one to tell that a skill is not rated', () => {
    for (const count of [3, 24]) {
      const { axes, nameLineHeight } = drawAxes(count);
      for (const { name } of axes) {
        expect(name).toMatchObject({ rotation: 0, maximumLines: 3 });
        expect(name.height).toBeCloseTo(4 * nameLineHeight);
      }
    }
  });

  it('go away from the chart', () => {
    const { axes } = drawAxes(8);
    expect(axes.map(({ name }) => name.anchor)).toEqual([
      'middle',
      'start',
      'start',
      'start',
      'middle',
      'end',
      'end',
      'end',
    ]);
    const shares = axes.map(({ name }) => name.verticalShare);
    [1, 0.854, 0.5, 0.146, 0, 0.146, 0.5, 0.854].forEach((share, index) => {
      expect(shares[index]).toBeCloseTo(share, 2);
    });
  });

  it('follow the axis from 25 axes, on one line and never upside down', () => {
    for (const count of [25, 200]) {
      const { axes, nameLineHeight } = drawAxes(count);
      for (const { name, angle } of axes) {
        expect(name).toMatchObject({ maximumLines: 1, height: nameLineHeight });
        expect(Math.abs(name.rotation)).toBeLessThanOrEqual(90);
        const pointsLeft = angle > 90;
        expect(name.anchor).toBe(pointsLeft ? 'end' : 'start');
        expect(name.rotation).toBeCloseTo(pointsLeft ? angle - 180 : angle);
        expectPosition(
          { x: Math.atan2(name.y, name.x), y: 0 },
          Math.atan2(Math.sin((angle * Math.PI) / 180), Math.cos((angle * Math.PI) / 180)),
          0,
        );
      }
    }
  });

  it('have a smaller font only when there are many', () => {
    const sizes = [3, 24, 25, 200].map((count) => drawAxes(count).nameFontSize);
    expect(sizes[1]).toBe(sizes[0]);
    expect(sizes[2]).toBe(sizes[0]);
    expect(sizes[3]).toBeLessThan(sizes[0] ?? 0);
    // With a radius of 300, this is still 7.5 pixels.
    expect(sizes[3]).toBeGreaterThan(radius * 0.025);
  });
});
