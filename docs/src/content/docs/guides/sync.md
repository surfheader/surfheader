---
title: Sync
description: Keep your profiles the same in every browser signed in to your Firefox or Google account.
sidebar:
  order: 8
---

Sync keeps your profiles the same in every browser where you use SurfHeader. It uses your browser's own sync, so your profiles travel through your Firefox or Google account. SurfHeader has no accounts or servers of its own. See the [privacy policy](/surfheader/privacy/#sync).

## Turn on sync

1. Open **Settings** with the **Settings** icon at the bottom of the profile sidebar.
2. Turn on **Sync profiles**.
3. If another device has already synced profiles, choose which to keep:
   - **Use synced profiles** replaces this browser's profiles with the synced ones.
   - **Keep this browser's** replaces the synced profiles, on every device, with this browser's.

Do this on each browser you want to keep in step. Changes sync a few seconds after you stop editing. **Settings** shows when profiles last synced.

![Sync turned on in Settings](../../../assets/screenshots/sync.png)

Your browser has to sync extension data too:

- **Firefox:** sign in to Firefox Sync, and check that **Add-ons** is chosen under what to sync.
- **Chrome:** sign in to Chrome with sync on, and check that **Extensions** is chosen under what to sync.

Firefox and Chrome don't sync with each other. To move profiles between them, use [import and export](/surfheader/guides/import-export/).

## What syncs

Profile names, badges, colors, headers, cookies, redirects, query parameters, filters, and the order of the profile list all sync.

These stay separate on each device:

- **Always on**, so a profile can run in the background on one device and not another.
- **Tabs, windows, and groups** limits, since they only exist in one browser.
- **Time limits**, since they count down from when you set them.
- Pausing, the selected profile, and settings such as the theme.

## Limits

Browsers only give each extension a little sync storage: about 100 KB in total, and 8 KB for each profile. That's plenty for most profiles, but one with very long header values or many rows can go over. **Settings** names any profile that's too big to sync. It keeps working on this device, and syncs again once it's smaller.

## Conflicts

If you change the same profile on two devices before they sync, neither change overwrites the other. Instead SurfHeader asks which to keep, at the top of the popup:

![A sync conflict for the Staging profile, with buttons to keep this browser's version or use the other device's](../../../assets/screenshots/sync-conflict.png)

- If both devices edited the profile, choose **Keep this browser's** or **Use the other device's**.
- If it was deleted on another device but changed here, choose **Keep it** or **Delete it**.
- If it was deleted here but changed on another device, choose **Keep it deleted** or **Restore it**.

Until you choose, the profile stays as it is on each device and doesn't sync. Changes to other profiles keep syncing as usual.

## Turn off sync

Turn off **Sync profiles** to stop syncing on this browser. Its profiles stay as they are, and so do the synced profiles on your other devices.
