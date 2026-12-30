import 'fake-indexeddb/auto';
import { IDBFactory, IDBObjectStore, IDBTransaction } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type AutosavedDocument, createAutosaveStore } from './autosave-store';

const databaseName = 'skillsmapstudio';
const first: AutosavedDocument = { text: 'first', status: 'unsaved' };
const second: AutosavedDocument = { text: 'second', status: 'saved' };

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('with storage', () => {
  it('has nothing at first', async () => {
    expect(await createAutosaveStore().load()).toEqual({ ok: true, document: undefined });
  });

  it('gives the last saved document, also after a new visit', async () => {
    const store = createAutosaveStore();
    expect(await store.save(first)).toEqual({ ok: true });
    expect(await store.save(second)).toEqual({ ok: true });
    expect(await store.load()).toEqual({ ok: true, document: second });
    expect(await createAutosaveStore().load()).toEqual({ ok: true, document: second });
  });

  it.each(['new', 'saved', 'unsaved'] as const)('keeps the status %s', async (status) => {
    await createAutosaveStore().save({ text: 'text', status });
    const document = { text: 'text', status };
    expect(await createAutosaveStore().load()).toEqual({ ok: true, document });
  });

  it('forgets the document', async () => {
    const store = createAutosaveStore();
    await store.save(first);
    expect(await store.clear()).toEqual({ ok: true });
    expect(await store.load()).toEqual({ ok: true, document: undefined });
  });

  it('keeps the order of actions that overlap', async () => {
    const store = createAutosaveStore();
    await Promise.all([
      store.save(second),
      store.clear(),
      ...Array.from({ length: 20 }, (_, index) =>
        store.save({ text: `${index}`, status: 'unsaved' }),
      ),
      store.save(first),
    ]);
    expect(await store.load()).toEqual({ ok: true, document: first });
  });
});

describe('when the page closes', () => {
  // Chromium loses a last change when nothing was ever stored before. Only a real browser shows that.
  it('has stored something in a new database before the first save', async () => {
    const put = vi.spyOn(IDBObjectStore.prototype, 'put');
    const store = createAutosaveStore();
    expect(await store.load()).toEqual({ ok: true, document: undefined });
    expect(put).toHaveBeenCalledOnce();
    const database = await openDB(databaseName);
    expect(await database.getAllKeys('documents')).toEqual([]);
    database.close();
  });

  // Otherwise the browser only finishes after an answer to the page, which is gone by then.
  it.each(['save', 'clear'] as const)('finishes %s without waiting for an answer', async (name) => {
    const store = createAutosaveStore();
    await store.save(first);
    const steps: string[] = [];
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit');
    commit.mockImplementation(() => void steps.push('commit'));
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore) {
      steps.push('change');
      return this.get('current');
    });
    vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(function (
      this: IDBObjectStore,
    ) {
      steps.push('change');
      return this.get('current');
    });
    await (name === 'save' ? store.save(second) : store.clear());
    expect(steps).toEqual(['change', 'commit']);
  });

  it('reports it when finishing fails', async () => {
    const store = createAutosaveStore();
    await store.load();
    vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementationOnce(() => {
      throw new DOMException('failed', 'InvalidStateError');
    });
    expect(await store.save(first)).toEqual({ ok: false, error: 'unavailable' });
    expect(await store.save(second)).toEqual({ ok: true });
  });
});

describe('without usable storage', () => {
  const unavailable = { ok: false, error: 'unavailable' };

  async function expectUnavailable() {
    const store = createAutosaveStore();
    expect(await store.load()).toEqual(unavailable);
    expect(await store.save(first)).toEqual(unavailable);
    expect(await store.clear()).toEqual(unavailable);
  }

  it('reports that the browser has no IndexedDB', async () => {
    vi.stubGlobal('indexedDB', undefined);
    await expectUnavailable();
  });

  it('reports that the browser refuses access', async () => {
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    await expectUnavailable();
  });

  it('reports that a newer app changed the database', async () => {
    (await openDB(databaseName, 99)).close();
    await expectUnavailable();
  });
});

describe('with content that this app does not know', () => {
  it.each([
    [null, undefined],
    ['text', undefined],
    [{}, undefined],
    [{ text: 1, status: 'saved' }, undefined],
    [{ text: 'text' }, 'text'],
    [{ text: 'text', status: 'other' }, 'text'],
    [{ text: 'text', status: true }, 'text'],
  ])('reports %j, with the text if there is one, and keeps it', async (value, text) => {
    await createAutosaveStore().save(first);
    const database = await openDB(databaseName);
    await database.put('documents', value, 'current');
    const result = await createAutosaveStore().load();
    expect(result).toEqual({ ok: false, error: 'unreadable', text });
    expect(await database.get('documents', 'current')).toEqual(value);
    database.close();
  });
});

describe('when the browser does not answer', () => {
  const unavailable = { ok: false, error: 'unavailable' };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  /** Lets the browser wait with opening the database until the test releases it. */
  function holdOpening() {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    const factory = indexedDB;
    vi.stubGlobal('indexedDB', {
      open: (name: string, version: number) => {
        const request = factory.open(name, version);
        const listen = request.addEventListener.bind(request);
        vi.spyOn(request, 'addEventListener').mockImplementation((type, listener) => {
          if (typeof listener !== 'function') throw new Error('Expected a function');
          const wait = type === 'success' ? released : undefined;
          listen(type, (event) => (wait ? void wait.then(() => listener(event)) : listener(event)));
        });
        return request;
      },
    });
    return () => release();
  }

  it.each(['load', 'save', 'clear'] as const)('stops waiting for %s', async (name) => {
    holdOpening();
    const store = createAutosaveStore();
    const result = name === 'save' ? store.save(first) : store[name]();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await result).toEqual(unavailable);
  });

  it('does not carry out an expired save later', async () => {
    const release = holdOpening();
    const store = createAutosaveStore();
    const expired = store.save(first);
    await vi.advanceTimersByTimeAsync(4_000);
    const newer = store.save(second);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(await expired).toEqual(unavailable);
    const put = vi.spyOn(IDBObjectStore.prototype, 'put');
    release();
    expect(await newer).toEqual({ ok: true });
    expect(put).toHaveBeenCalledOnce();
    expect(await store.load()).toEqual({ ok: true, document: second });
  });

  it('gives a save that has started more time, and keeps the order after that', async () => {
    const store = createAutosaveStore();
    await store.save(first);
    // Another tab is busy with the same data.
    const other = await openDB(databaseName);
    const busy = other.transaction('documents', 'readwrite');
    let isBusy = true;
    const keepBusy = (async () => {
      while (isBusy) await busy.store.get('current');
    })();

    let result: unknown;
    const slow = store.save({ text: 'slow', status: 'unsaved' }).then((value) => (result = value));
    await vi.advanceTimersByTimeAsync(29_000);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1_000);
    await slow;
    expect(result).toEqual(unavailable);

    const newer = store.save(second);
    isBusy = false;
    await keepBusy;
    expect(await newer).toEqual({ ok: true });
    expect(await store.load()).toEqual({ ok: true, document: second });
    other.close();
  });

  it('stops waiting for the document when the database is open but busy', async () => {
    const store = createAutosaveStore();
    await store.save(first);
    const other = await openDB(databaseName);
    const busy = other.transaction('documents', 'readwrite');
    let isBusy = true;
    const keepBusy = (async () => {
      while (isBusy) await busy.store.get('current');
    })();

    let result: unknown;
    const slow = store.load().then((value) => (result = value));
    await vi.advanceTimersByTimeAsync(4_900);
    expect(result).toBeUndefined();
    await vi.advanceTimersByTimeAsync(100);
    await slow;
    expect(result).toEqual(unavailable);

    isBusy = false;
    await keepBusy;
    expect(await store.load()).toEqual({ ok: true, document: first });
    other.close();
  });

  it('leaves no timer behind', async () => {
    const store = createAutosaveStore();
    await store.save(first);
    await store.load();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('when storage fails halfway', () => {
  function failOnce(name: string) {
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('failed', name);
    });
  }

  it('reports that the storage is full, and keeps what was there', async () => {
    const store = createAutosaveStore();
    await store.save(first);
    failOnce('QuotaExceededError');
    expect(await store.save(second)).toEqual({ ok: false, error: 'full' });
    expect(await store.load()).toEqual({ ok: true, document: first });
  });

  // A browser can find out that there is no room only when it finishes the transaction.
  it.each([
    ['UnknownError', 'unavailable'],
    ['QuotaExceededError', 'full'],
  ])(
    'reports %s after the change itself succeeded, and keeps what was there',
    async (name, error) => {
      const store = createAutosaveStore();
      await store.save(first);
      const put = IDBObjectStore.prototype.put;
      const written = vi.fn();
      vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementationOnce(() => undefined);
      vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
        this: IDBObjectStore,
        ...input
      ) {
        const { transaction } = this;
        const request = put.apply(this, input);
        request.addEventListener('success', () => {
          written();
          Object.defineProperty(transaction, 'error', { value: new DOMException('failed', name) });
          transaction.abort();
        });
        return request;
      });
      expect(await store.save(second)).toEqual({ ok: false, error });
      expect(written).toHaveBeenCalledOnce();
      expect(await store.load()).toEqual({ ok: true, document: first });
      expect(await store.save(second)).toEqual({ ok: true });
    },
  );

  it('works again when the next action succeeds', async () => {
    const store = createAutosaveStore();
    await store.load();
    failOnce('UnknownError');
    expect(await store.save(first)).toEqual({ ok: false, error: 'unavailable' });
    expect(await store.save(second)).toEqual({ ok: true });
  });

  it('works again after opening the database failed', async () => {
    const store = createAutosaveStore();
    const working = indexedDB;
    vi.stubGlobal('indexedDB', undefined);
    await store.save(first);
    vi.stubGlobal('indexedDB', working);
    expect(await store.save(second)).toEqual({ ok: true });
  });

  it('makes way when a newer app wants to change the database', async () => {
    const store = createAutosaveStore();
    await store.save(first);
    (await openDB(databaseName, 99)).close();
    expect(await store.save(second)).toEqual({ ok: false, error: 'unavailable' });
  });
});
