---
title: Profiles
description: Group header changes and redirects into profiles, switch between them, and pause SurfHeader.
sidebar:
  order: 1
---

A profile is a named set of header changes, cookies, redirects, query parameter changes, and filters. You might keep one profile for a staging API key, another for testing CORS, and switch between them from the toolbar.

## Open SurfHeader

Click the SurfHeader icon in the toolbar, or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> (<kbd>Command</kbd>+<kbd>Shift</kbd>+<kbd>H</kbd> on macOS). Your profiles are listed on the left, and the selected profile's settings and headers are on the right.

![SurfHeader with three profiles in the sidebar and the selected profile's request headers on the right](../../../assets/screenshots/request-headers.png)

For more room, choose the **Open in tab** icon at the bottom of the sidebar to open the same view in a full browser tab.

To switch between light and dark, choose the **Settings** icon at the bottom of the sidebar and pick **System**, **Light**, or **Dark** under **Appearance**. **System** follows your operating system.

## Create and select profiles

Choose **+ New profile** at the bottom of the sidebar. New profiles are numbered (**Profile 2**, **Profile 3**, and so on) and get the next accent color. Select a profile in the sidebar to edit it and make it the active profile.

Each profile has:

- **Name**: shown in the sidebar and the toolbar tooltip.
- **Badge**: up to three characters shown on the profile's sidebar icon.
- **Color**: used for the sidebar icon and the toolbar badge while the profile is selected.

## Which profiles apply

The **selected** profile always applies. To keep another profile applying while you work in a different one, turn on its **Always on** switch. Always-on profiles are marked **Always on** in the sidebar.

When the selected profile and an always-on profile change the same header or redirect the same URL, the selected profile wins. Between two always-on profiles, the one lower in the sidebar wins. To change that, [reorder them](#reorder-profiles).

A profile's filters can still stop it from applying, for example to limit it to certain URLs or tabs, or to turn it off after a set time. See [Filters](/surfheader/guides/filters/).

The sidebar warns when a profile's filters stop it from applying anywhere:

- **Expired**: its [time limit](/surfheader/guides/filters/#time-limit) has passed.
- **No tabs**: it's [limited to tabs, windows, or groups](/surfheader/guides/filters/#tabs-windows-and-groups), but none are left, for example because they were closed.

## Reorder profiles

Hover over a profile in the sidebar and drag the handle that appears on its right. With the keyboard, tab to the handle, press <kbd>Space</kbd> to pick the profile up, move it with the arrow keys, and press <kbd>Space</kbd> again to drop it.

## Duplicate a profile

Choose the **Duplicate profile** icon (two overlapping squares) next to the **Always on** switch. The copy appears below the original, named after it with **copy** added, and is selected so you can change it. It has the same headers, cookies, redirects, query parameters, and filters, but **Always on** starts off so the two don't both apply.

## Delete a profile

Choose the **×** icon next to the **Always on** switch, then confirm with **Delete**. Choose **Cancel** or press <kbd>Esc</kbd> to keep the profile. You can't delete your last profile.

## Pause everything

To stop all changes without changing your profiles, do any of the following:

- Choose the **Active** button at the top of SurfHeader so it switches to **Paused**.
- Press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> (<kbd>Option</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> on macOS).
- Right-click the toolbar icon and check **Pause header changes**.

Do the same again to resume.

## Read the toolbar badge

| Badge        | Meaning                                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A number     | How many header, cookie, redirect, and query parameter changes are active across all applying profiles, in the selected profile's color. Hover the icon to see the profile name. |
| Blank        | SurfHeader is running, but no changes are active.                                                                                                                                |
| **off**      | SurfHeader is paused.                                                                                                                                                            |
| Orange **!** | SurfHeader needs site access. See [Grant site access](/surfheader/getting-started/install/#grant-site-access).                                                                   |
| Red **!**    | Header changes couldn't be applied. Hover the icon for the error.                                                                                                                |

## Change keyboard shortcuts

- **Firefox:** open `about:addons`, choose the gear icon, then **Manage Extension Shortcuts**.
- **Chrome:** open `chrome://extensions/shortcuts`.
