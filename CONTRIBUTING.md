# Contributing

Thank you for helping. Open an issue before you start on a larger change, so that we can agree on it first. To report a vulnerability, do not open an issue: see [SECURITY.md](SECURITY.md).

## Getting started

Set up the project as described under [Run it locally](README.md#run-it-locally) and [Development](README.md#development).

## Before you open a pull request

Run `npm run verify`. It has to pass.

- Keep the layers: `ui → state → platform → core`, never the other way.
- Start with a failing test for a change in `core`, `platform` or `state`, and for every bug fix.
- Screen texts are only in `src/i18n/`, always in Dutch and English. Update both manuals when something on the screen changes.
- The app has to work with the keyboard alone, and the accessibility checks have to pass.
- Keep the tool generic: no words of one profession in code, defaults or translations. Only the example mapping may have them.
- Discuss a new runtime dependency first.
- A change of the file format needs a new version, a migration and a test file. Keep the old test files, and update [`docs/bestandsformaat.md`](docs/bestandsformaat.md).
- Code, comments and commit messages are in English. Use [Conventional Commits](https://www.conventionalcommits.org), with small commits for one subject.

## What must not be in the repository

Everything you commit becomes public and stays in the history. Do not add personal data, real skills maps of people or organisations, passwords, keys, private addresses or material that you have no right to publish. Use invented examples. `npm run check:public` catches some mistakes, not all.

To keep your own email address out of the history, you can use the noreply address that GitHub gives you.

By contributing, you agree that your work is available under the [GNU Affero General Public License](LICENSE), version 3 or later.
