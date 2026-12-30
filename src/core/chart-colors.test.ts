import { describe, expect, it } from 'vitest';
import { chartColors, listLevelTints } from './chart-colors';
import { limits } from './limits';

/** The formula of WCAG 2.2. */
function measureLuminance(color: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) => {
    const share = parseInt(color.slice(start, start + 2), 16) / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function measureContrast(first: string, second: string): number {
  const [light = 0, dark = 0] = [first, second]
    .map(measureLuminance)
    .sort((one, other) => other - one);
  return (light + 0.05) / (dark + 0.05);
}

const counts = Array.from(
  { length: limits.levels - limits.minimumLevels + 1 },
  (_, index) => index + limits.minimumLevels,
);

it('measures contrast like WCAG', () => {
  expect(measureContrast('#000000', '#ffffff')).toBeCloseTo(21);
  expect(measureContrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
});

describe.each(counts)('with %i levels', (count) => {
  const tints = listLevelTints(count);

  it('has a darker tint for every next level, also without colours', () => {
    expect(tints).toHaveLength(count);
    for (const tint of tints) expect(tint).toMatch(/^#[0-9a-f]{6}$/);
    const luminances = tints.map(measureLuminance);
    expect(luminances).toEqual(luminances.toSorted((first, second) => second - first));
    expect(new Set(tints).size).toBe(count);
  });

  it('keeps both lines, the edge and all text readable on every tint', () => {
    for (const surface of [chartColors.background, ...tints]) {
      expect(measureContrast(chartColors.from, surface)).toBeGreaterThanOrEqual(3);
      // Around the orange line, which is too light by itself
      expect(measureContrast(chartColors.toEdge, surface)).toBeGreaterThanOrEqual(3);
      expect(measureContrast(chartColors.text, surface)).toBeGreaterThanOrEqual(4.5);
      expect(measureContrast(chartColors.secondaryText, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it('keeps the other line and the edge readable on the orange line', () => {
  expect(measureContrast(chartColors.from, chartColors.to)).toBeGreaterThanOrEqual(3);
  expect(measureContrast(chartColors.toEdge, chartColors.to)).toBeGreaterThanOrEqual(3);
});
