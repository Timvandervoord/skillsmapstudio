import { createDownloadFileStore } from './download-file-store';
import type { FileStore } from './file-store';
import { createPickerFileStore, type FilePickers } from './picker-file-store';

/** Gives the best way to open and save files that this browser has. */
export function createFileStore(): FileStore {
  return hasFilePickers(window) ? createPickerFileStore(window) : createDownloadFileStore();
}

function hasFilePickers(target: Window): target is Window & FilePickers {
  return 'showOpenFilePicker' in target && 'showSaveFilePicker' in target;
}
