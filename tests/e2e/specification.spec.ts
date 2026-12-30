import { expect, type Page } from '@playwright/test';
import { bakery, ids, testId } from '../../src/core/fixtures/bakery';
import { createScale, levelId } from '../../src/core/fixtures/scale';
import { limits } from '../../src/core/limits';
import type { LearningOutcome, OutcomeRow, Skill, SkillsMap } from '../../src/core/schema';
import { createLargeMap } from '../../src/state/fixtures/large-map';
import {
  clickWithFocus,
  downloadRoute,
  expectAccessible,
  expectSameContent,
  getBrowserName,
  isChromium,
  measureOverflow,
  openFile,
  pressTab,
  saveFile,
  skillNames,
  startMapping,
  tabTo,
  unfoldAll,
  isWebKitOnLinux,
} from './helpers';
import { test as base } from './text-size';

/** Every test here also fails on an error that only shows in the console. */
const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', ({ message }) => errors.push(message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const select = (page: Page, name: string) => page.getByRole('combobox', { name, exact: true });
const rowGroup = (page: Page, number: number) =>
  page.getByRole('group', { name: `Row ${number}`, exact: true });
/** The panel next to the sheet or on top of it. */
const specification = (page: Page, name: string) =>
  page
    .getByRole('complementary', { name, exact: true })
    .or(page.getByRole('main', { name, exact: true }));
const undo = (page: Page) => page.keyboard.press('ControlOrMeta+z');

async function addSkills(page: Page, ...names: string[]): Promise<void> {
  await startMapping(page);
  await page.getByRole('textbox', { name: 'New skill' }).focus();
  for (const name of names) {
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  }
}

for (const { width, role } of [
  { width: 1440, role: 'complementary' },
  { width: 1024, role: 'main' },
] as const) {
  test.describe(`the specification, ${width} px wide`, () => {
    test.use({ viewport: { width, height: 800 } });
    const panel = (page: Page, name: string) => page.getByRole(role, { name, exact: true });

    test('has the focus after opening, and gives it back after closing', async ({ page }) => {
      await addSkills(page, 'Baking', 'Selling');
      await button(page, 'Baking').click();
      await expect(panel(page, 'Baking')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(panel(page, 'Baking')).toBeHidden();
      await expect(button(page, 'Baking')).toBeFocused();
    });

    test('keeps typing in one step, and the focus inside when undo removes the field', async ({
      page,
    }) => {
      await addSkills(page, 'Baking');
      await button(page, 'Baking').click();
      await button(page, 'Add a learning outcome').click();
      await expect(field(page, 'Title')).toBeFocused();
      await button(page, 'Add a row').click();
      await expect(page.getByRole('combobox', { name: 'Type' })).toBeFocused();
      await field(page, 'Verb').focus();
      await page.keyboard.type('Weighs');
      await undo(page);
      await expect(field(page, 'Verb')).toHaveValue('');
      await expect(field(page, 'Verb')).toBeFocused();
      await undo(page);
      await expect(field(page, 'Verb')).toBeHidden();
      await expect(panel(page, 'Baking')).toBeFocused();
    });

    test('goes to the next place when undo removes the skill', async ({ page }) => {
      await addSkills(page, 'Baking', 'Selling');
      await button(page, 'Selling').click();
      await expect(panel(page, 'Selling')).toBeFocused();
      await undo(page);
      await expect(panel(page, 'Selling')).toBeHidden();
      await expect(button(page, 'Baking')).toBeFocused();

      await button(page, 'Rename: Baking').focus();
      await undo(page);
      await expect(field(page, 'New skill')).toBeFocused();
    });

    test('stays open with Escape in an open list of choices', async ({ page, headless }) => {
      test.skip(
        isWebKitOnLinux(page) && headless,
        'WebKit on Linux does not open a list without a window',
      );
      await addSkills(page, 'Baking');
      await button(page, 'Baking').click();
      await button(page, 'Add a learning outcome').click();
      const level = page.getByRole('combobox', { name: 'Level' });
      // In Firefox without a window, a click opens the list and closes it at once.
      if (getBrowserName(page) === 'firefox') await level.press('Space');
      else await level.click();
      expect(await level.evaluate((element) => element.matches(':open'))).toBe(true);
      await page.keyboard.press('Escape');
      await expect(panel(page, 'Baking')).toBeVisible();
    });

    test('closes with Escape in a closed list of choices', async ({ page }) => {
      await addSkills(page, 'Baking');
      await button(page, 'Baking').click();
      await button(page, 'Add a learning outcome').click();
      await page.getByRole('combobox', { name: 'Level' }).focus();
      await page.keyboard.press('Escape');
      await expect(panel(page, 'Baking')).toBeHidden();
    });

    test('tells how many rows there are, and continues at the next one after removing', async ({
      page,
    }) => {
      await addSkills(page, 'Baking');
      await button(page, 'Baking').click();
      await button(page, 'Add a learning outcome').click();
      const status = panel(page, 'Baking').getByRole('status');
      await expect(status).toHaveText('Learning outcome added. Number of learning outcomes: 1.');
      const type = page.getByRole('combobox', { name: 'Type' });
      for (const count of [1, 2, 3]) {
        await button(page, 'Add a row').click();
        await expect(status).toHaveText(`Row added. Number of rows: ${count}.`);
      }
      await type.nth(1).selectOption({ label: 'K – Knowledge' });
      await button(page, 'Remove row: 1').click();
      await expect(status).toHaveText('Row removed. Number of rows: 2.');
      await expect(type.first()).toHaveValue('knowledge');
      await expect(type.first()).toBeFocused();
      await button(page, 'Remove row: 2').click();
      await expect(type.first()).toBeFocused();
      await button(page, 'Remove row: 1').click();
      await expect(status).toHaveText('Row removed. Number of rows: 0.');
      await expect(button(page, 'Add a row')).toBeFocused();
    });
  });
}

const markup = '<img src=x onerror=alert(1)>';

function createRow(number: number, texts: Partial<OutcomeRow> = {}): OutcomeRow {
  return {
    id: testId(5000 + number),
    type: 'responsibility',
    verb: '',
    object: '',
    preposition: '',
    context: '',
    verbParticle: '',
    requirement: '',
    ...texts,
  };
}

/** The bakery, where the first skill is different. */
function changeBaking(changes: Partial<Skill>): SkillsMap {
  return {
    ...bakery,
    skills: bakery.skills.map((skill, index) => (index === 0 ? { ...skill, ...changes } : skill)),
  };
}

function createOutcome(number: number, changes: Partial<LearningOutcome> = {}): LearningOutcome {
  return { id: testId(4000 + number), title: '', levelId: null, rows: [], ...changes };
}

const filledSpecification = `
  - heading "Baking" [level=2]
  - paragraph: Bread and cake
  - heading "Learning outcomes" [level=3]
  - list:
    - listitem:
      - heading "Bakes for the shop" [level=4]:
        - button "Bakes for the shop" [expanded]
      - paragraph: "Level: 2 Basic skills"
      - group "Bakes for the shop":
        - table "Rows":
          - rowgroup:
            - row "Type Verb Object Verb particle Preposition Context Requirements"
          - rowgroup:
            - row
            - row "Picks orders up from the counter every morning"
          - rowgroup:
            - row
            - row "Discusses the recipe with the team"
          - rowgroup:
            - row
            - row "kinds of flour"
`;

test('keeps a specification with an R, S and K row after closing, loading and opening a file', async ({
  page,
}) => {
  await downloadRoute.prepare(page);
  await addSkills(page, 'Baking');
  await button(page, 'Baking').click();
  await button(page, 'Done').click();
  await expect(specification(page, 'Baking')).toContainText('No specification yet.');
  await button(page, 'Edit').click();
  await field(page, 'Description').fill('Bread and cake');
  await button(page, 'Add a learning outcome').click();
  await field(page, 'Title').fill('Bakes for the shop');
  await select(page, 'Level').selectOption({ label: '2 Basic skills' });
  const rows = [
    {
      type: 'R – Responsibility',
      texts: {
        Verb: 'Picks',
        Object: 'orders',
        'Verb particle': 'up',
        Preposition: 'from',
        Context: 'the counter',
        Requirements: 'every morning',
      },
      sentence: 'Picks orders up from the counter every morning',
    },
    {
      type: 'S – Skill',
      texts: { Verb: 'Discusses', Object: 'the recipe', Preposition: 'with', Context: 'the team' },
      sentence: 'Discusses the recipe with the team',
    },
    { type: 'K – Knowledge', texts: { Object: 'kinds of flour' }, sentence: 'kinds of flour' },
  ];
  for (const [index, { type, texts, sentence }] of rows.entries()) {
    await button(page, 'Add a row').click();
    const row = rowGroup(page, index + 1);
    if (index === 0) await page.getByRole('checkbox', { name: /^Show verb particle/ }).check();
    await row.getByRole('combobox', { name: 'Type' }).selectOption({ label: type });
    for (const [name, text] of Object.entries(texts)) {
      await row.getByRole('textbox', { name, exact: true }).fill(text);
    }
    await expect(row).toContainText(sentence);
  }
  await button(page, 'Done').click();
  const content = specification(page, 'Baking');
  await expect(content).toMatchAriaSnapshot(filledSpecification);
  await expect(content.getByRole('cell', { name: 'Skill', exact: true })).toBeVisible();

  await button(page, 'Close').click();
  await expect(content).toBeHidden();
  await button(page, 'Baking').click();
  await button(page, 'Done').click();
  await unfoldAll(content);
  await expect(content).toMatchAriaSnapshot(filledSpecification);

  await page.reload();
  await button(page, 'Baking').click();
  await button(page, 'Done').click();
  await unfoldAll(content);
  await expect(content).toMatchAriaSnapshot(filledSpecification);

  const text = await saveFile(page);
  await button(page, 'Menu').click();
  await button(page, 'New').click();
  await expect(skillNames(page)).toHaveCount(0);
  await button(page, 'Menu').click();
  await downloadRoute.open(page, text, () => button(page, 'Open').click());
  await button(page, 'Baking').click();
  await button(page, 'Done').click();
  await unfoldAll(content);
  await expect(content).toMatchAriaSnapshot(filledSpecification);
  // Extra columns with text are there without asking for them.
  await button(page, 'Edit').click();
  await expect(rowGroup(page, 1).getByRole('textbox', { name: 'Verb particle' })).toHaveValue('up');
  expect(await saveFile(page)).toBe(text);
});

for (const width of [1440, 1024]) {
  test.describe(`with only the keyboard, ${width} px wide`, () => {
    test.use({ viewport: { width, height: 800 } });

    test('fills in, closes, removes and restores a skill from the start window', async ({
      page,
    }) => {
      const { keyboard } = page;
      await downloadRoute.prepare(page);
      await page.goto('./');
      await tabTo(page, button(page, 'New mapping'));
      await keyboard.press('Enter');
      await tabTo(page, field(page, 'New skill'));
      await keyboard.type('Baking');
      await keyboard.press('Enter');
      await tabTo(page, button(page, 'Baking'), 'Shift+Tab');
      await keyboard.press('Enter');
      await expect(specification(page, 'Baking')).toBeFocused();
      await pressTab(page);
      await expect(button(page, 'Done')).toBeFocused();
      await keyboard.press('Enter');
      await expect(button(page, 'Edit')).toBeFocused();
      await keyboard.press('Enter');
      await expect(button(page, 'Done')).toBeFocused();
      await tabTo(page, field(page, 'Description'));
      await keyboard.type('Bread');
      await tabTo(page, button(page, 'Add a learning outcome'));
      await keyboard.press('Enter');
      await expect(field(page, 'Title')).toBeFocused();
      await keyboard.type('Bakes bread');
      await pressTab(page);
      await expect(select(page, 'Level')).toBeFocused();
      await keyboard.type('3');
      await expect(select(page, 'Level').locator('option:checked')).toHaveText('3 Competent');

      for (const [index, [letter, verb]] of [
        ['R', 'Weighs'],
        ['S', 'Kneads'],
        ['K', 'Knows'],
      ].entries()) {
        await tabTo(page, button(page, 'Add a row'));
        await keyboard.press('Enter');
        const row = rowGroup(page, index + 1);
        await expect(row.getByRole('combobox', { name: 'Type' })).toBeFocused();
        await keyboard.type(letter ?? '');
        await pressTab(page);
        await keyboard.type(verb ?? '');
        await pressTab(page);
        await keyboard.type('dough');
        await expect(row).toContainText(`${verb} dough`);
      }
      await keyboard.press('Escape');
      await expect(specification(page, 'Baking')).toBeHidden();
      await expect(button(page, 'Baking')).toBeFocused();
      const before: unknown = JSON.parse(await saveFile(page));
      expect(before).toMatchObject({
        skills: [
          {
            description: 'Bread',
            outcomes: [
              {
                title: 'Bakes bread',
                rows: [
                  { type: 'responsibility', verb: 'Weighs', object: 'dough' },
                  { type: 'skill', verb: 'Kneads', object: 'dough' },
                  { type: 'knowledge', verb: 'Knows', object: 'dough' },
                ],
              },
            ],
          },
        ],
      });

      await tabTo(page, button(page, 'Remove: Baking'));
      await keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText(
        '“Baking” has 1 learning outcome and a description.',
      );
      await keyboard.press('Enter');
      await expect(skillNames(page)).toHaveCount(0);
      await expect(field(page, 'New skill')).toBeFocused();
      await undo(page);
      await expect(skillNames(page)).toHaveText(['Baking']);
      expect(JSON.parse(await saveFile(page))).toEqual({
        ...(before as SkillsMap),
        updatedAt: expect.any(String),
      });
    });
  });
}

test('shows HTML as text in every field, sentence and window', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (dialog) => {
    alerts += 1;
    void dialog.dismiss();
  });
  const expectNoElement = async () => {
    await expect(page.locator('img, [onerror]')).toHaveCount(0);
    expect(alerts).toBe(0);
  };
  await downloadRoute.prepare(page);
  await addSkills(page, 'Baking');
  await button(page, 'Baking').click();
  await button(page, 'Add a learning outcome').click();
  await button(page, 'Add a row').click();
  await page.getByRole('checkbox', { name: /^Show verb particle/ }).check();
  const panel = specification(page, 'Baking').or(specification(page, markup));
  const fields = panel.getByRole('textbox');
  await expect(fields).toHaveCount(9);
  for (const textField of await fields.all()) {
    await textField.fill(markup);
    await expectNoElement();
  }
  for (const textField of await fields.all()) await expect(textField).toHaveValue(markup);
  const sentence = Array(6).fill(markup).join(' ');
  await expect(rowGroup(page, 1)).toContainText(sentence);
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText(markup);

  await button(page, 'Done').click();
  await expect(panel.getByRole('heading', { level: 4 })).toHaveText(markup);
  await expect(panel.getByRole('cell', { name: markup, exact: true })).toHaveCount(6);
  await expect(panel.getByRole('cell', { name: sentence, exact: true })).toBeVisible();
  await expect(panel.getByText(markup, { exact: true }).first()).toBeVisible();
  await expect(skillNames(page).first()).toHaveText(markup);
  await expectNoElement();

  await button(page, 'Edit').click();
  await button(page, `Remove learning outcome: ${markup}`).click();
  await expect(page.getByRole('dialog')).toContainText(`“${markup}” has 1 row with text.`);
  await expectNoElement();
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('status')).toHaveText(
    'Learning outcome removed. Number of learning outcomes: 0.',
  );
  await expectNoElement();
});

test('asks before removing a learning outcome with rows, and undo restores everything', async ({
  page,
}) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await clickWithFocus(button(page, 'Remove learning outcome: Bakes bread'));
  const question = page.getByRole('dialog', { name: 'Remove this learning outcome?' });
  await expect(question).toContainText('“Bakes bread” has 2 rows with text.');
  await expect(question).toContainText('Undo puts everything back.');
  await expectAccessible(page);

  // Escape answers the question, and does not close the panel behind it.
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();
  await expect(specification(page, 'Baking')).toBeVisible();
  await expect(button(page, 'Remove learning outcome: Bakes bread')).toBeFocused();
  expectSameContent(await saveFile(page), bakery);

  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(question).toBeHidden();
  await expect(button(page, 'Bakes cake')).toBeFocused();
  // Without rows, nothing goes with it.
  await button(page, 'Remove learning outcome: Bakes cake').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(button(page, 'Add a learning outcome')).toBeFocused();
  expect(await saveFile(page)).not.toContain('flour');

  await button(page, 'Undo').click();
  await button(page, 'Undo').click();
  await expect(button(page, 'Bakes bread')).toBeVisible();
  expectSameContent(await saveFile(page), bakery);
});

test('closes when its skill is removed, and stays closed when undo restores it', async ({
  page,
}) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await button(page, 'Remove: Baking').click();
  await page.keyboard.press('Enter');
  await expect(specification(page, 'Baking')).toBeHidden();
  await expect(button(page, 'Selling')).toBeFocused();
  await button(page, 'Undo').click();
  await expect(skillNames(page)).toHaveText(['Baking', 'Selling', 'Cleaning']);
  await expect(specification(page, 'Baking')).toBeHidden();
  expectSameContent(await saveFile(page), bakery);
});

test('explains that 50 learning outcomes or rows is the maximum', async ({ page }) => {
  const rows = Array.from({ length: limits.rowsPerOutcome - 1 }, (_, index) => createRow(index));
  const outcomes = Array.from({ length: limits.outcomesPerSkill - 1 }, (_, index) =>
    createOutcome(index, { title: `Outcome ${index}`, rows: index === 0 ? rows : [] }),
  );
  await openFile(page, changeBaking({ outcomes }));
  await button(page, 'Baking').click();
  await button(page, 'Outcome 0').click();

  const addRow = button(page, 'Add a row').first();
  const tooManyRows = page.getByText('A learning outcome can have at most 50 rows.');
  await addRow.click();
  await expect(rowGroup(page, 50)).toBeVisible();
  await expect(tooManyRows).toBeHidden();
  await clickWithFocus(addRow);
  await expect(tooManyRows).toBeInViewport({ ratio: 1 });
  await expect(addRow).toBeFocused();
  await expect(addRow).toHaveAccessibleDescription(/at most 50 rows/);
  await expect(rowGroup(page, 51)).toHaveCount(0);

  const addOutcome = button(page, 'Add a learning outcome');
  const allOutcomes = specification(page, 'Baking').getByRole('heading', { level: 4 });
  const tooManyOutcomes = page.getByText('A skill can have at most 50 learning outcomes.');
  await addOutcome.click();
  await expect(allOutcomes).toHaveCount(50);
  // Only the first and the new one are unfolded.
  await expect(field(page, 'Title')).toHaveCount(2);
  await expect(tooManyRows).toBeHidden();
  await clickWithFocus(addOutcome);
  await expect(tooManyOutcomes).toBeInViewport({ ratio: 1 });
  await expect(addOutcome).toBeFocused();
  await expect(allOutcomes).toHaveCount(50);
});

test('explains texts that are too long and a name that is empty', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await unfoldAll(specification(page, 'Baking'));
  for (const { textField, before, text, reason } of [
    { textField: field(page, 'Name'), before: 'Baking', text: '', reason: 'Enter a name.' },
    {
      textField: field(page, 'Name'),
      before: 'Baking',
      text: 'x'.repeat(limits.nameLength + 1),
      reason: 'can have at most 200 characters',
    },
    {
      textField: field(page, 'Description'),
      before: 'With yeast',
      text: 'x'.repeat(limits.textLength + 1),
      reason: 'can have at most 5000 characters',
    },
    {
      textField: field(page, 'Title').first(),
      before: 'Bakes bread',
      text: 'x'.repeat(limits.nameLength + 1),
      reason: 'can have at most 200 characters',
    },
    {
      textField: field(page, 'Object').first(),
      before: 'flour',
      text: 'x'.repeat(limits.textLength + 1),
      reason: 'can have at most 5000 characters',
    },
  ]) {
    await textField.fill(text);
    await expect(textField).toHaveAttribute('aria-invalid', 'true');
    await expect(textField).toHaveAccessibleDescription(new RegExp(reason));
    await expect(page.getByText(reason)).toBeVisible();
    await expect(textField).toHaveValue(text);
    await textField.press('Tab');
    await expect(textField).toHaveValue(before);
    await expect(page.getByText(reason)).toBeHidden();
  }
  expectSameContent(await saveFile(page), bakery);
});

test('shows a learning outcome on the lowest level with a warning', async ({ page }) => {
  await openFile(page, changeBaking({ outcomes: [createOutcome(1, { levelId: ids.none })] }));
  await button(page, 'Baking').click();
  await button(page, 'Done').click();
  await expect(specification(page, 'Baking')).toContainText('Level: 0 None');
  await expect(specification(page, 'Baking')).toContainText('Learning outcome without a title');
  await button(page, 'Edit').click();
  await unfoldAll(specification(page, 'Baking'));
  const level = select(page, 'Level');
  await expect(level).toHaveValue(ids.none);
  await expect(level.getByRole('option')).toHaveText(['No level', '0 None', '1 Some', '2 All']);
  await expect(level.getByRole('option', { name: '0 None' })).toBeDisabled();
  await expect(level).toHaveAccessibleDescription(/lowest level could never be missing/);
  await expectAccessible(page);
  await level.selectOption({ label: '1 Some' });
  await expect(level).toHaveAccessibleDescription('');
  await expect(level.getByRole('option')).toHaveText(['No level', '1 Some', '2 All']);
  await level.selectOption({ label: 'No level' });
  await button(page, 'Done').click();
  await expect(
    specification(page, 'Baking').getByRole('listitem').getByText('No level', { exact: true }),
  ).toBeVisible();
});

for (const count of [limits.minimumLevels, limits.levels]) {
  test(`offers every level except the lowest on a scale of ${count}`, async ({ page }) => {
    const plan = { current: null, desired: null, outcomes: [['Bakes', 1]] as [string, number][] };
    await openFile(page, createScale(count, [plan]));
    await button(page, 'Skill 0').click();
    await button(page, 'Done').click();
    await expect(specification(page, 'Skill 0')).toContainText('Level: 1 Level 1');
    await button(page, 'Edit').click();
    await unfoldAll(specification(page, 'Skill 0'));
    const expected = Array.from({ length: count - 1 }, (_, i) => `${i + 1} Level ${i + 1}`);
    await expect(select(page, 'Level').getByRole('option')).toHaveText(['No level', ...expected]);
    await select(page, 'Level').selectOption(levelId(count - 1));
    await button(page, 'Done').click();
    await expect(specification(page, 'Skill 0')).toContainText(
      `Level: ${count - 1} Level ${count - 1}`,
    );
  });
}

/** Tells what lies on top of the focused element in the middle of its visible part. */
function findCover(page: Page): Promise<string | undefined> {
  return page.evaluate(() => {
    const focused = document.activeElement;
    if (!focused || focused === document.body) return undefined;
    const { left, right, top, bottom } = focused.getBoundingClientRect();
    const y = (Math.max(top, 0) + Math.min(bottom, innerHeight)) / 2;
    const found = document.elementFromPoint((left + right) / 2, y);
    if (found && (focused.contains(found) || found.contains(focused))) return undefined;
    return `${focused.id || focused.textContent} is behind ${found?.id || found?.textContent}`;
  });
}

for (const { width, height } of [
  { width: 1279, height: 800 },
  { width: 1024, height: 700 },
  { width: 390, height: 700 },
]) {
  test.describe(`on top of the sheet, ${width} px wide`, () => {
    test.use({ viewport: { width, height } });

    test('never lets the focus go behind the panel', async ({ page }) => {
      await openFile(page, bakery);
      await button(page, 'Baking').click();
      // Out of reach for screen readers too. Playwright itself does not look at `inert`.
      const isInert = (name: string) =>
        page
          .getByRole('button', { name, exact: true, includeHidden: true })
          .evaluate((element) => element.closest('[inert]') !== null);
      expect(await isInert('Done')).toBe(false);
      expect(await isInert('Rename: Baking')).toBe(true);
      await unfoldAll(specification(page, 'Baking'));
      // Only Chromium shows a test what it gives to screen readers.
      if (isChromium(page)) {
        const browser = await page.context().newCDPSession(page);
        const { nodes } = await browser.send('Accessibility.getFullAXTree');
        const accessible = nodes.filter(({ ignored }) => !ignored).map(({ name }) => name?.value);
        expect(accessible).toContain('Done');
        expect(accessible).not.toContain('Rename: Baking');
      }
      for (const key of ['Tab', 'Shift+Tab'] as const) {
        const seen = new Set<string>();
        for (let step = 0; step < 50; step += 1) {
          await pressTab(page, key);
          expect(await findCover(page)).toBeUndefined();
          const isBehind = await page.evaluate(
            () => document.activeElement?.closest('[inert]') !== null,
          );
          expect(isBehind).toBe(false);
          seen.add(
            await page.evaluate(() => {
              const { activeElement } = document;
              return (
                ['header', 'nav', 'section'].find((name) => activeElement?.closest(name)) ?? ''
              );
            }),
          );
        }
        for (const part of ['header', 'nav', 'section']) expect([...seen]).toContain(part);
      }
    });

    test('leaves the actions and the dock usable', async ({ page }) => {
      await openFile(page, bakery);
      await button(page, 'Baking').click();
      await field(page, 'Description').fill('With water');
      await button(page, 'Undo').click();
      await expect(field(page, 'Description')).toHaveValue('With yeast');
      await button(page, 'Redo').click();
      await expect(field(page, 'Description')).toHaveValue('With water');
      const file = await downloadRoute.save(page, () => button(page, 'Save').click());
      expect(file.text).toContain('With water');
      await page.getByRole('navigation').getByRole('link', { name: 'Levels' }).click();
      await expect(specification(page, 'Baking')).toBeHidden();
      await expect(page.getByRole('heading', { level: 2, name: 'Levels' })).toBeVisible();
    });

    test('closes when the dock leads to the part below it', async ({ page }) => {
      await openFile(page, bakery);
      const link = page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true });
      await link.click();
      await button(page, 'Baking').click();
      await link.click();
      await expect(specification(page, 'Baking')).toBeHidden();
      await expect(button(page, 'Rename: Baking')).toBeVisible();
    });

    test('gives the focus to the sheet when the browser goes back to another part', async ({
      page,
    }) => {
      await openFile(page, bakery);
      const dock = page.getByRole('navigation');
      await dock.getByRole('link', { name: 'Levels' }).click();
      await dock.getByRole('link', { name: 'Skills', exact: true }).click();
      await button(page, 'Baking').click();
      await expect(specification(page, 'Baking')).toBeFocused();
      await page.goBack();
      await expect(page.getByRole('heading', { level: 2, name: 'Levels' })).toBeVisible();
      await expect(page.getByRole('main')).toBeFocused();
    });
  });
}

for (const { width, height, fontSize } of [
  { width: 640, height: 800, fontSize: 16 },
  { width: 768, height: 600, fontSize: 16 },
  { width: 1024, height: 700, fontSize: 16 },
  { width: 1279, height: 800, fontSize: 16 },
  { width: 640, height: 800, fontSize: 28 },
  { width: 768, height: 600, fontSize: 28 },
  { width: 1024, height: 800, fontSize: 28 },
  { width: 1279, height: 800, fontSize: 28 },
]) {
  test.describe(`with two notices, ${width} by ${height} px and text of ${fontSize} px`, () => {
    test.use({ viewport: { width, height }, textSize: fontSize });

    test('keeps the notices readable and the panel usable', async ({ page }) => {
      await page.addInitScript(() => {
        LockManager.prototype.request = () => Promise.reject(new DOMException('', 'SecurityError'));
      });
      const large = createLargeMap(limits.fileBytes * 0.95);
      const skills = large.skills.map((skill, index) =>
        index === 0 ? { ...skill, description: '', outcomes: [] } : skill,
      );
      await openFile(page, { ...large, skills });
      await button(page, 'Skill 0').scrollIntoViewIfNeeded();
      const position = await page.evaluate(() => scrollY);
      await button(page, 'Skill 0').click();
      const panel = specification(page, 'Skill 0');
      await expect(panel).toBeVisible();
      const notices = page.getByRole('status', { name: 'Notices' }).getByRole('paragraph');
      await expect(notices).toHaveCount(2);

      // Opening the panel does not move the page, so what was in view of the notices is still there to read. In a low
      // window the panel follows the notices, and there the page goes to the panel.
      if (height >= 25 * fontSize) expect(await page.evaluate(() => scrollY)).toBe(position);
      for (const notice of await notices.all()) {
        const covers = await notice.evaluate((element) => {
          scrollTo(0, 0);
          const box = element.getBoundingClientRect();
          const found = new Set<string>();
          // Not in the rounded corners
          for (let x = box.left + 9; x < box.right - 9; x += 24) {
            for (let y = box.top + 9; y < box.bottom - 9; y += 8) {
              // From the top of the page, and only further when the notice is longer than the window
              const dock = document.querySelector('nav')?.getBoundingClientRect().top ?? 0;
              scrollTo(0, y < Math.min(dock, innerHeight) ? 0 : y - innerHeight / 2);
              const top = document.elementFromPoint(x, y - scrollY);
              if (!top || !element.contains(top)) found.add(top?.tagName ?? 'nothing');
              scrollTo(0, 0);
            }
          }
          return [...found];
        });
        expect(covers).toEqual([]);
      }

      expect((await panel.boundingBox())?.height).toBeGreaterThan(300);
      expect(await measureOverflow(page)).toBe(0);
      for (const key of ['Tab', 'Shift+Tab'] as const) {
        for (let step = 0; step < 25; step += 1) {
          await pressTab(page, key);
          // After the last element, the focus is outside the page for a moment.
          if ((await page.locator(':focus').count()) === 0) continue;
          await expect(page.locator(':focus')).toBeInViewport();
          expect(await findCover(page)).toBeUndefined();
        }
      }

      // With a mouse, everything in the panel comes in view without leaving it.
      await page.evaluate(() => scrollTo(0, 0));
      const add = button(page, 'Add a learning outcome');
      const box = await panel.boundingBox();
      if (!box) throw new Error('No panel');
      await page.mouse.move(box.x + box.width / 2, Math.min(box.y + 20, height - 10));
      const isReached = () =>
        add.evaluate((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect();
          return element.contains(
            document.elementFromPoint((left + right) / 2, (top + bottom) / 2),
          );
        });
      await expect(async () => {
        await page.mouse.wheel(0, 300);
        expect(await isReached()).toBe(true);
      }).toPass();
    });
  });
}

test('takes the focus when it comes to lie on top of the sheet', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await button(page, 'Rename: Selling').focus();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(page.getByRole('main', { name: 'Baking' })).toBeFocused();

  // What stays in reach also keeps the focus.
  await page.setViewportSize({ width: 1440, height: 800 });
  await button(page, 'Menu').focus();
  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(page.getByRole('main', { name: 'Baking' })).toBeVisible();
  await expect(button(page, 'Menu')).toBeFocused();
});

test('hides the sheet on a small screen, and gives it back at the same place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await openFile(page, bakery);
  const name = button(page, 'Cleaning');
  await name.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const place = await name.boundingBox();
  await name.click();
  await expect(specification(page, 'Cleaning')).toBeVisible();
  await expect(name).toBeHidden();
  await button(page, 'Close').click();
  await expect(name).toBeFocused();
  expect(await name.boundingBox()).toEqual(place);
});

test('keeps the cursor behind a pasted text with more lines', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await button(page, 'Bakes bread').click();
  const title = field(page, 'Title');
  await title.focus();
  await title.evaluate((element) => {
    if (element instanceof HTMLTextAreaElement) element.setSelectionRange(5, 5);
  });
  await page.keyboard.insertText(' x\ny');
  await page.keyboard.type('Z');
  await expect(title).toHaveValue('Bakes x yZ bread');
});

for (const name of ['Name', 'Description']) {
  test(`closes when undo removes the skill during a visit to the ${name.toLowerCase()}`, async ({
    page,
  }) => {
    await addSkills(page, 'Baking', 'Selling');
    await button(page, 'Selling').click();
    await field(page, name).focus();
    await undo(page);
    await expect(specification(page, 'Selling')).toBeHidden();
    await expect(button(page, 'Baking')).toBeFocused();
  });
}

test('keeps typing when the window becomes narrower and wider', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await field(page, 'Description').fill('');
  await field(page, 'Description').focus();
  for (const [index, width] of [1440, 1024, 390, 1440].entries()) {
    await page.setViewportSize({ width, height: 800 });
    await expect(
      page.getByRole(width < 1280 ? 'main' : 'complementary', { name: 'Baking' }),
    ).toBeVisible();
    await expect(field(page, 'Description')).toBeFocused();
    await page.keyboard.type(String(index));
  }
  await expect(field(page, 'Description')).toHaveValue('0123');
});

test('opens every skill to edit at once, without a step to undo', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await expect(specification(page, 'Baking')).toBeFocused();
  await expect(field(page, 'Name')).toHaveValue('Baking');
  await expect(field(page, 'Description')).toBeEditable();
  await expect(field(page, 'Description')).toHaveValue('With yeast');
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');

  await button(page, 'Done').click();
  await expect(specification(page, 'Baking').getByRole('textbox')).toHaveCount(0);
  await expect(specification(page, 'Baking')).toContainText('With yeast');
  await expect(button(page, 'Edit')).toBeVisible();

  await button(page, 'Selling').click();
  await expect(specification(page, 'Selling')).toBeFocused();
  await expect(field(page, 'Name')).toHaveValue('Selling');
  await expect(field(page, 'Description')).toBeEditable();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), bakery);
});

test('keeps what was typed when another skill opens', async ({ page }) => {
  await openFile(page, bakery);
  await button(page, 'Baking').click();
  await field(page, 'Description').fill('With water');
  await button(page, 'Selling').click();
  await expect(specification(page, 'Selling')).toBeFocused();
  await button(page, 'Baking').click();
  await expect(field(page, 'Description')).toHaveValue('With water');
  await button(page, 'Done').click();
  await expect(specification(page, 'Baking')).toContainText('With water');
  await undo(page);
  await expect(specification(page, 'Baking')).toContainText('With yeast');
});

for (const { locale, words } of [
  { locale: 'nl-NL', words: { done: 'Klaar', description: 'Omschrijving' } },
  { locale: 'en-GB', words: { done: 'Done', description: 'Description' } },
]) {
  for (const width of [1440, 1024, 390, 360]) {
    test.describe(`the specification in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      test('is accessible and fits', async ({ page }) => {
        const long = 'Onderhoudswerkzaamhedencoördinatie'.repeat(5);
        const texts = {
          verb: 'Bespreekt',
          object: long,
          verbParticle: 'op',
          preposition: 'met',
          context: 'de klant in de winkel',
          requirement: 'volgens de afspraken',
        };
        const outcomes = [
          createOutcome(1, {
            title: long,
            levelId: ids.none,
            rows: [createRow(1, texts), createRow(2, { type: 'skill', object: 'deeg' })],
          }),
          createOutcome(2),
        ];
        await openFile(page, changeBaking({ name: long, description: long, outcomes }));
        await button(page, long).click();
        await expect(specification(page, long)).toBeFocused();
        await expect(field(page, words.description)).toHaveValue(long);
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
        await unfoldAll(specification(page, long));
        await expect(page.getByRole('group', { name: /^(Regel|Row) \d$/ })).toHaveCount(2);
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
        await button(page, words.done).click();
        await expect(field(page, words.description)).toBeHidden();
        await expectAccessible(page);
        expect(await measureOverflow(page)).toBe(0);
      });
    });
  }
}

for (const { name, before } of [
  { name: 'Name', before: 'Baking' },
  { name: 'Description', before: 'With yeast' },
]) {
  test(`ends typing in the ${name.toLowerCase()} when Escape closes the panel`, async ({
    page,
  }) => {
    await openFile(page, bakery);
    await button(page, 'Baking').click();
    await field(page, name).fill('First');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('complementary')).toBeHidden();

    // Typing again later is another step.
    await skillNames(page).first().click();
    await field(page, name).fill('Second');
    await undo(page);
    await expect(field(page, name)).toHaveValue('First');
    await undo(page);
    await expect(field(page, name)).toHaveValue(before);
  });
}

test.describe('where the panel scrolls along with the page', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('keeps the dock on top of the panel', async ({ page }) => {
    await openFile(page, bakery);
    await button(page, 'Baking').click();
    const link = page.getByRole('navigation').getByRole('link', { name: 'Levels' });
    await link.focus();
    await expect(link).toBeInViewport({ ratio: 1 });
    expect(await findCover(page)).toBeUndefined();
    await link.click({ timeout: 2000 });
    await expect(page.getByRole('heading', { level: 2, name: 'Levels' })).toBeVisible();
  });
});
