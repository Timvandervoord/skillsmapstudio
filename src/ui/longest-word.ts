const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Counts the characters, as a reader sees them, of the longest word in a text. */
export function measureLongestWord(text: string): number {
  const lengths = text.split(/\s+/).map((word) => [...segmenter.segment(word)].length);
  return Math.max(...lengths);
}
