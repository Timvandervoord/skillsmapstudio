import { beforeEach, expect, it } from 'vitest';
import { bakery } from '../core/fixtures/bakery';
import { workshop } from '../core/fixtures/workshop';
import { updateMapping } from '../core/mapping-operations';
import type { ImageResult } from '../platform/image-store';
import type { ChartExport } from './chart-export.svelte';
import { createFakePlatform, hold, testTexts } from './fixtures/fake-platform';
import { Session } from './session.svelte';

let platform: ReturnType<typeof createFakePlatform>;
let session: Session;
let chartExport: ChartExport;
const chart: SVGSVGElement = Object.create(null);

beforeEach(() => {
  platform = createFakePlatform();
  session = new Session(platform, () => testTexts);
  session.document.replace(bakery, 'saved');
  ({ chartExport } = session);
});

it('saves an image with the title of the mapping, and does not change the document', async () => {
  await chartExport.save(chart, 'png');
  await chartExport.save(chart, 'svg');
  expect(platform.images.save.mock.calls).toEqual([
    ['Bakery.png', chart, 'png'],
    ['Bakery.svg', chart, 'svg'],
  ]);
  expect(chartExport.error).toBeUndefined();
  expect(session.document.map).toBe(bakery);
  expect(session.document.status).toBe('saved');
});

it('uses the name for a mapping without a title', async () => {
  session.document.change((map) => updateMapping(map, { title: '' }));
  await chartExport.save(chart, 'svg');
  expect(platform.images.save).toHaveBeenCalledWith('mapping.svg', chart, 'svg');
});

it('makes one image at a time', async () => {
  const image = hold<ImageResult>();
  platform.images.save.mockReturnValueOnce(image.promise);
  const saving = chartExport.save(chart, 'png');
  await chartExport.save(chart, 'png');
  await chartExport.save(chart, 'svg');
  expect(platform.images.save).toHaveBeenCalledOnce();
  image.release({ status: 'done' });
  await saving;
  await chartExport.save(chart, 'svg');
  expect(platform.images.save).toHaveBeenCalledTimes(2);
});

it('tells what went wrong until the next try or change', async () => {
  const fail = async () => {
    platform.images.save.mockResolvedValueOnce({ status: 'failed', error: 'image-failed' });
    await chartExport.save(chart, 'png');
    expect(chartExport.error).toBe('image-failed');
  };
  await fail();
  expect(session.document.map).toBe(bakery);
  const image = hold<ImageResult>();
  platform.images.save.mockReturnValueOnce(image.promise);
  const saving = chartExport.save(chart, 'png');
  expect(chartExport.error).toBeUndefined();
  image.release({ status: 'done' });
  await saving;
  await fail();
  session.document.change((map) => updateMapping(map, { title: 'Shop' }));
  expect(chartExport.error).toBeUndefined();
});

it('opens a window when an image from the menu does not work, because that closes', async () => {
  platform.images.save.mockResolvedValueOnce({ status: 'failed', error: 'write-failed' });
  await chartExport.saveFromMenu(chart, 'svg');
  expect(session.conversation.notice).toEqual({ code: 'image-failed', error: 'write-failed' });
  expect(chartExport.error).toBeUndefined();
  session.conversation.dismissNotice();
  await chartExport.saveFromMenu(chart, 'png');
  expect(session.conversation.notice).toBeUndefined();
  expect(platform.images.save.mock.calls).toEqual([
    ['Bakery.svg', chart, 'svg'],
    ['Bakery.png', chart, 'png'],
  ]);
});

it('tells why there is no chart', () => {
  session.document.replace(workshop, 'saved');
  expect(chartExport.obstacle).toBeUndefined();
  session.gapChoices.chooseKind('from', 'desired');
  expect(chartExport.obstacle).toBe('same-side');
  session.gapChoices.chooseKind('from', 'current');
  session.chartChoices.hideAll();
  expect(chartExport.obstacle).toBe('too-many-hidden');
  session.document.replace({ ...workshop, skills: workshop.skills.slice(0, 2) }, 'saved');
  expect(chartExport.obstacle).toBe('too-few-skills');
  session.document.replace({ ...workshop, roles: [] }, 'saved');
  expect(chartExport.obstacle).toBe('roles');
});
