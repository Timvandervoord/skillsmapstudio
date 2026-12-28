import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { limits } from '../core/limits';
import { createFileStore } from './create-file-store';
import type { OpenResult } from './file-store';

const name = 'Bakery.skillsmap.json';

function refuse(errorName: string) {
  return () => Promise.reject(new DOMException('refused', errorName));
}

async function openTarget() {
  const result = await createFileStore().open();
  if (result.status !== 'done' || !result.target) throw new Error('Expected a file to write to');
  return result.target;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Both ways to open a file have to treat what is in it the same. */
function describeReading(openFile: (file: unknown) => Promise<OpenResult>) {
  it('gives the text of the file', async () => {
    expect(await openFile(new File(['Zoë 👍'], name))).toMatchObject({
      status: 'done',
      text: 'Zoë 👍',
    });
  });

  it('accepts a file of the maximum size', async () => {
    const result = await openFile(new File(['x'.repeat(limits.fileBytes)], name));
    expect(result.status).toBe('done');
  });

  it('refuses a larger file without reading it', async () => {
    const arrayBuffer = vi.fn();
    const result = await openFile({ size: limits.fileBytes + 1, arrayBuffer });
    expect(result).toEqual({ status: 'failed', error: 'too-large' });
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it.each([
    ['Latin-1', [0x5a, 0x6f, 0xeb]],
    ['UTF-16', [0xff, 0xfe, 0x7b, 0x00]],
  ])('refuses %s', async (_, bytes) => {
    const result = await openFile(new File([new Uint8Array(bytes)], name));
    expect(result).toEqual({ status: 'failed', error: 'invalid-encoding' });
  });

  it('reports a file that cannot be read', async () => {
    const result = await openFile({ size: 1, arrayBuffer: refuse('NotReadableError') });
    expect(result).toEqual({ status: 'failed', error: 'read-failed' });
  });
}

describe('with the File System Access API', () => {
  /** Behaves like a file on disk: what is written only counts after closing. */
  function createHandle(content: unknown = new File(['old'], name)) {
    const disk = { text: 'old' };
    let written = '';
    const stream = {
      write: vi.fn((text: string) => {
        written += text;
        return Promise.resolve();
      }),
      close: vi.fn(() => {
        disk.text = written;
        return Promise.resolve();
      }),
      abort: vi.fn(() => Promise.resolve()),
    };
    const handle = {
      getFile: vi.fn(() => Promise.resolve(content)),
      requestPermission: vi.fn(() => Promise.resolve('granted')),
      createWritable: vi.fn(() => {
        written = '';
        return Promise.resolve(stream);
      }),
    };
    return { disk, stream, handle };
  }

  function stubPickers(handle: object) {
    const pickers = {
      showOpenFilePicker: vi.fn((): Promise<object[]> => Promise.resolve([handle])),
      showSaveFilePicker: vi.fn((): Promise<object> => Promise.resolve(handle)),
    };
    vi.stubGlobal('window', pickers);
    return pickers;
  }

  describe('open', () => {
    describeReading((file) => {
      stubPickers(createHandle(file).handle);
      return createFileStore().open();
    });

    it.each([
      ['AbortError', { status: 'cancelled' }],
      ['SecurityError', { status: 'failed', error: 'not-allowed' }],
      ['NotAllowedError', { status: 'failed', error: 'not-allowed' }],
      ['UnknownError', { status: 'failed', error: 'read-failed' }],
    ])('handles %s of the picker', async (errorName, result) => {
      stubPickers({}).showOpenFilePicker.mockImplementation(refuse(errorName));
      expect(await createFileStore().open()).toEqual(result);
    });

    it('reports a file that is gone', async () => {
      const { handle } = createHandle();
      handle.getFile.mockImplementation(refuse('NotFoundError'));
      stubPickers(handle);
      expect(await createFileStore().open()).toEqual({ status: 'failed', error: 'read-failed' });
    });
  });

  describe('save', () => {
    it('writes to the chosen file, and gives it for the next time', async () => {
      const { disk, handle } = createHandle();
      const { showSaveFilePicker } = stubPickers(handle);
      const result = await createFileStore().save(name, 'new');
      expect(disk.text).toBe('new');
      expect(showSaveFilePicker).toHaveBeenCalledWith(
        expect.objectContaining({ suggestedName: name }),
      );

      if (result.status !== 'done') throw new Error('Expected to save');
      expect(await result.target?.write('newer')).toEqual({ status: 'done' });
      expect(disk.text).toBe('newer');
      expect(showSaveFilePicker).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['AbortError', { status: 'cancelled' }],
      ['SecurityError', { status: 'failed', error: 'not-allowed' }],
      ['NoModificationAllowedError', { status: 'failed', error: 'write-failed' }],
    ])('handles %s of the picker', async (errorName, result) => {
      stubPickers({}).showSaveFilePicker.mockImplementation(refuse(errorName));
      expect(await createFileStore().save(name, 'new')).toEqual(result);
    });

    it('reports that writing to the chosen file failed', async () => {
      const { stream, handle } = createHandle();
      stream.close.mockImplementation(refuse('QuotaExceededError'));
      stubPickers(handle);
      const result = await createFileStore().save(name, 'new');
      expect(result).toEqual({ status: 'failed', error: 'write-failed' });
    });
  });

  describe('writing to an opened file', () => {
    it('replaces the content', async () => {
      const { disk, handle } = createHandle();
      stubPickers(handle);
      const target = await openTarget();
      expect(await target.write('new')).toEqual({ status: 'done' });
      expect(handle.requestPermission).toHaveBeenCalledWith({ mode: 'readwrite' });
      expect(disk.text).toBe('new');
    });

    it.each([
      ['denied', { status: 'failed', error: 'not-allowed' }],
      // The user closed the question without an answer.
      ['prompt', { status: 'cancelled' }],
    ])('does not write when the permission is %s', async (permission, result) => {
      const { handle } = createHandle();
      handle.requestPermission.mockResolvedValue(permission);
      stubPickers(handle);
      expect(await (await openTarget()).write('new')).toEqual(result);
      expect(handle.createWritable).not.toHaveBeenCalled();
    });

    it('reports that the browser does not want to ask for permission', async () => {
      const { handle } = createHandle();
      handle.requestPermission.mockImplementation(refuse('SecurityError'));
      stubPickers(handle);
      const result = await (await openTarget()).write('new');
      expect(result).toEqual({ status: 'failed', error: 'not-allowed' });
    });

    it.each([
      ['NotFoundError', 'write-failed'],
      ['NotAllowedError', 'not-allowed'],
    ])('handles %s when it starts to write', async (errorName, error) => {
      const { handle } = createHandle();
      handle.createWritable.mockImplementation(refuse(errorName));
      stubPickers(handle);
      expect(await (await openTarget()).write('new')).toEqual({ status: 'failed', error });
    });

    // The browser also uses AbortError when it blocks a file as unsafe. That is not a cancellation.
    it.each([
      ['write', 'QuotaExceededError'],
      ['close', 'AbortError'],
    ] as const)('keeps the old content when %s fails', async (method, errorName) => {
      const { disk, stream, handle } = createHandle();
      stream[method].mockImplementation(refuse(errorName));
      stream.abort.mockImplementation(refuse('TypeError'));
      stubPickers(handle);
      const result = await (await openTarget()).write('new');
      expect(result).toEqual({ status: 'failed', error: 'write-failed' });
      expect(stream.abort).toHaveBeenCalledOnce();
      expect(disk.text).toBe('old');
    });
  });
});

describe('without the File System Access API', () => {
  class FakeElement extends EventTarget {
    hidden = false;
    files: unknown[] = [];
    href = '';
    download = '';
    click = vi.fn();
    remove = vi.fn();
  }

  let element: FakeElement;
  const append = vi.fn();

  beforeEach(() => {
    element = new FakeElement();
    append.mockClear();
    vi.stubGlobal('window', {});
    vi.stubGlobal('navigator', { userActivation: { isActive: true } });
    vi.stubGlobal('document', { createElement: () => element, body: { append } });
  });

  describe('open', () => {
    describeReading((file) => {
      element.click.mockImplementation(() => {
        element.files = [file];
        element.dispatchEvent(new Event('change'));
      });
      return createFileStore().open();
    });

    it('gives no file to write to', async () => {
      element.files = [new File(['text'], name)];
      element.click.mockImplementation(() => element.dispatchEvent(new Event('change')));
      const result = await createFileStore().open();
      expect(result).toEqual({ status: 'done', text: 'text', target: undefined });
      expect(element.remove).toHaveBeenCalledOnce();
    });

    it('can be cancelled', async () => {
      element.click.mockImplementation(() => element.dispatchEvent(new Event('cancel')));
      expect(await createFileStore().open()).toEqual({ status: 'cancelled' });
      expect(element.remove).toHaveBeenCalledOnce();
    });

    it('does not wait for a picker that the browser will not show', async () => {
      vi.stubGlobal('navigator', { userActivation: { isActive: false } });
      expect(await createFileStore().open()).toEqual({ status: 'failed', error: 'not-allowed' });
    });

    it('also works in a browser that does not tell whether it will show the picker', async () => {
      vi.stubGlobal('navigator', {});
      element.click.mockImplementation(() => element.dispatchEvent(new Event('cancel')));
      expect(await createFileStore().open()).toEqual({ status: 'cancelled' });
    });
  });

  describe('save', () => {
    it('downloads the text, and cleans up the address afterwards', async () => {
      vi.useFakeTimers();
      const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();

      const result = await createFileStore().save(name, 'Zoë');
      expect(result).toEqual({ status: 'done', target: undefined });
      expect(element).toMatchObject({ href: 'blob:file', download: name });
      expect(element.click).toHaveBeenCalledOnce();
      const blob = createObjectURL.mock.calls[0]?.[0];
      expect(blob instanceof Blob && (await blob.text())).toBe('Zoë');

      expect(revokeObjectURL).not.toHaveBeenCalled();
      vi.runAllTimers();
      expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:file');
    });

    it('reports that the download could not start', async () => {
      vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
        throw new Error('No memory');
      });
      const result = await createFileStore().save(name, 'text');
      expect(result).toEqual({ status: 'failed', error: 'write-failed' });
    });
  });
});
