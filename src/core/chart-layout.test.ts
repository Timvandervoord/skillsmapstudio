import { describe, expect, it } from 'vitest';
import {
  type ChartContent,
  type ChartLayout,
  type ChartSize,
  type ChartText,
  exampleWidth,
  layOutChart,
  swatchSize,
  type TextFont,
} from './chart-layout';
import { createScale, roleA, type SkillPlan } from './fixtures/scale';
import { analyseGap } from './gap-analysis';
import { limits } from './limits';

const long = 'W'.repeat(limits.nameLength);

/** As if every character is wide. */
const measure = (text: string, { size }: TextFont) => text.length * size * 0.7;

function createContent(count: number, change: Partial<ChartContent> = {}, name = long) {
  const plans = Array.from({ length: count }, (_, index): SkillPlan => {
    return { current: index % 4 === 1 ? null : 1, desired: 2 };
  });
  const map = createScale(limits.levels, plans);
  const sides = {
    from: { roleId: roleA, side: 'current' },
    to: { roleId: roleA, side: 'desired' },
  };
  const result = analyseGap(
    map,
    { roleId: sides.from.roleId, side: 'current' },
    { roleId: sides.to.roleId, side: 'desired' },
  );
  if (!result.ok) throw new Error(result.error.code);
  const content: ChartContent = {
    title: long,
    from: `From: ${long}`,
    to: `To: ${long}`,
    selection: undefined,
    levelsHeading: 'Levels',
    unrated: 'not rated yet',
    levels: map.levels.map((level) => ({ ...level, name: long })),
    skills: result.analysis.skills.map((gap) => ({ ...gap, skill: { ...gap.skill, name } })),
    ...change,
  };
  return content;
}

function layOut(content: ChartContent, size?: ChartSize): ChartLayout {
  const result = layOutChart(content, measure, size);
  if (!result.ok) throw new Error(result.error.code);
  return result.layout;
}

interface Box {
  corners: { x: number; y: number }[];
  rotation: number;
}

/** The whole line, from a bit above the capitals to below the baseline. */
function getBox({ text, x, y, font, anchor, rotation }: ChartText): Box {
  const width = measure(text, font);
  const start = { start: 0, middle: -width / 2, end: -width }[anchor];
  const radians = (rotation * Math.PI) / 180;
  const corners = [
    [start, -0.8],
    [start + width, -0.8],
    [start + width, 0.2],
    [start, 0.2],
  ].map(([along = 0, across = 0]) => {
    const down = across * font.size;
    return {
      x: x + along * Math.cos(radians) - down * Math.sin(radians),
      y: y + along * Math.sin(radians) + down * Math.cos(radians),
    };
  });
  return { corners, rotation };
}

function areApart(first: Box, second: Box): boolean {
  return [first.rotation, first.rotation + 90, second.rotation, second.rotation + 90].some(
    (degrees) => {
      const radians = (degrees * Math.PI) / 180;
      const project = ({ corners }: Box) =>
        corners.map(({ x, y }) => x * Math.cos(radians) + y * Math.sin(radians));
      const [one, other] = [project(first), project(second)];
      return (
        Math.max(...one) <= Math.min(...other) + 1e-6 ||
        Math.max(...other) <= Math.min(...one) + 1e-6
      );
    },
  );
}

const counts = [...Array.from({ length: 22 }, (_, index) => index + 3), 25, 50, 200];

const sizes: ChartSize[] = ['spacious', 'compact', 'low'];
const cases = sizes.flatMap((size) => counts.map((count) => ({ size, count })));

describe.each(cases)(
  'a $size chart with $count skills and the longest names',
  ({ size, count }) => {
    const layout = layOut(createContent(count, { selection: `${count} of 200 skills` }), size);
    const boxes = [...layout.texts, ...layout.rankNumbers].map(getBox);

    it('has everything inside the image', () => {
      const { width, height } = layout;
      for (const { x, y } of [
        ...boxes.flatMap(({ corners }) => corners),
        ...layout.swatches,
        ...layout.connectors.flat(),
      ]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(height);
      }
    });

    it('has no text on top of another text', () => {
      boxes.forEach((box, index) => {
        for (const other of boxes.slice(index + 1)) expect(areApart(box, other)).toBe(true);
      });
    });

    it('has no text on top of the examples in the legend', () => {
      const { from, to } = layout.examples;
      if (!from || !to) throw new Error('An example is missing');
      const examples = [
        ...layout.swatches.map((corner) => ({ ...corner, ...swatchSize })),
        ...[from, to].map(({ x, y }) => ({ x, y, width: exampleWidth, height: 0 })),
      ].map(({ x, y, width, height }): Box => {
        const right = { x: x + width, y };
        const corners = [{ x, y }, right, { x, y: y + height }, { ...right, y: y + height }];
        return { corners, rotation: 0 };
      });
      for (const example of examples) {
        for (const box of boxes) expect(areApart(box, example)).toBe(true);
      }
    });

    it('leads from every axis to its own name, not through another one', () => {
      expect(layout.connectors).toHaveLength(count);
      for (const [start, end] of layout.connectors) {
        const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
        for (const point of [middle, end]) {
          const dot = { corners: [point], rotation: 0 };
          for (const box of boxes) expect(areApart(box, dot)).toBe(true);
        }
        expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeLessThan(75);
      }
    });
  },
);

describe('a compact chart', () => {
  it.each([3, 13, 16, 24, 25, 60])('has large names in a small image, with %i skills', (count) => {
    const { width, chart } = layOut(createContent(count), 'compact');
    // At the smallest width on the screen, a name still has letters of 11 pixels.
    expect((chart.nameFontSize * 583) / width).toBeGreaterThanOrEqual(11);
  });

  it('has the same width for any number of skills and any length of the names', () => {
    const widths = [3, 13, 24, 25, 60].flatMap((count) =>
      [long, 'Baking'].map((name) => layOut(createContent(count, {}, name), 'compact').width),
    );
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(40);
  });

  it('keeps the text that a skill is not rated, also when its name follows the axis', () => {
    const texts = readTexts(layOut(createContent(60), 'compact'));
    const unrated = texts.filter((text) => text.includes('not rated yet'));
    expect(unrated).toHaveLength(15);
    for (const text of unrated) expect(text).toMatch(/^W+… – not rated yet$/);
  });
});

describe('a low chart', () => {
  it.each([3, 8, 13, 16])('is lower and as wide as a compact one, with %i skills', (count) => {
    const [low, compact] = (['low', 'compact'] as const).map((size) =>
      layOut(createContent(count), size),
    );
    if (!low || !compact) throw new Error('A chart is missing');
    expect(low.height).toBeLessThanOrEqual(compact.height - 75);
    expect(Math.abs(low.width - compact.width)).toBeLessThan(5);
    expect(low.chart.nameFontSize).toBeCloseTo(compact.chart.nameFontSize, 1);
  });

  it('is the same as a compact one with more skills, where the names decide the height', () => {
    const content = createContent(24);
    expect(layOut(content, 'low')).toEqual(layOut(content, 'compact'));
  });
});

it('is spacious unless the other size is asked for', () => {
  const content = createContent(13);
  expect(layOut(content)).toEqual(layOut(content, 'spacious'));
  expect(layOut(content).chart.nameFontSize).toBe(13.5);
});

const readTexts = ({ texts }: ChartLayout) => texts.map(({ text }) => text);

it('shows short texts as a whole, and tells which skills are not rated', () => {
  const content = createContent(4, { title: 'Bakery', from: 'From', to: 'To' }, 'Baking');
  const levels = content.levels
    .slice(0, 6)
    .map((level, rank) => ({ ...level, name: `Name ${rank}` }));
  const layout = layOut({ ...content, levels });
  const texts = readTexts(layout);
  expect(texts.slice(0, 3)).toEqual(['Bakery', 'From', 'To']);
  expect(texts.filter((text) => text === 'Baking')).toHaveLength(4);
  expect(texts.filter((text) => text === 'not rated yet')).toHaveLength(1);
  expect(texts).toContain('Levels');
  for (const rank of levels.keys()) {
    expect(texts).toContain(`${rank} Name ${rank}`);
  }
  expect(texts.some((text) => text.includes('…'))).toBe(false);
  expect(layout.rankNumbers.map(({ text }) => text)).toEqual(levels.map((_, rank) => `${rank}`));
});

it('cuts off what is too long', () => {
  const texts = readTexts(layOut(createContent(3)));
  expect(texts.filter((text) => text.startsWith('WWW')).length).toBeGreaterThan(1);
  expect(texts.filter((text) => text.endsWith('…')).length).toBeGreaterThan(3);
});

it('keeps the text that a skill is not rated, also when its name follows the axis', () => {
  const texts = readTexts(layOut(createContent(30)));
  const unrated = texts.filter((text) => text.includes('not rated yet'));
  expect(unrated).toHaveLength(8);
  for (const text of unrated) expect(text).toMatch(/^W+… – not rated yet$/);
});

it('tells how many skills it shows only when there is something to tell', () => {
  expect(readTexts(layOut(createContent(3, { selection: '3 of 30 skills' })))).toContain(
    '3 of 30 skills',
  );
  expect(readTexts(layOut(createContent(3))).some((text) => text.includes(' of '))).toBe(false);
});

it('has smaller markers only when there are many', () => {
  const [few = 0, many = 0, most = 0] = [3, 50, 200].map(
    (count) => layOut(createContent(count)).markerScale,
  );
  expect(few).toBe(1);
  expect(many).toBeLessThanOrEqual(1);
  expect(most).toBeLessThan(many);
  expect(most).toBeGreaterThan(0.3);
});

describe('the numbers of the levels', () => {
  /** With ranks from low to high and back, so that lines go everywhere. */
  function layOutRanks(
    ranks: [number | null, number | null][],
    levelCount: number,
    size?: ChartSize,
  ) {
    const map = createScale(
      levelCount,
      ranks.map(([current, desired]) => ({ current, desired })),
    );
    const analysed = analyseGap(
      map,
      { roleId: roleA, side: 'current' },
      { roleId: roleA, side: 'desired' },
    );
    if (!analysed.ok) throw new Error(analysed.error.code);
    const content = createContent(3, { levels: map.levels, skills: analysed.analysis.skills });
    return layOut(content, size);
  }

  // Half the width of what is drawn, with the edge
  const lineReach = 5 / 2 + 1;
  const markerReach = 8 + 3 / 2 + 1;

  /** Whether some place on the lines or in the markers is within the letters. */
  function coversRating({ chart, centre, markerScale }: ChartLayout, number: ChartText): boolean {
    const { corners } = getBox(number);
    const xs = corners.map(({ x }) => x - centre.x);
    const ys = corners.map(({ y }) => y - centre.y);
    const isNear = ({ x, y }: { x: number; y: number }, distance: number) =>
      x > Math.min(...xs) - distance &&
      x < Math.max(...xs) + distance &&
      y > Math.min(...ys) - distance &&
      y < Math.max(...ys) + distance;
    return [chart.from, chart.to].some(
      ({ points, lines }) =>
        points.some((point) => isNear(point, markerReach * markerScale)) ||
        lines.some(({ points: [...corners], isClosed }) =>
          corners.some((start, index) => {
            const end = corners[index + 1] ?? (isClosed ? corners[0] : undefined);
            if (!end) return false;
            return Array.from({ length: 201 }, (_, step) => step / 200).some((share) =>
              isNear(
                { x: start.x + (end.x - start.x) * share, y: start.y + (end.y - start.y) * share },
                lineReach,
              ),
            );
          }),
        ),
    );
  }

  const zigzag = (count: number, levels: number) =>
    Array.from({ length: count }, (_, index): [number | null, number | null] => [
      index % 5 === 2 ? null : (index * 7) % levels,
      (index * 3 + 1) % levels,
    ]);

  it.each(
    [3, 4, 6, 13, 23, 24, 25, 50, 200].flatMap((count) =>
      [2, 6, 11].map((levels) => [count, levels]),
    ),
  )('never cover a rating, with %i skills and %i levels', (count = 0, levels = 0) => {
    const layout = layOutRanks(zigzag(count, levels), levels);
    for (const number of layout.rankNumbers) expect(coversRating(layout, number)).toBe(false);
    const missing = levels - layout.rankNumbers.length;
    // The legend has them all, so with many skills some can be left out.
    if (count <= 13) expect(missing).toBe(0);
  });

  // Prints and images that users have already must not change.
  it('keep their places in a spacious chart with many skills', () => {
    const { rankNumbers, centre } = layOutRanks(zigzag(100, 3), 3);
    const places = rankNumbers.map(({ text, x, y }) => [
      text,
      Math.round(x - centre.x),
      Math.round(y - centre.y),
    ]);
    expect(places).toEqual([
      ['0', -22, -39],
      ['1', -87, -168],
      ['2', -16, -296],
    ]);
  });

  // The rings of a triangle are the closest together, so one number may have no place there.
  it.each([
    [3, 5],
    [4, 6],
    [6, 6],
    [13, 6],
  ])('never cover a rating in a compact chart with %i skills', (count, minimum) => {
    const layout = layOutRanks(zigzag(count, 6), 6, 'compact');
    expect(layout.rankNumbers.length).toBeGreaterThanOrEqual(minimum);
    for (const number of layout.rankNumbers) expect(coversRating(layout, number)).toBe(false);
  });

  it('stand to the left of the first axis, also beside a ring that a line follows', () => {
    const everywhere = (rank: number) =>
      Array.from({ length: 8 }, (): [number, number] => [rank, rank]);
    for (const line of [0, 3, 5]) {
      const { rankNumbers, centre } = layOutRanks(everywhere(line), 6);
      expect(rankNumbers.map(({ text }) => text)).toEqual(['0', '1', '2', '3', '4', '5']);
      for (const { x } of rankNumbers) {
        expect(x).toBeLessThan(centre.x - 10);
        expect(x).toBeGreaterThan(centre.x - 25);
      }
      const heights = rankNumbers.map(({ y }) => y);
      expect(heights).toEqual(heights.toSorted((one, other) => other - one));
    }
  });

  /** The lowest and highest in turn, so that lines cross almost every ring. */
  const alternate = (count: number, levels: number) =>
    Array.from({ length: count }, (_, index): [number, number] =>
      index % 2 === 0 ? [0, levels - 1] : [levels - 1, 0],
    );

  it.each(
    [3, 4, 6, 8, 13, 24, 50, 200].flatMap((count) =>
      [6, 11].flatMap((levels) =>
        // With 200 skills in turn, the lines leave almost no room for a number.
        (count > 50 ? [zigzag] : [zigzag, alternate]).flatMap((plan) =>
          sizes.map((size) => ({ count, levels, name: plan.name, plan, size })),
        ),
      ),
    ),
  )(
    'are clearly closest to their own ring, in a $size chart with $count skills, $levels levels and $name',
    ({ count, levels, plan, size }) => {
      const { rankNumbers, centre, chart } = layOutRanks(plan(count, levels), levels, size);
      // With this many skills, the lines in a compact chart can leave no room for a number. The rings
      // of a low chart are closer together, so there fewer numbers have a place.
      if (size === 'spacious' || count < 50) {
        expect(rankNumbers.length).toBeGreaterThanOrEqual(levels / (size === 'low' ? 4 : 3));
      }
      for (const number of rankNumbers) {
        const { corners } = getBox(number);
        const x = corners.reduce((sum, corner) => sum + corner.x, 0) / 4 - centre.x;
        const y = corners.reduce((sum, corner) => sum + corner.y, 0) / 4 - centre.y;
        const distances = chart.rings.map((ring) =>
          Math.min(
            ...ring.map((start, index) => {
              const end = ring[(index + 1) % ring.length] ?? start;
              const [across, down] = [end.x - start.x, end.y - start.y];
              const share =
                ((x - start.x) * across + (y - start.y) * down) / (across ** 2 + down ** 2);
              const nearest = Math.min(1, Math.max(0, share));
              return Math.hypot(x - start.x - across * nearest, y - start.y - down * nearest);
            }),
          ),
        );
        const own = distances[Number(number.text)] ?? NaN;
        const others = distances.filter((_, rank) => rank !== Number(number.text));
        expect(Math.min(...others)).toBeGreaterThan(own * 1.5);
      }
    },
  );
});

describe('with one side', () => {
  const texts = { title: 'Bakery', from: 'Current', to: 'Desired', selection: '4 of 9 skills' };
  const both = createContent(4, texts, 'Baking');
  const skills = both.skills;
  const onlyFrom = layOut({
    ...both,
    to: undefined,
    skills: skills.map((ratings) => ({ ...ratings, to: undefined })),
  });
  const onlyTo = layOut({
    ...both,
    from: undefined,
    skills: skills.map((ratings) => ({ ...ratings, from: undefined })),
  });

  it('has only that line in the legend, without an empty place for the other', () => {
    const complete = layOut(both);
    expect(readTexts(complete).slice(0, 4)).toEqual([
      'Bakery',
      'Current',
      'Desired',
      '4 of 9 skills',
    ]);
    expect(readTexts(onlyFrom).slice(0, 3)).toEqual(['Bakery', 'Current', '4 of 9 skills']);
    expect(readTexts(onlyTo).slice(0, 3)).toEqual(['Bakery', 'Desired', '4 of 9 skills']);
    // Both stand where the first line of the complete legend is.
    const first = complete.examples.from;
    expect(onlyFrom.examples).toEqual({ from: first, to: undefined });
    expect(onlyTo.examples).toEqual({ from: undefined, to: first });
    // One line of 15 pixels, with some space.
    for (const { height, centre } of [onlyFrom, onlyTo]) {
      expect(complete.centre.y - centre.y).toBeCloseTo(21);
      expect(height).toBeLessThan(complete.height);
    }
  });

  it('tells that a skill is not rated only for that side', () => {
    const countUnrated = (layout: ChartLayout) =>
      readTexts(layout).filter((text) => text === 'not rated yet').length;
    expect(countUnrated(onlyFrom)).toBe(1);
    expect(countUnrated(onlyTo)).toBe(0);
  });
});

it('needs three skills', () => {
  expect(layOutChart(createContent(2), measure)).toEqual({
    ok: false,
    error: { code: 'too-few-axes' },
  });
});
