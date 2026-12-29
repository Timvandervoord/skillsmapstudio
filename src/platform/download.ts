/** A browser reads the address after the click, and does not tell when it is done. */
const downloadStartsWithin = 60_000;

/**
 * Lets the browser download a file.
 *
 * @throws when the browser does not allow it
 */
export function startDownload(name: string, content: Blob): void {
  const url = URL.createObjectURL(content);
  setTimeout(() => URL.revokeObjectURL(url), downloadStartsWithin);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
}
