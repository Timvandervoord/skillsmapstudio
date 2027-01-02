import { expect, type Page } from '@playwright/test';
import { editLevels, measureOverflow, openFile, startMapping, tabTo, unfoldAll } from './helpers';
import { workshopWithRows } from './printing';
import { test } from './text-size';

const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu' });

for (const { width, textSize } of [
  { width: 344, textSize: 28 },
  { width: 360, textSize: 32 },
  { width: 320, textSize: 32 },
]) {
  for (const { locale, chooser, sections } of [
    {
      locale: 'nl-NL',
      chooser: 'Skills in het spinnenweb',
      sections: ['Skills', 'Mapping', 'Skillsprofiel', 'Gapanalyse', 'Niveaus'],
    },
    {
      locale: 'en-GB',
      chooser: 'Skills in the radar chart',
      sections: ['Skills', 'Mapping', 'Skills profile', 'Gap analysis', 'Levels'],
    },
  ]) {
    test.describe(`${locale}, ${width} px wide with text of ${textSize} px`, () => {
      test.use({ locale, textSize, viewport: { width, height: 800 } });

      test('never scrolls sideways', async ({ page }) => {
        await openFile(page, workshopWithRows);
        for (const name of sections) {
          await page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
          await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
          expect(await measureOverflow(page), name).toBe(0);
          if (name === sections.at(-1)) {
            await editLevels(page);
            expect(await measureOverflow(page), `${name}, to edit`).toBe(0);
          }
          const button = page.getByRole('button', { name: chooser });
          if ((await button.count()) === 0) continue;
          await button.click();
          expect(await measureOverflow(page), `${name}, with the skills to choose from`).toBe(0);
          await unfoldAll(page.getByRole('main'));
          expect(await measureOverflow(page), `${name}, unfolded`).toBe(0);
        }
      });
    });
  }
}

for (const locale of ['nl-NL', 'en-GB']) {
  for (const textSize of [16, 24, 28, 32]) {
    test.describe(`${locale}, a window of 320 by 256 px with text of ${textSize} px`, () => {
      test.use({ locale, textSize, viewport: { width: 320, height: 256 } });

      test('shows each item of the menu as a whole, below the button', async ({ page }) => {
        await startMapping(page);
        await menuButton(page).click();
        const menu = page
          .getByRole('list')
          .filter({ has: page.getByRole('link', { name: /^(Licenties|Licenses)/ }) })
          .locator('..');
        const expectBelowButton = async () => {
          const button = await menuButton(page).boundingBox();
          const top = (await menu.boundingBox())?.y;
          expect(top).toBeGreaterThan((button?.y ?? 0) + (button?.height ?? 0));
        };
        await expectBelowButton();
        await expect(menu.getByRole('button', { name: /^(Nieuw|New)$/ })).toBeInViewport({
          ratio: 1,
        });

        const items = await menu.getByRole('button').or(menu.getByRole('link')).all();
        expect(items).toHaveLength(9);
        for (const item of items) {
          await tabTo(page, item);
          await expect(item).toBeInViewport({ ratio: 1 });
          await expectBelowButton();
        }
      });
    });
  }
}

for (const { width, textSize } of [
  { width: 440, textSize: 32 },
  { width: 412, textSize: 28 },
  { width: 1440, textSize: 16 },
]) {
  test.describe(`the brand bar, ${width} px wide with text of ${textSize} px`, () => {
    test.use({ textSize, viewport: { width, height: 900 } });

    test('scrolls out of view as a whole, while the islands stay', async ({ page }) => {
      await startMapping(page, '#levels');
      await editLevels(page);
      await page.evaluate(() => scrollTo(0, 0));
      const bar = page.getByRole('banner').getByText('Mind the Skills Gap').locator('xpath=../..');
      await expect(bar).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => scrollTo(0, 400));
      await expect(menuButton(page)).toBeInViewport({ ratio: 1 });
      const bottom = await bar.evaluate((element) => element.getBoundingClientRect().bottom);
      expect(bottom).toBeLessThanOrEqual(0);
    });
  });
}
