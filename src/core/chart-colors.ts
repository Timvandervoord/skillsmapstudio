/** The colours of the radar chart. Not in the style sheet, because an image has to have them too. */
export const chartColors = {
  background: '#ffffff',
  text: '#212529',
  secondaryText: '#495057',
  /** The outlines of the levels, and the axes. */
  outline: '#adb5bd',
  from: '#6f42c1',
  to: '#0d6efd',
} as const;

const lowestTint = [242, 247, 255] as const;
const highestTint = [224, 210, 247] as const;

/** Gives a very light tint for every level, from blue for the lowest to purple for the highest. */
export function listLevelTints(levelCount: number): string[] {
  return Array.from({ length: levelCount }, (_, rank) => {
    const share = rank / (levelCount - 1);
    const mix = (low: number, high: number) =>
      Math.round(low + (high - low) * share)
        .toString(16)
        .padStart(2, '0');
    const [red, green, blue] = lowestTint;
    const [highRed, highGreen, highBlue] = highestTint;
    return `#${mix(red, highRed)}${mix(green, highGreen)}${mix(blue, highBlue)}`;
  });
}
