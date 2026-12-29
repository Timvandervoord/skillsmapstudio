import { expect, it } from 'vitest';
import { removeInvalidXmlCharacters } from './xml-text';

it.each([
  ['', ''],
  // Escaping is up to whatever writes the file.
  ['Baking & <selling> "now"', 'Baking & <selling> "now"'],
  ['Zoë パン 👩‍🍳\u00a0\u200c', 'Zoë パン 👩‍🍳\u00a0\u200c'],
  ['one\ttwo\nthree\r', 'one\ttwo\nthree\r'],
  // The edges of what XML 1.0 allows.
  ['\u0020\ud7ff\ue000\ufffd\u{10000}\u{10ffff}', '\u0020\ud7ff\ue000\ufffd\u{10000}\u{10ffff}'],
  ['\u0000a\u0008b\u000bc\u000cd\u000ee\u001ff', 'abcdef'],
  ['a\ufffeb\uffffc', 'abc'],
  ['a\ud83cb\udf5ec', 'abc'],
  // What is left never becomes a character that was not there.
  ['a\ud83c\u0000\udf5eb', 'ab'],
])('turns %j into %j', (text, cleaned) => {
  expect(removeInvalidXmlCharacters(text)).toBe(cleaned);
});
