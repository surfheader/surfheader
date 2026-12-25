# Store listings

The text for SurfHeader's Chrome Web Store and Firefox Add-ons (AMO) listings. The stores don't read these files: paste each field into the store's dashboard by hand, then keep this copy in step with what's live.

- [`chrome.md`](chrome.md): Chrome Web Store developer dashboard.
- [`firefox.md`](firefox.md): AMO Developer Hub.

## When to update

- A feature is added or changed in a way the feature list mentions.
- The privacy story changes (a new permission, sync, data collection answers).
- Before switching a listing's visibility (#57).

## Rules

- Write for people searching the store, not developers of SurfHeader.
- Mention ModHeader only in the one factual import line, never in the name, summary, or keywords.
- Link to the docs site and the privacy policy at https://surfheader.github.io/surfheader/privacy/. Keep that URL stable: both listings link to it.
- The extension's short description comes from `description` in `wxt.config.ts`. Change it there, not here.
