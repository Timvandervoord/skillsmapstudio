/** The room for a text, in the unit of `measure`. */
export interface TextRoom {
  maximumWidth: number;
  maximumLines: number;
  measure: (text: string) => number;
}

/** Splits into what a reader sees as one character, such as an emoji of several code points. */
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** All white space, except the two spaces that forbid a new line. */
const breakingSpace = /[^\S\u00a0\u202f]+/g;

/**
 * Divides a text over lines, because SVG does not do that. A new line starts between words, and
 * inside a word only when it is too long for a whole line, with a hyphen. What does not fit ends
 * in "…".
 *
 * Without room for even one character, a line still gets one and is then too wide.
 */
export function splitIntoLines(text: string, room: TextRoom): string[] {
  const lines: string[] = [];
  let rest = text.replace(breakingSpace, ' ').trim();
  while (rest !== '') {
    if (room.measure(rest) <= room.maximumWidth) return [...lines, rest];
    if (lines.length + 1 >= room.maximumLines) return [...lines, takeCharacters(rest, room, '…')];
    const words = takeWords(rest, room);
    const partOfWord = words ? '' : takePartOfWord(rest, room);
    const part = words || partOfWord || takeFirstCharacter(rest);
    lines.push(partOfWord ? part + findHyphen(part, rest.slice(part.length)) : part);
    rest = rest.slice(part.length).trimStart();
  }
  return lines;
}

/** Gives the words from the start that fit, or nothing when the first one is too long. */
function takeWords(text: string, { maximumWidth, measure }: TextRoom): string {
  let line = '';
  for (const word of text.split(' ')) {
    const longer = line === '' ? word : `${line} ${word}`;
    if (measure(longer) > maximumWidth) break;
    line = longer;
  }
  return line;
}

/** Gives the characters from the start that fit, together with a hyphen when that is needed. */
function takePartOfWord(text: string, { maximumWidth, measure }: TextRoom): string {
  let taken = '';
  for (const { segment, index } of segmenter.segment(text)) {
    const longer = text.slice(0, index + segment.length);
    if (measure(longer) > maximumWidth) break;
    // Goes on when only the hyphen does not fit, because the next place may not need one.
    if (measure(longer + findHyphen(longer, text.slice(longer.length))) <= maximumWidth) {
      taken = longer;
    }
  }
  return taken;
}

/** Only between two letters of a script with capitals. Others, such as Chinese, have no hyphens. */
function findHyphen(before: string, after: string): '-' | '' {
  return /\p{LC}\p{M}*$/u.test(before) && /^\p{LC}/u.test(after) ? '-' : '';
}

/** Gives the characters from the start that fit together with the ending. */
function takeCharacters(text: string, { maximumWidth, measure }: TextRoom, ending: string): string {
  let taken = ending;
  for (const { segment, index } of segmenter.segment(text)) {
    const longer = text.slice(0, index + segment.length).trimEnd() + ending;
    if (measure(longer) > maximumWidth) break;
    taken = longer;
  }
  return taken;
}

function takeFirstCharacter(text: string): string {
  const [first] = segmenter.segment(text);
  return first?.segment ?? text;
}
