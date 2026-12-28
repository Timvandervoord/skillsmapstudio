/**
 * Fails when git tracks something that must not become public. Reads the index instead of the
 * working tree, because the index is what the next commit publishes.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';

const allowedAddresses = new Set([
  '5305979+timvandervoord@users.noreply.github.com',
  'noreply@anthropic.com',
]);

/**
 * The license of idb has to be published to the letter, with the address of its author. Allowed only
 * there. As a hash, so that this file does not publish the address as well.
 */
const licenseAddress = {
  path: 'public/licenses.txt',
  sha256: '5dc0bd6515c294a630316206614f9643bf3f43fbf0cc706bed373fa34c1421e4',
};

const forbiddenExtensions = new Set(
  [
    // Office
    'doc docx docm dot dotx dotm xls xlsx xlsm xlsb xlt xltx xltm ppt pptx pptm pps ppsx ppsm',
    'pot potx potm odt ott ods ots odp otp odg rtf pages numbers vsd vsdx pub one msg pst ost',
    'pdf',
    // Databases
    'db db3 sqlite sqlite3 sqlitedb mdb accdb sql',
    // Keys and credentials. "key" also covers Keynote.
    'key pem p8 p12 pfx ppk jks keystore kdbx gpg pgp asc netrc ovpn env',
    // Archives, because the check cannot look inside
    'zip 7z rar tar gz tgz bz2 xz',
  ].flatMap((extensions) => extensions.split(' ')),
);

// In "roles.db.ts" the forbidden word is part of the name, in "roles.db.bak" it is the file type.
const codeExtensions = new Set('ts mts cts js mjs cjs svelte css'.split(' '));

const privateKeyNames = new Set(['id_rsa', 'id_dsa', 'id_ecdsa', 'id_ed25519']);

interface ContentRule {
  reason: string;
  pattern: RegExp;
}

// The lookbehind lets a match start only at the beginning of a word, so that a long line without
// separators takes linear instead of quadratic time.
const addressInText: ContentRule = {
  reason: 'email address that is not on the list',
  pattern: /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@(?:[\p{L}\p{N}-]+\.)+\p{L}[\p{L}\p{N}-]+/gu,
};

// Arbitrary bytes regularly look like a short address, so this one asks for more.
const addressInBinary: ContentRule = {
  reason: addressInText.reason,
  pattern: /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{2,}@(?:[A-Za-z0-9-]{2,}\.)+[A-Za-z]{2,}/g,
};

const octet = String.raw`(?:25[0-5]|2[0-4]\d|1?\d?\d)`;

const otherContentRules: ContentRule[] = [
  { reason: 'private key', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY/g },
  {
    // Not when the value comes from the environment, as in `_authToken=${NPM_TOKEN}`.
    reason: 'npm credentials',
    pattern: /(?<!\w)(?:npm_config_)?_(?:authToken|password|auth)\s*=\s*(?!["']?\$\{)[^\s=>]\S*/gi,
  },
  {
    reason: 'path of a home folder',
    pattern:
      /(?<![\w.-])\/(?:Users|home)\/[^/\s"'`<>{}$*]+\/|\b[A-Za-z]:\\+[Uu]sers\\+[^\\/:*?"<>|{}$%\r\n]+\\/g,
  },
  {
    reason: 'private IP address',
    pattern: new RegExp(
      String.raw`(?<![\w.])(?:10\.${octet}|172\.(?:1[6-9]|2\d|3[01])|192\.168)(?:\.${octet}){2}(?!\d|\.\d)`,
      'g',
    ),
  },
];

export interface Violation {
  path: string;
  /** Absent when the file itself should not be tracked. */
  line?: number;
  reason: string;
}

export interface CheckResult {
  checkedFiles: number;
  violations: Violation[];
}

function runGit(directory: string, args: string[], input = ''): Buffer {
  const result = spawnSync('git', args, { cwd: directory, input, maxBuffer: Infinity });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`git ${args[0] ?? ''} failed: ${result.stderr.toString().trim()}`);
  }
  return result.stdout;
}

interface TrackedFile {
  mode: string;
  hash: string;
  path: string;
}

function listTrackedFiles(directory: string): TrackedFile[] {
  const root = runGit(directory, ['rev-parse', '--show-toplevel']).toString().replace(/\n$/, '');
  return runGit(root, ['ls-files', '--stage', '-z'])
    .toString()
    .split('\0')
    .filter((entry) => entry !== '')
    .map((entry) => {
      const match = /^(\d+) ([0-9a-f]+) \d\t(.+)$/s.exec(entry);
      if (!match?.[1] || !match[2] || !match[3]) {
        throw new Error('git ls-files gave unexpected output');
      }
      return { mode: match[1], hash: match[2], path: match[3] };
    });
}

/** Returns the contents in the order of the hashes. */
function readObjects(directory: string, hashes: string[]): Buffer[] {
  if (hashes.length === 0) return [];
  const output = runGit(directory, ['cat-file', '--batch'], hashes.join('\n') + '\n');
  let position = 0;
  return hashes.map((hash) => {
    const headerEnd = output.indexOf('\n', position);
    const header = output.subarray(position, headerEnd).toString();
    const size = /^[0-9a-f]+ blob (\d+)$/.exec(header)?.[1];
    if (size === undefined) throw new Error(`git cannot read object ${hash}`);
    const start = headerEnd + 1;
    const end = start + Number(size);
    position = end + 1;
    return output.subarray(start, end);
  });
}

function findForbiddenPath(path: string): string | undefined {
  const segments = path.toLowerCase().split('/');
  const name = segments.at(-1) ?? '';
  if (segments.includes('context')) return 'private material from context/';
  // By prefix, because synchronisation and editors make copies such as "name 2.md" and "name.bak".
  if (name.startsWith('claude.local')) return 'private project instructions';
  if (segments.at(-2) === '.claude' && name.startsWith('settings.local')) return 'private settings';
  if (name.startsWith('.env')) return 'environment file';

  // Without what programs add to a type, as in "a.xlsx~", "a.xlsx 2" and "a.db-wal".
  const [stem = '', ...extensions] = name
    .split('.')
    .map((part) => part.split(/[^a-z0-9_]/)[0] ?? '');
  if (codeExtensions.has(extensions.at(-1) ?? '')) return undefined;
  if (privateKeyNames.has(stem)) return 'private key';
  // JSON is code too, as in "nl.pages.json", but can just as well hold the content of an .env file.
  const forbidden = extensions.at(-1) === 'json' ? new Set(['env']) : forbiddenExtensions;
  const extension = extensions.find((part) => forbidden.has(part));
  return extension === undefined ? undefined : `file type .${extension}`;
}

function findForbiddenMode(mode: string): string | undefined {
  if (mode === '120000') return 'symbolic link';
  if (mode === '160000') return 'submodule';
  return undefined;
}

function isPrivate(value: string): boolean {
  return !allowedAddresses.has(value.toLowerCase());
}

function isLicenseAddress(path: string, value: string): boolean {
  if (path !== licenseAddress.path) return false;
  return createHash('sha256').update(value).digest('hex') === licenseAddress.sha256;
}

function matchesRule(path: string, text: string, { pattern }: ContentRule): boolean {
  const values = text.match(pattern) ?? [];
  return values.some((value) => isPrivate(value) && !isLicenseAddress(path, value));
}

function readContent(content: Buffer): { text: string; addressRule: ContentRule } {
  const byteOrderMark = content.toString('hex', 0, 2);
  if (byteOrderMark === 'fffe' || byteOrderMark === 'feff') {
    const encoding = byteOrderMark === 'fffe' ? 'utf-16le' : 'utf-16be';
    return { text: new TextDecoder(encoding).decode(content), addressRule: addressInText };
  }
  if (!content.includes(0)) return { text: content.toString(), addressRule: addressInText };
  // Without the zero bytes, UTF-16 inside a binary file reads as plain ASCII.
  return { text: content.toString('latin1').replaceAll('\0', ''), addressRule: addressInBinary };
}

function checkContent(path: string, content: Buffer): Violation[] {
  const { text, addressRule } = readContent(content);
  const rules = [addressRule, ...otherContentRules];
  return text
    .split('\n')
    .flatMap((line, index) =>
      rules
        .filter((rule) => matchesRule(path, line, rule))
        .map(({ reason }) => ({ path, line: index + 1, reason })),
    );
}

/** The path ends up in public logs, so it must not reveal a private value either. */
function hidePrivateValues(path: string): string {
  return [addressInText, ...otherContentRules].reduce(
    (result, { pattern }) =>
      result.replace(pattern, (value) => (isPrivate(value) ? '[hidden]' : value)),
    path,
  );
}

/** Checks everything in the index of the git repository that contains `directory`. */
export function checkPublic(directory: string): CheckResult {
  const files = listTrackedFiles(directory);
  const violations: Violation[] = [];
  const readableFiles: TrackedFile[] = [];
  for (const file of files) {
    const path = hidePrivateValues(file.path);
    const forbiddenMode = findForbiddenMode(file.mode);
    const reason = findForbiddenPath(file.path) ?? forbiddenMode;
    if (reason !== undefined) violations.push({ path, reason });
    if (path !== file.path) violations.push({ path, reason: 'private value in the file name' });
    if (forbiddenMode === undefined) readableFiles.push({ ...file, path });
  }
  const contents = readObjects(
    directory,
    readableFiles.map((file) => file.hash),
  );
  readableFiles.forEach(({ path }, index) => {
    const content = contents[index];
    if (content === undefined) throw new Error('git returned fewer files than requested');
    violations.push(...checkContent(path, content));
  });
  return { checkedFiles: files.length, violations };
}

function formatViolation({ path, line, reason }: Violation): string {
  // JSON escapes control characters, which could otherwise forge lines in a log.
  const printablePath = JSON.stringify(path).slice(1, -1);
  return `  ${printablePath}${line === undefined ? '' : `:${line}`}  ${reason}`;
}

// Not import.meta.main: older versions of Node.js do not know it, and would silently check nothing.
if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === import.meta.filename) {
  try {
    const { checkedFiles, violations } = checkPublic(process.cwd());
    if (violations.length > 0) {
      console.error('check:public found files that must not become public:');
      for (const violation of violations) console.error(formatViolation(violation));
      process.exitCode = 1;
    } else {
      console.log(`check:public: ${checkedFiles} tracked files checked, nothing private found`);
    }
  } catch (error) {
    console.error(`check:public could not run: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
}
