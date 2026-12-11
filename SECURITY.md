# Security Policy

This repo follows [Code for America's org-wide security policy](https://github.com/codeforamerica/.github/blob/main/SECURITY.md). This file adds detail specific to `eng-docs-toolkit`.

## What this plugin touches

`eng-docs-toolkit` is a Claude Code plugin — skills, slash commands, and local scripts that run on an engineer's own machine inside a consuming project. It has no hosted service and no persistent infrastructure of its own. The parts worth a security-minded look when reviewing a change:

- The two reusable GitHub Actions workflows (`.github/workflows/check-handbook-impact.yml`, `.github/workflows/deploy-handbook-site.yml`), since consuming repos call them with elevated permissions (`pull-requests: write`, `pages: write` + `id-token: write` respectively).
- The scripts under `scripts/`, since they run with the invoking engineer's local file-system and shell permissions in whatever project the plugin is installed into.

## Reporting a vulnerability

Same process as the org default: use GitHub's "Report a vulnerability" button under this repo's Security tab, or email security@codeforamerica.org if you can't use that workflow. Please don't open a public issue for a security report.

## Supported versions

Security fixes are made against the latest tagged release. There's no long-term support for older tags — update to the current version if you're pinning a reusable workflow or the manual-clone install path.
