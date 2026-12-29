import { inflateSync } from 'node:zlib';

/**
 * Reads the text of a PDF that Chromium made. Other programs write the same things in other ways.
 *
 * @returns for each page all characters in the order in which they are drawn. Without spaces, because
 *   a PDF does not tell where a line or a cell ends.
 */
export function readPdf(pdf: Buffer): string[] {
  // One character for each byte, so that nothing in the packed parts changes.
  const file = pdf.toString('latin1');
  const parts = new Map(
    [...file.matchAll(/^(\d+) 0 obj\n([^]*?)\nendobj/gm)].map(([, id, part]) => [id, part]),
  );
  /** Finds the part that `pattern` refers to with its number. */
  const follow = (text: string, pattern: RegExp): string => {
    const part = parts.get(pattern.exec(text)?.[1]);
    if (part === undefined) throw new Error(`The PDF has nothing for ${pattern}`);
    return part;
  };
  const listPages = (node: string): string[] => {
    const children = /\/Kids \[([^\]]*)\]/.exec(node)?.[1];
    if (children === undefined) return [node];
    return [...children.matchAll(/\d+ 0 R/g)].flatMap(([child]) =>
      listPages(follow(child, /^(\d+)/)),
    );
  };

  return listPages(follow(follow(file, /\/Root (\d+)/), /\/Pages (\d+)/)).map((page) => {
    const fonts = new Map(
      [...page.matchAll(/\/(F\d+) (\d+) 0 R/g)].map(([reference, name]) => [
        name,
        readCharacters(unpack(follow(follow(reference, / (\d+)/), /\/ToUnicode (\d+)/))),
      ]),
    );
    let font: Map<number, string> | undefined;
    let text = '';
    const content = unpack(follow(page, /\/Contents (\d+)/));
    for (const [, name, codes = ''] of content.matchAll(/\/(F\d+) \S+ Tf|<([\dA-F]+)> Tj/g)) {
      if (name) font = fonts.get(name);
      for (const [code] of codes.matchAll(/.{4}/g))
        text += font?.get(parseInt(code, 16)) ?? '\ufffd';
    }
    return text.replace(/\s/g, '');
  });
}

function unpack(part: string): string {
  const packed = /stream\n([^]*)\nendstream/.exec(part)?.[1];
  if (packed === undefined) throw new Error('This part of the PDF has no content');
  return inflateSync(Buffer.from(packed, 'latin1')).toString('latin1');
}

/** Reads which characters belong to the codes of a font. */
function readCharacters(table: string): Map<number, string> {
  const characters = new Map<number, string>();
  for (const [, block = ''] of table.matchAll(/beginbf(?:char|range)([^]*?)endbf/g)) {
    for (const line of block.trim().split('\n')) {
      const [first = '', ...others] = [...line.matchAll(/[\dA-F]+/g)].map(([hex]) => hex);
      const start = parseInt(first, 16);
      const end = others.length > 1 ? parseInt(others[0] ?? '', 16) : start;
      // Some codes are more than one character, such as "fi".
      const units = [...(others.at(-1) ?? '').matchAll(/.{4}/g)].map(([hex]) => parseInt(hex, 16));
      const last = units.pop() ?? 0;
      for (let code = start; code <= end; code += 1) {
        characters.set(code, String.fromCharCode(...units, last + code - start));
      }
    }
  }
  return characters;
}
