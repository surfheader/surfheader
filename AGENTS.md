# Agent instructions

Instructions for anyone, human or AI agent, changing this repository. `CONTRIBUTING.md` covers the same ground for people; this file is the authoritative version.

## Project

SurfHeader is a Firefox and Chrome (MV3) extension that modifies HTTP headers with `declarativeNetRequest`. It is a clean-room rebuild of ModHeader's features: never copy, port, or consult ModHeader's source code.

- **Extension:** WXT, React, TypeScript, and Tailwind in `src/`.
- **Docs site:** Starlight (Astro) in `docs/`, published to https://surfheader.github.io/surfheader/. It is a separate pnpm project with its own lockfile.
- **Privacy:** no telemetry, remote code, SurfHeader servers or accounts, or `externally_connectable`. The extension makes no network requests of its own. Optional profile sync uses the browser's own `storage.sync`, so it travels through the user's Firefox or Google account, never a SurfHeader service.

## Setup and checks

Requires Node 26 (see `.nvmrc`) and pnpm. Before opening a PR, run what CI runs:

```sh
pnpm install
pnpm compile && pnpm lint && pnpm format:check && pnpm test && pnpm lint:firefox
pnpm test:chrome   # Chrome smoke test; first time: pnpm exec playwright install chromium
```

For docs changes:

```sh
cd docs
pnpm install
pnpm dev     # local preview
pnpm build   # what CI runs
```

## Documentation

**Every user-facing change ships with its docs in the same PR.**

- A new feature adds or updates a guide in `docs/src/content/docs/`.
- A change to existing behavior updates every page that describes it, including screenshots.
- If a change needs no docs (refactors, tests, CI, dependency updates), say so in the PR description.
- Write for users of the extension, not developers of it: what the feature does, how to use it, and its limits.
- Pages appear in the sidebar automatically by folder. Set `sidebar.order` in a page's frontmatter to control its position.
- Links to other docs pages include the `/surfheader/` base path, e.g. `/surfheader/getting-started/install/`.
- When a change adds a feature or alters the privacy story, update the store listing text in `store/` (see `store/README.md`).
- When a change alters what a screenshot shows, retake it with `pnpm screenshots` (see `scripts/screenshots/README.md`). Update `scripts/screenshots/fixtures.ts` if the demo profiles need the new feature.

## Pull requests

- Keep each PR to one concern so it can be reviewed on its own.
- Commits and PR titles use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `ci:`, `refactor:`). release-please builds the changelog and version from them, so `feat:` and `fix:` trigger a release. Use `ci:` for release tooling.
- Fill in the PR template, including the docs checklist.

## Conventions

- Every icon-only button has a tooltip naming its action.
- App-level options go on the Settings page.
- GitHub Actions are pinned to a full commit SHA with the version in a comment.
- Changing the shape of stored data (profiles or settings) bumps that store's `version` and adds a migration.
- The Firefox add-on ID (`surfheader@jimmymultani.com`) must never change.
