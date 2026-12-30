import { expect, test } from '@playwright/test';
import { workshop, workshopLevelId } from '../../src/core/fixtures/workshop';
import type { SkillsMap } from '../../src/core/schema';
import { openFile, unfoldAll } from './helpers';

const longName = 'Gereedschapsonderhoud en werkvoorbereiding';

/** The first skill has a long name, and one learning outcome on the lowest level. */
const map: SkillsMap = {
  ...workshop,
  skills: workshop.skills.map((skill, index) =>
    index > 0
      ? skill
      : {
          ...skill,
          name: longName,
          outcomes: skill.outcomes
            .slice(0, 1)
            .map((outcome) => ({ ...outcome, levelId: workshopLevelId(0) })),
        },
  ),
};

test('makes every field name bold, but not a choice with a checkbox', async ({ page }) => {
  await openFile(page, map);
  await page.getByRole('button', { name: longName, exact: true }).click();
  const panel = page.getByRole('complementary', { name: longName });
  await unfoldAll(panel);
  await expect(panel.getByRole('textbox', { name: 'Title' })).toBeVisible();
  for (const name of ['skills', 'gaps', 'levels']) {
    await page.goto(`./#${name}`);
    const fields = page.locator('label:not(:has(input)), legend');
    await expect(fields.first()).toBeVisible();
    for (const field of await fields.all()) await expect(field).toHaveCSS('font-weight', '700');
  }
  await page.goto('./#gaps');
  await page.getByRole('button', { name: 'Skills in the radar chart' }).click();
  await expect(page.locator('label', { hasText: longName })).toHaveCSS('font-weight', '400');
});

test('gives a warning at a field the weight of an error', async ({ page }) => {
  await openFile(page, map);
  await page.getByRole('button', { name: longName, exact: true }).click();
  const panel = page.getByRole('complementary', { name: longName });
  await unfoldAll(panel);
  await expect(panel.getByRole('textbox', { name: 'Title' })).toBeVisible();
  await expect(panel.getByText(/^A learning outcome on the lowest level/)).toHaveCSS(
    'font-weight',
    '500',
  );
});

test('keeps the room above the mapping small', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openFile(page, map);
  const bar = await page
    .getByRole('banner')
    .getByText('Mind the Skills Gap')
    .locator('xpath=../..')
    .boundingBox();
  const menuButton = await page.getByRole('button', { name: 'Menu' }).boundingBox();
  // The island has a border and room around its button, together 5 px.
  const islandTop = (menuButton?.y ?? 0) - 5;
  expect(bar?.y).toBe(8);
  expect(islandTop).toBe((bar?.y ?? 0) + (bar?.height ?? 0) + 8);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '40px');
});

test.describe('in Dutch on a phone', () => {
  test.use({ locale: 'nl-NL', viewport: { width: 360, height: 740 } });

  test('breaks the name of a skill between syllables', async ({ page }) => {
    await openFile(page, map);
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
    for (const hash of ['skills', 'mapping', 'profile', 'gaps']) {
      await page.goto(`./#${hash}`);
      const name = page.getByRole('main').getByRole('button', { name: longName, exact: true });
      await expect(name.first()).toHaveCSS('hyphens', 'auto');
    }
  });
});
