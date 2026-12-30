import { expect, type Locator, type Page, test as base } from '@playwright/test';
import { bakery } from '../../src/core/fixtures/bakery';
import { createScale } from '../../src/core/fixtures/scale';
import type { SkillsMap } from '../../src/core/schema';
import { expectAccessible, measureOverflow, openFile, pressTab, tabTo, unfoldAll } from './helpers';
import {
  hidePaper,
  printPages,
  readPrintCalls,
  showPaper,
  watchPrinting,
  workshopWithRows,
} from './printing';

/** Every test here also fails on an error, or on something that the security policy stops. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('pageerror', ({ message }) => problems.push(message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ contextOptions: { reducedMotion: 'reduce' }, viewport: { width: 1440, height: 900 } });

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const panel = (page: Page) => page.getByRole('complementary');
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const chart = (page: Page) => main(page).getByRole('img');
const item = (page: Page, skill: string) =>
  main(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 4, name: skill, exact: true }) });

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await page.getByRole('heading', { level: 2, name: section, exact: true }).waitFor();
}

async function openAt(page: Page, map: SkillsMap, section: string): Promise<void> {
  await openFile(page, map);
  await goTo(page, section);
}

/** The place on the screen. */
async function measure(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('This element is not visible');
  const { x, y, width, height } = box;
  return { left: x, right: x + width, top: y, bottom: y + height, width, height };
}

/** What a user reads first in the list of each part. */
const lists = {
  'Skills profile': (page: Page) => item(page, 'Planning'),
  'Gap analysis': (page: Page) => page.getByRole('table', { name: 'Gap for each skill' }),
};
const sections = ['Skills profile', 'Gap analysis'] as const;

const isBeside = async (page: Page, section: (typeof sections)[number]) =>
  (await measure(lists[section](page))).right <= (await measure(chart(page))).left;
const isBelow = async (page: Page, section: (typeof sections)[number]) =>
  (await measure(lists[section](page))).bottom <= (await measure(chart(page))).top;

test.describe('the description in the list of skills', () => {
  const skill = (page: Page, name: string) =>
    main(page)
      .getByRole('listitem')
      .filter({ has: button(page, name) });
  const measureSkill = async (page: Page) => ({
    name: await measure(button(page, 'Baking')),
    description: await measure(main(page).getByText('With yeast', { exact: true })),
    buttons: await measure(button(page, 'Rename: Baking')),
  });

  test('stands between the name and the buttons on a wide screen', async ({ page }) => {
    await openFile(page, bakery);
    const { name, description, buttons } = await measureSkill(page);
    expect(description.left).toBeGreaterThanOrEqual(name.right);
    expect(description.right).toBeLessThanOrEqual(buttons.left);
    expect(description.top).toBeLessThan(name.bottom);
    expect(description.bottom).toBeGreaterThan(name.top);
    // The buttons keep their column at a skill without a description.
    await expect(skill(page, 'Selling').getByRole('paragraph')).toHaveCount(0);
    expect((await measure(button(page, 'Rename: Selling'))).left).toBeCloseTo(buttons.left, 0);
  });

  test('goes below the name when the panel takes the room', async ({ page }) => {
    await openFile(page, bakery);
    await button(page, 'Baking').click();
    await expect(panel(page)).toBeVisible();
    const { name, description } = await measureSkill(page);
    expect(description.top).toBeGreaterThanOrEqual(name.bottom);
    // It follows what the user types.
    await field(page, 'Description').fill('With water');
    await expect(skill(page, 'Baking')).toContainText('With water');
    await field(page, 'Description').fill('');
    await expect(skill(page, 'Baking').getByRole('paragraph')).toHaveCount(0);
  });

  test('stands below the name on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openFile(page, bakery);
    const { name, description, buttons } = await measureSkill(page);
    expect(description.top).toBeGreaterThanOrEqual(name.bottom);
    expect(description.top).toBeGreaterThanOrEqual(buttons.bottom);
    await expectAccessible(page);
  });

  for (const width of [1440, 390]) {
    test(`shows HTML as text and cuts off a long one, ${width} px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      const long = `<img src=x onerror=alert(1)> ${'Onderhoudswerkzaamheden '.repeat(150)}`;
      const skills = bakery.skills.map((candidate, index) =>
        index === 0 ? { ...candidate, description: long } : candidate,
      );
      await openFile(page, { ...bakery, skills });
      const text = main(page).getByText(/^<img src=x/);
      await expect(text).toBeVisible();
      await expect(page.locator('img, [onerror]')).toHaveCount(0);
      // At most 3 lines
      expect((await measure(text)).height).toBeLessThan(80);
      expect(await measureOverflow(page)).toBe(0);
      await expectAccessible(page);
      await button(page, 'Baking').click();
      await expect(field(page, 'Description')).toHaveValue(long);
    });
  }
});

for (const section of sections) {
  test.describe(`the layout of the ${section}`, () => {
    for (const { width, height } of [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1366, height: 768 },
    ]) {
      test(`has the chart next to the list, ${width} px wide`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openAt(page, workshopWithRows, section);
        expect(await isBeside(page, section)).toBe(true);
        expect(await measureOverflow(page)).toBe(0);
        // The names stay readable: at least 11 pixels.
        for (const name of ['Planning', 'Managing stock']) {
          const size = await chart(page)
            .getByText(name, { exact: true })
            .and(page.locator('text'))
            .evaluate((element) => {
              const scale = element instanceof SVGGraphicsElement && element.getScreenCTM()?.a;
              return Number.parseFloat(getComputedStyle(element).fontSize) * Number(scale);
            });
          expect(size).toBeGreaterThanOrEqual(11);
        }
      });
    }

    test('keeps the chart in view while the list scrolls by', async ({ page }) => {
      await openAt(page, workshopWithRows, section);
      await unfoldAll(main(page));
      const readPosition = () => page.evaluate(() => scrollY);
      const room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      expect(room).toBeGreaterThan(300);
      await page.evaluate(() => scrollTo(0, 0));
      const list = lists[section](page);
      const before = await measure(list);
      await page.mouse.move(200, 500);
      await page.mouse.wheel(0, 300);
      await expect.poll(readPosition).toBe(300);
      expect((await measure(list)).top).toBeCloseTo(before.top - 300, 0);

      const islands = await measure(button(page, 'Menu'));
      const dock = await measure(page.getByRole('navigation'));
      for (const position of [300, room]) {
        await page.evaluate((top) => scrollTo(0, top), position);
        const image = await measure(chart(page));
        expect(image.top).toBeGreaterThanOrEqual(islands.bottom);
        expect(image.bottom).toBeLessThanOrEqual(dock.top);
      }
    });

    test('has everything below each other next to the panel, until it closes', async ({ page }) => {
      await openAt(page, workshopWithRows, section);
      await button(page, 'Planning').click();
      await expect(panel(page)).toBeVisible();
      expect(await isBelow(page, section)).toBe(true);
      expect(await measureOverflow(page)).toBe(0);
      await expectAccessible(page);
      await panel(page).getByRole('button', { name: 'Close' }).click();
      await expect(panel(page)).toBeHidden();
      expect(await isBeside(page, section)).toBe(true);
    });

    for (const width of [1024, 390]) {
      test(`has everything below each other, ${width} px wide`, async ({ page }) => {
        await page.setViewportSize({ width, height: 768 });
        await openAt(page, workshopWithRows, section);
        expect(await isBelow(page, section)).toBe(true);
        expect(await measureOverflow(page)).toBe(0);
      });
    }

    for (const { width, height } of [
      { width: 1440, height: 900 },
      { width: 1366, height: 650 },
    ]) {
      for (const position of [0, 1500]) {
        test(`keeps what the user presses below the chart in view, ${width} by ${height} px, scrolled ${position} px`, async ({
          page,
        }) => {
          await page.setViewportSize({ width, height });
          const ranks = Array.from({ length: 73 }, (_, index) => ({
            current: index % 6,
            desired: (index * 5) % 6,
          }));
          await openAt(page, createScale(6, ranks), section);
          await page.evaluate((top) => scrollTo(0, top), position);
          const islands = await measure(button(page, 'Menu'));
          const dock = await measure(page.getByRole('navigation'));
          const expectInView = async (target: Locator) => {
            await expect
              .poll(async () => (await measure(target)).top)
              .toBeGreaterThanOrEqual(islands.bottom);
            await expect
              .poll(async () => (await measure(target)).bottom)
              .toBeLessThanOrEqual(dock.top);
          };

          const chooser = button(page, 'Skills in the radar chart');
          const choices = page.getByRole('group', { name: 'Skills in the radar chart' });
          await chooser.click();
          await expect(choices).toBeVisible();
          await expectInView(chooser);
          await expectInView(choices);
          await chooser.click();
          await expect(choices).toBeHidden();
          await expectInView(chooser);
          await chooser.focus();
          await page.keyboard.press('Enter');
          await expect(choices).toBeVisible();
          await expectInView(chooser);
          await expectInView(choices);
          await expect(chooser).toBeFocused();

          for (const [name, isShown] of [
            ['Hide all', false],
            ['Show all', true],
          ] as const) {
            const all = button(page, name);
            await all.focus();
            await page.keyboard.press('Enter');
            await expect(chart(page)).toBeVisible({ visible: isShown });
            await expectInView(all);
            await expect(all).toBeFocused();
          }
        });
      }
    }

    // The last two are what remains of 1440 by 900 and 1280 by 720 pixels when zoomed in to 200%.
    for (const { width, height } of [
      { width: 1440, height: 900 },
      { width: 1366, height: 650 },
      { width: 1280, height: 600 },
      { width: 720, height: 450 },
      { width: 640, height: 360 },
    ]) {
      test(`never hides the focus, ${width} by ${height} px`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openAt(page, workshopWithRows, section);
        await unfoldAll(main(page));
        const chooser = button(page, 'Skills in the radar chart');
        await chooser.click();
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
        const last = page.getByRole('checkbox', { name: 'Managing stock', exact: true });
        await tabTo(page, main(page).getByRole('combobox').first());
        for (const { key, end } of [
          { key: 'Tab', end: last },
          { key: 'Shift+Tab', end: main(page).getByRole('combobox').first() },
        ] as const) {
          for (let step = 0; step < 50; step += 1) {
            if (await end.evaluate((element) => element === document.activeElement)) break;
            await pressTab(page, key);
            expect(await findHiddenFocus(page)).toBeUndefined();
          }
          await expect(end).toBeFocused();
        }
      });
    }
  });
}

/** Tells which element has the focus when its middle is out of view, or behind something else. */
function findHiddenFocus(page: Page): Promise<string | undefined> {
  return page.evaluate(() => {
    const focused = document.activeElement;
    if (!focused || focused === document.body) return 'nothing has the focus';
    const { left, right, top, bottom } = focused.getBoundingClientRect();
    // The chart itself can be higher than the window.
    const y = (Math.max(top, 0) + Math.min(bottom, innerHeight)) / 2;
    const found = document.elementFromPoint((left + right) / 2, y);
    if (found && (focused.contains(found) || found.contains(focused))) return undefined;
    return `${focused.textContent} is behind ${found?.textContent ?? 'the edge'}`;
  });
}

for (const { section, skill, outcome, sentence } of [
  {
    section: 'Skills profile',
    skill: 'Handling complaints',
    outcome: 'Solves complaints',
    sentence: 'Picks complaints up from customers within a day',
  },
  {
    section: 'Gap analysis',
    skill: 'Handling complaints',
    outcome: 'Solves complaints',
    sentence: 'Picks complaints up from customers within a day',
  },
] as const) {
  test(`unfolds a skill and then a learning outcome in the ${section}`, async ({ page }) => {
    await openAt(page, workshopWithRows, section);
    const area = item(page, skill);
    // Everything starts folded.
    for (const toggle of await main(page)
      .getByRole('button', { name: /^Learning/ })
      .all())
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(main(page).getByRole('table', { name: 'Rows' })).toHaveCount(0);
    await expect(area).not.toContainText(outcome);

    await button(page, `Learning outcomes: ${skill}`).click();
    const title = area.getByRole('button', { name: outcome, exact: true });
    await expect(title).toHaveAttribute('aria-expanded', 'false');
    await expect(area).toContainText('Level: 3 Independent');
    await expect(area).not.toContainText(sentence);
    // Without rows there is nothing to unfold.
    await expect(area).toContainText('Prevents complaints');
    await expect(area.getByRole('button', { name: 'Prevents complaints' })).toHaveCount(0);

    await title.click();
    await expect(title).toHaveAttribute('aria-expanded', 'true');
    await expect(area.getByRole('table', { name: 'Rows' })).toHaveCount(1);
    await expect(area).toContainText(sentence);
    await expect(area).toContainText('Finds the cause');
    // The other one stays folded.
    const other = area.getByRole('button', { name: 'Knows the house rules', exact: true });
    await expect(other).toHaveAttribute('aria-expanded', 'false');
    await expectAccessible(page);

    // With only the keyboard
    await title.focus();
    await page.keyboard.press('Space');
    await expect(area).not.toContainText(sentence);
    await expect(title).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(area).toContainText(sentence);
    await expect(title).toBeFocused();
    await tabTo(page, other);
    await page.keyboard.press('Enter');
    await expect(area).toContainText('opening hours');
    await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  });

  test(`prints everything while the ${section} stays folded`, async ({ page }) => {
    await watchPrinting(page);
    await openAt(page, workshopWithRows, section);
    await button(page, 'Print').click();
    const [printed] = await readPrintCalls(page);
    const paper = printed?.lines.join(' ') ?? '';
    for (const text of [outcome, sentence, 'Finds the cause', 'opening hours', 'Places an order'])
      expect(paper).toContain(text);

    await showPaper(page);
    const report = page.getByRole('article');
    await expect(report.getByText(outcome, { exact: true })).toBeVisible();
    await expect(report.getByText(sentence)).toBeVisible();
    await expect(report.getByRole('button')).toHaveCount(0);
    await hidePaper(page);
    await expect(button(page, `Learning outcomes: ${skill}`)).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(main(page)).not.toContainText(outcome);

    // The real pages, where the browser can make them
    const pages = (await printPages(page)).join('').replace(/\s/g, '');
    for (const text of [outcome, sentence, 'opening hours'])
      expect(pages).toContain(text.replace(/\s/g, ''));
  });
}

test.describe('the learning outcomes in the panel', () => {
  const outcome = (page: Page, name: string) =>
    panel(page).getByRole('button', { name, exact: true });
  const expectExpanded = (page: Page, name: string, isOpen: boolean) =>
    expect(outcome(page, name)).toHaveAttribute('aria-expanded', String(isOpen));

  test('start folded, and stay as they are between editing and reading', async ({ page }) => {
    await openFile(page, bakery);
    await button(page, 'Baking').click();
    await expectExpanded(page, 'Bakes bread', false);
    await expectExpanded(page, 'Bakes cake', false);
    await expect(field(page, 'Title')).toHaveCount(0);
    await button(page, 'Done').click();
    await expectExpanded(page, 'Bakes bread', false);
    await expect(panel(page).getByRole('table')).toHaveCount(0);
    // The level is in view without unfolding.
    await expect(panel(page)).toContainText('Level: 1 Some');

    await outcome(page, 'Bakes bread').click();
    await expect(panel(page).getByRole('table')).toContainText('flour');
    await button(page, 'Edit').click();
    await expectExpanded(page, 'Bakes bread', true);
    await expectExpanded(page, 'Bakes cake', false);
    await expect(field(page, 'Title')).toHaveValue('Bakes bread');
    await button(page, 'Done').click();
    await expectExpanded(page, 'Bakes bread', true);
    await expectAccessible(page);

    // Opening the skill again starts folded, also right after another one.
    await button(page, 'Close').click();
    await button(page, 'Baking').click();
    await expectExpanded(page, 'Bakes bread', false);
    await outcome(page, 'Bakes bread').click();
    await button(page, 'Selling').click();
    await expectExpanded(page, 'Greets', false);
    await button(page, 'Baking').click();
    await expectExpanded(page, 'Bakes bread', false);
  });

  test('start unfolded with the focus in the title when they are new', async ({ page }) => {
    await openFile(page, bakery);
    await button(page, 'Baking').click();
    await tabTo(page, button(page, 'Add a learning outcome'));
    await page.keyboard.press('Enter');
    await expect(field(page, 'Title')).toHaveCount(1);
    await expect(field(page, 'Title')).toBeFocused();
    await page.keyboard.type('Decorates');
    await expectExpanded(page, 'Decorates', true);
    await expectExpanded(page, 'Bakes bread', false);
    await expectExpanded(page, 'Bakes cake', false);
    await button(page, 'Done').click();
    await expectExpanded(page, 'Decorates', true);
    await button(page, 'Edit').click();
    await expectExpanded(page, 'Decorates', true);
  });
});

for (const width of [1920, 1440, 1024, 390]) {
  test(`gives the description of the mapping all the width, ${width} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openFile(page, { ...bakery, description: 'Everyone in the shop. '.repeat(40) });
    const { left, right } = await measure(field(page, 'Description of the mapping'));
    const list = await measure(main(page).getByRole('list').first());
    // The field has a little room around its text.
    expect(Math.abs(left - list.left)).toBeLessThanOrEqual(16);
    expect(Math.abs(right - list.right)).toBeLessThanOrEqual(16);
    expect(await measureOverflow(page)).toBe(0);
  });
}
