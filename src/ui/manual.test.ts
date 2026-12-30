import { describe, expect, it } from 'vitest';
import manualInEnglish from '../../manual.en.html?raw';
import manualInDutch from '../../manual.nl.html?raw';
import { type Language, languages } from '../core/language';
import { sections } from '../state/section';

const manuals: Record<Language, string> = { nl: manualInDutch, en: manualInEnglish };

const chapters = [
  'start',
  'skills',
  'mapping',
  'profile',
  'gaps',
  'levels',
  'saving',
  'export',
  'problems',
];

function findAll(text: string, pattern: RegExp): (string | undefined)[] {
  return [...text.matchAll(pattern)].map((match) => match[1]);
}

describe.each(languages)('the manual in %s', (language) => {
  const manual = manuals[language];

  it('has the same chapters in the same order as in every language', () => {
    expect(findAll(manual, /<section id="([^"]*)"/g)).toEqual(chapters);
  });

  it('has a chapter for every section of the app, for the help button', () => {
    expect(findAll(manual, /<section id="([^"]*)"/g)).toEqual(
      expect.arrayContaining([...sections]),
    );
  });

  it('lists every chapter in the table of contents', () => {
    const contents = /<nav[^]*?<\/nav>/.exec(manual)?.[0] ?? '';
    expect(findAll(contents, /href="([^"]*)"/g)).toEqual(chapters.map((id) => `#${id}`));
  });

  it('only links to places on the page that exist, each only once', () => {
    const ids = findAll(manual, /\sid="([^"]*)"/g);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(findAll(manual, /href="#([^"]*)"/g)));
  });

  it('is in its own language and links to the others', () => {
    expect(manual).toContain(`<html lang="${language}">`);
    const links = findAll(manual, /href="\.\/manual\.(\w+)\.html"/g);
    expect(links).toEqual(languages.filter((other) => other !== language));
  });
});
