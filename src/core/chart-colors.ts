/** The colours of the radar chart. Not in the style sheet, because an image has to have them too. */
export const chartColors = {
  background: '#ffffff',
  text: '#102a4f',
  secondaryText: '#4f627d',
  /** The outlines of the levels, and the axes. */
  outline: '#93aac2',
  from: '#102a4f',
  to: '#ff6a13',
  /** Around everything in the colour of `to`, which is too light to stand out by itself. */
  toEdge: '#102a4f',
} as const;

const lowestTint = [246, 250, 253] as const;
const highestTint = [203, 229, 246] as const;

/** Gives a very light tint for every level, from almost white for the lowest to light blue for the highest. */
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
