import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSkillsMap } from '../src/core/skills-map-file';

const document = readFileSync(new URL('../docs/bestandsformaat.md', import.meta.url), 'utf8');

describe('the description of the file format', () => {
  it('has one example, which opens without a warning', () => {
    const examples = [...document.matchAll(/^```json\n([^]*?)^```$/gm)];
    expect(examples).toHaveLength(1);

    const result = parseSkillsMap(examples[0]?.[1] ?? '');
    expect(result).toMatchObject({ ok: true, warnings: [] });
  });
});
