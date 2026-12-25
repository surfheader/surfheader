---
title: Redirects
description: Send requests for one URL to another, such as pointing a production API at a local server.
sidebar:
  order: 4
---

A redirect sends requests for one URL somewhere else. For example, you can point a page's API calls at a server on your machine without changing the page. Redirects are on a profile's **URL** tab, above [query parameters](/surfheader/guides/query-parameters/). The number next to the tab counts the redirects and query parameter changes in use.

## Add a redirect

1. Select a profile and open **URL**.
2. Under **Redirects**, choose **+ Add redirect**.
3. In the first box, enter the URL to redirect from.
4. In the second box, enter the URL to redirect to.

Use the switch at the start of a row to turn a redirect off without deleting it, or choose the **×** to delete it.

![URL tab with a prefix redirect and a regex redirect](../../../assets/screenshots/redirects.png)

## Prefix redirects

By default, a redirect matches every URL that **starts with** the first box and keeps the rest of the URL. With `https://api.example.com` → `http://localhost:3000`:

| Request                                 | Goes to                               |
| --------------------------------------- | ------------------------------------- |
| `https://api.example.com/v1/users`      | `http://localhost:3000/v1/users`      |
| `https://api.example.com/search?q=surf` | `http://localhost:3000/search?q=surf` |

Both URLs need a scheme, such as `https://`. SurfHeader warns you if the target starts with the source, since that would redirect in a loop.

## Regex redirects

For more control, choose the **.\*** button on a row to use a regular expression instead of a prefix. The regex is matched against the whole URL, and the target can insert captured groups with `$1` to `$9`. With `^https://(\w+)\.example\.com/(.*)` → `http://localhost:3000/$1/$2`:

| Request                            | Goes to                              |
| ---------------------------------- | ------------------------------------ |
| `https://api.example.com/v1/users` | `http://localhost:3000/api/v1/users` |
| `https://cdn.example.com/app.js`   | `http://localhost:3000/cdn/app.js`   |

Lookarounds and backreferences aren't supported. SurfHeader doesn't check regex redirects for loops, so make sure the target doesn't match the regex again.

## Redirects and filters

Redirects follow the profile's [request types](/surfheader/guides/filters/#request-types), [request methods](/surfheader/guides/filters/#request-methods), [sites making the request](/surfheader/guides/filters/#requests-from-sites), [tabs, windows, and groups](/surfheader/guides/filters/#tabs-windows-and-groups), [time limit](/surfheader/guides/filters/#time-limit), and [exclude regexes](/surfheader/guides/filters/#never-apply-to-exclude-regexes). Include patterns don't apply, since each redirect already says which URLs it matches.

The redirected request still gets the profile's header changes and [query parameter changes](/surfheader/guides/query-parameters/).

Redirects count toward the number on the toolbar badge.
