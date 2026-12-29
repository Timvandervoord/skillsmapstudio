import { expect, it } from 'vitest';
import { hasVisibleText } from './visible-text';

it.each(['a', ' a ', '...', '-', '\u200bパン', '👩‍🍳'])('finds something to see in %j', (text) => {
  expect(hasVisibleText(text)).toBe(true);
});

it.each(['', '  ', '\n\t', '\u00a0', '\u200b', '\u2060 \u00ad', '\u3164', '\u200d', '\u0000'])(
  'finds nothing to see in %j',
  (text) => {
    expect(hasVisibleText(text)).toBe(false);
  },
);
