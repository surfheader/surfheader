---
title: Cookies
description: Add cookies to the requests a profile matches, such as a session or feature flag.
sidebar:
  order: 3
---

A profile can add cookies to the requests it matches, for example to sign in as a test user or turn on a feature flag. Open a profile's **Cookies** tab to set them. The number next to the tab counts the cookies in use.

## Add a cookie

1. Select a profile, then open **Cookies**.
2. Choose **+ Add cookie**.
3. Enter the cookie's name and value.

![Cookies tab with a session cookie, a feature flag, and a turned-off cookie](../../../assets/screenshots/cookies.png)

The change applies as soon as you type. Use the switch at the start of a row to turn a cookie off without deleting it, or **✕** to remove it.

Cookies follow the profile's [filters](/surfheader/guides/filters/), so they're only added to requests for the URLs, sites, request types, request methods, and tabs you've chosen, and stop when a time limit runs out.

## How cookies are added

SurfHeader adds your cookies to the request's `Cookie` header, after the cookies the browser already sends for the site. It doesn't change the browser's saved cookies, so turning off the cookie, the profile, or SurfHeader stops it right away and leaves nothing behind.

This also means a cookie can't replace or delete one the site set:

- If the site already set a cookie with the same name, both are sent, and the site's comes first. Many servers only read the first one, so yours may be ignored.
- To send only your cookies, add a `Cookie` request header row with an empty value to remove the browser's cookies. Your cookies are then the only ones sent.

A `Cookie` request header row that sets or appends a value keeps working, and your cookies are added after its value.

## Rows that are ignored

A cookie is skipped, and marked with a warning, when:

- It has a value but no name.
- The name contains spaces or any of `()<>@,;:\"/[]?={}`.
- The value contains `;` or a line break.

To set cookies in responses, add a `Set-Cookie` [response header](/surfheader/guides/headers/) row instead.
