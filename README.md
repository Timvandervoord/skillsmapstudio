# SkillsMapStudio

SkillsMapStudio is an open source web tool for making skills maps in any field and showing skills gaps in a radar chart. It is meant for anyone who wants to describe which skills a role needs and compare that with the skills that are already there.

The app runs entirely in the browser. There is no server, there are no accounts and there is no tracking. It belongs to the same set of tools as MetroMap Studio.

## Status

SkillsMapStudio is in development. What you can do now, in Dutch or English:

- open an example mapping, about roles in lifelong learning, to explore the app
- start a mapping and give it a title and a description
- add, rename, reorder and remove skills
- open the specification of a skill, to read it or to edit its description and learning outcomes
- write a learning outcome as rows for responsibility, skill and knowledge, with an example sentence for each row, and optionally give it a level
- change the levels: a new mapping has six, from 0 to 5, and you can rename, add, reorder and remove them, with 2 to 11 levels in a mapping
- add, rename, describe and remove roles
- choose the current and desired level for each skill and role in a table, or leave it as not rated yet, which is not the same as level 0
- see the skills profile of a role: its current or desired level for each skill, the learning outcomes up to that level, and a radar chart
- compare the current with the desired level of a role, or a role with another role, and see the gap for each skill, the total gap and the missing learning outcomes
- see the comparison in a radar chart and download it as a PNG or SVG image
- print a skills profile or a gap report, or save it as a PDF
- save the mapping as a file, open it again and make a copy
- undo and redo up to 50 steps
- close or reload the page and go on where you left off, because the browser keeps your work automatically

What does not work yet:

- the manual: the buttons **Manual** and **Help** are visible but disabled

## Reading the skills profile and the gap analysis

- **Not rated is not level 0.** The line in the radar chart is interrupted at a skill without a rating. In the gap analysis, the gap of a skill is not known if one of the two sides has no rating, and the skill does not count in the total gap.
- **Higher than needed is not a gap.** It counts as 0 and does not make up for a gap in another skill.
- **Learning outcomes without a level are listed separately.** Without a level, the app cannot tell whether they belong to the profile or to the gap.
- **The radar chart needs at least 3 skills.** With fewer, you still get the list or the table.
- **You can leave skills out of the radar chart.** Your choice applies to both radar charts. The list, the table and the total gap are always about all skills.

## Printing and exporting

- **Print**, under **Skills profile** and **Gap analysis**, prints a report of what you chose there. To make a PDF, choose to save as PDF in the print window of the browser.
- **Download PNG** and **Download SVG**, under **Gap analysis**, save the radar chart as an image.
- **Export**, at the top, has all of this together: **Print skills profile**, **Print gap report**, **Radar chart as PNG** and **Radar chart as SVG**. It uses the choices you made under **Skills profile** and **Gap analysis**, and shows them. The images are of the radar chart of the gap analysis.
- **Printing with the browser itself**, such as with Ctrl+P or Cmd+P, gives the same report as **Print** if there is one for the part that is open. Otherwise it prints that part as you see it, without the buttons. A table with many roles can then be too wide for the paper.
- **Folding does not change a report.** Learning outcomes that you folded on the screen are still on paper. Skills that are not rated are in the report too, and it says so.
- **Only the gap report has a radar chart.** It leaves out the skills that you left out on the screen.

## Where your work is

**The file on your computer is the copy to rely on.** Choose **Save** to make it. Its name ends in `.skillsmap.json`. The top of the page shows whether your latest changes are in a file; on a narrow screen, an icon on the **Save** button shows this.

- **Automatic saving:** the app also keeps the open mapping in your browser, one mapping at a time. The browser can delete this by itself, for example when it needs space, and it is gone when you clear the data of the site. So save your work as a file too.
- **A second tab:** only the first tab keeps work automatically. A second tab shows a notice and does not overwrite the work of the first one. What you do there is lost when you close or reload it without saving it as a file.
- **Saving again:** this depends on the browser.
  - If the browser lets the app write to files (the File System Access API), **Save** writes to the same file again. After a reload, the app asks for a place again.
  - Otherwise, every **Save** downloads a new file. The app cannot see whether the download succeeded, so check that the file is there.
- **Images:** a PNG or SVG of the radar chart is always a new download. It is not a copy of your work, because the app cannot open it again.

The app has only been tested in Chromium so far. Safari and Firefox have not been fully tested yet.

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

After that, `npm run verify` runs every check. The workflow in `.github/workflows/verify.yml` runs the same command for pull requests and pushes to `main`, and then `npm audit --omit=dev`.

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
src/core/       data model, calculations, layout of the radar chart and file format, in pure TypeScript
src/platform/   access to the browser: files, images, printing, storage and the check for other tabs
src/state/      the open mapping, undo and redo, saving and opening, choices for the results, reports
src/ui/         Svelte components
src/i18n/       texts in Dutch and English
src/examples/   the example mapping in Dutch and English, only used by ui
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
