---
title: Cookies
description: Send cookies with the requests a profile matches, or set cookies in the browser from its responses.
sidebar:
  order: 3
---

A profile can work with cookies in two ways, both on its **Cookies** tab:

- **Send cookies** adds cookies to the requests it matches, for example to sign in as a test user or turn on a feature flag. Nothing is saved in the browser.
- **Set cookies** sets cookies in the browser from the responses it matches, as if the site had set them. They stay saved like any other cookie.

The number next to the tab counts the cookies in use, of both kinds.

## Send a cookie

1. Select a profile, then open **Cookies**.
2. Under **Send cookies**, choose **+ Add cookie**.
3. Enter the cookie's name and value.

![Cookies tab with a session cookie, a feature flag, and a turned-off cookie](../../../assets/screenshots/cookies.png)

The change applies as soon as you type. Use the switch at the start of a row to turn a cookie off without deleting it, or **✕** to remove it.

Cookies follow the profile's [filters](/surfheader/guides/filters/), so they're only added to requests for the URLs, sites, request types, request methods, and tabs you've chosen, and stop when a time limit runs out.

## How sent cookies are added

SurfHeader adds your cookies to the request's `Cookie` header, after the cookies the browser already sends for the site. It doesn't change the browser's saved cookies, so turning off the cookie, the profile, or SurfHeader stops it right away and leaves nothing behind.

This also means a cookie can't replace or delete one the site set:

- If the site already set a cookie with the same name, both are sent, and the site's comes first. Many servers only read the first one, so yours may be ignored.
- To send only your cookies, add a `Cookie` request header row with an empty value to remove the browser's cookies. Your cookies are then the only ones sent.

A `Cookie` request header row that sets or appends a value keeps working, and your cookies are added after its value.

## Set a cookie

1. Select a profile, then open **Cookies**.
2. Under **Set cookies**, choose **+ Set cookie**.
3. Enter the cookie's name and value.
4. To change its attributes, choose the options button at the end of the row.

![Set cookies with one cookie's options open](../../../assets/screenshots/cookies-set.png)

The options are the cookie's standard attributes:

| Option   | What it does                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------- |
| Path     | The paths the cookie is sent to. New cookies use `/`, the whole site. Leave it empty for the response's folder. |
| Domain   | Also sends the cookie to subdomains of this domain. Leave it empty to keep it to the site that set it.          |
| Max-Age  | How long the cookie lasts, in seconds. Leave it empty for a session cookie, or use `0` to delete a cookie.      |
| Secure   | Only sends the cookie over HTTPS (and to `localhost`).                                                          |
| HttpOnly | Hides the cookie from the page's scripts. It's still sent with requests.                                        |
| SameSite | Whether the cookie is sent with requests from other sites. **Default** leaves it to the browser.                |

When the options are closed, the row lists the attributes in use, such as `Path=/ · Session`.

Like sent cookies, set cookies follow the profile's [filters](/surfheader/guides/filters/), and are set from every matching response: pages, scripts, images, and API calls.

### Set cookies stay saved

Unlike sent cookies, a set cookie is saved in the browser, like one the site set. Turning off the cookie, the profile, or SurfHeader stops it being set again, but doesn't remove the saved cookie. It lasts until it expires, or until you clear the site's cookies in the browser. To remove it sooner, set the same cookie with **Max-Age** `0`, load a page from the site, then turn the row off.

The site's own cookies are still set alongside yours. If both set a cookie with the same name, whichever the browser handles last wins, so yours may be overwritten. To stop the site setting cookies, add a `Set-Cookie` [response header](/surfheader/guides/headers/) row with an empty value: the site's cookies are dropped, and only yours are set.

Browsers still apply their usual cookie rules, and may ignore a cookie that breaks them, for example a **Domain** that isn't the site's own domain or a parent of it, or a third-party cookie your browser blocks.

## Rows that are ignored

A cookie is skipped, and marked with a warning, when:

- It has a value but no name.
- The name contains spaces or any of `()<>@,;:\"/[]?={}`.
- The value contains `;` or a line break.

Set cookies are also skipped when:

- **Path** doesn't start with `/`, or **Domain** isn't a domain like `example.com`.
- **Max-Age** isn't a whole number of seconds.
- **SameSite** is **None**, or the name starts with `__Secure-` or `__Host-`, without **Secure**. Browsers reject these.
- The name starts with `__Host-` and **Path** isn't `/` or **Domain** is set.
