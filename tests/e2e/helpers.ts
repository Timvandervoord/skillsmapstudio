import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { SkillsMap } from '../../src/core/schema';

/** The browser that runs the test: `chromium`, `firefox` or `webkit`. */
export function getBrowserName(page: Page): string {
  return page.context().browser()?.browserType().name() ?? '';
}

export const isChromium = (page: Page): boolean => getBrowserName(page) === 'chromium';

/**
 * On a Mac, WebKit and Safari follow the setting of macOS: a click does not give a button, link or
 * checkbox the focus, and Tab passes them by. With Option it does reach them.
 */
const isSafariOnMac = (page: Page): boolean =>
  getBrowserName(page) === 'webkit' && process.platform === 'darwin';

/** The browser behind Safari, but without the parts of macOS. No user of Safari has this one. */
export const isWebKitOnLinux = (page: Page): boolean =>
  getBrowserName(page) === 'webkit' && process.platform === 'linux';

/** Goes to the next element that can have the focus, or the previous one, as in this browser. */
export async function pressTab(page: Page, key: 'Tab' | 'Shift+Tab' = 'Tab'): Promise<void> {
  await page.keyboard.press(isSafariOnMac(page) ? `Alt+${key}` : key);
  // WebKit moves the focus at once, but scrolls to it in a separate task. On a busy computer that comes
  // later. A new task goes behind it in the queue, so this does not hide a wrong place.
  if (getBrowserName(page) === 'webkit')
    await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve)));
  if (getBrowserName(page) !== 'firefox') return;
  // Without a window, Firefox comes back from its toolbar in the middle of the page, on every site. A
  // user comes back at the start, or at the end with Shift. The selection is where Firefox goes on.
  await page.evaluate((isForward) => {
    const { activeElement, body } = document;
    if (activeElement === body)
      getSelection()?.collapse(body, isForward ? 0 : body.childNodes.length);
  }, key === 'Tab');
}

/** Puts the cursor at the end of a line. On a Mac, the End key only scrolls in Safari. */
export async function pressEnd(page: Page): Promise<void> {
  await page.keyboard.press(isSafariOnMac(page) ? 'Meta+ArrowRight' : 'End');
}

/**
 * Clicks on something that has to keep the focus or get it back. Where a click does not give the
 * focus, there is nothing to give back. The user who needs that focus works with the keyboard there.
 */
export async function clickWithFocus(target: Locator, key = 'Enter'): Promise<void> {
  if (isSafariOnMac(target.page())) await target.press(key);
  else await target.click();
}

/** Checks that a click left the focus where this browser puts it: on the target, or else nowhere. */
export async function expectFocusOfClick(target: Locator): Promise<void> {
  const page = target.page();
  await expect(isSafariOnMac(page) ? page.locator('body') : target).toBeFocused();
}

/** Opens the app and starts a new mapping, in the language of the browser. */
export async function startMapping(page: Page, hash = ''): Promise<void> {
  await page.goto(`./${hash}`);
  await page.getByRole('button', { name: /^(Nieuwe|New) mapping$/ }).click();
}

/** Makes the levels editable, in the part of the app that shows them. */
export async function editLevels(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^(Bewerken: Niveaus|Edit: Levels)$/ }).click();
}

/**
 * Waits until the browser has drawn the page. Only then does it tell the app about a new size, such as
 * that of a chart next to a panel that just opened, which can now scroll.
 */
function waitForDrawing(page: Page): Promise<void> {
  // The first callback comes before the sizes in the same turn, the second one after them.
  return page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

export async function expectAccessible(page: Page): Promise<void> {
  await waitForDrawing(page);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
}

type Behaviour = 'work' | 'cancel' | 'refuse' | 'break';

declare global {
  interface Window {
    /** Controls the imitation of the File System Access API, from a test. */
    fakePickers: {
      open: Behaviour;
      save: Behaviour;
      /** What writing to a chosen file does. */
      write: Behaviour;
      /** The file that the user chooses. */
      fileToOpen: string;
      /** How often the user had to choose. */
      openCount: number;
      saveCount: number;
    };
  }
}

/** One of the two ways in which browsers open and save files. */
export interface FileRoute {
  name: string;
  canWriteAgain: boolean;
  /** Call this before the page opens. */
  prepare: (page: Page) => Promise<unknown>;
  /** Lets the user save with this action. Gives the name and content of the file. */
  save: (page: Page, action: () => Promise<void>) => Promise<{ name: string; text: string }>;
  /** Lets the user choose a file with this content after this action. */
  open: (page: Page, content: string | Buffer, action: () => Promise<void>) => Promise<void>;
}

export const downloadRoute: FileRoute = {
  name: 'without the File System Access API',
  canWriteAgain: false,

  prepare: (page) => {
    // Playwright catches the window to choose a file only while something listens. Listening from the
    // start is needed, because the click can otherwise come before the browser knows about it.
    page.on('filechooser', () => undefined);
    return page.addInitScript(() => {
      for (const name of ['showOpenFilePicker', 'showSaveFilePicker']) {
        Reflect.deleteProperty(window, name);
      }
    });
  },

  async save(page, action) {
    const started = page.waitForEvent('download');
    await action();
    const download = await started;
    return {
      name: download.suggestedFilename(),
      text: await readFile(await download.path(), 'utf8'),
    };
  },

  async open(page, content, action) {
    const asked = page.waitForEvent('filechooser');
    await action();
    await (
      await asked
    ).setFiles({
      name: 'chosen.skillsmap.json',
      mimeType: 'application/json',
      buffer: Buffer.from(content),
    });
  },
};

/**
 * The window to choose a file is not part of the page, so a test cannot use it. This imitates only
 * that window. The files are real ones, in the private file system of the browser.
 */
export const pickerRoute: FileRoute = {
  name: 'with the File System Access API',
  canWriteAgain: true,

  prepare: (page) => {
    // Firefox and Safari do not have this API, so there no user comes here.
    test.skip(!isChromium(page), 'Only Chromium has the File System Access API');
    return page.addInitScript(() => {
      const control: Window['fakePickers'] = {
        open: 'work',
        save: 'work',
        write: 'work',
        fileToOpen: '',
        openCount: 0,
        saveCount: 0,
      };
      window.fakePickers = control;

      function behave(behaviour: Behaviour): void {
        if (behaviour === 'cancel') throw new DOMException('', 'AbortError');
        if (behaviour === 'refuse') throw new DOMException('', 'NotAllowedError');
        if (behaviour === 'break') throw new DOMException('', 'InvalidStateError');
      }
      async function chooseFile(name: string, options?: FileSystemGetFileOptions) {
        // Like the real window, only shortly after a click or key press
        if (!navigator.userActivation.isActive) behave('refuse');
        const folder = await navigator.storage.getDirectory();
        const handle = await folder.getFileHandle(name, options);
        const createWritable = handle.createWritable.bind(handle);
        handle.createWritable = async () => {
          behave(control.write);
          return createWritable();
        };
        return handle;
      }
      Object.assign(window, {
        async showOpenFilePicker() {
          control.openCount += 1;
          behave(control.open);
          return [await chooseFile(control.fileToOpen)];
        },
        async showSaveFilePicker({ suggestedName }: { suggestedName: string }) {
          control.saveCount += 1;
          behave(control.save);
          return chooseFile(suggestedName, { create: true });
        },
      });
    });
  },

  async save(page, action) {
    let before: StoredFile[] | undefined;
    await expect.poll(async () => (before = await listFiles(page))).toBeDefined();
    await action();
    // Saving takes a moment, and nothing outside the app tells when it is done.
    let changed: StoredFile | undefined;
    await expect
      .poll(async () => {
        const files = await listFiles(page);
        changed = files?.find(
          ({ name, text, time }) =>
            text !== '' && !before?.some((file) => file.name === name && file.time === time),
        );
        return changed;
      })
      .toBeDefined();
    if (!changed) throw new Error('No file was saved');
    return { name: changed.name, text: changed.text };
  },

  async open(page, content, action) {
    const bytes = Buffer.from(content).toString('base64');
    await page.evaluate(async (encoded) => {
      const name = 'chosen.skillsmap.json';
      const folder = await navigator.storage.getDirectory();
      const stream = await (await folder.getFileHandle(name, { create: true })).createWritable();
      await stream.write(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)));
      await stream.close();
      window.fakePickers.fileToOpen = name;
    }, bytes);
    await action();
  },
};

export const fileRoutes = [pickerRoute, downloadRoute];

interface StoredFile {
  name: string;
  text: string;
  time: number;
}

/** Gives nothing when a file is replaced at the same moment. Then try again. */
function listFiles(page: Page): Promise<StoredFile[] | undefined> {
  return page.evaluate(async () => {
    const folder = await navigator.storage.getDirectory();
    const files = [];
    for await (const handle of folder.values()) {
      if (!(handle instanceof FileSystemFileHandle)) continue;
      // Chromium first writes to a file with this ending, which then replaces the real one.
      if (handle.name.endsWith('.crswap')) return undefined;
      try {
        const file = await handle.getFile();
        files.push({ name: file.name, text: await file.text(), time: file.lastModified });
      } catch (error) {
        // The browser replaced the file after it was listed, or while it was read.
        const isReplaced =
          error instanceof DOMException &&
          ['NotFoundError', 'NotReadableError'].includes(error.name);
        if (isReplaced) return undefined;
        throw error;
      }
    }
    return files;
  });
}

/** Refreshes the page. Firefox reports an error for a font that is still loading at that moment. */
export async function reloadPage(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.reload();
}

/** Puts something in the place where the browser keeps the mapping. */
export async function replaceAutosave(page: Page, value: unknown): Promise<void> {
  // Opening the database before the app does would make an empty one, which the app cannot use.
  await expect
    .poll(() => page.evaluate(async () => (await indexedDB.databases()).map(({ name }) => name)))
    .toContain('skillsmapstudio');
  await page.evaluate(
    (document) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open('skillsmapstudio');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const transaction = database.transaction('documents', 'readwrite');
          transaction.objectStore('documents').put(document, 'current');
          transaction.onerror = () => reject(transaction.error);
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
        };
      }),
    value,
  );
}

/** Gives what the browser keeps. */
export async function readAutosave(page: Page): Promise<unknown> {
  return page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const opening = indexedDB.open('skillsmapstudio');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const database = opening.result;
          const reading = database.transaction('documents').objectStore('documents').get('current');
          reading.onerror = () => reject(reading.error);
          reading.onsuccess = () => {
            database.close();
            resolve(reading.result);
          };
        };
      }),
  );
}

/** The buttons with the names. The other buttons in the list only have an icon. */
export const skillNames = (page: Page) =>
  page.getByRole('main').getByRole('listitem').getByRole('button').filter({ hasText: /\S/ });

/** Opens a file from the start window, in the language of the browser. */
export async function openFile(page: Page, map: SkillsMap): Promise<void> {
  await downloadRoute.prepare(page);
  await page.goto('./');
  await downloadRoute.open(page, JSON.stringify(map), () =>
    page.getByRole('button', { name: /^(Bestand openen|Open a file)$/ }).click(),
  );
  await expect(skillNames(page)).toHaveText(map.skills.map(({ name }) => name));
}

/** Saves with the keyboard and gives the content of the file. */
export async function saveFile(page: Page): Promise<string> {
  return (await downloadRoute.save(page, () => page.keyboard.press('ControlOrMeta+s'))).text;
}

/** Checks that nothing in the file differs, except for the time of the last change. */
export function expectSameContent(text: string, map: SkillsMap): void {
  expect(JSON.parse(text)).toEqual({ ...map, updatedAt: expect.any(String) });
}

/** Unfolds everything in this item, or in the lists of this area, one after the other. */
export async function unfoldAll(area: Locator): Promise<void> {
  const inList = area.page().getByRole('listitem').getByRole('button');
  const folded = area.getByRole('button', { expanded: false }).and(inList);
  // What unfolds can have more to unfold in it.
  while ((await folded.count()) > 0) await folded.first().click();
}

export function measureOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}

/** Presses Tab until something has the focus, as someone without a mouse does. */
export async function tabTo(
  page: Page,
  target: Locator,
  key: 'Tab' | 'Shift+Tab' = 'Tab',
): Promise<void> {
  for (let step = 0; step < 60; step += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await pressTab(page, key);
  }
  throw new Error('The Tab key does not reach this element');
}
