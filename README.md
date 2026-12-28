# SkillsMapStudio

SkillsMapStudio is an open source web tool for making skills maps in any field and showing skills gaps in a radar chart. It is meant for anyone who wants to describe which skills a role needs and compare that with the skills that are already there.

The app runs entirely in the browser. There is no server, there are no accounts and there is no tracking. It belongs to the same set of tools as MetroMap Studio.

## Status

SkillsMapStudio is in development and **not usable yet**. Only the foundation is there: an empty app with its five sections and a choice between Dutch and English, plus the tests and checks around it. The data model, the calculations and the safe reading of files exist in `src/core/`, but the app does not use them yet.

These parts do not work yet:

- describing skills and their learning outcomes
- the mapping of skills to roles and levels
- saving and opening files
- the radar chart
- the skills profile and gap reports

Buttons for later features are visible but disabled.

## Run it locally

You need Git and Node.js 24, version 24.11 or later. With an unsupported version, `npm ci` stops with an error.

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
npm ci
npm run dev
```

Open the address that `npm run dev` prints. Press Ctrl+C to stop.

The end-to-end tests need a browser, which you install once:

```bash
npx playwright install chromium
```

After that, `npm run verify` runs every check. The workflow in `.github/workflows/verify.yml` runs the same command for pull requests and pushes to `main`.

| Command                | What it does                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------------- |
| `npm run dev`          | Starts the app for development and updates it while you edit                                  |
| `npm run build`        | Builds the app as static files in `dist/`                                                     |
| `npm run preview`      | Serves the build from `dist/`; run `npm run build` first                                      |
| `npm run typecheck`    | Checks the types in TypeScript and Svelte files                                               |
| `npm run lint`         | Runs ESLint, including the rules for the layers below                                         |
| `npm run format`       | Formats the files with Prettier                                                               |
| `npm run format:check` | Checks the formatting without changing anything                                               |
| `npm run test:unit`    | Runs the unit tests with Vitest                                                               |
| `npm run test:e2e`     | Tests the build in Chromium with Playwright; run `npm run build` first                        |
| `npm run check:public` | Checks that Git tracks nothing private                                                        |
| `npm run verify`       | Runs `check:public`, `format:check`, `typecheck`, `lint`, `test:unit`, `build` and `test:e2e` |

## Code layout

```
src/core/       pure TypeScript, without Svelte, browser or storage
src/platform/   access to the browser, such as storage
src/state/      state of the app
src/ui/         Svelte components
src/i18n/       texts in Dutch and English
scripts/        build plugin and repository checks
tests/e2e/      end-to-end tests; unit tests sit next to the code as *.test.ts
```

Dependencies go one way: `ui → state → platform → core`. A layer may use everything to its right and nothing to its left. Only `ui` uses `i18n`. ESLint enforces this.

The design, the visual style and the build plan are in [`docs/`](docs/). These are internal documents, written in Dutch.

## Keep private files out

Everything that is committed here becomes public and stays in the history, even after it is deleted. So do not add confidential files, personal data, passwords or keys, and use invented examples.

`npm run check:public` helps to catch mistakes. It looks at what is in the Git index, so also at files that are staged but not committed yet, and fails on:

- the folder `context/`, local settings and `.env` files
- Office, PDF and database files, archives and keys
- symbolic links and submodules
- email addresses that are not on a short list (in `public/licenses.txt`, the address in the license of idb is allowed too), private IP addresses, paths of home folders, private keys and npm credentials

It cannot recognise every secret, and it does not look at older commits. Check `git status` yourself before you commit.

## License

SkillsMapStudio is available under the [MIT License](LICENSE). It also uses Svelte, Zod, idb, Bootstrap Icons and the Barlow font. Their licenses are in [`public/licenses.txt`](public/licenses.txt).
