import { limits } from '../core/limits';

export type OpenErrorCode =
  | 'too-large'
  /** Not UTF-8, so not a file of this app. */
  | 'invalid-encoding'
  /** The browser does not allow it, for example because it does not follow a click. */
  | 'not-allowed'
  | 'read-failed';

export type SaveErrorCode = 'not-allowed' | 'write-failed';

/** Cancelling is a choice of the user, not an error. */
export type Cancelled = { status: 'cancelled' };
export type Failed<Code> = { status: 'failed'; error: Code };

export type ReadResult = { status: 'done'; text: string } | Failed<OpenErrorCode>;
export type WriteResult = { status: 'done' } | Cancelled | Failed<SaveErrorCode>;

/** A file on the computer of the user that can be written again. Valid until the page closes. */
export interface FileTarget {
  /**
   * Replaces the content. The browser may ask the user for permission first, so call this shortly
   * after a click or key press. When it does not succeed, the file keeps its old content.
   *
   * Wait for the previous call to finish. When two overlap, the older text can end up in the file
   * while both report `done`.
   */
  write(text: string): Promise<WriteResult>;
}

export type OpenResult =
  | { status: 'done'; text: string; target: FileTarget | undefined }
  | Cancelled
  | Failed<OpenErrorCode>;

export type SaveResult =
  { status: 'done'; target: FileTarget | undefined } | Cancelled | Failed<SaveErrorCode>;

/**
 * Opens and saves files on the computer of the user. Nothing here throws. Without a `target`, the
 * browser cannot write to the same file again.
 *
 * Call both shortly after a click or key press, or the browser refuses with `not-allowed`. Choosing
 * a file counts as a click, so one can follow the other. Wait for the first to finish.
 */
export interface FileStore {
  /** Lets the user choose a file and reads it. What is in it is not checked: use `parseSkillsMap`. */
  open(): Promise<OpenResult>;
  /**
   * Saves in a new place: one that the user chooses, or a download. A download is `done` as soon as
   * it starts. Choosing an existing file empties it at once, so a failure can leave an empty file.
   */
  save(name: string, text: string): Promise<SaveResult>;
}

/** Reads a file that the user chose, but not one that is too large. */
export async function readFile(file: File): Promise<ReadResult> {
  if (file.size > limits.fileBytes) return failed('too-large');
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return failed('read-failed');
  }
  try {
    return { status: 'done', text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) };
  } catch {
    return failed('invalid-encoding');
  }
}

/** The result of a file action that did not work. Cancelling is not a failure. */
export function failed<Code extends string>(error: Code): Failed<Code> {
  return { status: 'failed', error };
}
