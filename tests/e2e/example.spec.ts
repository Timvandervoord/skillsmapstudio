import { expect, type Page, test as base } from '@playwright/test';
import {
  downloadRoute,
  expectAccessible,
  measureOverflow,
  readAutosave,
  reloadPage,
  saveFile,
  skillNames,
  startMapping,
  pressEnd,
  tabTo,
} from './helpers';
import { readChart } from './read-chart';

/** Every test here also fails on an error, a refused style or script, or a request to another address. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = [];
      page.on('pageerror', ({ message }) => problems.push(message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      page.on('request', (request) => {
        const isLocal = /^(blob|data):/.test(request.url());
        if (!isLocal && !request.url().startsWith(baseURL ?? '')) problems.push(request.url());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

test.use({ contextOptions: { reducedMotion: 'reduce' } });

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const status = (page: Page, group: string) =>
  page.getByRole('group', { name: group }).getByRole('status');

const variants = [
  {
    locale: 'nl-NL',
    start: 'Voorbeeld bekijken',
    menu: 'Voorbeeld',
    newMapping: 'Nieuw',
    openFile: 'Openen',
    actions: 'Acties',
    statuses: {
      new: 'Nog geen wijzigingen',
      saved: 'Opgeslagen in bestand',
      unsaved: 'Niet opgeslagen in bestand',
    },
    titleLabel: 'Titel van de mapping',
    descriptionLabel: 'Omschrijving van de mapping',
    title: 'Voorbeeld: rollen in leven lang ontwikkelen',
    madeUp: 'verzonnen',
    skills: ['Werken in LLO-ecosysteem', 'Digitale ondersteuning LLO'],
    roles: [
      'Projectleider LLO',
      'Vakspecialist / Ontwikkelaar LLO',
      'Relatiemanager / Accountmanager LLO',
      'Scholingsmakelaar / Regisseur',
      'Docent / Trainer',
      'Programma coördinator / Strategisch adviseur LLO',
      'Doelgroep',
    ],
    sections: ['Skills', 'Mapping', 'Skillsprofiel', 'Gapanalyse', 'Niveaus'],
    question: 'Wil je je mapping eerst opslaan?',
    cancel: 'Annuleren',
    discard: 'Niet opslaan',
    from: 'Van',
    to: 'Naar',
    role: 'Rol',
    rating: 'Inschatting',
    current: 'Huidig',
    desired: 'Gewenst',
    table: 'Gap per skill',
    unratedStatus: 'Niet ingeschat',
    totals: ['Totale gap: 11 niveaus', 'Totale gap: 8 niveaus'],
    allRated: 'Alle skills zijn ingeschat.',
    oneUnrated: '1 skill is nog niet ingeschat en telt niet mee.',
  },
  {
    locale: 'en-GB',
    start: 'View the example',
    menu: 'Example',
    newMapping: 'New',
    openFile: 'Open',
    actions: 'Actions',
    statuses: {
      new: 'No changes yet',
      saved: 'Saved in a file',
      unsaved: 'Not saved in a file',
    },
    titleLabel: 'Title of the mapping',
    descriptionLabel: 'Description of the mapping',
    title: 'Example: roles in lifelong learning',
    madeUp: 'made up',
    skills: ['Working in the lifelong learning ecosystem', 'Digital support for lifelong learning'],
    roles: [
      'Lifelong learning project manager',
      'Subject specialist / Lifelong learning developer',
      'Relationship manager / Lifelong learning account manager',
      'Training broker / Orchestrator',
      'Teacher / Trainer',
      'Programme coordinator / Strategic adviser on lifelong learning',
      'Target group',
    ],
    sections: ['Skills', 'Mapping', 'Skills profile', 'Gap analysis', 'Levels'],
    question: 'Save your mapping first?',
    cancel: 'Cancel',
    discard: 'Do not save',
    from: 'From',
    to: 'To',
    role: 'Role',
    rating: 'Rating',
    current: 'Current',
    desired: 'Desired',
    table: 'Gap for each skill',
    unratedStatus: 'Not rated',
    totals: ['Total gap: 11 levels', 'Total gap: 8 levels'],
    allRated: 'All skills are rated.',
    oneUnrated: '1 skill is not rated yet and does not count.',
  },
] as const;
type Texts = (typeof variants)[number];

async function goTo(page: Page, section: string): Promise<void> {
  await page.getByRole('navigation').getByRole('link', { name: section, exact: true }).click();
  await expect(page.getByRole('heading', { level: 2, name: section, exact: true })).toBeVisible();
}

async function openFromStart(page: Page, texts: Texts): Promise<void> {
  await page.goto('./');
  await button(page, texts.start).click();
  await expect(titleField(page, texts)).toHaveValue(texts.title);
}

async function chooseInMenu(page: Page, name: string): Promise<void> {
  await button(page, 'Menu').click();
  await button(page, name).click();
}

const titleField = (page: Page, texts: Texts) =>
  page.getByRole('textbox', { name: texts.titleLabel });

/** Waits until the browser keeps the mapping with this status, so that a new visit starts with it. */
const expectKept = (page: Page, kept: string, title: string) =>
  expect
    .poll(() => readAutosave(page))
    .toMatchObject({ status: kept, text: expect.stringContaining(title) });

async function expectExample(page: Page, texts: Texts): Promise<void> {
  await expect(titleField(page, texts)).toHaveValue(texts.title);
  await expect(page.getByRole('textbox', { name: texts.descriptionLabel })).toHaveValue(
    new RegExp(texts.madeUp),
  );
  await expect(status(page, texts.actions)).toHaveText(texts.statuses.new);
  await expect(skillNames(page)).toHaveCount(13);
  await expect(skillNames(page).first()).toHaveText(texts.skills[0]);
  await expect(skillNames(page).last()).toHaveText(texts.skills[1]);

  await goTo(page, texts.sections[1]);
  // The first heading is the one above the skills.
  const headers = page.getByRole('table').getByRole('row').first().getByRole('columnheader');
  await expect(headers).toHaveCount(8);
  for (const [index, role] of texts.roles.entries()) {
    await expect(headers.nth(index + 1)).toHaveText(role);
  }
}

for (const texts of variants) {
  test.describe(`the example in ${texts.locale}`, () => {
    test.use({ locale: texts.locale });

    test('opens from the start window', async ({ page }) => {
      await openFromStart(page, texts);
      await expect(page.getByRole('main')).toBeFocused();
      await expectExample(page, texts);
    });

    test('opens from the menu, without and with an open mapping', async ({ page }) => {
      await page.goto('./');
      await chooseInMenu(page, texts.menu);
      await expectExample(page, texts);

      await chooseInMenu(page, texts.newMapping);
      await expect(titleField(page, texts)).toHaveValue('');
      await chooseInMenu(page, texts.menu);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await goTo(page, texts.sections[0]);
      await expectExample(page, texts);
    });

    test('has nothing to lose after another visit, until there is a change', async ({ page }) => {
      await openFromStart(page, texts);
      await expectKept(page, 'new', texts.title);
      await reloadPage(page);
      await expect(titleField(page, texts)).toHaveValue(texts.title);
      await expect(status(page, texts.actions)).toHaveText(texts.statuses.new);
      await chooseInMenu(page, texts.newMapping);
      await expect(titleField(page, texts)).toHaveValue('');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await chooseInMenu(page, texts.menu);
      await titleField(page, texts).fill('Workshop');
      await expectKept(page, 'unsaved', 'Workshop');
      await reloadPage(page);
      await expect(titleField(page, texts)).toHaveValue('Workshop');
      await expect(status(page, texts.actions)).toHaveText(texts.statuses.unsaved);
      await chooseInMenu(page, texts.newMapping);
      await expect(page.getByRole('dialog', { name: texts.question })).toBeVisible();
    });

    test('asks first when there is unsaved work', async ({ page }) => {
      await startMapping(page);
      await titleField(page, texts).fill('Workshop');
      await chooseInMenu(page, texts.menu);
      const question = page.getByRole('dialog', { name: texts.question });
      await expect(question).toBeVisible();
      await expectAccessible(page);
      await question.getByRole('button', { name: texts.cancel, exact: true }).click();
      await expect(question).toBeHidden();
      await expect(titleField(page, texts)).toHaveValue('Workshop');
      await expect(status(page, texts.actions)).toHaveText(texts.statuses.unsaved);

      await chooseInMenu(page, texts.menu);
      await question.getByRole('button', { name: texts.discard, exact: true }).click();
      await expectExample(page, texts);
    });

    test('shows the gaps that were calculated by hand', async ({ page }) => {
      await openFromStart(page, texts);
      await goTo(page, texts.sections[3]);
      const totals = page.getByRole('main').getByRole('status').filter({ hasText: /\S/ });
      const table = page.getByRole('table', { name: texts.table, exact: true });
      for (const [index, role] of [texts.roles[0], texts.roles[4]].entries()) {
        for (const [end, kind] of [
          [texts.from, texts.current],
          [texts.to, texts.desired],
        ] as const) {
          const side = page.getByRole('group', { name: end, exact: true });
          await side
            .getByRole('combobox', { name: texts.role, exact: true })
            .selectOption({ label: role });
          await side
            .getByRole('combobox', { name: texts.rating, exact: true })
            .selectOption({ label: kind });
        }
        await expect(totals).toContainText(texts.totals[index] ?? 'missing');
        // The first role is rated everywhere, and the other one has a skill without a rating.
        const unratedCount = index;
        await expect(totals).toContainText(unratedCount === 0 ? texts.allRated : texts.oneUnrated);
        // A row for the headings and one for each skill
        await expect(table.getByRole('row')).toHaveCount(14);
        await expect(table.getByRole('row').filter({ hasText: texts.unratedStatus })).toHaveCount(
          unratedCount,
        );
      }
      const { from, to } = await readChart(page);
      expect([from.markers.length, to.markers.length]).toEqual([12, 13]);
    });

    test('is a file like any other after saving', async ({ page }) => {
      await downloadRoute.prepare(page);
      await openFromStart(page, texts);
      const saved = await saveFile(page);
      await expect(status(page, texts.actions)).toHaveText(texts.statuses.saved);
      await chooseInMenu(page, texts.newMapping);
      await expect(titleField(page, texts)).toHaveValue('');
      await downloadRoute.open(page, saved, () => chooseInMenu(page, texts.openFile));
      await expect(titleField(page, texts)).toHaveValue(texts.title);
      await expect(skillNames(page)).toHaveCount(13);
      await expect(status(page, texts.actions)).toHaveText(texts.statuses.saved);
      await titleField(page, texts).fill('Workshop');
      const { title, ...rest } = JSON.parse(await saveFile(page));
      expect(title).toBe('Workshop');
      expect({ ...rest, title: texts.title }).toEqual({
        ...JSON.parse(saved),
        updatedAt: expect.any(String),
      });
    });

    test('opens with only the keyboard', async ({ page }) => {
      await page.goto('./');
      await tabTo(page, button(page, texts.start));
      await page.keyboard.press('Enter');
      await expect(titleField(page, texts)).toHaveValue(texts.title);
      await expect(page.getByRole('main')).toBeFocused();

      await tabTo(page, titleField(page, texts));
      await pressEnd(page);
      await page.keyboard.type('!');
      await tabTo(page, button(page, 'Menu'), 'Shift+Tab');
      await page.keyboard.press('Enter');
      await tabTo(page, button(page, texts.menu));
      await page.keyboard.press('Space');
      const question = page.getByRole('dialog', { name: texts.question });
      await expect(question).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(question).toBeHidden();
      await expect(titleField(page, texts)).toHaveValue(`${texts.title}!`);
      await expect(button(page, 'Menu')).toBeFocused();

      await page.keyboard.press('Enter');
      await tabTo(page, button(page, texts.menu));
      await page.keyboard.press('Space');
      await tabTo(page, question.getByRole('button', { name: texts.discard, exact: true }));
      await page.keyboard.press('Enter');
      await expect(titleField(page, texts)).toHaveValue(texts.title);
    });

    for (const width of [1440, 1024, 390]) {
      test(`fits and is accessible in every section, ${width} px wide`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openFromStart(page, texts);
        for (const section of texts.sections) {
          await goTo(page, section);
          expect(await measureOverflow(page), section).toBe(0);
          await expectAccessible(page);
        }
      });
    }
  });
}

test('keeps its language when the language of the app changes', async ({ page }) => {
  const [dutch, english] = variants;
  await openFromStart(page, english);
  await button(page, 'Menu').click();
  await page.getByRole('button', { name: /^NL,/ }).click();
  await page.keyboard.press('Escape');
  await expect(titleField(page, dutch)).toHaveValue(english.title);

  // The next one is in the language that the app has now.
  await chooseInMenu(page, dutch.menu);
  await expectExample(page, dutch);
});

test('opens once after fast repeated clicks', async ({ page }) => {
  const [, english] = variants;
  await page.goto('./');
  await button(page, english.start).dblclick();
  await expectExample(page, english);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
