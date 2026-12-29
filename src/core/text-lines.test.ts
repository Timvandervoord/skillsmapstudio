import { describe, expect, it } from 'vitest';
import { splitIntoLines } from './text-lines';

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Every character that a reader sees is 1 wide. */
const measure = (text: string) => [...segmenter.segment(text)].length;

function split(text: string, maximumWidth: number, maximumLines = 3): string[] {
  return splitIntoLines(text, { maximumWidth, maximumLines, measure });
}

describe('splitIntoLines', () => {
  it.each<[string, number, string[]]>([
    ['Baking', 6, ['Baking']],
    ['Handling complaints', 19, ['Handling complaints']],
    ['Handling complaints', 18, ['Handling', 'complaints']],
    ['one two three four', 9, ['one two', 'three', 'four']],
    ['one two three four', 10, ['one two', 'three four']],
    ['  one \n\t two  ', 7, ['one two']],
    ['', 5, []],
    ['  ', 5, []],
  ])('splits %j at width %i between words', (text, width, lines) => {
    expect(split(text, width)).toEqual(lines);
  });

  it('keeps words together that have a space that does not break', () => {
    expect(split('level\u00a03 of 5', 9)).toEqual(['level\u00a03', 'of 5']);
  });

  it('breaks a word that is too long for a line with a hyphen, and goes on behind it', () => {
    expect(split('a housekeeping job', 5)).toEqual(['a', 'hous-', 'ekee…']);
    expect(split('housekeeping job', 9)).toEqual(['housekee-', 'ping job']);
  });

  it.each([
    ['at a hyphen that is there', 'house-keeping', 6, ['house-', 'keepi-', 'ng']],
    ['before a hyphen that is there', 'house-keeping', 5, ['house', '-kee-', 'ping']],
    ['in a number', '1234567', 4, ['1234', '567']],
    ['behind a slash', 'input/output', 6, ['input/', 'output']],
  ])('adds no hyphen %s', (_, text, width, lines) => {
    expect(split(text, width)).toEqual(lines);
  });

  it('ends with an ellipsis when the text does not fit', () => {
    expect(split('one two three four', 5, 2)).toEqual(['one', 'two…']);
    expect(split('one two three four', 6, 2)).toEqual(['one', 'two t…']);
    expect(split('one two three', 8, 1)).toEqual(['one two…']);
    expect(split('Baking', 5, 1)).toEqual(['Baki…']);
  });

  it.each([
    ['👩‍🍳', ''],
    ['e\u0301', '-'],
    ['🇳🇱', ''],
    ['語', ''],
  ])('never breaks inside %s, and hyphenates only an alphabet', (character, hyphen) => {
    const line = character.repeat(3) + hyphen;
    const width = 3 + hyphen.length;
    expect(split(character.repeat(8), width)).toEqual([line, line, character.repeat(2)]);
    expect(split(character.repeat(8), 3, 1)).toEqual([`${character.repeat(2)}…`]);
  });

  it('stops when not even one character fits', () => {
    expect(split('abcd', 0)).toEqual(['a', 'b', '…']);
    expect(split('a', 0)).toEqual(['a']);
  });

  it('never makes a line that is too wide, with characters of any width', () => {
    const measureUneven = (text: string) =>
      [...text].reduce((width, character) => width + (character === 'i' ? 3 : 8), 0);
    const text = 'illicit activities in the willowwilliamwillow administration of the city';
    for (let maximumWidth = 16; maximumWidth < 600; maximumWidth += 1) {
      const lines = splitIntoLines(text, { maximumWidth, maximumLines: 3, measure: measureUneven });
      expect(lines.length).toBeLessThanOrEqual(3);
      expect(Math.max(...lines.map(measureUneven))).toBeLessThanOrEqual(maximumWidth);
    }
  });
});
