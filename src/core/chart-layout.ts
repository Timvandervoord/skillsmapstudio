import {
  type AxisName,
  type AxisRatings,
  createRadarChart,
  maximumAxesWithHorizontalNames,
  type NameProportions,
  type Position,
  type RadarAxis,
  type RadarChart,
  spaciousNames,
} from './radar-chart';
import { placeRankNumbers } from './rank-numbers';
import type { Level } from './schema';
import { splitIntoLines } from './text-lines';

export interface TextFont {
  size: number;
  isBold: boolean;
}

/** Gives the width of a text. */
export type MeasureText = (text: string, font: TextFont) => number;

/** Everything in the image of a chart, with all texts in the language of the user. */
export interface ChartContent {
  title: string;
  /**
   * Which role and which kind of rating, starting with what should stay when it is cut off. Absent
   * for a side that the skills do not have, which is then not in the legend.
   */
  from: string | undefined;
  to: string | undefined;
  /** How many of the skills are in the chart, when some are left out. */
  selection: string | undefined;
  levelsHeading: string;
  /** Stands at the name of a skill without a rating on a side of the chart. */
  unrated: string;
  /** From low to high. */
  levels: readonly Level[];
  /** One for each axis. */
  skills: readonly AxisRatings[];
}

/** One line of text. */
export interface ChartText extends Position {
  /** Of the baseline, at the place of the anchor. */
  y: number;
  text: string;
  font: TextFont;
  anchor: AxisName['anchor'];
  /** In degrees clockwise around this position. */
  rotation: number;
  isSecondary: boolean;
}

export interface ChartLayout {
  width: number;
  height: number;
  /** All positions in `chart` are from here. All others are from the corner at the top left. */
  centre: Position;
  chart: RadarChart;
  /** Lines from the end of each axis to its name. */
  connectors: [Position, Position][];
  /** Without the numbers of the levels in the chart, which are in `rankNumbers`. */
  texts: ChartText[];
  /**
   * Each at its own ring, in one column where possible. From low to high, without the ones that have
   * no place where they cover no rating.
   */
  rankNumbers: ChartText[];
  /** The left end, halfway the height, of the examples of the lines in the legend. */
  examples: { from: Position | undefined; to: Position | undefined };
  /** The corner at the top left of the colour of each level in the legend, from low to high. */
  swatches: Position[];
  /** How large the markers on the lines are, from 0 to 1. */
  markerScale: number;
}

export type ChartLayoutResult =
  { ok: true; layout: ChartLayout } | { ok: false; error: { code: 'too-few-axes' } };

/** In pixels, like all sizes here. */
export const exampleWidth = 48;
export const swatchSize: Readonly<{ width: number; height: number }> = { width: 22, height: 14 };

/** Of the line below the one of the other side, with a dark edge along it and around its markers. */
export const toLineWidth = 5;
export const edgeWidth = 1;

/** Of the open circle, with its line but without the edge. */
export const markerSize: Readonly<{ radius: number; lineWidth: number }> = {
  radius: 8,
  lineWidth: 3,
};

/**
 * The compact one fits next to a list on a screen, and has larger names for its size. The low one is
 * the same for a low window, with a smaller chart between those names.
 */
export type ChartSize = 'spacious' | 'compact' | 'low';

interface ChartScale {
  radius: number;
  names: Readonly<NameProportions>;
  rankFontSize: number;
  largestMarkerScale: number;
}

/** With more, names of three lines would stand too far from their axis in a compact or low chart. */
const maximumAxesWithLongNames = { compact: 16, low: 8 };
/** With more, the names need as much height around a low chart as around a compact one. */
const maximumAxesInLowChart = 16;

function chooseScale(size: ChartSize, count: number): ChartScale {
  if (size === 'spacious') {
    return { radius: 300, names: spaciousNames, rankFontSize: 11, largestMarkerScale: 1 };
  }
  const details = { rankFontSize: 12, largestMarkerScale: 0.8 };
  if (size === 'low' && count <= maximumAxesInLowChart) {
    // The same names as in a compact chart, relative to a smaller radius
    const lowNames = {
      largestFontSize: 0.095,
      horizontalReach: 2.334,
      largestWidth: 1.41,
      rotatedWidth: 0.65,
      horizontalLines: count <= maximumAxesWithLongNames.low ? 3 : 2,
    };
    return { radius: 140, names: lowNames, ...details };
  }
  const names = {
    largestFontSize: 0.07,
    horizontalReach: 1.72,
    largestWidth: 0.9,
    rotatedWidth: 0.65,
    horizontalLines: count <= maximumAxesWithLongNames.compact ? 3 : 2,
  };
  if (count <= maximumAxesWithHorizontalNames) return { radius: 190, names, ...details };
  // A name that follows its axis needs a long line, because it shares that with another text.
  const longNames = { ...names, largestFontSize: 0.0895, rotatedWidth: 1.13 };
  return { radius: 150, names: longNames, ...details };
}

const margin = 24;
const gap = 8;
const lineHeight = 1.4;
const levelColumns = 3;
/** Between a name and the line that leads to it. */
const connectorGap = 4;
/** Between a number of a level and a rating. */
const numberGap = 0.5;
/** From the baseline, relative to the font size: the letters go this far up and down. */
const ascent = 0.8;
const descent = 0.2;

const titleFont: TextFont = { size: 22, isBold: true };
const sideFont: TextFont = { size: 15, isBold: false };
const headingFont: TextFont = { size: 14, isBold: true };
const levelFont: TextFont = { size: 13, isBold: false };

/**
 * Calculates where everything in the image of a chart stands: above each other the title, one or
 * both lines, the chart and the levels. Every text gets its own room, and is cut off when it is longer.
 */
export function layOutChart(
  content: ChartContent,
  measure: MeasureText,
  size: ChartSize = 'spacious',
): ChartLayoutResult {
  const { levels, skills } = content;
  const scale = chooseScale(size, skills.length);
  const { radius, names: proportions, rankFontSize, largestMarkerScale } = scale;
  const rankFont: TextFont = { size: rankFontSize, isBold: true };
  const result = createRadarChart(skills, levels.length, radius, proportions);
  if (!result.ok) return result;
  const { chart } = result;

  const names = chart.axes.map((axis) => placeName(axis, chart, content.unrated, measure));
  const reach = findReach(names, chart, measure);
  const width = 2 * Math.ceil(measureNameReach(chart, radius) + margin);
  const cut = (text: string, font: TextFont, maximumWidth: number) =>
    fitOnLine(text, font, maximumWidth, measure);

  const texts: ChartText[] = [];
  let top = margin;
  /** Adds a line below the previous one. Gives the middle of its height. */
  const addLine = (text: string, font: TextFont, x = margin): number => {
    const middle = top + (font.size * lineHeight) / 2;
    texts.push(createText(cut(text, font, width - margin - x), { x, y: middle }, font));
    top += font.size * lineHeight;
    return middle;
  };

  addLine(content.title, titleFont);
  top += gap;
  // The round end of the line goes a bit further than the example.
  const sideStart = margin + exampleWidth + toLineWidth / 2 + edgeWidth + gap;
  const addSide = (text: string | undefined): Position | undefined =>
    text === undefined ? undefined : { x: margin, y: addLine(text, sideFont, sideStart) };
  const examples = { from: addSide(content.from), to: addSide(content.to) };
  if (content.selection !== undefined) addLine(content.selection, sideFont);

  const centre = { x: width / 2, y: top + margin + reach.up };
  top = centre.y + reach.down + margin;
  const move = <Item extends Position>(item: Item): Item => ({
    ...item,
    x: item.x + centre.x,
    y: item.y + centre.y,
  });
  texts.push(...names.flatMap(({ lines }) => lines.map(move)));

  addLine(content.levelsHeading, headingFont);
  const columnWidth = (width - 2 * margin) / levelColumns;
  const rowHeight = levelFont.size * lineHeight + gap / 2;
  const swatches = levels.map((level, rank) => {
    const x = margin + (rank % levelColumns) * columnWidth;
    const middle = top + (Math.floor(rank / levelColumns) + 0.5) * rowHeight;
    const start = x + swatchSize.width + gap;
    const name = cut(`${rank} ${level.name}`, levelFont, x + columnWidth - gap - start);
    texts.push(createText(name, { x: start, y: middle }, levelFont));
    return { x, y: middle - swatchSize.height / 2 };
  });

  // Markers of neighbours touch when an axis gets less than 18 pixels, halfway the chart.
  const markerScale = Math.min(
    largestMarkerScale,
    Math.max(0.4, (Math.PI * radius) / skills.length / 18),
  );
  const numbers = levels.map((_, rank) => String(rank));
  const numberPlaces = placeRankNumbers(
    chart,
    numbers.map((text) => ({
      width: measure(text, rankFont),
      height: (ascent + descent) * rankFont.size,
    })),
    {
      marker: (markerSize.radius + markerSize.lineWidth / 2 + edgeWidth) * markerScale + numberGap,
      line: toLineWidth / 2 + edgeWidth + numberGap,
    },
    // The spacious chart is also on paper and in images, where the numbers have to keep their places.
    size === 'spacious' ? [] : names.map(({ connector }) => connector),
  );

  return {
    ok: true,
    layout: {
      width,
      height: Math.ceil(top + Math.ceil(levels.length / levelColumns) * rowHeight + margin),
      centre,
      chart,
      connectors: names.map(({ connector: [start, end] }) => [move(start), move(end)]),
      texts,
      rankNumbers: numberPlaces.flatMap((place, rank) =>
        place ? [createText(numbers[rank] ?? '', move(place), rankFont, { anchor: 'middle' })] : [],
      ),
      examples,
      swatches,
      markerScale,
    },
  };
}

/** @param position with the middle of the letters as `y` */
function createText(
  text: string,
  { x, y }: Position,
  font: TextFont,
  change: Partial<Pick<ChartText, 'anchor' | 'rotation' | 'isSecondary'>> = {},
): ChartText {
  const rotation = change.rotation ?? 0;
  const radians = (rotation * Math.PI) / 180;
  const down = ((ascent - descent) / 2) * font.size;
  return {
    anchor: 'start',
    isSecondary: false,
    ...change,
    text,
    x: x - down * Math.sin(radians),
    y: y + down * Math.cos(radians),
    font,
    rotation,
  };
}

function fitOnLine(
  text: string,
  font: TextFont,
  maximumWidth: number,
  measure: MeasureText,
): string {
  const room = { maximumWidth, maximumLines: 1, measure: (part: string) => measure(part, font) };
  return splitIntoLines(text, room)[0] ?? '';
}

interface PlacedName {
  lines: ChartText[];
  connector: [Position, Position];
}

function placeName(
  axis: RadarAxis,
  chart: RadarChart,
  unrated: string,
  measure: MeasureText,
): PlacedName {
  return axis.name.maximumLines === 1
    ? placeOnLine(axis, chart, unrated, measure)
    : placeOnLines(axis, chart, unrated, measure);
}

/** The text that a skill is not rated takes a part of the line, so that it is always complete. */
function placeOnLine(
  { skill, name, end, isUnrated }: RadarAxis,
  { nameFontSize: size }: RadarChart,
  unrated: string,
  measure: MeasureText,
): PlacedName {
  const font = { size, isBold: false };
  const ending = isUnrated ? ` – ${unrated}` : '';
  const room = name.width - measure(ending, font);
  const text = fitOnLine(skill.name, font, room, measure) + ending;
  const { anchor, rotation } = name;
  return {
    lines: [createText(text, name, font, { anchor, rotation })],
    connector: connect(end, name),
  };
}

function placeOnLines(
  { skill, name, end, isUnrated }: RadarAxis,
  { nameFontSize: size, nameLineHeight }: RadarChart,
  unrated: string,
  measure: MeasureText,
): PlacedName {
  const font = { size, isBold: false };
  const { maximumLines, anchor } = name;
  const room = {
    maximumWidth: name.width,
    maximumLines,
    measure: (text: string) => measure(text, font),
  };
  const nameLines = splitIntoLines(skill.name, room).map((text) => ({ text, isSecondary: false }));
  const note = { text: fitOnLine(unrated, font, name.width, measure), isSecondary: true };
  const parts = isUnrated ? [...nameLines, note] : nameLines;

  const height = parts.length * nameLineHeight;
  const top = name.y - name.height / 2 + (name.height - height) * name.verticalShare;
  const lines = parts.map(({ text, isSecondary }, index) =>
    createText(text, { x: name.x, y: top + (index + 0.5) * nameLineHeight }, font, {
      anchor,
      isSecondary,
    }),
  );
  // The nearest place at the edge of the text. The names stand outside the chart at each side, so
  // this is always at the side of the anchor.
  const nearest = { x: name.x, y: Math.min(Math.max(end.y, top), top + height) };
  return { lines, connector: connect(end, nearest) };
}

/** Leaves some space at both sides. */
function connect(start: Position, end: Position): [Position, Position] {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const share = connectorGap / length;
  const at = (part: number) => ({
    x: start.x + (end.x - start.x) * part,
    y: start.y + (end.y - start.y) * part,
  });
  return [at(share), at(1 - share)];
}

/** How far names go from the centre to the side at most, so that the width does not follow them. */
function measureNameReach({ axes }: RadarChart, radius: number): number {
  return Math.max(
    ...axes.map(({ name }) =>
      name.maximumLines === 1
        ? Math.hypot(name.x, name.y) + name.width
        : Math.abs(name.x) + (name.anchor === 'middle' ? name.width / 2 : name.width),
    ),
    radius * 1.5,
  );
}

/** How far the chart with these names goes from the centre up and down. */
function findReach(names: PlacedName[], { rings }: RadarChart, measure: MeasureText) {
  const heights = names.flatMap(({ lines }) =>
    lines.flatMap(({ text, y, font, anchor, rotation }) => {
      const width = measure(text, font);
      const radians = (rotation * Math.PI) / 180;
      const start = { start: 0, middle: -width / 2, end: -width }[anchor];
      return [start, start + width].flatMap((along) =>
        [-ascent, descent].map(
          (across) => y + along * Math.sin(radians) + across * font.size * Math.cos(radians),
        ),
      );
    }),
  );
  const corners = rings.flatMap((ring) => ring.map(({ y }) => y));
  return {
    up: -Math.min(...heights, ...corners),
    down: Math.max(...heights, ...corners),
  };
}
