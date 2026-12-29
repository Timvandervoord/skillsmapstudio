import { expect, it } from 'vitest';
import { measureLongestWord } from './longest-word';

it.each([
  ['', 0],
  ['  ', 0],
  ['Handles', 7],
  ['the orders\nof customers ', 9],
  ['👩‍🍳👩‍🍳 é', 2],
])('counts the characters of the longest word in %j', (text, length) => {
  expect(measureLongestWord(text)).toBe(length);
});
