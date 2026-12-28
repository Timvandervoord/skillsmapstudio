import { failed, type FileStore, readFile } from './file-store';

/** A browser reads the address after the click, and does not tell when it is done. */
const downloadStartsWithin = 60_000;

/** Works in every browser. Saving is a download, so there is no file to write to again. */
export function createDownloadFileStore(): FileStore {
  return {
    async open() {
      // Without a recent click the browser ignores the request, and would never answer.
      if (navigator.userActivation?.isActive === false) return failed('not-allowed');
      const file = await chooseFile();
      if (!file) return { status: 'cancelled' };
      const result = await readFile(file);
      return result.status === 'done' ? { ...result, target: undefined } : result;
    },

    async save(name, text) {
      try {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        setTimeout(() => URL.revokeObjectURL(url), downloadStartsWithin);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        return { status: 'done', target: undefined };
      } catch {
        return failed('write-failed');
      }
    },
  };
}

function chooseFile(): Promise<File | undefined> {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  return new Promise((resolve) => {
    function finish(): void {
      input.remove();
      resolve(input.files?.[0]);
    }
    input.addEventListener('change', finish);
    input.addEventListener('cancel', finish);
    // In the page, so that the browser cannot clean it up while the user is choosing.
    document.body.append(input);
    input.click();
  });
}
