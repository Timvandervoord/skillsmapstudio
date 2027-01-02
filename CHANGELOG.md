# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The levels open read-only. Choose Edit below the list to change them, and Done when you are finished.

## [1.0.0] - 2026-12-31

The first release.

### Added

- Skills with a description and learning outcomes, written as rows for responsibility, skill and knowledge.
- Roles, with a current and a desired level for each skill. Not rated is not the same as level 0.
- A scale of 2 to 11 levels that you can change; a new mapping has six.
- The skills profile of a role and the gap analysis between two ratings, with the missing learning outcomes.
- A radar chart, with PNG and SVG download, and printed reports.
- Saving and opening `.skillsmap.json` files (format version 1.0), automatic saving in the browser, and undo and redo.
- An example mapping.
- The interface and the manual in Dutch and English.
- The brand style of Mind the Skills Gap.
- A Docker image with Caddy and strict security headers.
- A script that deploys a test version and a public version on TrueNAS.
- The license is the GNU Affero General Public License, version 3 or later. Earlier commits were published under the MIT License.
