import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { expectAccessible, pressTab, startMapping, tabTo } from './helpers';
import { test } from './text-size';

const languages = [
  {
    locale: 'nl-NL',
    language: 'nl',
    title: 'Naamloze mapping',
    sections: ['Skills', 'Mapping', 'Skillsprofiel', 'Gapanalyse', 'Niveaus'],
  },
  {
    locale: 'en-GB',
    language: 'en',
    title: 'Untitled mapping',
    sections: ['Skills', 'Mapping', 'Skills profile', 'Gap analysis', 'Levels'],
  },
];

const wide = { width: 1440, height: 900 };
const narrow = { width: 360, height: 640 };

const menuButton = (page: Page) => page.getByRole('button', { name: 'Menu' });
const dock = (page: Page) => page.getByRole('navigation');
// The language buttons exist only while the menu is open, for people and for roles alike.
const languageButton = (page: Page, name: 'NL' | 'EN') =>
  page.getByRole('button', { name: new RegExp(`^${name},`) });

async function expectSection(page: Page, name: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(name);
  await expect(page).toHaveTitle(`${name} – SkillsMapStudio`);
  await expect(dock(page).locator('[aria-current="page"]')).toHaveAccessibleName(name);
}

test('makes no errors and no requests to other addresses on a full tour', async ({
  page,
  baseURL,
}) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    // The browser also reports violations of the Content Security Policy here.
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  page.on('response', (response) => {
    // 304 is the browser asking whether its own copy is still current.
    if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
  });
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL ?? '')) problems.push(`outside app: ${request.url()}`);
  });

  await startMapping(page);
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toBeAttached();
  for (const { language, title, sections } of languages) {
    await menuButton(page).click();
    await languageButton(page, language === 'nl' ? 'NL' : 'EN').click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    for (const name of sections) {
      await dock(page).getByRole('link', { name, exact: true }).click();
      await expectSection(page, name);
    }
  }
  await page.reload();
  await expectSection(page, 'Levels');

  expect(problems).toEqual([]);
});

test('keeps the section in the address', async ({ page }) => {
  await startMapping(page, '#unknown');
  await expectSection(page, 'Skills');

  await dock(page).getByRole('link', { name: 'Mapping' }).click();
  await dock(page).getByRole('link', { name: 'Levels' }).click();
  await expect(page).toHaveURL(/#levels$/);
  await page.goBack();
  await expectSection(page, 'Mapping');
  await page.goForward();
  await expectSection(page, 'Levels');
  await page.reload();
  await expectSection(page, 'Levels');
});

test('disables only what needs a mapping or a change when there is none', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'New mapping' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'View the example' })).toBeEnabled();
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const always = ['New', 'Open', 'Example'];
  await menuButton(page).click();
  for (const name of always) await expect(button(name)).toBeEnabled();
  const needChange = ['Undo', 'Redo'];
  const needMapping = ['Save', 'Make a copy', 'Export'];
  for (const name of [...needMapping, ...needChange]) await expect(button(name)).toBeDisabled();

  await button('New').click();
  await menuButton(page).click();
  for (const name of [...always, ...needMapping]) await expect(button(name)).toBeEnabled();
  for (const name of needChange) await expect(button(name)).toBeDisabled();
});

for (const [locale, language, title] of [
  ['nl-BE', 'nl', 'Naamloze mapping'],
  ['en-GB', 'en', 'Untitled mapping'],
  ['de-DE', 'en', 'Untitled mapping'],
] as const) {
  test.describe(`in a browser set to ${locale}`, () => {
    test.use({ locale });

    test(`starts in ${language}`, async ({ page }) => {
      await startMapping(page);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
    });
  });
}

for (const storage of ['available', 'blocked'] as const) {
  test(`changes the language with storage ${storage}`, async ({ page }) => {
    if (storage === 'blocked') {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
          get: () => {
            throw new DOMException('blocked', 'SecurityError');
          },
        });
      });
    }
    await startMapping(page, '#gaps');
    await menuButton(page).click();
    await languageButton(page, 'NL').click();

    await expect(languageButton(page, 'NL')).toHaveAttribute('aria-pressed', 'true');
    await expect(languageButton(page, 'EN')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('html')).toHaveAttribute('lang', 'nl');
    await expectSection(page, 'Gapanalyse');

    // Without storage the choice cannot survive, but the app has to start all the same.
    await page.reload();
    await expectSection(page, storage === 'available' ? 'Gapanalyse' : 'Gap analysis');
  });
}

test('operates the menu with only the keyboard', async ({ page }) => {
  await startMapping(page);
  await page.reload();
  await expect(page.getByRole('main')).toContainText('No skills yet.');
  const button = menuButton(page);
  const sourceCode = page.getByRole('link', { name: /^Source code/ });

  await pressTab(page);
  await expect(button).toBeFocused();
  await expect(sourceCode).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(sourceCode).toBeVisible();

  for (const name of ['New', 'Open', 'Make a copy', 'Example']) {
    await pressTab(page);
    await expect(page.getByRole('button', { name, exact: true })).toBeFocused();
  }
  await pressTab(page);
  await expect(page.getByRole('link', { name: /^Manual/ })).toBeFocused();
  await pressTab(page);
  await expect(sourceCode).toBeFocused();
  await expect(sourceCode).toHaveAccessibleName(/opens in a new tab/);
  await pressTab(page);
  await expect(page.getByRole('link', { name: /^Licenses/ })).toBeFocused();
  await pressTab(page);
  await expect(languageButton(page, 'NL')).toBeFocused();
  await pressTab(page);
  await expect(languageButton(page, 'EN')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(sourceCode).toBeHidden();
  await expect(button).toBeFocused();

  // An open menu must not cover the next element that gets focus.
  await page.keyboard.press('Space');
  await expect(sourceCode).toBeVisible();
  for (let step = 0; step < 10; step += 1) await pressTab(page);
  await expect(sourceCode).toBeHidden();
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeFocused();
});

test('closes the menu with a click elsewhere or on its own button', async ({ page }) => {
  await startMapping(page);
  const group = page.getByRole('group', { name: 'Language' });

  await menuButton(page).click();
  await expect(group).toBeVisible();
  await page.getByText('No skills yet.').click();
  await expect(group).toBeHidden();

  await menuButton(page).click();
  await expect(group).toBeVisible();
  await menuButton(page).click();
  await expect(group).toBeHidden();
});

test('opens the licenses of what the build contains', async ({ page }) => {
  await page.goto('./');
  await menuButton(page).click();
  const opened = page.waitForEvent('popup');
  await page.getByRole('link', { name: /^Licenses/ }).click();
  const licenses = await opened;
  for (const name of [
    'Svelte Contributors',
    'The Bootstrap Authors',
    'The Barlow Project Authors',
  ]) {
    await expect(licenses.getByText(name).first()).toBeVisible();
  }
});

test('loads other parts of the font only for text that needs them', async ({ page }) => {
  const fonts = new Set<string>();
  page.on('request', (request) => {
    const subset = /barlow-(.+)-\d+-normal/.exec(request.url())?.[1];
    if (subset) fonts.add(subset);
  });
  await startMapping(page);
  for (const { language, sections } of languages) {
    await menuButton(page).click();
    await languageButton(page, language === 'nl' ? 'NL' : 'EN').click();
    for (const name of sections) {
      await dock(page).getByRole('link', { name, exact: true }).click();
      await expectSection(page, name);
      await page.evaluate(() => document.fonts.ready);
    }
  }
  expect([...fonts]).toEqual(['latin']);

  await page.getByRole('textbox', { name: 'Title of the mapping' }).fill('Šł');
  await expect.poll(() => [...fonts]).toEqual(['latin', 'latin-ext']);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`with forced colours in a ${colorScheme} theme`, () => {
    test.use({ colorScheme, contextOptions: { forcedColors: 'active' } });

    test('marks the current section and language with a line', async ({ page }) => {
      await startMapping(page, '#mapping');
      await menuButton(page).click();

      for (const [target, marked] of [
        [dock(page).getByRole('link', { name: 'Mapping' }), true],
        [dock(page).getByRole('link', { name: 'Skills', exact: true }), false],
        [languageButton(page, 'EN'), true],
        [languageButton(page, 'NL'), false],
      ] as const) {
        const line = await target.evaluate((element) => {
          const style = getComputedStyle(element, '::after');
          const visible =
            style.content !== 'none' &&
            style.borderBottomStyle === 'solid' &&
            parseFloat(style.borderBottomWidth) >= 2 &&
            parseFloat(style.width) > 0;
          return visible && style.borderBottomColor === getComputedStyle(element).color;
        });
        expect(line).toBe(marked);
      }
    });

    test('shows icons in the colour of their text, without a background', async ({ page }) => {
      await startMapping(page, '#mapping');
      for (const name of ['Mapping', 'Levels']) {
        const link = dock(page).getByRole('link', { name });
        const color = await link.evaluate((element) => getComputedStyle(element).color);
        // The browser does not replace these colours of an icon, so they would clash with the theme.
        await expect(link.locator('svg')).toHaveCSS('color', color);
        await expect(link.locator('svg')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      }
    });
  });
}

for (const viewport of [
  { width: 720, height: 450 },
  // The last item is already partly in view, and Firefox by itself does not scroll for the rest.
  { width: 720, height: 460 },
  { width: 1024, height: 400 },
]) {
  test.describe(`in a low window of ${viewport.width} by ${viewport.height}`, () => {
    test.use({ viewport });

    test('keeps the dock and the languages in view', async ({ page }) => {
      await startMapping(page);
      await expect(dock(page)).toBeInViewport({ ratio: 1 });
      await menuButton(page).click();
      await expect(languageButton(page, 'NL')).toBeInViewport({ ratio: 1 });
      await expect(page.getByText(/^Version/)).toBeInViewport({ ratio: 1 });

      const licenses = page.getByRole('link', { name: /^Licenses/ });
      await tabTo(page, licenses);
      await expect(licenses).toBeInViewport({ ratio: 1 });
      await expect(languageButton(page, 'NL')).toBeInViewport({ ratio: 1 });
    });
  });
}

for (const { width, height, fontSize, sticks } of [
  { width: 360, height: 640, fontSize: 16, sticks: true },
  { width: 360, height: 640, fontSize: 24, sticks: false },
  { width: 412, height: 915, fontSize: 32, sticks: false },
  { width: 320, height: 640, fontSize: 16, sticks: false },
]) {
  test.describe(`${width} px wide with text of ${fontSize} px`, () => {
    test.use({ viewport: { width, height }, textSize: fontSize });

    test('never covers what has focus', async ({ page }) => {
      await startMapping(page);
      await page.getByRole('main').evaluate((main) => {
        for (let count = 0; count < 40; count += 1) {
          const row = document.createElement('p');
          const button = document.createElement('button');
          button.textContent = 'Probe';
          row.append(button);
          main.append(row);
        }
      });

      const probes = page.getByRole('button', { name: 'Probe' });
      await probes.first().focus();
      for (const [key, last] of [
        ['Tab', probes.last()],
        ['Shift+Tab', probes.first()],
      ] as const) {
        for (let step = 1; step < 40; step += 1) {
          await pressTab(page, key);
          const covered = await page.evaluate(() => {
            const box = (element: Element | null) => element?.getBoundingClientRect();
            const focused = box(document.activeElement);
            // The islands are in the order of the page, so the last one is the lowest.
            const island = box(document.querySelector('header > :last-child'));
            const dock = box(document.querySelector('nav'));
            if (!focused || !island || !dock) return true;
            return focused.top < island.bottom || focused.bottom > dock.top;
          });
          expect(covered, `${key} ${step}`).toBe(false);
        }
        await expect(last).toBeFocused();
      }

      // Two rows of islands would take too much of a small screen, so these scroll along.
      await probes.last().focus();
      if (sticks) await expect(menuButton(page)).toBeInViewport({ ratio: 1 });
      else await expect(menuButton(page)).not.toBeInViewport();
    });
  });
}

for (const { locale, language, sections } of languages) {
  for (const { viewport, touch, smallest } of [
    { viewport: wide, touch: false, smallest: 36 },
    { viewport: wide, touch: true, smallest: 44 },
    { viewport: narrow, touch: false, smallest: 44 },
  ]) {
    test.describe(`${language}, ${viewport.width} px wide, ${touch ? 'touch' : 'mouse'}`, () => {
      // Without transitions, so that no colour is measured halfway a change.
      test.use({
        locale,
        viewport,
        hasTouch: touch,
        isMobile: touch,
        contextOptions: { reducedMotion: 'reduce' },
      });

      test('has no accessibility violations', async ({ page }) => {
        await startMapping(page);
        for (const name of sections) {
          await dock(page).getByRole('link', { name, exact: true }).click();
          await expectSection(page, name);
          expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

          await menuButton(page).click();
          await expect(languageButton(page, 'EN')).toBeVisible();
          expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
          await page.keyboard.press('Escape');
        }
      });

      test('has lists to choose from that are large enough to tap', async ({ page }) => {
        await startMapping(page, '#levels');
        const height = (await page.getByRole('combobox').boundingBox())?.height;
        expect(Math.round(height ?? 0)).toBeGreaterThanOrEqual(smallest);
      });

      test('fits, with everything large enough to tap', async ({ page }) => {
        await startMapping(page);
        expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(touch);
        for (const name of sections) {
          await dock(page).getByRole('link', { name, exact: true }).click();
          await expectSection(page, name);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow).toBe(0);
        }

        for (const field of await page.getByRole('textbox').all()) {
          const height = (await field.boundingBox())?.height;
          // The text itself is lower than 36 px; with a mouse that is enough.
          expect(height).toBeGreaterThanOrEqual(smallest === 44 ? 44 : 24);
        }

        await menuButton(page).click();
        await expect(languageButton(page, 'EN')).toBeVisible();
        const targets = await page.getByRole('button').or(page.getByRole('link')).all();
        // The menu button, 5 actions, 5 sections, and 7 items and 2 languages in the menu. The last
        // section has a button to add a level, and 3 buttons for each of the 6 standard levels.
        expect(targets).toHaveLength(20 + 1 + 3 * 6);
        for (const link of await dock(page).getByRole('link').all()) {
          expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(Math.max(smallest, 40));
        }
        for (const target of targets) {
          const box = await target.boundingBox();
          // Firefox gives 43.99997 for 44 px, because it calculates with less precise numbers.
          const round = (length = 0) => Math.round(length * 1000) / 1000;
          const label = await target.innerText();
          expect(round(box?.width), `width of ${label}`).toBeGreaterThanOrEqual(smallest);
          expect(round(box?.height), `height of ${label}`).toBeGreaterThanOrEqual(smallest);
          expect(box?.x, `left of ${label}`).toBeGreaterThanOrEqual(0);
          expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(viewport.width);
        }
      });
    });
  }
}

for (const { locale, heading, explanation, newMapping, disabled, enabled } of [
  {
    locale: 'nl-NL',
    heading: 'De app werkt niet op dit adres',
    explanation: 'Zorg dan dat de site via https bereikbaar is.',
    newMapping: 'Nieuwe mapping',
    disabled: ['Nieuw', 'Openen', 'Kopie maken', 'Voorbeeld'],
    enabled: /^Handleiding/,
  },
  {
    locale: 'en-GB',
    heading: 'The app does not work at this address',
    explanation: 'Then make it available over https.',
    newMapping: 'New mapping',
    disabled: ['New', 'Open', 'Make a copy', 'Example'],
    enabled: /^Manual/,
  },
]) {
  test.describe(`without a secure connection in ${locale}`, () => {
    test.use({ locale });

    test('explains that the app does not work, and offers nothing that would fail', async ({
      page,
    }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'isSecureContext', { value: false });
      });
      await page.goto('./');
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { level: 2 })).toHaveText(heading);
      await expect(main).toContainText(explanation);
      await expect(main.getByRole('button')).toHaveCount(0);
      await expect(page.getByRole('button', { name: newMapping })).toHaveCount(0);
      // Nothing about other tabs, because that is not the problem.
      await expect(page.getByRole('status').filter({ hasText: /\S/ })).toHaveCount(0);
      await expectAccessible(page);

      await menuButton(page).click();
      for (const name of disabled) {
        await expect(page.getByRole('button', { name, exact: true })).toBeDisabled();
      }
      await expect(page.getByRole('link', { name: enabled })).toBeVisible();
    });
  });
}
