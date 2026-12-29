import { describe, expect, it } from 'vitest';
import { createFileName, createImageFileName } from './file-name';

const extension = '.skillsmap.json';

function stemOf(title: string): string {
  const name = createFileName(title, 'fallback');
  expect(name.endsWith(extension)).toBe(true);
  return name.slice(0, -extension.length);
}

describe('createFileName', () => {
  it.each([
    ['Bakery', 'Bakery'],
    ['Bakkerij Zoë 2026 (v1.2)', 'Bakkerij Zoë 2026 (v1.2)'],
    ['パン屋 👩‍🍳', 'パン屋 👩‍🍳'],
    ['Sales/Marketing', 'Sales Marketing'],
    ['a<b>c:d"e/f\\g|h?i*j', 'a b c d e f g h i j'],
    ['Who bakes what?', 'Who bakes what'],
    ['One\r\n\ttwo\u0000three\u0085four\u2028five', 'One two three four five'],
    ['../../etc/passwd', 'etc passwd'],
    ['  . Bakery . ', 'Bakery'],
    ['Bakery\ud83c', 'Bakery'],
    // Shows the rest of the name from right to left, which can hide the extension.
    ['Bakery\u202egnp', 'Bakery gnp'],
    // macOS refuses code points that have no meaning.
    ['One\u0378two\uffffthree\u{1ffff}four', 'One two three four'],
    // Persian needs this invisible character inside a word.
    ['نان\u200cها', 'نان\u200cها'],
  ])('turns %j into %j', (title, stem) => {
    expect(stemOf(title)).toBe(stem);
  });

  it.each(['con', 'PRN', 'Aux', 'NUL', 'COM1', 'lpt9', 'COM¹', 'CONIN$', 'conout$'])(
    'avoids the name %s, which Windows reserves',
    (title) => {
      expect(stemOf(title)).toBe(`_${title}`);
      expect(stemOf(`${title}.v2`)).toBe(`_${title}.v2`);
      expect(stemOf(`${title} .v2`)).toBe(`_${title} .v2`);
    },
  );

  it.each(['Console', 'COM10', 'My con'])('leaves %s as it is', (title) => {
    expect(stemOf(title)).toBe(title);
  });

  it.each(['', '   ', '...', '???', '\u0000', ' . / . ', '\u0378'])(
    'uses the fallback for %j',
    (title) => {
      expect(stemOf(title)).toBe('fallback');
    },
  );

  it.each(['\u200b', '\u2060', '\u00ad', '\u3164', '\u200d', ' \u200b.\u2060 '])(
    'uses the fallback for %j, which is invisible',
    (title) => {
      expect(stemOf(title)).toBe('fallback');
    },
  );

  it.each(['x', 'é', '語', '👩‍🍳'])('limits the length in bytes with %s', (character) => {
    const stem = stemOf(character.repeat(200));
    const bytes = new TextEncoder().encode(stem).length;
    expect(bytes).toBeLessThanOrEqual(150);
    expect(bytes).toBeGreaterThan(145);
    expect(stem).not.toMatch(/\p{Surrogate}/u);
  });

  it('has no space or dot at the end after shortening', () => {
    expect(stemOf(`${'x'.repeat(148)} . y`)).toBe('x'.repeat(148));
  });
});

describe('createImageFileName', () => {
  it('has the extension of the type, and otherwise the same rules', () => {
    expect(createImageFileName('Bakkerij Zoë', 'fallback', 'png')).toBe('Bakkerij Zoë.png');
    expect(createImageFileName('Sales/Marketing', 'fallback', 'svg')).toBe('Sales Marketing.svg');
    expect(createImageFileName('CON', 'fallback', 'svg')).toBe('_CON.svg');
    expect(createImageFileName('???', 'fallback', 'png')).toBe('fallback.png');
    expect(createImageFileName('x'.repeat(200), 'fallback', 'png')).toBe(`${'x'.repeat(150)}.png`);
  });
});
