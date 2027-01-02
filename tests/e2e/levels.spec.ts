import { expect, test, type Page } from '@playwright/test';
import { bakery, ids, open as unwrap } from '../../src/core/fixtures/bakery';
import { createScale, levelId, roleA, skillId } from '../../src/core/fixtures/scale';
import { moveLevel, removeLevel } from '../../src/core/level-operations';
import { limits } from '../../src/core/limits';
import type { SkillsMap } from '../../src/core/schema';
import { parseSkillsMap } from '../../src/core/skills-map-file';
import {
  editLevels,
  expectAccessible,
  expectSameContent,
  measureOverflow,
  openFile,
  pickerRoute,
  pressTab,
  reloadPage,
  saveFile,
  startMapping,
  tabTo,
} from './helpers';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const markup = '<img src=x onerror=alert(1)>';
const effect =
  'Ratings keep their level. Gaps grow by one step if the new level comes between the current and the desired level.';

const main = (page: Page) => page.getByRole('main');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const newLevel = (page: Page) => page.getByRole('textbox', { name: 'New level', exact: true });
const place = (page: Page) => page.getByRole('combobox', { name: 'Place', exact: true });
const level = (page: Page, rank: number) =>
  page.getByRole('group', { name: `Level ${rank}`, exact: true });
const field = (page: Page, rank: number, name: string) =>
  level(page, rank).getByRole('textbox', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog');
const replacement = (page: Page) =>
  dialog(page).getByRole('combobox', { name: 'Replacement level' });
const answer = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true });
/** What screen readers announce. */
const announcement = (page: Page, text: string) =>
  main(page).getByRole('status').getByText(text, { exact: true });

async function goToLevels(page: Page): Promise<void> {
  await page
    .getByRole('navigation')
    .getByRole('link', { name: /^(Niveaus|Levels)$/ })
    .click();
}

async function openLevels(page: Page, map: SkillsMap): Promise<void> {
  await openFile(page, map);
  await goToLevels(page);
  await expect(main(page).getByRole('listitem')).toHaveCount(map.levels.length);
}

async function openLevelsToEdit(page: Page, map: SkillsMap): Promise<void> {
  await openLevels(page, map);
  await editLevels(page);
}

/** Checks that there is nothing in the part to change a level with. */
async function expectReadOnly(page: Page): Promise<void> {
  const part = main(page).locator('section');
  await expect(part.getByRole('button')).toHaveCount(1);
  await expect(button(page, 'Edit: Levels')).toBeVisible();
  await expect(part.getByRole('textbox')).toHaveCount(0);
  await expect(part.getByRole('combobox')).toHaveCount(0);
}

/** Checks the names on the screen from high to low, together with the numbers. */
async function expectLevels(page: Page, ...names: string[]): Promise<void> {
  const items = main(page).getByRole('listitem');
  await expect(items).toHaveCount(names.length);
  for (const [position, name] of names.entries()) {
    const rank = names.length - 1 - position;
    await expect(items.nth(position).getByRole('group')).toHaveAccessibleName(`Level ${rank}`);
    await expect(items.nth(position).getByText(String(rank), { exact: true })).toBeVisible();
    await expect(field(page, rank, 'Name')).toHaveValue(name);
  }
}

async function readFile(page: Page): Promise<SkillsMap> {
  const result = parseSkillsMap(await saveFile(page));
  if (!result.ok) throw new Error(result.error.code);
  return result.map;
}

test('shows the levels from high to low, only to read', async ({ page }) => {
  const levels = bakery.levels.map((item) =>
    item.id === ids.some ? { ...item, name: markup, taskDescription: 'One\nTwo' } : item,
  );
  await openLevels(page, { ...bakery, levels });
  await expectReadOnly(page);
  const items = main(page).getByRole('listitem');
  await expect(items.getByRole('heading', { level: 3 })).toHaveText([
    '2 All',
    `1 ${markup}`,
    '0 None',
  ]);
  await expect(items.nth(1)).toContainText('Characteristics of the task');
  await expect(items.nth(1).getByText('One\nTwo')).toBeVisible();
  // A text that is not there has no label either.
  await expect(items.nth(2)).not.toContainText('Typical profile');
  await expect(page.locator('img, [onerror]')).toHaveCount(0);
  await expectAccessible(page);
});

test('opens and closes the editing of the levels with only the keyboard', async ({ page }) => {
  await openLevels(page, bakery);
  await tabTo(page, button(page, 'Edit: Levels'));
  await page.keyboard.press('Enter');
  await expectLevels(page, 'All', 'Some', 'None');
  // Editing starts at the top, and the first field comes next.
  await expect(main(page).getByRole('group', { name: 'Levels', exact: true })).toBeFocused();
  await expect(newLevel(page)).toBeInViewport({ ratio: 1 });
  await pressTab(page);
  await expect(newLevel(page)).toBeFocused();

  await field(page, 1, 'Name').fill('A bit');
  await tabTo(page, button(page, 'Done: Levels'));
  await page.keyboard.press('Space');
  await expectReadOnly(page);
  await expect(button(page, 'Edit: Levels')).toBeFocused();
  await expect(button(page, 'Edit: Levels')).toBeInViewport({ ratio: 1 });
  await expect(main(page).getByRole('heading', { name: '1 A bit' })).toBeVisible();

  // Undo still works, and shows here too.
  await page.keyboard.press('ControlOrMeta+z');
  await expect(main(page).getByRole('heading', { name: '1 Some' })).toBeVisible();
  await expect(button(page, 'Edit: Levels')).toBeFocused();
});

for (const { width, name, text } of [
  { width: 1440, name: 'Name', text: '' },
  { width: 390, name: 'Typical profile', text: 'x'.repeat(limits.textLength + 1) },
]) {
  test(`closes with one click next to a refused text, ${width} px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openLevelsToEdit(page, bakery);
    await field(page, 0, name).fill(text);
    await expect(field(page, 0, name)).toHaveAttribute('aria-invalid', 'true');
    const done = button(page, 'Done: Levels');
    await done.scrollIntoViewIfNeeded();
    const box = await done.boundingBox();
    if (!box) throw new Error('The button is not there');
    // Not `click()`, because that waits until nothing covers the button.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expectReadOnly(page);
  });
}

test('is only to read again after another part, another mapping and a refresh', async ({
  page,
}) => {
  await openLevelsToEdit(page, bakery);
  await page.getByRole('navigation').getByRole('link', { name: 'Skills', exact: true }).click();
  await goToLevels(page);
  await expectReadOnly(page);

  await editLevels(page);
  await expect(newLevel(page)).toBeVisible();
  await button(page, 'Menu').click();
  await button(page, 'New').click();
  await expect(main(page).getByRole('listitem')).toHaveCount(6);
  await expectReadOnly(page);

  await editLevels(page);
  await expect(newLevel(page)).toBeVisible();
  await reloadPage(page);
  await expect(main(page).getByRole('listitem')).toHaveCount(6);
  await expectReadOnly(page);
});

test('shows the standard levels from high to low, ready to edit', async ({ page }) => {
  await startMapping(page, '#levels');
  await editLevels(page);
  await expectLevels(
    page,
    'Expert',
    'Experienced',
    'Competent',
    'Basic skills',
    'Basic knowledge',
    'None',
  );
  for (const name of ['Characteristics of the task', 'Typical profile']) {
    await expect(field(page, 5, name)).toBeEditable();
    await expect(field(page, 5, name)).not.toHaveValue('');
    await expect(field(page, 0, name)).toHaveValue('');
  }
});

test('changes the texts of a level, and nothing else', async ({ page }) => {
  await openLevelsToEdit(page, bakery);
  await field(page, 1, 'Name').fill('A bit');
  await field(page, 1, 'Characteristics of the task').fill('Routine');
  await field(page, 1, 'Typical profile').fill('Assistant');
  const [none, some, all] = bakery.levels;
  if (!none || !some || !all) throw new Error('The example has three levels');
  const changed = {
    ...some,
    name: 'A bit',
    taskDescription: 'Routine',
    personDescription: 'Assistant',
  };
  expectSameContent(await saveFile(page), { ...bakery, levels: [none, changed, all] });

  // Typing in one field is one step.
  for (let step = 0; step < 3; step += 1) await button(page, 'Undo').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), bakery);
});

test('explains an empty or too long text, and brings back the last valid one', async ({ page }) => {
  await openLevelsToEdit(page, bakery);
  const tooLong = 'This is too long. A name or title can have at most 200 characters.';
  for (const { name, text, reason, old } of [
    {
      name: 'Name',
      text: ' \u200b',
      reason: 'Enter a name. It is required. If you leave the field, the old name comes back.',
      old: 'Some',
    },
    {
      name: 'Name',
      text: 'x'.repeat(limits.nameLength + 1),
      reason: `${tooLong} If you leave the field, the last valid name comes back.`,
      old: 'Some',
    },
    {
      name: 'Typical profile',
      text: 'x'.repeat(limits.textLength + 1),
      reason:
        'This is too long. This text can have at most 5000 characters. If you leave the field, the last valid text comes back.',
      old: 'Helper',
    },
  ]) {
    await field(page, 1, name).fill(text);
    await expect(field(page, 1, name)).toHaveAccessibleDescription(reason);
    await expect(field(page, 1, name)).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page, 1, name)).toHaveValue(text);
    expectSameContent(await saveFile(page), bakery);
    await pressTab(page);
    await expect(field(page, 1, name)).toHaveValue(old);
    await expect(field(page, 1, name)).toHaveAccessibleDescription('');
  }
});

for (const { where, label, rank, names, explanation } of [
  {
    where: 'at the top, which is the default',
    label: 'At the top, above 2 All',
    rank: 3,
    names: ['New', 'All', 'Some', 'None'],
    explanation: '',
  },
  {
    where: 'in the middle',
    label: 'Between 2 All and 1 Some',
    rank: 2,
    names: ['All', 'New', 'Some', 'None'],
    explanation: `1 level gets a higher number. ${effect}`,
  },
  {
    where: 'at the bottom',
    label: 'At the bottom, below 0 None',
    rank: 0,
    names: ['All', 'Some', 'None', 'New'],
    explanation: `The new level becomes the lowest. 3 levels get a higher number. ${effect}`,
  },
]) {
  test(`adds a level ${where}`, async ({ page }) => {
    await openLevelsToEdit(page, bakery);
    await expect(place(page).getByRole('option')).toHaveText([
      'At the top, above 2 All',
      'Between 2 All and 1 Some',
      'Between 1 Some and 0 None',
      'At the bottom, below 0 None',
    ]);
    await expect(place(page).getByRole('option', { selected: true })).toHaveText(
      'At the top, above 2 All',
    );
    await newLevel(page).fill('New');
    await place(page).selectOption({ label });
    // Both described and in a live region, without a window.
    await expect(place(page)).toHaveAccessibleDescription(explanation);
    if (explanation) await expect(announcement(page, explanation)).toBeVisible();
    await expect(dialog(page)).toBeHidden();
    await button(page, 'Add').click();

    await expectLevels(page, ...names);
    await expect(dialog(page)).toBeHidden();
    await expect(newLevel(page)).toBeFocused();
    await expect(newLevel(page)).toHaveValue('');
    await expect(
      announcement(page, `“New” was added with number ${rank}. Number of levels: 4.`),
    ).toBeAttached();
    // The next one goes to the top again.
    await expect(place(page)).toHaveValue('');
    await expect(place(page)).toHaveAccessibleDescription('');

    const { levels, skills, roles } = await readFile(page);
    expect(levels.map(({ name }) => name).reverse()).toEqual(names);
    // Ratings and learning outcomes keep their level.
    expect({ skills, roles }).toEqual({ skills: bakery.skills, roles: bakery.roles });
    await button(page, 'Undo').click();
    await expectLevels(page, 'All', 'Some', 'None');
  });
}

test('tells about gaps in the explanation of a place only when there are ratings', async ({
  page,
}) => {
  await openLevelsToEdit(page, { ...bakery, roles: [] });
  await place(page).selectOption({ label: 'At the bottom, below 0 None' });
  await expect(place(page)).toHaveAccessibleDescription(
    'The new level becomes the lowest. 3 levels get a higher number.',
  );
});

test('keeps line ends in the descriptions of a level, and lets the user add them', async ({
  page,
}) => {
  const levels = bakery.levels.map((item) =>
    item.id === ids.some ? { ...item, taskDescription: 'One\nTwo' } : item,
  );
  await openLevelsToEdit(page, { ...bakery, levels });
  const task = field(page, 1, 'Characteristics of the task');
  const profile = field(page, 1, 'Typical profile');
  // As high as the text, and no higher
  const getHeight = async (rank: number) =>
    (await field(page, rank, 'Characteristics of the task').boundingBox())?.height ?? 0;
  expect(await getHeight(1)).toBeGreaterThan(await getHeight(0));
  expect(await getHeight(0)).toBe((await field(page, 0, 'Name').boundingBox())?.height);

  await task.press('ControlOrMeta+End');
  await page.keyboard.type('!');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Three');
  await expect(task).toHaveValue('One\nTwo!\nThree');
  await profile.fill('Four\nFive');
  // A name stays one line.
  await field(page, 1, 'Name').press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('!');
  const { levels: saved } = await readFile(page);
  expect(saved[1]).toMatchObject({
    name: 'Some!',
    taskDescription: 'One\nTwo!\nThree',
    personDescription: 'Four\nFive',
  });
});

test('goes back to the top when the level that marks the place disappears', async ({ page }) => {
  await openLevelsToEdit(page, createScale(3, []));
  await place(page).selectOption({ label: 'Between 1 Level 1 and 0 Level 0' });
  await button(page, 'Remove: Level 1').click();
  await expect(place(page).getByRole('option', { selected: true })).toHaveText(
    'At the top, above 1 Level 2',
  );
  await expect(place(page)).toHaveAccessibleDescription('');
});

test('explains why a new level needs a valid name', async ({ page }) => {
  await openLevelsToEdit(page, bakery);
  for (const [text, reason] of [
    ['\u200b', 'Enter a name. It is required.'],
    ['x'.repeat(201), 'This is too long. A name or title can have at most 200 characters.'],
  ] as const) {
    await newLevel(page).fill(text);
    await place(page).selectOption({ label: 'At the bottom, below 0 None' });
    await button(page, 'Add').click();
    await expect(newLevel(page)).toBeFocused();
    await expect(newLevel(page)).toHaveAccessibleDescription(reason);
    await expect(newLevel(page)).toHaveValue(text);
    await expect(place(page)).toHaveValue(ids.none);
    await expectLevels(page, 'All', 'Some', 'None');
  }
});

test('moves a level at once when nothing uses the levels', async ({ page }) => {
  await openLevelsToEdit(page, createScale(3, []));
  await button(page, 'Move up: Level 0').focus();
  for (const rank of [1, 2]) {
    await page.keyboard.press('Enter');
    await expect(
      announcement(page, `“Level 0” now has number ${rank}. Number of levels: 3.`),
    ).toBeAttached();
    await expect(button(page, 'Move up: Level 0')).toBeFocused();
  }
  await expect(dialog(page)).toBeHidden();
  await expectLevels(page, 'Level 0', 'Level 2', 'Level 1');

  // At the end of the list, the button stays but does nothing.
  await expect(button(page, 'Move up: Level 0')).toHaveAttribute('aria-disabled', 'true');
  await expect(button(page, 'Move down: Level 1')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  await expectLevels(page, 'Level 0', 'Level 2', 'Level 1');
  await expect(button(page, 'Move up: Level 0')).toBeFocused();
});

test('asks before moving a level that gives others another number', async ({ page }) => {
  await openLevelsToEdit(page, bakery);
  const move = button(page, 'Move down: Some');
  await move.focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page).getByRole('paragraph')).toHaveText([
    '“Some” goes from 1 to 0.',
    '“None” goes from 0 to 1.',
    'These levels are used by 4 ratings and 2 learning outcomes. Those keep their level, but get another number. This can change gaps.',
    '2 learning outcomes end up on the lowest level, and so never appear as missing in the gap analysis.',
    'Undo puts everything back.',
  ]);
  await expect(dialog(page)).toContainText('2 learning outcomes end up on the lowest level');
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(move).toBeFocused();
  expectSameContent(await saveFile(page), bakery);

  await page.keyboard.press('Enter');
  await expect(answer(page, 'Move')).toBeFocused();
  await page.keyboard.press('Enter');
  await expectLevels(page, 'All', 'None', 'Some');
  await expect(move).toBeFocused();
  await expect(announcement(page, '“Some” now has number 0. Number of levels: 3.')).toBeAttached();
  expectSameContent(await saveFile(page), unwrap(moveLevel(bakery, ids.some, 0)));

  await button(page, 'Undo').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  expectSameContent(await saveFile(page), bakery);
});

test('removes a level in use after choosing a replacement', async ({ page }) => {
  await openLevelsToEdit(page, bakery);
  await button(page, 'Remove: Some').click();
  await expect(dialog(page)).toContainText('“Some” is used by 3 ratings and 2 learning outcomes.');
  await expect(replacement(page).getByRole('option')).toHaveText([
    'Choose a level',
    '0 None',
    '2 All',
  ]);
  // Without a choice it explains, and nothing happens.
  await answer(page, 'Remove').click();
  await expect(replacement(page)).toBeFocused();
  await expect(replacement(page)).toHaveAccessibleDescription(
    'First choose a replacement level. Without one, this level cannot be removed.',
  );
  await expectAccessible(page);

  await replacement(page).selectOption({ label: '0 None' });
  await expect(dialog(page)).toContainText('2 learning outcomes end up on the lowest level');
  await replacement(page).selectOption({ label: '2 All' });
  await expect(dialog(page)).toContainText('No other learning outcomes end up on the lowest level');
  await answer(page, 'Remove').click();
  await expect(dialog(page)).toBeHidden();
  await expectLevels(page, 'All', 'None');
  // The next one in the list, which is lower
  await expect(field(page, 0, 'Name')).toBeFocused();
  await expect(announcement(page, '“Some” was removed. Number of levels: 2.')).toBeAttached();

  const { skills, roles } = await readFile(page);
  const levelIds = skills.flatMap(({ outcomes }) => outcomes.map((outcome) => outcome.levelId));
  expect(levelIds).toEqual([ids.all, ids.all, ids.all]);
  expect(roles.map(({ ratings }) => ratings)).toEqual([
    {
      current: { [ids.baking]: ids.all, [ids.selling]: ids.none },
      desired: { [ids.baking]: ids.all, [ids.selling]: ids.all },
    },
    { current: { [ids.selling]: ids.all }, desired: {} },
  ]);

  await button(page, 'Undo').click();
  await expect(button(page, 'Undo')).toHaveAttribute('aria-disabled', 'true');
  await expectLevels(page, 'All', 'Some', 'None');
  expectSameContent(await saveFile(page), bakery);
});

test('tells that the level above becomes the lowest when replacing the lowest', async ({
  page,
}) => {
  const scale = createScale(3, [{ current: 0, desired: null, outcomes: [['Bakes', 1]] }]);
  await openLevelsToEdit(page, scale);
  await button(page, 'Remove: Level 0').click();
  await expect(dialog(page)).toContainText('“Level 0” is used by 1 rating.');
  await expect(dialog(page)).toContainText(
    'Without this level, the level above it becomes the lowest.',
  );
  await replacement(page).selectOption({ label: '2 Level 2' });
  await expect(dialog(page)).toContainText('1 learning outcome ends up on the lowest level');
  await answer(page, 'Remove').click();
  await expectLevels(page, 'Level 2', 'Level 1');
  // There is no next one, so the previous
  await expect(field(page, 0, 'Name')).toBeFocused();
  const { roles } = await readFile(page);
  expect(roles.find(({ id }) => id === roleA)?.ratings.current).toEqual({
    [skillId(0)]: levelId(2),
  });
});

test('asks before removing an unused lowest level below learning outcomes', async ({ page }) => {
  const map = { ...bakery, roles: [] };
  await openLevelsToEdit(page, map);
  await button(page, 'Remove: None').focus();
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toContainText('“None” is not in use');
  await expect(replacement(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(button(page, 'Remove: None')).toBeFocused();
  await page.keyboard.press('Enter');
  await answer(page, 'Remove').click();
  await expectLevels(page, 'All', 'Some');
  await expect(field(page, 0, 'Name')).toBeFocused();
  expectSameContent(await saveFile(page), unwrap(removeLevel(map, ids.none)));
});

test('explains on a scale of 2 that no level can go', async ({ page }) => {
  await openLevelsToEdit(page, createScale(limits.minimumLevels, [{ current: 0, desired: 1 }]));
  const reason = main(page).getByText('A mapping needs at least 2 levels.');
  for (const name of ['Level 1', 'Level 0']) {
    const remove = button(page, `Remove: ${name}`);
    await remove.click();
    await expect(remove).toHaveAccessibleDescription('A mapping needs at least 2 levels.');
    await expect(reason).toHaveCount(1);
    await expect(reason).toBeInViewport({ ratio: 1 });
    await expect(dialog(page)).toBeHidden();
  }
  await expectLevels(page, 'Level 1', 'Level 0');
  await expectAccessible(page);

  await button(page, 'Move up: Level 0').click();
  await answer(page, 'Move').click();
  await expectLevels(page, 'Level 0', 'Level 1');
  await newLevel(page).fill('Top');
  await page.keyboard.press('Enter');
  await expectLevels(page, 'Top', 'Level 0', 'Level 1');
});

test('explains that a scale of 11 is full', async ({ page }) => {
  await openLevelsToEdit(page, createScale(limits.levels - 1, []));
  await newLevel(page).fill('Level 10');
  await page.keyboard.press('Enter');
  const names = Array.from({ length: limits.levels }, (_, index) => `Level ${10 - index}`);
  await expectLevels(page, ...names);

  await newLevel(page).fill('Too much');
  await expect(button(page, 'Add')).toBeEnabled();
  await button(page, 'Add').click();
  const reason = 'A mapping can have at most 11 levels. Remove one first to add another.';
  await expect(newLevel(page)).toHaveAccessibleDescription(reason);
  await expect(page.getByText(reason)).toBeInViewport({ ratio: 1 });
  await expect(newLevel(page)).toHaveValue('Too much');
  await expectLevels(page, ...names);

  // After making room, the text is still there.
  await button(page, 'Remove: Level 10').click();
  await expect(field(page, 9, 'Name')).toBeFocused();
  await button(page, 'Add').click();
  await expect(field(page, 10, 'Name')).toHaveValue('Too much');
});

test('works with only the keyboard', async ({ page }) => {
  await page.goto('./#levels');
  await tabTo(page, button(page, 'New mapping'));
  await page.keyboard.press('Enter');
  await tabTo(page, button(page, 'Edit: Levels'));
  await page.keyboard.press('Enter');
  await tabTo(page, newLevel(page));
  await page.keyboard.type('Legend');
  await pressTab(page);
  await expect(place(page)).toBeFocused();
  // The list to choose from jumps to what someone types.
  await page.keyboard.type('Between 5');
  await expect(place(page).getByRole('option', { selected: true })).toHaveText(
    'Between 5 Expert and 4 Experienced',
  );
  await pressTab(page);
  await expect(button(page, 'Add')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(field(page, 5, 'Name')).toHaveValue('Legend');
  await expect(newLevel(page)).toBeFocused();

  await tabTo(page, field(page, 5, 'Typical profile'));
  await page.keyboard.type('Known by all');
  await tabTo(page, button(page, 'Move up: Legend'));
  await page.keyboard.press('Space');
  await expect(field(page, 6, 'Typical profile')).toHaveValue('Known by all');
  await expect(button(page, 'Move up: Legend')).toBeFocused();
  await tabTo(page, button(page, 'Remove: Legend'));
  await page.keyboard.press('Enter');
  await expect(field(page, 5, 'Name')).toHaveValue('Expert');
  await expect(field(page, 5, 'Name')).toBeFocused();
});

test('replaces a level in use on a scale of 11 with only the keyboard', async ({ page }) => {
  const scale = createScale(limits.levels, [
    { current: 5, desired: 10, outcomes: [['Bakes', 5]] },
    { current: 0, desired: 5, outcomes: [['Sells', 10]] },
    { current: 6, desired: null, outcomes: [['Cleans', null]] },
  ]);
  await openLevelsToEdit(page, scale);
  await tabTo(page, button(page, 'Remove: Level 5'));
  await page.keyboard.press('Enter');
  await expect(dialog(page)).toContainText(
    '“Level 5” is used by 2 ratings and 1 learning outcome.',
  );
  await expect(replacement(page)).toBeFocused();
  // The number of the level is enough, also when it has two digits.
  await page.keyboard.type('10');
  await expect(replacement(page).getByRole('option', { selected: true })).toHaveText('10 Level 10');
  await pressTab(page);
  await expect(answer(page, 'Remove')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(main(page).getByRole('listitem')).toHaveCount(limits.levels - 1);
  await expect(field(page, 4, 'Name')).toBeFocused();
  expectSameContent(await saveFile(page), unwrap(removeLevel(scale, levelId(5), levelId(10))));

  await page.keyboard.press('ControlOrMeta+z');
  await expect(main(page).getByRole('listitem')).toHaveCount(limits.levels);
  expectSameContent(await saveFile(page), scale);
});

test('keeps the focus in the list when undo and redo change it', async ({ page }) => {
  await openLevelsToEdit(page, createScale(3, []));
  const undo = () => page.keyboard.press('ControlOrMeta+z');
  const redo = () => page.keyboard.press('ControlOrMeta+Shift+z');

  // The level with the focus disappears: the next one, or else the previous one.
  for (const { label, rank, next } of [
    { label: 'Between 2 Level 2 and 1 Level 1', rank: 2, next: 'Level 1' },
    { label: 'At the bottom, below 0 Level 0', rank: 0, next: 'Level 0' },
  ]) {
    await newLevel(page).fill('New');
    await place(page).selectOption({ label });
    await button(page, 'Add').click();
    await field(page, rank, 'Typical profile').focus();
    await undo();
    await expectLevels(page, 'Level 2', 'Level 1', 'Level 0');
    await expect(page.locator(':focus')).toHaveValue(next);
  }

  // The level with the focus only moves.
  await button(page, 'Move up: Level 0').click();
  await field(page, 1, 'Typical profile').focus();
  await undo();
  await expectLevels(page, 'Level 2', 'Level 1', 'Level 0');
  await expect(field(page, 0, 'Typical profile')).toBeFocused();
  await redo();
  await expectLevels(page, 'Level 2', 'Level 0', 'Level 1');
  await expect(field(page, 1, 'Typical profile')).toBeFocused();
  await undo();

  // Redo removes the level with the focus.
  await button(page, 'Remove: Level 1').click();
  await undo();
  await field(page, 1, 'Name').focus();
  await redo();
  await expectLevels(page, 'Level 2', 'Level 0');
  await expect(field(page, 0, 'Name')).toBeFocused();
});

test('explains that moving and removing have to wait for another action', async ({ page }) => {
  await pickerRoute.prepare(page);
  await page.goto('./#levels');
  await pickerRoute.open(page, JSON.stringify(bakery), () => button(page, 'Open a file').click());
  await editLevels(page);
  await expectLevels(page, 'All', 'Some', 'None');
  // Saving waits for permission, until the user closes that question of the browser.
  await page.evaluate(() => {
    Object.assign(FileSystemFileHandle.prototype, {
      requestPermission: () =>
        new Promise((resolve) => addEventListener('answer', () => resolve('prompt'))),
    });
  });
  await button(page, 'Save').click();
  const reason = level(page, 1).getByText('Nothing was changed, because another action is still');
  for (const name of ['Move up: Some', 'Remove: Some']) {
    await button(page, name).click();
    await expect(reason).toBeVisible();
    await expect(dialog(page)).toBeHidden();
  }
  await page.evaluate(() => dispatchEvent(new Event('answer')));
  await expect(reason).toBeHidden();
  await button(page, 'Remove: Some').click();
  await expect(dialog(page)).toBeVisible();
});

test('shows HTML in the texts of a level as text everywhere', async ({ page }) => {
  let alerts = 0;
  page.on('dialog', (alert) => {
    alerts += 1;
    void alert.dismiss();
  });
  const expectNoElement = async () => {
    await expect(page.locator('img, [onerror]')).toHaveCount(0);
    expect(alerts).toBe(0);
  };
  const levels = bakery.levels.map((item) =>
    item.id === ids.some
      ? { ...item, name: markup, taskDescription: markup, personDescription: markup }
      : item,
  );
  await openLevelsToEdit(page, { ...bakery, levels });
  for (const name of ['Name', 'Characteristics of the task', 'Typical profile']) {
    await expect(field(page, 1, name)).toHaveValue(markup);
  }
  await expect(place(page).getByRole('option').nth(1)).toHaveText(`Between 2 All and 1 ${markup}`);
  await expectNoElement();

  await button(page, `Move up: ${markup}`).click();
  await expect(dialog(page)).toContainText(`“${markup}” goes from 1 to 2.`);
  await expectNoElement();
  await answer(page, 'Move').click();
  await expect(
    announcement(page, `“${markup}” now has number 2. Number of levels: 3.`),
  ).toBeAttached();

  await button(page, 'Remove: None').click();
  await expect(replacement(page).getByRole('option').last()).toHaveText(`2 ${markup}`);
  await expectNoElement();
  await page.keyboard.press('Escape');
  await button(page, `Remove: ${markup}`).click();
  await expect(dialog(page)).toContainText(`“${markup}” is used by`);
  await replacement(page).selectOption({ label: '1 All' });
  await answer(page, 'Remove').click();
  await expect(announcement(page, `“${markup}” was removed. Number of levels: 2.`)).toBeAttached();

  await newLevel(page).fill(markup);
  await button(page, 'Add').click();
  await expect(
    announcement(page, `“${markup}” was added with number 2. Number of levels: 3.`),
  ).toBeAttached();
  await expectNoElement();
});

for (const { locale, words } of [
  {
    locale: 'nl-NL',
    words: { name: 'Naam', newLevel: 'Nieuw niveau', add: 'Toevoegen', remove: 'Verwijderen' },
  },
  {
    locale: 'en-GB',
    words: { name: 'Name', newLevel: 'New level', add: 'Add', remove: 'Remove' },
  },
]) {
  for (const width of [1440, 1024, 390, 360]) {
    test.describe(`the levels in ${locale}, ${width} px wide`, () => {
      test.use({ locale, viewport: { width, height: 800 } });

      test('are accessible and fit', async ({ page }) => {
        const longName = 'Onderhoudswerkzaamhedencoördinatie'.repeat(5);
        const levels = bakery.levels.map((item) =>
          item.id === ids.some ? { ...item, name: longName, taskDescription: longName } : item,
        );
        await openLevels(page, { ...bakery, levels });
        const expectGood = async () => {
          await expectAccessible(page);
          expect(await measureOverflow(page)).toBe(0);
        };
        await expectGood();
        await editLevels(page);
        await expectGood();

        // With the explanation of a place, and two refusals after each other
        const places = page.getByRole('combobox');
        await places.selectOption({ index: 3 });
        await expect(places).toHaveAccessibleDescription(/3 (niveaus|levels)/);
        await button(page, words.add).click();
        await expect(page.getByRole('textbox', { name: words.newLevel })).toHaveAttribute(
          'aria-invalid',
          'true',
        );
        await expectGood();
        const name = page.getByRole('textbox', { name: words.name, exact: true }).first();
        await name.fill('');
        await expect(name).toHaveAttribute('aria-invalid', 'true');
        await expectGood();

        await button(page, `${words.remove}: ${longName}`).click();
        await expect(dialog(page)).toContainText(longName);
        await answer(page, words.remove).click();
        await expect(dialog(page).getByRole('combobox')).toBeFocused();
        await expectGood();
      });
    });
  }
}
