import { expect, it } from 'vitest';
import { testId } from '../core/fixtures/bakery';
import type { DocumentPath } from '../core/skills-map-file';
import { translations } from '../i18n/index';
import { describePlace } from './describe-place';

it.each<[DocumentPath, string, string]>([
  [[], '', ''],
  [['title'], 'de titel', 'the title'],
  [['skills'], 'de lijst met skills', 'the list of skills'],
  [['skills', 2], 'skill 3', 'skill 3'],
  [
    ['skills', 2, 'outcomes', 0, 'rows', 1, 'verb'],
    'skill 3, leeruitkomst 1, regel 2, het werkwoord',
    'skill 3, learning outcome 1, row 2, the verb',
  ],
  [['levels', 0, 'name'], 'niveau 0, de naam', 'level 0, the name'],
  [
    ['roles', 0, 'ratings', 'desired', testId(1)],
    'rol 1, het gewenste niveau van een skill',
    'role 1, the desired level of a skill',
  ],
  [['roles', 0, 'ratings'], 'rol 1, de inschattingen', 'role 1, the ratings'],
])('describes %j', (path, dutch, english) => {
  expect(describePlace(path, translations.nl.places)).toBe(dutch);
  expect(describePlace(path, translations.en.places)).toBe(english);
});

it.each<DocumentPath>([['formatVersion'], ['format'], ['toString'], ['skills', 0, 'constructor']])(
  'never shows a technical name, such as %s',
  (...path) => {
    expect(describePlace(path, translations.en.places)).toMatch(/^(skill 1)?$/);
  },
);
