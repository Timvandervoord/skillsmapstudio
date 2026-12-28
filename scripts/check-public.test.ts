import { execFileSync, spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { checkPublic } from './check-public.ts';

// Assembled here, because this file goes through the check itself.
const privateAddress = ['someone.private', 'mail.example.org'].join('@');
const privateKeyHeader = ['-----BEGIN', 'PRIVATE KEY-----'].join(' ');
const macHome = ['', 'Users', 'someone', 'file'].join('/');
const linuxHome = ['', 'home', 'someone', 'file'].join('/');
const windowsHome = ['C:', 'Users', 'Some One', 'file'].join('\\');
const npmSetting = (name: string, value: string) => `//registry.example.org/:_${name}=${value}`;
const ipAddress = (...parts: number[]) => parts.join('.');

const script = fileURLToPath(new URL('./check-public.ts', import.meta.url));

// Inside a git hook these variables would point the tests at the real repository.
delete process.env.GIT_DIR;
delete process.env.GIT_WORK_TREE;
delete process.env.GIT_INDEX_FILE;

let repository: string;

function git(...args: string[]): void {
  execFileSync('git', args, { cwd: repository, stdio: 'pipe' });
}

function write(path: string, content: string | Buffer = 'content\n'): void {
  mkdirSync(dirname(join(repository, path)), { recursive: true });
  writeFileSync(join(repository, path), content);
}

function track(path: string, content?: string | Buffer): void {
  write(path, content);
  git('add', '-f', '--', path);
}

function runScript(directory = repository) {
  return spawnSync(process.execPath, [script], { cwd: directory, encoding: 'utf8' });
}

beforeEach(() => {
  repository = mkdtempSync(join(tmpdir(), 'check public '));
  git('init', '--quiet');
});

afterEach(() => {
  rmSync(repository, { recursive: true, force: true });
});

describe('paths', () => {
  it.each([
    'context/note.txt',
    'Context/note.txt',
    'docs/context/note.txt',
    'CLAUDE.local.md',
    'docs/claude.local.md',
    'CLAUDE.local 2.md',
    'CLAUDE.local.md.bak',
    'CLAUDE.local (conflicted copy 2026-01-31 120000).md',
    '.claude/settings.local.json',
    '.claude/settings.local 2.json',
    'a.docx',
    'a.XLSX',
    'a.pptx',
    'a.ods',
    'a.pdf',
    'a.sqlite3',
    'a.db',
    'a.db-wal',
    'a.mdb',
    'server.key',
    'server.pem',
    'keys.kdbx',
    'id_ed25519',
    '.env',
    '.env.production',
    'production.env',
    'a.env.local',
    'a.zip',
    'a.7z',
    'a.rar',
    'a.tar',
    'a.tar.gz',
    'a.tgz',
    'a.bz2',
    'a.xz',
    '.netrc',
    'office.ovpn',
    'a.xlsx.bak',
    'a.xlsx~',
    'a.xlsx 2',
    'a.pem.txt',
    'id_rsa.bak',
    '.env.json',
    'prod.env.json',
    'id_rsa.json',
    'id_dsa.json',
    'id_ecdsa.json',
    'id_ed25519.json',
  ])('rejects %s', (path) => {
    track(path);
    expect(checkPublic(repository).violations.map((violation) => violation.path)).toEqual([path]);
  });

  it.each([
    'src/context.ts',
    'docs/environment.md',
    'src/key.ts',
    'src/database.ts',
    'id_ed25519.ts',
    'src/example.key.ts',
    'src/example.db.test.ts',
    'src/Example.pages.svelte',
    'src/environment.d.ts',
    'src/zip.ts',
    'src/a.b.c.json',
    'src/i18n/nl.pages.json',
    'tests/files/v1.key.json',
    '.npmrc',
    '.claude/settings.json',
    'README.md',
  ])('accepts %s', (path) => {
    track(path);
    expect(checkPublic(repository)).toEqual({ checkedFiles: 1, violations: [] });
  });

  it('sees a forced file that .gitignore excludes and that is not committed', () => {
    track('.gitignore', 'context/\n');
    track('context/note.txt');
    expect(checkPublic(repository).violations).toHaveLength(1);
  });

  it('sees a tracked file that is gone from the working tree', () => {
    track('context/note.txt');
    rmSync(join(repository, 'context'), { recursive: true });
    expect(checkPublic(repository).violations).toHaveLength(1);
  });

  it('rejects symbolic links', () => {
    symlinkSync('README.md', join(repository, 'link.md'));
    git('add', 'link.md');
    expect(checkPublic(repository).violations).toEqual([
      { path: 'link.md', reason: 'symbolic link' },
    ]);
  });

  it('rejects submodules', () => {
    git('update-index', '--add', '--cacheinfo', `160000,${'1'.repeat(40)},library`);
    expect(checkPublic(repository).violations).toEqual([{ path: 'library', reason: 'submodule' }]);
  });

  it('ignores files that git does not track', () => {
    write('context/note.txt');
    write('note.txt', privateAddress);
    expect(checkPublic(repository)).toEqual({ checkedFiles: 0, violations: [] });
  });

  it('checks the whole repository when started in a subdirectory', () => {
    track('context/note.txt');
    track('src/main.ts');
    expect(checkPublic(join(repository, 'src')).violations).toHaveLength(1);
  });

  it.each(['context/with space.txt', 'context/quote " and \\.txt', 'context/new\nline é.txt'])(
    'handles the file name %j',
    (path) => {
      track(path);
      expect(checkPublic(repository).violations.map((violation) => violation.path)).toEqual([path]);
    },
  );
});

describe('email addresses', () => {
  it('reports the file and every line, not the address', () => {
    track('notes/my file.txt', `one\n${privateAddress}\nthree\n<${privateAddress}>, hello\n`);
    const { violations } = checkPublic(repository);
    expect(violations.map(({ path, line }) => [path, line])).toEqual([
      ['notes/my file.txt', 2],
      ['notes/my file.txt', 4],
    ]);
    expect(JSON.stringify(violations)).not.toContain(privateAddress);
  });

  it('reads the index, not the working tree', () => {
    track('staged.txt', privateAddress);
    write('staged.txt', 'cleaned up but not staged');
    track('clean.txt', 'clean');
    write('clean.txt', privateAddress);
    expect(checkPublic(repository).violations.map((violation) => violation.path)).toEqual([
      'staged.txt',
    ]);
  });

  it('accepts the addresses on the list, whatever their case', () => {
    track(
      'allowed.txt',
      '5305979+Timvandervoord@users.noreply.github.com, NOREPLY@anthropic.com.\n',
    );
    expect(checkPublic(repository).violations).toEqual([]);
  });

  describe('in the license of idb', () => {
    // Read from the package, so that this file does not publish the address again.
    const license = readFileSync(new URL('../node_modules/idb/LICENSE', import.meta.url), 'utf8');
    const address = /<([^<>]+)>/.exec(license)?.[1] ?? '';

    it('accepts the license to the letter in public/licenses.txt', () => {
      expect(address).toContain('@');
      track('public/licenses.txt', license);
      expect(checkPublic(repository).violations).toEqual([]);
    });

    it.each(['LICENSE', 'src/licenses.txt', 'docs/public/licenses.txt', 'public/licenses.txt.bak'])(
      'rejects its address in %s',
      (path) => {
        track(path, license);
        expect(checkPublic(repository).violations.map((violation) => violation.path)).toEqual([
          path,
        ]);
      },
    );

    it('rejects every other address in public/licenses.txt', () => {
      const lines = [address, privateAddress, `x${address}`, `${address}.example`];
      track('public/licenses.txt', lines.join('\n'));
      expect(checkPublic(repository).violations.map(({ line }) => line)).toEqual([2, 3, 4]);
    });

    it('rejects another address on the same line', () => {
      track('public/licenses.txt', `${address} ${privateAddress}`);
      expect(checkPublic(repository).violations).toHaveLength(1);
    });
  });

  it.each([
    ['a longer local part', `x.${['noreply', 'anthropic.com'].join('@')}`],
    ['a longer domain', `${['noreply', 'anthropic.com'].join('@')}.example.org`],
    ['a second address on the line', `${['noreply', 'anthropic.com'].join('@')} ${privateAddress}`],
    ['an international domain', ['info', 'münster.example'].join('@')],
  ])('rejects %s', (_, content) => {
    track('file.txt', content);
    expect(checkPublic(repository).violations).toHaveLength(1);
  });

  it('includes package-lock.json', () => {
    track('package-lock.json', JSON.stringify({ author: privateAddress }));
    expect(checkPublic(repository).violations).toHaveLength(1);
  });

  it.each([
    ['UTF-16', Buffer.from(`\uFEFF${privateAddress}`, 'utf16le')],
    ['big-endian UTF-16', Buffer.from(`\uFEFF${privateAddress}`, 'utf16le').swap16()],
    ['UTF-16 without a byte order mark', Buffer.from(privateAddress, 'utf16le')],
    [
      'UTF-16 with an international domain',
      Buffer.from(`\uFEFF${['info', 'münster.example'].join('@')}`, 'utf16le'),
    ],
    [
      'readable metadata in a binary file',
      Buffer.concat([
        Buffer.from([0x89, 0x50, 0, 0xff, 0xfe]),
        Buffer.from(`<dc:creator>${privateAddress}</dc:creator>`),
        Buffer.from([0, 0xff]),
      ]),
    ],
  ])('finds an address in %s', (_, content) => {
    track('file.png', content);
    expect(checkPublic(repository).violations).toHaveLength(1);
  });

  it.each([
    ['a single character per part', [0x00, 0x61, 0x40, 0x62, 0x2e, 0x63, 0x64, 0xff]],
    // Two letters é before the at sign: valid in text, but only chance in a binary file.
    [
      'letters outside ASCII',
      [0x00, 0xc3, 0xa9, 0xc3, 0xa9, 0x40, 0x41, 0xc3, 0x9f, 0x2e, 0x63, 0x64, 0xff],
    ],
  ])('accepts bytes in a binary file that look like an address by chance: %s', (_, bytes) => {
    track('image.png', Buffer.from(bytes));
    expect(checkPublic(repository).violations).toEqual([]);
  });

  it('does not mistake packages, versions and decorators for addresses', () => {
    track('file.txt', 'node_modules/@types/node svelte@5.0.0 @component a @ b.example\n');
    expect(checkPublic(repository).violations).toEqual([]);
  });

  it('stays fast on a long line without separators', () => {
    track('long.txt', 'a'.repeat(1_000_000));
    const start = performance.now();
    expect(checkPublic(repository).violations).toEqual([]);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe('other private content', () => {
  it.each([
    ['a private key', privateKeyHeader],
    ['an RSA key', privateKeyHeader.replace('PRIVATE', 'RSA PRIVATE')],
    ['a PGP key', privateKeyHeader.replace('KEY', 'KEY BLOCK')],
    ['a macOS home folder', `see ${macHome}`],
    ['a file URL', `file://${macHome}`],
    ['a Linux home folder', `"${linuxHome}"`],
    ['a Windows home folder', windowsHome],
    ['an escaped Windows home folder', JSON.stringify(windowsHome)],
    ['an npm token', npmSetting('authToken', 'a1b2')],
    ['an npm password', npmSetting('password', 'a1b2')],
    ['npm credentials', npmSetting('auth', 'a1b2').replace(/^.*:/, '')],
    ['an npm token with spaces and quotes', npmSetting('authToken', ' "a1b2"').replace('=', ' =')],
    ['an npm token in a variable', npmSetting('authToken', 'a1b2').replace(/^.*:/, 'npm_config_')],
    [
      'an npm token in a variable in capitals',
      npmSetting('authToken', 'a1b2').replace(/^.*:/, 'npm_config_').toUpperCase(),
    ],
    ['10/8', `http://${ipAddress(10, 1, 2, 3)}:80/`],
    ['172.16/12', ipAddress(172, 31, 0, 1)],
    ['192.168/16', `Server ${ipAddress(192, 168, 1, 20)}.`],
  ])('rejects %s without showing it', (_, content) => {
    track('file.txt', `first line\n${content}\n`);
    const { violations } = checkPublic(repository);
    expect(violations.map(({ path, line }) => [path, line])).toEqual([['file.txt', 2]]);
    expect(JSON.stringify(violations)).not.toContain(content);
  });

  it.each([
    ['this computer', '127.0.0.1'],
    ['public addresses', `${ipAddress(172, 32, 0, 1)} ${ipAddress(192, 169, 0, 1)}`],
    ['versions', '"10.0.1", "^10.17.0", "v10.0.0.1", "10.0.26100.1", "1.10.0.0.1", "10.0.0.0.1"'],
    ['placeholders', '/Users/<name>/file /home/$USER/file C:\\Users\\<name>\\file'],
    ['addresses of pages', 'https://example.org/home/page/ /users/list/a ../Users/List/a'],
    ['an npm token from the environment', npmSetting('authToken', '${NPM_TOKEN}')],
    [
      'a variable that gets an npm token from the environment',
      npmSetting('authToken', '${NPM_TOKEN}').replace(/^.*:/, 'npm_config_'),
    ],
    ['a comparison with such a name', 'if (this._password === other || _auth == 1) {}'],
    ['a public key', privateKeyHeader.replace('PRIVATE', 'PUBLIC')],
  ])('accepts %s', (_, content) => {
    track('file.txt', content);
    expect(checkPublic(repository).violations).toEqual([]);
  });

  it('hides an IP address in a file name', () => {
    const address = ipAddress(192, 168, 1, 20);
    track(`server ${address}.txt`);
    const { violations } = checkPublic(repository);
    expect(violations).toHaveLength(1);
    expect(JSON.stringify(violations)).not.toContain(address);
  });
});

describe('.gitignore', () => {
  function isIgnored(path: string): boolean {
    copyFileSync(new URL('../.gitignore', import.meta.url), join(repository, '.gitignore'));
    return spawnSync('git', ['check-ignore', '--quiet', path], { cwd: repository }).status === 0;
  }

  it.each([
    'CLAUDE.local 2.md',
    'CLAUDE.local.md.bak',
    '.claude/settings.local 2.json',
    'docs/a.xlsx',
    'docs/a.pdf',
    'a.sqlite',
    'a.pem',
    'id_ed25519',
  ])('ignores %s', (path) => {
    expect(isIgnored(path)).toBe(true);
  });

  it.each(['CLAUDE.md', '.claude/settings.json', 'src/key.ts', 'src/example.db.ts'])(
    'does not ignore %s',
    (path) => {
      expect(isIgnored(path)).toBe(false);
    },
  );
});

describe('command', () => {
  it('succeeds on a clean repository and says how many files it checked', () => {
    track('src/main.ts');
    const result = runScript();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('1 ');
  });

  it('fails and prints the place, but never the address', () => {
    track('notes.txt', `\n${privateAddress}\n`);
    track(`${privateAddress}.txt`);
    const result = runScript();
    const output = result.stdout + result.stderr;
    expect(result.status).toBe(1);
    expect(output).toContain('notes.txt:2');
    expect(output).not.toContain(privateAddress);
  });

  it('prints a file name with a line break on one line', () => {
    track('context/a\nb.txt');
    expect(runScript().stderr).toContain('context/a\\nb.txt');
  });

  it('also runs when started through a symbolic link', () => {
    track('context/note.txt');
    const link = join(repository, 'link.ts');
    symlinkSync(script, link);
    const result = spawnSync(process.execPath, [link], { cwd: repository, encoding: 'utf8' });
    expect(result.status).toBe(1);
  });

  it('fails outside a git repository', () => {
    const directory = mkdtempSync(join(tmpdir(), 'no repository '));
    try {
      expect(runScript(directory).status).toBe(1);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('fails when the content of a tracked file cannot be read', () => {
    git('update-index', '--add', '--cacheinfo', `100644,${'1'.repeat(40)},missing.txt`);
    expect(runScript().status).toBe(1);
  });
});
