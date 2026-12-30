# SkillsMap Studio

English | [Nederlands](README.nl.md)

SkillsMap Studio is an open source web tool for making skills maps in any field and showing skills gaps in a radar chart. It is meant for anyone who wants to describe which skills a role needs and compare that with the skills that are already there.

The app runs entirely in the browser. There is no server, there are no accounts and there is no tracking. It is one of the free, open tools of Mind the Skills Gap, like MetroMap Studio.

## What it does

The app is in Dutch and English.

- List skills and describe them with learning outcomes, written as rows for responsibility, skill and knowledge.
- Put roles next to the skills and choose a current and a desired level for each. Not rated is not the same as level 0.
- Use your own scale of 2 to 11 levels. A new mapping has six, from 0 to 5.
- See the skills profile of a role, and the gap between two situations: the same role now and later, or a current role and a new one.
- Show the result in a radar chart, download it as PNG or SVG, and print a report or save it as a PDF.
- Open an example mapping, about roles in lifelong learning, to explore the app.

## Using it

Open the app at [skillsmap.mindtheskillsgap.eu](https://skillsmap.mindtheskillsgap.eu/). You can also run it [locally](#run-it-locally) or [host it yourself](#host-it-yourself). The manual is part of the app: choose **Manual** in the menu, or **Help** at the top.

**The file on your computer is the copy to rely on.** The app also keeps the open mapping in your browser, but the browser can delete that by itself. Choose **Save** to make a `.skillsmap.json` file. The format is described in [`docs/bestandsformaat.md`](docs/bestandsformaat.md) (in Dutch).

The app is tested automatically in Chromium, Firefox and the WebKit of Playwright. It has not been tested in Safari itself yet.

## Run it locally

You need Git and Node.js 24, version 24.11 or later. With an unsupported version, `npm ci` stops with an error.

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
npm ci
npm run dev
```

Open the address that `npm run dev` prints. Press Ctrl+C to stop.

## Host it yourself

With Git and Docker with Compose:

```bash
git clone https://github.com/Timvandervoord/skillsmapstudio.git
cd skillsmapstudio
docker compose up -d --build
```

The app is then at <http://localhost:8080>, reachable from that computer only. For other people, put a reverse proxy in front of it that provides **HTTPS**; without HTTPS the app does not work on an address other than `localhost`. [`docs/installatie.md`](docs/installatie.md) (in Dutch) has the proxy settings, how to use your own web server, how to update and go back, and how to check the result.

## Development

The end-to-end tests need browsers, which you install once:

```bash
npx playwright install chromium firefox webkit
```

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
| `npm run test:e2e`     | Tests the build with Playwright in the three browsers; run `npm run build` first              |
| `npm run check:public` | Checks that Git tracks nothing private                                                        |
| `npm run verify`       | Runs `check:public`, `format:check`, `typecheck`, `lint`, `test:unit`, `build` and `test:e2e` |

The end-to-end tests use port 4273 and the next one. Set `E2E_PORT` to use others, for example `E2E_PORT=4300 npm run test:e2e`.

### Code layout

```
src/core/       data model, calculations, layout of the radar chart and file format, in pure TypeScript
src/platform/   access to the browser: files, images, printing, storage and the check for other tabs
src/state/      the open mapping, undo and redo, saving and opening, choices for the results, reports
src/ui/         Svelte components
src/i18n/       texts in Dutch and English
src/examples/   the example mapping in Dutch and English, only used by ui
manual.*.html   the manual, built along with the app
scripts/        build plugin and repository checks
tests/e2e/      end-to-end tests; unit tests sit next to the code as *.test.ts
```

Dependencies go one way: `ui → state → platform → core`. A layer may use everything to its right and nothing to its left. Only `ui` uses `i18n`. ESLint enforces this.

The design, the visual style and the build plan are in [`docs/`](docs/). These are internal documents, written in Dutch.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) to report a vulnerability. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

Everything that is committed here becomes public and stays in the history, so do not add private files. `npm run check:public` helps to catch mistakes.

## License

Copyright (C) 2026 Tim van der Voord

SkillsMap Studio is free software under the [GNU Affero General Public License](LICENSE), version 3 or, at your option, any later version. You may use, change and share it. If you share the app, changed or not, you must offer its source code under the same license. The same applies if you let others use a changed version over a network. It comes without any warranty. What you make with the app, such as mappings and reports, is yours.

The app also uses Svelte, Zod, idb, Bootstrap Icons and the Familjen Grotesk font. Their licenses are in [`public/licenses.txt`](public/licenses.txt).

The name and the logo of Mind the Skills Gap are not covered by this license. If you publish your own version of the app, replace the logo, the icon and the bar at the top, and let the source code links in the menu and in `public/licenses.txt` point to your version.
