import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { testId } from '../../src/core/fixtures/bakery';
import { limits } from '../../src/core/limits';
import { serialiseSkillsMap } from '../../src/core/skills-map-file';
import { createLargeMap } from '../../src/state/fixtures/large-map';
import {
  clickWithFocus,
  downloadRoute,
  expectAccessible,
  fileRoutes,
  getBrowserName,
  pickerRoute,
  readAutosave,
  replaceAutosave,
  startMapping,
  tabTo,
} from './helpers';

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const example = readFileSync('src/core/fixtures/skills-map-1.0.json', 'utf8');

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('textbox', { name: 'Title of the mapping' });
const description = (page: Page) =>
  page.getByRole('textbox', { name: 'Description of the mapping' });
const heading = (page: Page) => page.getByRole('heading', { level: 1 });
const actions = (page: Page) => page.getByRole('group', { name: 'Actions' });
const notices = (page: Page) => page.getByRole('status', { name: 'Notices' });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name });
const unsavedWork = (page: Page) => dialog(page, 'Save your mapping first?');

async function chooseInMenu(page: Page, name: string): Promise<void> {
  await button(page, 'Menu').click();
  await button(page, name).click();
}

async function expectStatus(page: Page, status: string): Promise<void> {
  await expect(actions(page).getByRole('status')).toHaveText(status);
}

/** Makes the browser refuse to open its storage, from the start of the page. */
async function blockStorage(page: Page): Promise<void> {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
}

for (const route of fileRoutes) {
  test.describe(route.name, () => {
    test.beforeEach(({ page }) => route.prepare(page));

    test('saves a title, starts a new mapping and opens the file again', async ({ page }) => {
      await startMapping(page);
      await expectStatus(page, 'No changes yet');
      await title(page).fill('Bakery: summer');
      await description(page).fill('Everyone in the shop\nand in the kitchen');
      await expectStatus(page, 'Not saved in a file');

      const file = await route.save(page, () => button(page, 'Save').click());
      expect(file.name).toBe('Bakery summer.skillsmap.json');
      await expectStatus(page, 'Saved in a file');

      await chooseInMenu(page, 'New');
      await expect(title(page)).toHaveValue('');
      await expect(heading(page)).toHaveText('Untitled mapping');
      await expectStatus(page, 'No changes yet');

      await route.open(page, file.text, () => chooseInMenu(page, 'Open'));
      await expect(title(page)).toHaveValue('Bakery: summer');
      await expect(heading(page)).toHaveText('Bakery: summer');
      await expect(description(page)).toHaveValue('Everyone in the shop\nand in the kitchen');
      await expectStatus(page, 'Saved in a file');
    });

    test('opens a file from the start window and saves it again', async ({ page }) => {
      await page.goto('./');
      await route.open(page, example, () => button(page, 'Open a file').click());
      await expect(title(page)).toHaveValue('Bakery de Korenbloem 🥐');
      await expect(page.getByRole('main')).toBeFocused();

      await title(page).fill('Bakery');
      const file = await route.save(page, () => button(page, 'Save').click());
      // With the first route in the opened file, otherwise in a new one
      expect(file.name).toBe(
        route.canWriteAgain ? 'chosen.skillsmap.json' : 'Bakery.skillsmap.json',
      );
      expect(JSON.parse(file.text)).toMatchObject({
        title: 'Bakery',
        skills: [{}, { name: 'Serving customers' }, {}],
      });
      await expectStatus(page, 'Saved in a file');
    });

    test('saves first when the user wants that, and then goes on', async ({ page }) => {
      await startMapping(page);
      await title(page).fill('Bakery');
      await chooseInMenu(page, 'New');
      const save = unsavedWork(page).getByRole('button', { name: 'Save', exact: true });
      const file = await route.save(page, () => save.click());
      expect(JSON.parse(file.text)).toMatchObject({ title: 'Bakery' });
      await expect(title(page)).toHaveValue('');
    });

    test('continues with a copy that is not in a file', async ({ page }) => {
      await startMapping(page);
      await chooseInMenu(page, 'Make a copy');
      await expect(title(page)).toHaveValue('Copy of Untitled mapping');
      await expectStatus(page, 'Not saved in a file');

      await title(page).fill('Bakery');
      await route.save(page, () => button(page, 'Save').click());
      await expectStatus(page, 'Saved in a file');
      await chooseInMenu(page, 'Make a copy');
      await expect(title(page)).toHaveValue('Copy of Bakery');
      const file = await route.save(page, () => button(page, 'Save').click());
      expect(file.name).toBe('Copy of Bakery.skillsmap.json');
    });
  });
}

test('writes to the same file without asking again', async ({ page }) => {
  await pickerRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('First');
  await pickerRoute.save(page, () => button(page, 'Save').click());
  await title(page).fill('Second');
  await expectStatus(page, 'Not saved in a file');
  const file = await pickerRoute.save(page, () => button(page, 'Save').click());
  expect(file.name).toBe('First.skillsmap.json');
  expect(JSON.parse(file.text)).toMatchObject({ title: 'Second' });
  await expectStatus(page, 'Saved in a file');
  expect(await page.evaluate(() => window.fakePickers.saveCount)).toBe(1);
});

test('keeps the work when the page reloads right after typing', async ({ page }) => {
  await startMapping(page);
  await title(page).pressSequentially('Bakery');
  await page.reload();
  await expect(title(page)).toHaveValue('Bakery');
  await expectStatus(page, 'Not saved in a file');

  await description(page).pressSequentially('Shop');
  await page.reload();
  await expect(description(page)).toHaveValue('Shop');
  await expect(title(page)).toHaveValue('Bakery');
});

test('remembers after a reload that the work is in a file', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  await downloadRoute.save(page, () => button(page, 'Save').click());
  await expectStatus(page, 'Saved in a file');
  await page.reload();
  await expect(title(page)).toHaveValue('Bakery');
  await expectStatus(page, 'Saved in a file');
});

test('lets the browser warn before closing, only when there is unsaved work', async ({ page }) => {
  await downloadRoute.prepare(page);
  await startMapping(page);
  await title(page).fill('Bakery');
  const warned = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const warning = await warned;
  expect(warning.type()).toBe('beforeunload');
  await warning.dismiss();
  await expect(title(page)).toHaveValue('Bakery');

  await downloadRoute.save(page, () => button(page, 'Save').click());
  await expectStatus(page, 'Saved in a file');
  const closed = page.waitForEvent('close');
  await page.close({ runBeforeUnload: true });
  await closed;
});

/** The example with one thing changed. */
function changeExample(find: string, replacement: string): string {
  if (!example.includes(find)) throw new Error(`The example does not have ${find}`);
  return example.replace(find, replacement);
}

/** The example with other values. */
function withFields(fields: object): string {
  return JSON.stringify({ ...JSON.parse(example), ...fields });
}

const firstSkillId = '35bf992d-c9e9-4616-a12e-7696a6cecc1b';
const lastLevelId = '78e51061-7311-48a3-82ce-6f447ed4d57b';

const earlier = { nl: 'Kies een eerdere versie', en: 'Choose an earlier version' };
const notOurs = { nl: 'Dit is geen bestand van', en: 'This is not a file of' };

const brokenFiles: {
  kind: string;
  content: string | Buffer;
  nl: string[];
  en: string[];
}[] = [
  {
    kind: 'too large',
    content: 'x'.repeat(limits.fileBytes + 1),
    nl: ['groter dan 5 MB'],
    en: ['larger than 5 MB'],
  },
  {
    kind: 'not UTF-8',
    content: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0xff, 0xfe]),
    nl: [notOurs.nl],
    en: [notOurs.en],
  },
  {
    kind: 'incomplete',
    content: example.slice(0, 900),
    nl: ['beschadigd of niet compleet'],
    en: ['damaged or incomplete'],
  },
  { kind: 'another format', content: '{"a": 1}', nl: [notOurs.nl], en: [notOurs.en] },
  {
    kind: 'no version',
    content: withFields({ formatVersion: 'one' }),
    nl: ['niet goed met welke versie'],
    en: ['not say correctly with which version'],
  },
  {
    kind: 'a newer version',
    content: changeExample('"major": 1', '"major": 2'),
    nl: ['nieuwere versie'],
    en: ['newer version'],
  },
  {
    kind: 'a version that is too old',
    content: changeExample('"major": 1', '"major": 0'),
    nl: ['oude versie'],
    en: ['old version'],
  },
  {
    kind: 'a missing value',
    content: changeExample('"name": "Helps out",', ''),
    nl: ['ontbreekt iets', 'Waar: niveau 1, de naam.'],
    en: ['Something is missing', 'Where: level 1, the name.'],
  },
  {
    kind: 'a wrong id',
    content: changeExample('b2221a58-008a-45a6-8464-7159c324c985', '__proto__'),
    nl: ['interne code', 'Waar: de interne code.'],
    en: ['internal code', 'Where: the internal code.'],
  },
  {
    kind: 'an empty name',
    content: changeExample('"Serving customers"', '" "'),
    nl: ['naam in het bestand is leeg', 'Waar: skill 2, de naam.'],
    en: ['name in the file is empty', 'Where: skill 2, the name.'],
  },
  {
    kind: 'a text that is too long',
    content: changeExample('"Haalt"', `"${'x'.repeat(limits.textLength + 1)}"`),
    nl: ['langer dan de app', 'Waar: skill 1, leeruitkomst 1, regel 1, het werkwoord.'],
    en: ['longer than the app', 'Where: skill 1, learning outcome 1, row 1, the verb.'],
  },
  {
    kind: 'too few levels',
    content: withFields({ levels: [] }),
    nl: ['minder dan 2 niveaus', 'Waar: de lijst met niveaus.'],
    en: ['fewer than 2 levels', 'Where: the list of levels.'],
  },
  {
    kind: 'too many roles',
    content: withFields({ roles: Array.from({ length: limits.roles + 1 }, () => ({})) }),
    nl: ['lijst in het bestand is langer', 'Waar: de lijst met rollen.'],
    en: ['list in the file is longer', 'Where: the list of roles.'],
  },
  {
    kind: 'an id that occurs twice',
    content: example.replaceAll('1a2b8f1f-f1fd-42a2-9755-d4c13a902931', firstSkillId),
    nl: ['dezelfde interne code', 'Waar: skill 1, leeruitkomst 1, regel 1, de interne code.'],
    en: ['same internal code', 'Where: skill 1, learning outcome 1, row 1, the internal code.'],
  },
  {
    kind: 'an unknown level',
    content: changeExample(`"levelId": "${lastLevelId}"`, `"levelId": "${testId(1)}"`),
    nl: ['niveau dat er niet in staat', 'Waar: skill 1, leeruitkomst 1, het niveau.'],
    en: ['level that is not in it', 'Where: skill 1, learning outcome 1, the level.'],
  },
  {
    kind: 'an unknown skill',
    content: changeExample(`"${firstSkillId}": "`, `"${testId(1)}": "`),
    nl: ['skill die er niet in staat', 'Waar: rol 1, het huidige niveau van een skill.'],
    en: ['skill that is not in it', 'Where: role 1, the current level of a skill.'],
  },
];

const wordsForOpening = {
  nl: {
    locale: 'nl-NL',
    title: 'Titel van de mapping',
    open: 'Openen',
    discard: 'Niet opslaan',
    heading: 'Het bestand is niet geopend',
    work: 'Je mapping staat nog in de app en is niet veranderd.',
    unsaved: 'Niet opgeslagen in bestand',
  },
  en: {
    locale: 'en-GB',
    title: 'Title of the mapping',
    open: 'Open',
    discard: 'Do not save',
    heading: 'The file was not opened',
    work: 'Your mapping is still in the app and has not changed.',
    unsaved: 'Not saved in a file',
  },
};

for (const language of ['nl', 'en'] as const) {
  const words = wordsForOpening[language];
  test.describe(`a broken file, in ${language}`, () => {
    test.use({ locale: words.locale });

    for (const file of brokenFiles) {
      test(`${file.kind}: explains it and keeps the work`, async ({ page }) => {
        await downloadRoute.prepare(page);
        await startMapping(page);
        await page.getByRole('textbox', { name: words.title }).fill('Bakery');
        await downloadRoute.open(page, file.content, async () => {
          await chooseInMenu(page, words.open);
          await button(page, words.discard).click();
        });

        const message = dialog(page, words.heading);
        for (const text of [...file[language], words.work])
          await expect(message).toContainText(text);
        // Never the technical form of a place or a code
        await expect(message).not.toContainText(/undefined|\[|_|[a-z]-id|[a-z][A-Z][a-z]+\d/);
        await expectAccessible(page);

        await page.keyboard.press('Escape');
        await expect(message).toBeHidden();
        await expect(page.getByRole('textbox', { name: words.title })).toHaveValue('Bakery');
        await expect(page.getByText(words.unsaved)).toBeAttached();
        // The text stays available after another visit too.
        await page.reload();
        await expect(page.getByRole('textbox', { name: words.title })).toHaveValue('Bakery');
      });
    }
  });
}

test('sends the user to an earlier version of a damaged file', async ({ page }) => {
  await downloadRoute.prepare(page);
  await page.goto('./');
  await downloadRoute.open(page, withFields({ skills: null }), () =>
    clickWithFocus(button(page, 'Open a file')),
  );
  const message = dialog(page, 'The file was not opened');
  await expect(message).toContainText(earlier.en);
  // Without a mapping there is no work to talk about.
  await expect(message).not.toContainText('Your mapping');
  await button(page, 'Close').click();
  await expect(button(page, 'Open a file')).toBeFocused();
});

for (const [behaviour, text] of [
  ['refuse', 'did not allow'],
  ['break', 'could not be read'],
] as const) {
  test(`explains that the file ${text}`, async ({ page }) => {
    await pickerRoute.prepare(page);
    await page.goto('./');
    await page.evaluate((open) => Object.assign(window.fakePickers, { open }), behaviour);
    await button(page, 'Open a file').click();
    // The browser can also refuse because it wants another click, so the app asks for that once.
    if (behaviour === 'refuse') await button(page, 'Choose a file').click();
    await expect(dialog(page, 'The file was not opened')).toContainText(text);
  });
}

test('never overwrites the work of the first tab from a second one', async ({ page, context }) => {
  await startMapping(page);
  await title(page).fill('First tab');
  await expect
    .poll(() => readAutosave(page))
    .toMatchObject({
      text: expect.stringContaining('First tab'),
    });

  const second = await context.newPage();
  await second.goto('./');
  await expect(notices(second)).toContainText('already open in another tab');
  await expect(notices(second)).toContainText('Is the other tab closed?');
  await expect(second.getByRole('main')).toContainText('does not keep your work automatically');
  await expect(second.getByRole('main')).not.toContainText('keeps your work here automatically');
  await expectAccessible(second);
  await button(second, 'New mapping').click();
  await title(second).fill('Second tab');
  await expectStatus(second, 'Not saved in a file');
  await expect(notices(second)).toContainText('already open in another tab');
  // Closing the page is the last moment at which it could save.
  await second.reload();
  await expect(button(second, 'New mapping')).toBeVisible();
  await expect(notices(page)).toBeEmpty();

  await title(page).fill('First tab again');
  await page.reload();
  await expect(title(page)).toHaveValue('First tab again');
});

test('works without the storage of the browser, and says so', async ({ page }) => {
  await downloadRoute.prepare(page);
  await blockStorage(page);
  await startMapping(page);
  await expect(notices(page)).toContainText('did not give access to its storage');
  await expectAccessible(page);
  await title(page).fill('Bakery');
  const file = await downloadRoute.save(page, () => button(page, 'Save').click());
  await chooseInMenu(page, 'New');
  await downloadRoute.open(page, file.text, () => chooseInMenu(page, 'Open'));
  await expect(title(page)).toHaveValue('Bakery');
  await expect(notices(page)).toContainText('Your work is not kept automatically');
});

test('works without Web Locks, and says so', async ({ page }) => {
  await page.addInitScript(() => {
    LockManager.prototype.request = () => Promise.reject(new DOMException('', 'SecurityError'));
  });
  await startMapping(page);
  await expect(notices(page)).toContainText('cannot tell whether the app is open in another tab');
  await title(page).fill('Bakery');
  await expect(title(page)).toHaveValue('Bakery');
});

for (const [error, text] of [
  ['QuotaExceededError', 'storage of your browser is full'],
  ['UnknownError', 'could not keep your latest changes'],
] as const) {
  test(`warns while the storage fails with ${error}`, async ({ page }) => {
    await startMapping(page);
    await title(page).fill('Before');
    await expect
      .poll(() => readAutosave(page))
      .toMatchObject({
        text: expect.stringContaining('Before'),
      });
    await expect(notices(page)).toBeEmpty();

    await page.evaluate((name) => {
      const { put } = IDBObjectStore.prototype;
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('', name);
      };
      addEventListener('repair', () => (IDBObjectStore.prototype.put = put));
    }, error);
    await title(page).fill('During');
    await expect(notices(page)).toContainText(text);
    await expect(title(page)).toHaveValue('During');
    await expectAccessible(page);

    await page.evaluate(() => dispatchEvent(new Event('repair')));
    await title(page).fill('After');
    await expect(notices(page)).toBeEmpty();
    await page.reload();
    await expect(title(page)).toHaveValue('After');
  });
}

test.describe('when the browser kept something unreadable', () => {
  const broken = '{"title": "Bakery", "skills": [';
  const question = (page: Page) => dialog(page, 'The mapping that the browser kept is not open');

  test('lets the user save the text, and only then start over', async ({ page }) => {
    await downloadRoute.prepare(page);
    await page.goto('./');
    await replaceAutosave(page, { text: broken, status: 'unsaved' });
    await page.reload();

    await expect(question(page)).toBeVisible();
    await expectAccessible(page);
    // Chromium closes a window at the second Escape, also when the page prevented the first.
    for (let count = 0; count < 3; count += 1) await page.keyboard.press('Escape');
    await expect(question(page)).toBeVisible();
    await expect(button(page, 'Start over')).toHaveCount(0);

    // The browser itself closed the window, for example with the back button of a phone.
    await question(page).evaluate((element: HTMLDialogElement) => element.close());
    await expect(question(page)).toBeVisible();

    // The second click of a double click must not answer the question that follows.
    const file = await downloadRoute.save(page, () => button(page, 'Save the content').dblclick());
    expect(file).toEqual({ name: 'Unopened mapping.skillsmap.json', text: broken });
    await expect(question(page)).toContainText('It is not certain that this works');
    await expect(question(page)).toContainText('The content was saved as a file');
    await expectAccessible(page);
    expect(await readAutosave(page)).toEqual({ text: broken, status: 'unsaved' });

    // The window gives its first button the focus. In Safari, the second click takes that away.
    const first = question(page).getByRole('button').first();
    if (getBrowserName(page) !== 'webkit') await expect(first).toBeFocused();
    await tabTo(page, first);
    await page.keyboard.press('Enter');
    await expect(question(page)).toBeHidden();
    await button(page, 'New mapping').click();
    await title(page).fill('Fresh start');
    await page.reload();
    await expect(title(page)).toHaveValue('Fresh start');
  });

  test('keeps the text when saving it fails', async ({ page }) => {
    await pickerRoute.prepare(page);
    await page.goto('./');
    await replaceAutosave(page, { text: broken, status: 'unsaved' });
    await page.reload();
    await page.evaluate(() => Object.assign(window.fakePickers, { write: 'break' }));
    await button(page, 'Save the content').click();
    await expect(question(page)).toContainText('Saving did not work');
    await expectAccessible(page);
    await button(page, 'Continue without automatic saving').click();

    await expect(notices(page)).toContainText('Your work is not kept automatically');
    await button(page, 'New mapping').click();
    await title(page).fill('Something else');
    await page.reload();
    await expect(question(page)).toBeVisible();
    expect(await readAutosave(page)).toEqual({ text: broken, status: 'unsaved' });
  });

  test('starts over when there is no text at all', async ({ page }) => {
    await page.goto('./');
    await replaceAutosave(page, 42);
    await page.reload();
    await expect(question(page)).toContainText('there is no text in it to save');
    await expect(question(page).getByRole('button')).toHaveText(['Start over']);
    await button(page, 'Start over').click();
    await expect(button(page, 'New mapping')).toBeVisible();
  });
});

test('warns near 5 MB, and refuses a change that goes over it', async ({ page }) => {
  await downloadRoute.prepare(page);
  await page.goto('./');
  const large = serialiseSkillsMap(createLargeMap(limits.fileBytes - 500));
  await downloadRoute.open(page, large, () => button(page, 'Open a file').click());
  await expect(notices(page)).toContainText('almost 5 MB');
  await expectAccessible(page);

  await description(page).fill('x'.repeat(1000));
  const reason = page.getByRole('alert').getByText('larger than 5 MB');
  await expect(reason).toBeVisible();
  await expect(description(page)).toHaveValue('Everyone in the shop');
  await expectStatus(page, 'Saved in a file');
  await expectAccessible(page);

  // Making it smaller always works, and so does what fits.
  await description(page).fill('Shop');
  await expect(description(page)).toHaveValue('Shop');
  await expect(reason).toBeHidden();
  const file = await downloadRoute.save(page, () => button(page, 'Save').click());
  expect(Buffer.byteLength(file.text)).toBeLessThanOrEqual(limits.fileBytes);

  await chooseInMenu(page, 'New');
  await expect(notices(page)).toBeEmpty();
});

test('explains that a copy would be too large', async ({ page }) => {
  await downloadRoute.prepare(page);
  await page.goto('./');
  const largest = serialiseSkillsMap(createLargeMap(limits.fileBytes));
  await downloadRoute.open(page, largest, () => button(page, 'Open a file').click());
  await expect(title(page)).toHaveValue('Bakery');
  await clickWithFocus(button(page, 'Menu'));
  await clickWithFocus(button(page, 'Make a copy'));
  await expect(dialog(page, 'The copy was not made')).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await expect(title(page)).toHaveValue('Bakery');
  await expect(button(page, 'Menu')).toBeFocused();
});
