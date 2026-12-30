import { type DBSchema, type IDBPDatabase, type IDBPObjectStore, openDB } from 'idb';

const documentStatuses = ['new', 'saved', 'unsaved'] as const;

/**
 * - `new`: made in the app and not changed, so there is nothing to lose.
 * - `saved`: the user has this version in a file.
 * - `unsaved`: there is work that is not in a file.
 */
export type DocumentStatus = (typeof documentStatuses)[number];

/** The document that the browser keeps between visits. */
export interface AutosavedDocument {
  /** As `serialiseSkillsMap` gives. Not checked: read it with `parseSkillsMap`. */
  text: string;
  status: DocumentStatus;
}

/** `unavailable`: the browser blocks the storage or does not answer, or a newer app changed it. */
export type AutosaveErrorCode = 'full' | 'unavailable';

export type AutosaveFailure = { ok: false; error: AutosaveErrorCode };
export type AutosaveResult = { ok: true } | AutosaveFailure;

/** The storage works, but what is in it is not from this app. Has the text if there is one. */
export type AutosaveUnreadable = { ok: false; error: 'unreadable'; text: string | undefined };

export type AutosaveLoadResult =
  { ok: true; document: AutosavedDocument | undefined } | AutosaveFailure | AutosaveUnreadable;

/**
 * Keeps one document. Nothing here throws, and after a failure the next call simply tries again.
 * Calls that overlap take effect in the order in which they were made.
 *
 * Every call ends, also when the browser does not answer: with `unavailable`, after 5 seconds when
 * nothing has started yet, and after 30 seconds more for a change that has started. In the first
 * case the change will not happen any more. In the second it still can, but always before the
 * changes of later calls, so it never replaces a newer document.
 *
 * A change made while the page closes only survives when the database is already open. Therefore
 * wait for `load` when the app starts. After a failure the database may be closed: until another
 * call succeeds, do not count on a change in the last moment. WebKit loses a change made during
 * `pagehide`, but keeps one made during `beforeunload`.
 */
export interface AutosaveStore {
  /**
   * Never changes anything. After a failure there can still be a document, also after `unreadable`.
   * Saving would then overwrite it.
   */
  load(): Promise<AutosaveLoadResult>;
  /** Replaces the document as a whole, or leaves the previous one as it was. */
  save(document: AutosavedDocument): Promise<AutosaveResult>;
  clear(): Promise<AutosaveResult>;
}

interface Schema extends DBSchema {
  documents: { key: string; value: unknown };
}

type Database = IDBPDatabase<Schema>;
type Connection = Promise<Database>;
type WritableDocuments = IDBPObjectStore<Schema, ['documents'], 'documents', 'readwrite'>;

const databaseName = 'skillsmapstudio';
const databaseVersion = 1;
const key = 'current';

/** In milliseconds. For opening the database and for reading, while the user waits. */
const answerLimit = 5_000;
/** In milliseconds. Generous, because a large document on a slow disk is not a failure. */
const changeLimit = 30_000;

/** Keeps the document in IndexedDB. */
export function createAutosaveStore(): AutosaveStore {
  let connection: Connection | undefined;

  async function connect(): Connection {
    return openDB<Schema>(databaseName, databaseVersion, {
      upgrade: async (database) => {
        const documents = database.createObjectStore('documents');
        // Until something is stored for the first time, Chromium loses a change that is made while
        // the page closes. Together, so that no error remains without a handler.
        await Promise.allSettled([documents.put(null, key), documents.delete(key)]);
      },
      // Another tab wants to delete or upgrade the database, and has to wait until this one closes.
      blocking: disconnect,
      terminated: disconnect,
    });
  }

  function disconnect(): void {
    connection?.then(
      (database) => database.close(),
      () => undefined,
    );
    connection = undefined;
  }

  // IndexedDB itself keeps the order of transactions. Do not try again in here: a late second
  // attempt could overwrite a newer document.
  async function run<Value>(
    limit: number,
    action: (database: Database) => Promise<Value>,
  ): Promise<{ ok: true; value: Value } | AutosaveFailure> {
    connection ??= connect();
    const used = connection;
    try {
      const database = await withLimit(used, answerLimit);
      return { ok: true, value: await withLimit(action(database), limit) };
    } catch (error) {
      // After a timeout the same connection stays in use. A second one next to it could overtake it.
      if (used === connection && error !== timeout) disconnect();
      const isFull = error instanceof DOMException && error.name === 'QuotaExceededError';
      return { ok: false, error: isFull ? 'full' : 'unavailable' };
    }
  }

  async function change(
    action: (documents: WritableDocuments) => Promise<unknown>,
  ): Promise<AutosaveResult> {
    const result = await run(changeLimit, async (database) => {
      const transaction = database.transaction('documents', 'readwrite');
      // All three at once, so that no error remains without a handler.
      await Promise.all([action(transaction.store), commit(transaction), transaction.done]);
    });
    return result.ok ? { ok: true } : result;
  }

  return {
    async load() {
      const result = await run(answerLimit, (database) => database.get('documents', key));
      if (!result.ok) return result;
      const document = result.value;
      if (document === undefined || isAutosavedDocument(document)) return { ok: true, document };
      return { ok: false, error: 'unreadable', text: findText(document) };
    },
    save: ({ text, status }) => change(async (documents) => documents.put({ text, status }, key)),
    clear: () => change(async (documents) => documents.delete(key)),
  };
}

/**
 * Tells the browser that nothing more follows. Without this it first waits for the page to handle
 * the answer, and a change made while the page closes would be lost. Async, so that it never throws.
 */
async function commit(transaction: { commit(): void }): Promise<void> {
  transaction.commit();
}

const timeout = Symbol('timeout');

/** Rejects with `timeout` when it takes too long. The work itself continues. */
async function withLimit<Value>(work: Promise<Value>, limit: number): Promise<Value> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(timeout), limit);
  });
  try {
    return await Promise.race([work, expiry]);
  } finally {
    clearTimeout(timer);
  }
}

function findText(value: unknown): string | undefined {
  const hasText = typeof value === 'object' && value !== null && 'text' in value;
  return hasText && typeof value.text === 'string' ? value.text : undefined;
}

function isAutosavedDocument(value: unknown): value is AutosavedDocument {
  return (
    typeof value === 'object' &&
    value !== null &&
    'text' in value &&
    typeof value.text === 'string' &&
    'status' in value &&
    documentStatuses.some((status) => status === value.status)
  );
}
