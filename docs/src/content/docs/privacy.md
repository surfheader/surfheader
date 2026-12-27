---
title: Privacy policy
description: SurfHeader collects no data. Everything you set up stays in your browser.
---

_Last updated: December 24, 2026_

SurfHeader does not collect, store, or share any personal data. It has no SurfHeader accounts or servers, no analytics or telemetry, and no ads.

## What stays on your device

Your profiles (headers, cookies, redirects, query parameters, and filters) and your settings, such as the theme, are saved in your browser's local extension storage. They never leave your device unless you export them yourself or turn on sync. Uninstalling SurfHeader deletes them from this device.

## Sync

Sync is off unless you turn it on in **Settings**. When it's on, SurfHeader saves your profiles in your browser's sync storage, and **the browser** carries them to your other devices through your Firefox or Google account, under Mozilla's or Google's privacy policy. SurfHeader has no server of its own, so they're never sent anywhere else. Always on, tab limits, time limits, and settings such as the theme stay on each device.

Turning sync off stops it on that device. Profiles already synced stay in your browser's sync storage for your other devices.

## Network requests

SurfHeader makes no network requests of its own and loads no remote code. It changes the requests your browser was already making, using the browser's `declarativeNetRequest` API. The browser applies those rules itself, so SurfHeader never sees the contents of your requests, responses, or pages.

The browser does check for SurfHeader updates on its own:

- **Firefox** fetches the latest release's update file from GitHub.
- **Chrome** checks the Chrome Web Store, if you installed SurfHeader from there.

Those checks are made by the browser, not by SurfHeader, and are covered by the browser's and GitHub's or Google's privacy policies.

## How permissions are used

- **Access to all websites:** lets your rules apply to whichever sites you choose. SurfHeader doesn't read page content.
- **Open tabs and windows:** when you limit a profile to certain tabs or windows, SurfHeader lists your open tabs' titles and addresses, and which window each is in, so you can pick them. It only uses them on screen and to apply the profile, and doesn't save them. It keeps only the chosen tabs' and windows' numeric IDs, and only until they close.
- **Tab groups (optional):** asked for only when you first add a tab group to a profile. SurfHeader lists your groups' names and colors so you can pick them, and keeps the chosen groups' names and numeric IDs so the profile applies to them again later.
- **Storage:** saves your profiles and settings locally, and in your browser's sync storage if you turn on sync.
- **Alarms and context menus:** turn profiles off when a time limit runs out, and add the **Pause header changes** menu item.

## Import and export

Exports go to your clipboard or a file you download, and nowhere else. Imports read only the text you paste.

## Changes and contact

If this policy changes, this page will be updated and the date above changed. The source code is public at [github.com/surfheader/surfheader](https://github.com/surfheader/surfheader). Ask questions or report problems in the [issue tracker](https://github.com/surfheader/surfheader/issues).
