import { type BrowserContext, expect, type Page, test as base } from '@playwright/test';
import { expectAccessible, measureOverflow, startMapping } from './helpers';

/** Every test here also fails on an error or a refused style or script, in the app and the manual. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ context }, use) => {
      const problems: string[] = [];
      context.on('weberror', (error) => problems.push(error.error().message));
      context.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      context.on('response', (response) => {
        if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

const variants = [
  {
    locale: 'nl-NL',
    language: 'nl',
    manual: 'Handleiding (opent in een nieuw tabblad)',
    help: 'Hulp (opent in een nieuw tabblad)',
    heading: 'Handleiding',
    start: 'Beginnen',
    gaps: 'Gapanalyse',
    contents: 'Inhoud',
    other: { language: 'en', link: 'English', heading: 'Manual' },
  },
  {
    locale: 'en-GB',
    language: 'en',
    manual: 'Manual (opens in a new tab)',
    help: 'Help (opens in a new tab)',
    heading: 'Manual',
    start: 'Getting started',
    gaps: 'Gap analysis',
    contents: 'Contents',
    other: { language: 'nl', link: 'Nederlands', heading: 'Handleiding' },
  },
];

async function openLink(context: BrowserContext, page: Page, name: string): Promise<Page> {
  const opened = context.waitForEvent('page');
  await page.getByRole('link', { name, exact: true }).click();
  const manual = await opened;
  await manual.waitForLoadState();
  return manual;
}

for (const variant of variants) {
  test.describe(`in ${variant.language}`, () => {
    test.use({ locale: variant.locale });

    test('opens the manual from the menu, without a mapping', async ({ page, context }) => {
      await page.goto('./');
      await page.getByRole('button', { name: 'Menu' }).click();
      const manual = await openLink(context, page, variant.manual);

      await expect(manual).toHaveURL(new RegExp(`/manual\\.${variant.language}\\.html$`));
      await expect(manual).toHaveTitle(`${variant.heading} – SkillsMap Studio`);
      await expect(manual.locator('html')).toHaveAttribute('lang', variant.language);
      await expect(manual.getByRole('heading', { level: 1 })).toHaveText(variant.heading);
      await expect(manual.locator('meta[http-equiv="Content-Security-Policy"]')).toBeAttached();
    });

    test('opens the chapter about what is on the screen', async ({ page, context }) => {
      await page.goto('./#gaps');
      // Without a mapping, the start window is there instead of the gap analysis.
      const start = await openLink(context, page, variant.help);
      await expect(start).toHaveURL(new RegExp(`/manual\\.${variant.language}\\.html#start$`));
      await expect(start.getByRole('heading', { name: variant.start })).toBeInViewport();

      await startMapping(page, '#gaps');
      const gaps = await openLink(context, page, variant.help);
      await expect(gaps).toHaveURL(new RegExp(`/manual\\.${variant.language}\\.html#gaps$`));
      await expect(gaps.getByRole('heading', { name: variant.gaps })).toBeInViewport({ ratio: 1 });
    });

    test('goes to a chapter and to the other language', async ({ page }) => {
      await page.goto(`./manual.${variant.language}.html`);
      const contents = page.getByRole('navigation', { name: variant.contents });
      await contents.getByRole('link', { name: variant.gaps }).click();
      await expect(page).toHaveURL(/#gaps$/);
      await expect(page.getByRole('heading', { name: variant.gaps })).toBeInViewport({ ratio: 1 });

      await page.getByRole('link', { name: variant.other.link }).click();
      await expect(page).toHaveURL(new RegExp(`/manual\\.${variant.other.language}\\.html$`));
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(variant.other.heading);
    });

    for (const width of [1440, 360]) {
      test(`is accessible and fits at ${width} px wide`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(`./manual.${variant.language}.html`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(variant.heading);
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
      });
    }
  });
}

test('follows the language of the app', async ({ page, context }) => {
  await startMapping(page, '#levels');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /^NL,/ }).click();
  await page.keyboard.press('Escape');
  const manual = await openLink(context, page, 'Hulp (opent in een nieuw tabblad)');
  await expect(manual).toHaveURL(/\/manual\.nl\.html#levels$/);
});
