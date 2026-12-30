# Security

## Reporting a vulnerability

Please report it privately: go to the **Security** tab of this repository on GitHub and choose **Report a vulnerability**. Do not open a public issue or pull request for it.

Say which version you used, in which browser, what happens and how to repeat it. Do not include real skills maps or personal data; an invented example is enough.

## Supported versions

Only the latest release of version 1 gets security fixes.

## In scope

SkillsMap Studio is a static website: everything happens in the browser, and there is no server part of its own. For example:

- a `.skillsmap.json` file, or content that the browser kept, that runs code, breaks the app in a lasting way, or damages or replaces the open work
- data that leaves the browser without the user saving or downloading it
- a way around the Content Security Policy or the other headers
- a problem in the supplied `Dockerfile`, `Caddyfile`, `compose.yaml` or workflows

## Out of scope

- attacks that need control over the device, the browser or an extension of the user
- problems in how someone else has set up their own hosting, proxy or web server
- HSTS and TLS settings: the proxy in front of the app takes care of these
- work that is lost because the browser cleared its storage: the file on the computer is the copy to rely on
- reports from automated scanners without a shown effect
