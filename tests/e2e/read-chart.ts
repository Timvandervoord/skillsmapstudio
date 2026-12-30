import { expect, type Locator, type Page } from '@playwright/test';

const colors = { from: '#102a4f', to: '#ff6a13' };

interface Point {
  x: number;
  y: number;
}

interface Line {
  points: Point[];
  isClosed: boolean;
}

/** One side of the chart, relative to its centre. */
export interface DrawnSide {
  lines: Line[];
  markers: Point[];
}

/** Reads what is drawn, without the legend, from the attributes of the image itself. */
export async function readChart(page: Page, area: Locator = page.getByRole('main')) {
  const chart = area.getByRole('img');
  const shapes = await chart.evaluate((svg) => {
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
      .filter(
        ({ fill, stroke, dashes }) =>
          fill === 'none' &&
          stroke === color &&
          // The edge of the other line has the same colour, but only the line itself has dashes.
          (color !== colors.from || dashes !== null),
      )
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

/**
 * Checks that everything orange has the same shape in dark blue right below it, a bit wider on both
 * sides: orange alone is too light to see on white. Also in the legend.
 */
export async function expectEdges(page: Page): Promise<void> {
  const shapes = await page
    .getByRole('main')
    .getByRole('img')
    .evaluate((svg) =>
      [...svg.querySelectorAll('polygon, polyline, circle')].map((element) => ({
        shape: [
          element.tagName,
          ...['points', 'cx', 'cy', 'r'].map((name) => element.getAttribute(name)),
        ].join(' '),
        stroke: element.getAttribute('stroke'),
        width: Number(element.getAttribute('stroke-width')),
        dashes: element.getAttribute('stroke-dasharray'),
      })),
    );
  const orange = [...shapes.entries()].filter(([, { stroke }]) => stroke === colors.to);
  for (const name of ['circle', 'poly']) {
    expect(
      orange.some(([, { shape }]) => shape.startsWith(name)),
      name,
    ).toBe(true);
  }
  for (const [index, { shape, width }] of orange) {
    const below = shapes[index - 1];
    expect(below).toMatchObject({ shape, stroke: colors.from, dashes: null });
    // With many skills the markers are smaller, and so is their edge.
    expect(below?.width).toBeGreaterThanOrEqual(width * 1.3);
  }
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
export function expectSide(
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
