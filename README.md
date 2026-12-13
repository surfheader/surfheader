# <img src="assets/icon/icon.svg" width="40" alt="" align="top"> SurfHeader

> [!NOTE]
> **This is an AI-driven project.** The code, tests, and documentation are written primarily by an AI coding agent (Claude), with a human directing the work and reviewing every change through small, incremental pull requests. Review the code yourself before relying on it.

A browser extension for Firefox and Chrome that modifies HTTP request and response headers, built for local web development.

SurfHeader is a clean-room alternative to header-modifier extensions such as ModHeader. It shares no code with them.

## Principles

- **No network access.** The extension never makes its own network requests: no telemetry, no SurfHeader servers, no remote code. Optional profile sync goes through the browser's own sync.
- **No external control.** No website can message or configure the extension.
- **Declarative only.** Header changes are applied through the browser's `declarativeNetRequest` API, so the extension never reads your traffic.
- **Minimal permissions.** Only what header modification requires.

## Status

Early development. Features land incrementally; see the pull requests for progress.

## Install

See the [docs](https://surfheader.github.io/surfheader/) for install steps and guides. In short:

**Firefox:** download `surfheader-<version>.xpi` from the [latest release](https://github.com/surfheader/surfheader/releases/latest) and open it in Firefox. Builds are signed by Mozilla as an unlisted add-on (there's no public store page), and Firefox updates them automatically from the `updates.json` attached to the latest release. That update check is made by Firefox itself, not by the extension.

**Chrome:** install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/surfheader/aholpkmlpnnmkikdgjoceckjiekidofn). It's an unlisted item, so it won't show up in the store's search; use this link. Chrome updates it automatically. To try a build before it reaches the store, download `surfheader-<version>-chrome.zip` from a release, unzip it, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**.

## Development

Requires Node 26 (see `.nvmrc`) and pnpm.

```sh
pnpm install
pnpm dev            # Chrome, with hot reload
pnpm dev:firefox    # Firefox, with hot reload
pnpm build          # Production build for Chrome
pnpm build:firefox  # Production build for Firefox
pnpm test           # Unit tests
pnpm test:chrome    # Chrome smoke test (needs `pnpm exec playwright install chromium` once)
pnpm lint           # ESLint
pnpm lint:firefox   # Mozilla's add-on linter on the Firefox build
pnpm compile        # Type-check
```

Build output is written to `.output/`.

The docs site lives in `docs/` and has its own `pnpm install`. Every user-facing change updates it in the same PR; see [`AGENTS.md`](AGENTS.md).

## Releasing

Releases are automated with [release-please](https://github.com/googleapis/release-please). It keeps a release PR open on `main` that bumps the version and updates `CHANGELOG.md` from Conventional Commits. Merging that PR:

1. Tags the version and creates a GitHub release.
2. Signs the Firefox build on AMO through the unlisted channel (`pnpm sign:firefox`).
3. Attaches the signed `.xpi`, the Chrome zip, and `updates.json` to the release. Installed Firefox copies poll the latest release's `updates.json`, so they update once it's attached.
4. Submits the Chrome zip to the Chrome Web Store (`scripts/publish-chrome.mjs`). It's published once Google's review passes, and installed copies update on their own.

Signing waits up to 60 minutes for AMO to approve the upload. If it takes longer, or publishing fails for another reason, re-publish that release once it's fixed:

```sh
gh workflow run release.yml -f tag=v0.1.0
```

This rebuilds the tag, skips the upload if AMO already has that version, waits for the signed file, and replaces any assets already attached to the release. It also skips the Chrome Web Store upload if that version is already submitted.

The Chrome Web Store step stops, without uploading, while an earlier version is still in review, because a new upload could replace that submission. Re-publish the release once the review finishes.

### One-time setup

- **AMO API key:** generate one at addons.mozilla.org under **Tools → Manage API Keys**, and store it as the repository secrets `WEB_EXT_API_KEY` (JWT issuer) and `WEB_EXT_API_SECRET` (JWT secret). For local signing, keep them in the macOS Keychain as `amo-jwt-issuer` and `amo-jwt-secret`, or export the same environment variables.
- **Chrome Web Store API:** the first version has to be uploaded by hand in the [developer dashboard](https://chrome.google.com/webstore/devconsole); the API can't create items. Then, signed in as the account that owns the item (it needs 2-Step Verification):
  1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable the **Chrome Web Store API**.
  2. Under **Google Auth Platform**, set up the app as **External**, filling in only the required **Branding** fields (no logo, which would require Google's brand review). Then, under **Audience**, choose **Publish app** so it's **In production**. In **Testing**, refresh tokens expire after 7 days. Signing in will warn that the app is unverified; that's expected for an app only you use.
  3. Create an **OAuth client ID** of type **Web application**, with `https://developers.google.com/oauthplayground` as an authorized redirect URI.
  4. In the [OAuth 2.0 Playground](https://developers.google.com/oauthplayground), open the settings, choose **Use your own OAuth credentials**, and enter the client ID and secret. Authorize the scope `https://www.googleapis.com/auth/chromewebstore`, then choose **Exchange authorization code for tokens** to get a refresh token.
  5. Store these as repository secrets: `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`, `CWS_REFRESH_TOKEN`, `CWS_PUBLISHER_ID` (dashboard: **Publisher → Settings**), and `CWS_EXTENSION_ID` (the item's **Package** tab).

  Check them with `node scripts/publish-chrome.mjs status` (with the same names exported), which only reads. Until the secrets are set, releases skip the store.

- **`RELEASE_PLEASE_TOKEN`:** a fine-grained personal access token for this repository with **Contents** and **Pull requests** set to read and write. Release PRs opened with the default token don't trigger CI, and `main` requires CI to pass.

The Firefox add-on ID (`surfheader@jimmymultani.com`) is tied to the AMO account on first signing. Never change it.

## License

[MIT](LICENSE). You're free to use, modify, and redistribute this code, provided the copyright notice is kept.
