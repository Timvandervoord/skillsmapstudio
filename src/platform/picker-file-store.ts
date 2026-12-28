import {
  type Cancelled,
  type Failed,
  failed,
  type FileStore,
  type FileTarget,
  readFile,
  type WriteResult,
} from './file-store';

// TypeScript does not describe these, because not every browser has them.

interface FileHandle extends FileSystemFileHandle {
  requestPermission(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
}

interface PickerOptions {
  types: { accept: Record<string, string[]> }[];
}

/** The part of the File System Access API that opens a window to choose a file. */
export interface FilePickers {
  showOpenFilePicker(options: PickerOptions): Promise<[FileHandle]>;
  showSaveFilePicker(options: PickerOptions & { suggestedName: string }): Promise<FileHandle>;
}

const types = [{ accept: { 'application/json': ['.json'] } }];

/** Uses the File System Access API, which can write to the same file again. */
export function createPickerFileStore(pickers: FilePickers): FileStore {
  return {
    async open() {
      let handle: FileHandle;
      let file: File;
      try {
        [handle] = await pickers.showOpenFilePicker({ types });
        file = await handle.getFile();
      } catch (error) {
        return explainPickerError(error, 'read-failed');
      }
      const result = await readFile(file);
      return result.status === 'done' ? { ...result, target: createTarget(handle) } : result;
    },

    async save(suggestedName, text) {
      let handle: FileHandle;
      try {
        handle = await pickers.showSaveFilePicker({ types, suggestedName });
      } catch (error) {
        return explainPickerError(error, 'write-failed');
      }
      const result = await writeFile(handle, text);
      return result.status === 'done' ? { ...result, target: createTarget(handle) } : result;
    },
  };
}

function createTarget(handle: FileHandle): FileTarget {
  return {
    async write(text) {
      try {
        const permission = await handle.requestPermission({ mode: 'readwrite' });
        // Still 'prompt' means that the user closed the question.
        if (permission === 'prompt') return { status: 'cancelled' };
        if (permission === 'denied') return failed('not-allowed');
      } catch {
        return failed('not-allowed');
      }
      return writeFile(handle, text);
    },
  };
}

async function writeFile(handle: FileHandle, text: string): Promise<WriteResult> {
  let stream: FileSystemWritableFileStream | undefined;
  try {
    // Writes to a temporary file, which replaces the real one when closing succeeds.
    stream = await handle.createWritable();
    await stream.write(text);
    await stream.close();
    return { status: 'done' };
  } catch (error) {
    // Removes the temporary file. Fails when the browser already did, and then nothing is left to do.
    await stream?.abort().catch(() => undefined);
    return failed(isRefusal(error) ? 'not-allowed' : 'write-failed');
  }
}

function explainPickerError<Code extends 'read-failed' | 'write-failed'>(
  error: unknown,
  otherwise: Code,
): Cancelled | Failed<Code | 'not-allowed'> {
  if (hasName(error, 'AbortError')) return { status: 'cancelled' };
  return isRefusal(error) ? failed('not-allowed') : failed(otherwise);
}

function isRefusal(error: unknown): boolean {
  return hasName(error, 'NotAllowedError') || hasName(error, 'SecurityError');
}

function hasName(error: unknown, name: string): boolean {
  return error instanceof DOMException && error.name === name;
}
