import { type Download, expect, type Page, test as base } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { testId } from '../../src/core/fixtures/bakery';
import { createScale, type SkillPlan } from '../../src/core/fixtures/scale';
import { workshop, workshopIds } from '../../src/core/fixtures/workshop';
import { limits } from '../../src/core/limits';
import type { SkillsMap } from '../../src/core/schema';
import {
  downloadRoute,
  expectAccessible,
  expectSameContent,
  measureOverflow,
  openFile,
  saveFile,
  tabTo,
} from './helpers';

/** Every test here also fails on an error, or on something that the security policy stops. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', ({ message }) => problems.push(message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('table', { name: 'Gap for each skill', exact: true });
const chart = (page: Page) => main(page).getByRole('img');
/** What people see in the image, without its description for screen readers. */
const inChart = (page: Page, text: string, options?: { exact: boolean }) =>
  chart(page).getByText(text, options).and(page.locator('text'));
const role = (page: Page, end: 'From' | 'To') =>
  page
    .getByRole('group', { name: end, exact: true })
    .getByRole('combobox', { name: 'Role', exact: true });
const chooser = (page: Page) => button(page, 'Skills in the radar chart');
const checkbox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await page.getByRole('heading', { level: 2, name: section, exact: true }).waitFor();
}

async function openGaps(page: Page, map: SkillsMap): Promise<void> {
  await openFile(page, map);
  await goTo(page, 'Gap analysis');
}

const colors = { from: '#6f42c1', to: '#0d6efd' };

interface Point {
  x: number;
  y: number;
}

interface Line {
  points: Point[];
  isClosed: boolean;
}

/** One side of the chart, relative to its centre. */
interface DrawnSide {
  lines: Line[];
  markers: Point[];
}

/** Reads what is drawn, without the legend, from the attributes of the image itself. */
async function readChart(page: Page) {
  const shapes = await chart(page).evaluate((svg) => {
    if (!(svg instanceof SVGSVGElement)) throw new Error('The chart is not an SVG');
    const origin = svg.getScreenCTM()?.inverse();
    return [...svg.querySelectorAll<SVGGraphicsElement>('polygon, polyline, circle')].map(
      (element) => {
        const matrix = element.getScreenCTM();
        if (!origin || !matrix) throw new Error('The chart is not visible');
        const place = (x: number, y: number) => {
          const point = new DOMPoint(x, y).matrixTransform(origin.multiply(matrix));
          return { x: point.x, y: point.y };
        };
        const points =
          element instanceof SVGPolygonElement || element instanceof SVGPolylineElement
            ? [...element.points].map(({ x, y }) => place(x, y))
            : [place(Number(element.getAttribute('cx')), Number(element.getAttribute('cy')))];
        return {
          name: element.tagName,
          fill: element.getAttribute('fill'),
          stroke: element.getAttribute('stroke'),
          dashes: element.getAttribute('stroke-dasharray'),
          points,
        };
      },
    );
  });
  const average = (points: Point[]): Point => ({
    x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
    y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
  });
  const sideColors = Object.values(colors);
  const rings = shapes.filter(
    ({ fill, stroke }) =>
      fill !== 'none' && !sideColors.includes(fill ?? '') && !sideColors.includes(stroke ?? ''),
  );
  const [outer] = rings;
  if (!outer) throw new Error('The chart has no rings');
  const centre = average(outer.points);
  const relative = ({ x, y }: Point) => ({ x: x - centre.x, y: y - centre.y });
  const radius = -relative(outer.points[0] ?? centre).y;
  // The legend has the same lines and markers, outside the outer ring.
  const isInside = (points: Point[]) => {
    const { x, y } = average(points);
    return Math.hypot(x, y) < radius * 1.01;
  };
  const drawn = shapes
    .map((shape) => ({ ...shape, points: shape.points.map(relative) }))
    .filter(({ points }) => isInside(points));
  const readSide = (color: string): DrawnSide => ({
    lines: drawn
      .filter(({ fill, stroke }) => fill === 'none' && stroke === color)
      .map(({ name, points }) => ({ points, isClosed: name === 'polygon' })),
    markers: drawn
      .filter(
        ({ name, fill, stroke }) =>
          fill !== 'none' && (fill === color || (name === 'circle' && stroke === color)),
      )
      .map(({ points }) => average(points)),
  });
  return {
    radius,
    ringRadii: rings.map(({ points }) => -relative(points[0] ?? centre).y),
    from: readSide(colors.from),
    to: readSide(colors.to),
  };
}

/** The formula of docs/ontwerp.md, written out here again on purpose. */
function place(radius: number, axis: number, axes: number, rank: number, highest: number): Point {
  const angle = ((-90 + (axis * 360) / axes) * Math.PI) / 180;
  const distance = radius * (0.2 + (0.8 * rank) / highest);
  return { x: distance * Math.cos(angle), y: distance * Math.sin(angle) };
}

function expectPoints(actual: Point[], expected: Point[]): void {
  expect(actual).toHaveLength(expected.length);
  for (const [index, point] of expected.entries()) {
    expect(actual[index]?.x).toBeCloseTo(point.x, 1);
    expect(actual[index]?.y).toBeCloseTo(point.y, 1);
  }
}

/**
 * @param ranks one for each skill, where null is not rated
 * @param lines the axes that each line passes
 */
function expectSide(
  side: DrawnSide,
  radius: number,
  ranks: (number | null)[],
  highest: number,
  lines: { axes: number[]; isClosed: boolean }[],
): void {
  const at = (axis: number) => {
    const rank = ranks[axis];
    if (rank === null || rank === undefined) throw new Error('This axis has no rating');
    return place(radius, axis, ranks.length, rank, highest);
  };
  const rated = [...ranks.keys()].filter((axis) => ranks[axis] !== null);
  expectPoints(side.markers, rated.map(at));
  expect(side.lines.map(({ isClosed }) => isClosed)).toEqual(lines.map((line) => line.isClosed));
  for (const [index, { axes }] of lines.entries()) {
    expectPoints(side.lines[index]?.points ?? [], axes.map(at));
  }
}

/** The table in docs/plannen/mijlpaal-5.md. */
const plannerCurrent = [2, 3, 4, null, 0, 0];
const plannerDesired = [4, 3, 2, 3, 1, 0];
const supervisorDesired = [5, 4, 4, null, 0, 2];
/** Goes on past the first axis, and stops at both sides of Reporting. */
const aroundReporting = [{ axes: [4, 5, 0, 1, 2], isClosed: false }];
const around = [{ axes: [0, 1, 2, 3, 4, 5], isClosed: true }];

/** Checks the numbers of the levels in the table against the same ranks. */
async function expectTable(page: Page, from: (number | null)[], to: (number | null)[]) {
  const describe = (rank: number | null | undefined) =>
    typeof rank === 'number' ? new RegExp(`^${rank} `) : 'Not rated yet';
  for (const [index, { name }] of workshop.skills.entries()) {
    const cells = table(page)
      .getByRole('row')
      .filter({ has: button(page, name) })
      .getByRole('cell');
    await expect(cells.nth(1)).toHaveText(describe(from[index]));
    await expect(cells.nth(2)).toHaveText(describe(to[index]));
  }
}

test('draws the role now and later, as in the worked example', async ({ page }) => {
  await openGaps(page, workshop);
  const { radius, ringRadii, from, to } = await readChart(page);
  expectSide(from, radius, plannerCurrent, 5, aroundReporting);
  expectSide(to, radius, plannerDesired, 5, around);
  const shares = [1, 0.84, 0.68, 0.52, 0.36, 0.2];
  expect(ringRadii).toHaveLength(6);
  for (const [index, share] of shares.entries()) {
    expect(ringRadii[index]).toBeCloseTo(share * radius, 1);
  }
  await expectTable(page, plannerCurrent, plannerDesired);
  await expect(main(page).getByRole('heading', { level: 4 })).toHaveText([
    'Handling complaints',
    'Purchasing',
  ]);
});

test('draws a current role and a new role, as in the worked example', async ({ page }) => {
  await openGaps(page, workshop);
  await role(page, 'To').selectOption({ label: 'Supervisor' });
  await expect(chart(page)).toHaveAccessibleName(/To, desired: Supervisor/);
  const { radius, from, to } = await readChart(page);
  expectSide(from, radius, plannerCurrent, 5, aroundReporting);
  expectSide(to, radius, supervisorDesired, 5, aroundReporting);
  await expectTable(page, plannerCurrent, supervisorDesired);
  await expect(main(page).getByRole('heading', { level: 4 })).toHaveText([
    'Handling complaints',
    'Planning',
    'Managing stock',
  ]);
});

test('says at the axis that a skill is not rated, until it is', async ({ page }) => {
  await openGaps(page, workshop);
  await expect(inChart(page, 'not rated yet', { exact: true })).toHaveCount(1);
  await expect(inChart(page, 'Reporting', { exact: true })).toHaveCount(1);
  await goTo(page, 'Mapping');
  await page
    .getByRole('combobox', { name: 'Reporting, Planner, current', exact: true })
    .selectOption({ label: '0 Unfamiliar' });
  await goTo(page, 'Gap analysis');
  await expect(inChart(page, 'not rated yet')).toHaveCount(0);
  const rated = await readChart(page);
  expectSide(rated.from, rated.radius, [2, 3, 4, 0, 0, 0], 5, around);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(inChart(page, 'not rated yet')).toHaveCount(1);
  const { radius, from } = await readChart(page);
  expectSide(from, radius, plannerCurrent, 5, aroundReporting);
});

test('draws a rating between two skills without one as a marker only', async ({ page }) => {
  const ranks = [null, 3, null, 1, 2];
  await openGaps(
    page,
    createScale(
      6,
      ranks.map((current) => ({ current, desired: 5 })),
    ),
  );
  const { radius, from } = await readChart(page);
  // Without a rating beside it there is no line, and in no case one across the gap.
  const lines = from.lines.filter(({ points }) => points.length > 1);
  expectSide({ ...from, lines }, radius, ranks, 5, [{ axes: [3, 4], isClosed: false }]);
});

test('leaves skills out of the chart, but not out of the table', async ({ page }) => {
  await openGaps(page, workshop);
  await expect(inChart(page, 'skills')).toHaveCount(0);
  await expect(chooser(page)).toHaveAttribute('aria-expanded', 'false');
  await chooser(page).click();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(6);
  await checkbox(page, 'Reporting').uncheck();
  await checkbox(page, 'Planning').uncheck();
  await expect(inChart(page, '4 of 6 skills', { exact: true })).toHaveCount(1);
  await expect(inChart(page, 'Planning')).toHaveCount(0);
  const { radius, from, to } = await readChart(page);
  const closed = [{ axes: [0, 1, 2, 3], isClosed: true }];
  expectSide(from, radius, [2, 4, 0, 0], 5, closed);
  expectSide(to, radius, [4, 2, 1, 0], 5, closed);
  const expectComplete = async () => {
    await expectTable(page, plannerCurrent, plannerDesired);
    await expect(main(page).getByRole('status').first()).toContainText('Total gap: 3 levels');
    await expect(main(page).getByRole('heading', { level: 4 })).toHaveCount(2);
  };
  await expectComplete();

  // With 3 skills there is a chart, with 2 there is an explanation.
  await checkbox(page, 'Consulting').uncheck();
  await expect(inChart(page, '3 of 6 skills', { exact: true })).toHaveCount(1);
  await checkbox(page, 'Purchasing').click();
  await expect(chart(page)).toHaveCount(0);
  await expect(main(page)).toContainText('needs at least 3 skills. Choose below');
  await expect(button(page, 'Download PNG')).toHaveCount(0);
  await expect(checkbox(page, 'Purchasing')).toBeFocused();
  await expectAccessible(page);
  await button(page, 'Hide all').click();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await expectComplete();

  await button(page, 'Show all').click();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(6);
  await expect(inChart(page, 'of 6 skills')).toHaveCount(0);
  const whole = await readChart(page);
  expectSide(whole.to, whole.radius, plannerDesired, 5, around);
});

test('keeps the chosen skills out of the document, until another one opens', async ({ page }) => {
  await openGaps(page, workshop);
  await chooser(page).click();
  await checkbox(page, 'Planning').uncheck();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), workshop);
  await goTo(page, 'Skills');
  await goTo(page, 'Gap analysis');
  await expect(inChart(page, '5 of 6 skills', { exact: true })).toHaveCount(1);
  await button(page, 'Menu').click();
  const other = { ...workshop, id: testId(500_001), title: 'Other workshop' };
  await downloadRoute.open(page, JSON.stringify(other), () => button(page, 'Open').click());
  await expect(inChart(page, 'Other workshop', { exact: true })).toHaveCount(1);
  await expect(inChart(page, 'of 6 skills')).toHaveCount(0);
});

test('explains that a mapping with 2 skills is too small for a chart', async ({ page }) => {
  await openGaps(page, createScale(6, [plan(1, 2), plan(2, 3)]));
  await expect(chart(page)).toHaveCount(0);
  await expect(main(page)).toContainText('A radar chart needs at least 3 skills. The table below');
  await expect(chooser(page)).toHaveCount(0);
  await expect(button(page, 'Download PNG')).toHaveCount(0);
  await expect(table(page).getByRole('rowheader')).toHaveCount(2);
  await expectAccessible(page);
});

function plan(current: number | null, desired: number | null): SkillPlan {
  return { current, desired };
}

const crowded = 'With this many skills, the radar chart is hard to read.';

for (const { levels, axes } of [
  { levels: limits.minimumLevels, axes: 3 },
  { levels: limits.levels, axes: 3 },
  { levels: limits.minimumLevels, axes: 24 },
  { levels: limits.levels, axes: 24 },
  { levels: 6, axes: 25 },
]) {
  test(`draws ${levels} levels and ${axes} axes`, async ({ page }) => {
    const from = Array.from({ length: axes }, (_, axis) => axis % levels);
    const to = from.map((rank) => levels - 1 - rank);
    await openGaps(
      page,
      createScale(
        levels,
        from.map((rank, i) => plan(rank, to[i] ?? null)),
      ),
    );
    const drawn = await readChart(page);
    const lines = [{ axes: [...from.keys()], isClosed: true }];
    expect(drawn.ringRadii).toHaveLength(levels);
    expect(Math.min(...drawn.ringRadii)).toBeCloseTo(drawn.radius * 0.2, 1);
    expectSide(drawn.from, drawn.radius, from, levels - 1, lines);
    expectSide(drawn.to, drawn.radius, to, levels - 1, lines);
    for (const rank of from.slice(0, levels)) {
      await expect(inChart(page, `${rank} Level ${rank}`, { exact: true })).toHaveCount(1);
    }
    await expect(inChart(page, `Skill ${axes - 1}`, { exact: true })).toHaveCount(1);
    const advice = main(page).getByText(crowded);
    if (axes < 25) {
      await expect(advice).toHaveCount(0);
      return;
    }
    // Leaving one out is enough.
    await expect(advice).toBeVisible();
    await chooser(page).click();
    await checkbox(page, 'Skill 3').uncheck();
    await expect(advice).toHaveCount(0);
    await expect(inChart(page, '24 of 25 skills', { exact: true })).toHaveCount(1);
  });
}

async function download(page: Page, type: 'PNG' | 'SVG'): Promise<{ name: string; data: Buffer }> {
  const started = page.waitForEvent('download');
  await button(page, `Download ${type}`).click();
  return readDownload(await started);
}

async function readDownload(item: Download): Promise<{ name: string; data: Buffer }> {
  return { name: item.suggestedFilename(), data: await readFile(await item.path()) };
}

/**
 * Draws images on a page that has nothing to do with the app, and compares them.
 *
 * @returns the size of each image itself, and the share of the pixels that differ visibly
 */
async function compareImages(page: Page, png: Buffer, svg: Buffer) {
  const blank = await page.context().newPage();
  await blank.goto('about:blank');
  const result = await blank.evaluate(
    async ([pngText, svgText]) => {
      const load = async (type: string, text: string | undefined) => {
        const image = new Image();
        image.src = `data:${type};base64,${text}`;
        await image.decode();
        return image;
      };
      const images = [await load('image/png', pngText), await load('image/svg+xml', svgText)];
      const [first] = images;
      const width = first?.naturalWidth ?? 0;
      const height = first?.naturalHeight ?? 0;
      const [one, other] = images.map((image) => {
        const context = Object.assign(document.createElement('canvas'), {
          width,
          height,
        }).getContext('2d');
        if (!context) throw new Error('No canvas');
        context.drawImage(image, 0, 0, width, height);
        return context.getImageData(0, 0, width, height).data;
      });
      if (!one || !other) throw new Error('No image');
      let different = 0;
      let transparent = 0;
      let coloured = 0;
      for (let index = 0; index < one.length; index += 4) {
        const channels = [0, 1, 2, 3].map((channel) =>
          Math.abs((one[index + channel] ?? 0) - (other[index + channel] ?? 0)),
        );
        if (Math.max(...channels) > 40) different += 1;
        if (one[index + 3] !== 255 || other[index + 3] !== 255) transparent += 1;
        if (Math.min(one[index] ?? 0, one[index + 1] ?? 0, one[index + 2] ?? 0) < 200)
          coloured += 1;
      }
      const pixels = width * height;
      return {
        sizes: images.map(({ naturalWidth, naturalHeight }) => [naturalWidth, naturalHeight]),
        different: different / pixels,
        transparent,
        coloured: coloured / pixels,
      };
    },
    [png.toString('base64'), svg.toString('base64')],
  );
  await blank.close();
  return result;
}

/** What is in an SVG file, read as XML outside the app. */
async function readSvg(page: Page, svg: Buffer) {
  const blank = await page.context().newPage();
  const content = await blank.evaluate((text) => {
    const file = new DOMParser().parseFromString(text, 'image/svg+xml');
    const elements = [...file.querySelectorAll('*')];
    return {
      isValid: file.querySelector('parsererror') === null,
      names: [...new Set(elements.map(({ tagName }) => tagName))],
      attributes: [
        ...new Set(elements.flatMap((element) => [...element.attributes].map(({ name }) => name))),
      ],
      values: elements.flatMap((element) =>
        [...element.attributes].filter(({ name }) => name !== 'xmlns').map(({ value }) => value),
      ),
      texts: [...file.querySelectorAll('text, title, desc')].map((element) =>
        (element.textContent ?? '').trim(),
      ),
      comments: text.includes('<!--'),
    };
  }, svg.toString('utf8'));
  await blank.close();
  return content;
}

function expectSafe(content: Awaited<ReturnType<typeof readSvg>>): void {
  expect(content.isValid).toBe(true);
  expect(content.comments).toBe(false);
  // Only shapes and texts: no script, style, image, link, use or foreignObject
  const known = ['svg', 'title', 'desc', 'g', 'rect', 'line', 'polygon', 'polyline', 'circle'];
  expect(content.names.filter((name) => ![...known, 'text'].includes(name))).toEqual([]);
  expect(content.attributes.filter((name) => /^(on|class$|style$|src$)|href/i.test(name))).toEqual(
    [],
  );
  expect(content.values.filter((value) => /url\(|https?:|data:|javascript:/i.test(value))).toEqual(
    [],
  );
}

test('downloads a PNG and an SVG that look the same outside the app', async ({ page }) => {
  await openGaps(page, { ...workshop, title: 'Workshop: 2026/Q1' });
  await role(page, 'To').selectOption({ label: 'Supervisor' });
  const png = await download(page, 'PNG');
  const svg = await download(page, 'SVG');
  // The characters that a file name cannot have are gone.
  expect(png.name).toMatch(/^Workshop[^:/]*2026[^:/]*Q1\.png$/);
  expect(svg.name).toBe(png.name.replace(/png$/, 'svg'));

  const { sizes, different, transparent, coloured } = await compareImages(page, png.data, svg.data);
  const [[pngWidth = 0, pngHeight = 0] = [], [svgWidth = 0, svgHeight = 0] = []] = sizes;
  expect(pngWidth).toBeGreaterThanOrEqual(2000);
  expect(pngHeight / pngWidth).toBeCloseTo(svgHeight / svgWidth, 2);
  expect(different).toBeLessThan(0.002);
  expect(transparent).toBe(0);
  // Not two empty images
  expect(coloured).toBeGreaterThan(0.01);

  const content = await readSvg(page, svg.data);
  expectSafe(content);
  for (const text of [
    'Workshop: 2026/Q1',
    'From, current: Planner',
    'To, desired: Supervisor',
    'not rated yet',
    ...workshop.skills.map(({ name }) => name),
    ...workshop.levels.map(({ name }, rank) => `${rank} ${name}`),
  ]) {
    expect(content.texts).toContain(text);
  }
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
});

test('leaves nothing dangerous or invalid in an image', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (alert) => {
    alerts += 1;
    void alert.dismiss();
  });
  const nasty = '</text><script>alert(1)</script>&"]]>';
  const controls = 'A\u0001B\u000bC\uffff\ud800D';
  const [planner, supervisor] = workshop.roles;
  if (!planner || !supervisor) throw new Error('The example has two roles');
  const map = {
    ...workshop,
    title: `${nasty}${controls}`,
    levels: workshop.levels.map((level) => ({ ...level, name: `${controls}${nasty}` })),
    skills: workshop.skills.map((skill, index) => ({
      ...skill,
      name: index === 0 ? '<script>' : index === 1 ? controls : skill.name,
    })),
    roles: [{ ...planner, name: nasty }, supervisor],
  };
  await downloadRoute.prepare(page);
  await page.goto('./#gaps');
  await downloadRoute.open(page, JSON.stringify(map), () => button(page, 'Open a file').click());
  await expect(chart(page)).toBeVisible();
  const svg = await download(page, 'SVG');
  const content = await readSvg(page, svg.data);
  expectSafe(content);
  expect(content.texts).toContain('<script>');
  expect(content.texts).toContain(`From, current: ${nasty}`);
  expect(content.texts.join('')).toMatch(/AB?.*D/);
  // eslint-disable-next-line no-control-regex -- exactly these characters break the file
  expect(svg.data.toString('utf8')).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uffff]/);
  const png = await download(page, 'PNG');
  const { different } = await compareImages(page, png.data, svg.data);
  expect(different).toBeLessThan(0.002);
  expect(alerts).toBe(0);
});

test('explains that an image did not work, and changes nothing', async ({ page }) => {
  await openGaps(page, workshop);
  let downloads = 0;
  page.on('download', () => (downloads += 1));
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(null);
    addEventListener('repair', () => (HTMLCanvasElement.prototype.toBlob = original));
  });
  await button(page, 'Download PNG').click();
  const failure = 'The image could not be made. Nothing was downloaded. Try again.';
  await expect(main(page).getByText(failure)).toBeVisible();
  await expect(button(page, 'Download PNG')).toHaveAccessibleDescription(failure);
  await expect(button(page, 'Download PNG')).toBeFocused();
  await expectAccessible(page);
  await expect(chart(page)).toBeVisible();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expect(downloads).toBe(0);
  expectSameContent(await saveFile(page), workshop);

  await page.evaluate(() => dispatchEvent(new Event('repair')));
  expect((await download(page, 'PNG')).name).toBe('Workshop.png');
  await expect(main(page).getByText(failure)).toHaveCount(0);

  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('Refused');
    };
  });
  await button(page, 'Download SVG').click();
  await expect(main(page).getByText('The download could not start. Try again.')).toBeVisible();
});

test('gives one file for a double click or a held Enter key', async ({ page }) => {
  await openGaps(page, workshop);
  const names: string[] = [];
  page.on('download', (item) => names.push(item.suggestedFilename()));
  await button(page, 'Download PNG').dblclick();
  await expect.poll(() => names).toEqual(['Workshop.png']);
  await button(page, 'Download SVG').dblclick();
  await expect.poll(() => names).toHaveLength(2);
  await button(page, 'Download PNG').focus();
  // Playwright sends the second one as a key that is still down.
  for (let time = 0; time < 3; time += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect.poll(() => names).toHaveLength(3);
  // A late second file would come before this one.
  await button(page, 'Download SVG').click();
  await expect.poll(() => names.filter((name) => name.endsWith('svg'))).toHaveLength(2);
  expect(names).toEqual(['Workshop.png', 'Workshop.svg', 'Workshop.png', 'Workshop.svg']);
});

test('works with only the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGaps(page, workshop);
  // The chart is wider than the screen, so the keyboard can scroll it.
  const box = page.getByRole('group', { name: 'Radar chart, scrolls sideways', exact: true });
  await tabTo(page, box);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => box.evaluate(({ scrollLeft }) => scrollLeft)).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  await expect(button(page, 'Download PNG')).toBeFocused();
  const started = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  expect((await started).suggestedFilename()).toBe('Workshop.png');
  await expect(button(page, 'Download PNG')).toBeFocused();
  await tabTo(page, chooser(page));
  await page.keyboard.press('Space');
  await expect(chooser(page)).toHaveAttribute('aria-expanded', 'true');
  await tabTo(page, checkbox(page, 'Planning'));
  await page.keyboard.press('Space');
  await expect(inChart(page, '5 of 6 skills', { exact: true })).toHaveCount(1);
  await expect(checkbox(page, 'Planning')).toBeFocused();
  await tabTo(page, button(page, 'Show all'), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(checkbox(page, 'Planning')).toBeChecked();
  await expect(button(page, 'Show all')).toBeFocused();
});

for (const { locale, section, choose, close, first } of [
  {
    locale: 'nl-NL',
    section: 'Gapanalyse',
    choose: 'Skills in het spinnenweb',
    close: 'Sluiten',
    first: 'Van, huidig: Planner',
  },
  {
    locale: 'en-GB',
    section: 'Gap analysis',
    choose: 'Skills in the radar chart',
    close: 'Close',
    first: 'From, current: Planner',
  },
]) {
  for (const width of [1440, 1024, 390]) {
    test.describe(`the radar chart in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      test('is accessible, fits, and has its texts in this language', async ({ page }) => {
        const expectGood = async () => {
          await expectAccessible(page);
          expect(await measureOverflow(page)).toBe(0);
        };
        await openFile(page, workshop);
        await goTo(page, section);
        await expect(inChart(page, first, { exact: true })).toHaveCount(1);
        await button(page, choose).click();
        await expectGood();
        await button(page, 'Planning').click();
        await expectGood();
        await button(page, close).click();
        await expect(button(page, 'Planning')).toBeFocused();
      });
    });
  }
}

for (const axes of [3, 6, 24, 25, 50]) {
  test(`keeps every text inside the image with ${axes} axes, and names apart`, async ({ page }) => {
    const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(6).slice(0, limits.nameLength);
    const words = 'Handling complaints of customers together with the team '.repeat(3).trim();
    const scale = createScale(
      11,
      Array.from({ length: axes }, (_, i) => plan(i % 11, i % 3 ? 10 : null)),
    );
    await openGaps(page, {
      ...scale,
      title: words,
      levels: scale.levels.map((level) => ({ ...level, name: long })),
      skills: scale.skills.map((skill, i) => ({ ...skill, name: i % 2 ? long : `${i} ${words}` })),
      roles: scale.roles.map((item) => ({ ...item, name: long })),
    });
    const outside = await chart(page).evaluate((svg) => {
      const frame = svg.getBoundingClientRect();
      const places = [...svg.querySelectorAll('text')].map((element) => ({
        text: element.textContent ?? '',
        isTurned: element.hasAttribute('transform'),
        box: element.getBoundingClientRect(),
      }));
      const found = places
        .filter(
          ({ box }) =>
            box.left < frame.left ||
            box.right > frame.right ||
            box.top < frame.top ||
            box.bottom > frame.bottom,
        )
        .map(({ text }) => `outside: ${text.trim()}`);
      // The box of a turned text is larger than the text. Numbers have a white edge as a second text.
      const straight = places.filter(
        ({ text, isTurned }) => !isTurned && !/^\s*\d+\s*$/.test(text),
      );
      for (const [index, one] of straight.entries()) {
        for (const other of straight.slice(index + 1)) {
          const across =
            Math.min(one.box.right, other.box.right) - Math.max(one.box.left, other.box.left);
          const down =
            Math.min(one.box.bottom, other.box.bottom) - Math.max(one.box.top, other.box.top);
          // Boxes also have some room above and below the letters.
          if (across > 1 && down > one.box.height * 0.3) {
            found.push(`overlap: ${one.text.trim()} | ${other.text.trim()}`);
          }
        }
      }
      return found;
    });
    expect(outside).toEqual([]);
  });
}

for (const width of [1440, 1024, 390]) {
  test(`shows the kind of rating above the table with a long name, ${width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(6).slice(0, limits.nameLength);
    await openGaps(page, {
      ...workshop,
      roles: workshop.roles.map((item) =>
        item.id === workshopIds.planner ? { ...item, name: long } : item,
      ),
    });
    for (const kind of ['From, current:', 'To, desired:']) {
      const header = table(page).getByRole('columnheader').filter({ hasText: kind });
      await header.scrollIntoViewIfNeeded();
      const covered = await header.evaluate((element, text) => {
        const node = [...element.childNodes].find(({ textContent }) => textContent?.includes(text));
        if (!node) throw new Error('This header does not have the text itself');
        const range = document.createRange();
        range.selectNodeContents(node);
        return [...range.getClientRects()]
          .filter((rect) => rect.width > 1)
          .filter(
            ({ left, right, top, bottom }) =>
              !element.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2)),
          ).length;
      }, kind);
      expect(covered).toBe(0);
    }
  });
}

test('announces the totals in an element that stays after undo and redo', async ({ page }) => {
  const roles = workshop.roles.map((item) => ({ ...item, ratings: { current: {}, desired: {} } }));
  await openFile(page, { ...workshop, roles });
  await goTo(page, 'Mapping');
  await page
    .getByRole('combobox', { name: 'Planning, Planner, desired', exact: true })
    .selectOption({ label: '3 Independent' });
  await goTo(page, 'Gap analysis');
  const status = main(page).getByRole('status').first();
  await expect(status).toContainText('Total gap: not known yet');
  const original = await status.elementHandle();
  const expectSame = async (text: string | RegExp) => {
    await expect(status).toHaveText(text);
    expect(await status.evaluate((element, other) => element === other, original)).toBe(true);
  };
  await page.keyboard.press('ControlOrMeta+z');
  await expect(main(page)).toContainText('Nothing is rated yet.');
  await expectSame('');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expectSame(/Total gap: not known yet/);
});
