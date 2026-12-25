---
title: Filters
description: Limit a profile to certain URLs, sites making the request, request types, request methods, tabs, or a time window.
sidebar:
  order: 6
---

By default a profile's headers, redirects, and query parameter changes apply to every request. Filters narrow that down. Open a profile's **Filters** tab to set them. The number next to the tab counts the filters in use.

A request has to pass every filter you set. For example, a profile limited to `*://localhost:3000/*` and to **Fetch/XHR** only changes API calls to `localhost:3000`, not page loads.

## Only apply to (include patterns)

Choose **+ Add include pattern** to limit the profile to matching URLs. With no include patterns, the profile applies to every URL. With several, a URL only needs to match one.

![Filters tab with two include patterns](../../../assets/screenshots/filters-urls.png)

Patterns can match anywhere in the URL, and use these special characters:

| Character                | Matches                                                       |
| ------------------------ | ------------------------------------------------------------- |
| `*`                      | Any characters, including none.                               |
| `\|` at the start or end | The start or end of the URL.                                  |
| `\|\|` at the start      | The start of a domain name, including subdomains.             |
| `^`                      | A separator, such as `/`, `?`, or `:`, or the end of the URL. |

Some examples:

| Pattern                | Matches                                                |
| ---------------------- | ------------------------------------------------------ |
| `*://localhost:3000/*` | Anything on `localhost` port 3000, over HTTP or HTTPS. |
| `\|\|api.example.com^` | `api.example.com` and its subdomains.                  |
| `/graphql`             | Any URL containing `/graphql`.                         |

Patterns can't contain spaces or non-ASCII characters. An invalid pattern is marked with a warning and ignored.

## Never apply to (exclude regexes)

Choose **+ Add exclude regex** to skip URLs that match a regular expression, such as `^https://prod\.` to avoid production hosts. Lookarounds and backreferences aren't supported. An unsupported regex is marked with a warning and ignored.

:::caution
Because of how browsers apply rules, a URL that matches an exclude skips this profile **and every lower-priority profile**. Always-on profiles rank below the selected one, so an exclude in the selected profile also stops always-on profiles for that URL.
:::

Excludes only apply within the profile's other filters, such as its request types and tabs.

Redirects follow every filter except include patterns. See [Redirects and filters](/surfheader/guides/redirects/#redirects-and-filters).

## Requests from sites

![Only requests from app.example.com, with no excluded sites](../../../assets/screenshots/filters-sites.png)

These filters look at which site made a request, not where it's going. For example, limit a profile to requests from `app.example.com` to change the API calls that app makes, but not the same API's calls from other sites.

- Under **Only requests from**, choose **+ Add site** and enter a domain, such as `app.example.com`. With several, a request only needs to come from one. With none, requests from any site match.
- Under **Never requests from**, choose **+ Add excluded site** to skip requests that a site makes.

A domain also covers its subdomains, so `example.com` includes `app.example.com`. Enter just the domain, without `https://`, a port, or a path. An invalid domain is marked with a warning and ignored.

Unlike exclude regexes, an excluded site only skips this profile. Other profiles still apply to its requests.

:::note
A page you open yourself, by typing its address or using a bookmark, wasn't requested by a site, so it never matches **Only requests from**. The requests that page then makes come from its site.
:::

## Request types

![Request types with Pages and Fetch/XHR selected, and request methods with none selected](../../../assets/screenshots/filters-types-methods.png)

Choose request types to limit the profile to them, such as **Pages** for top-level page loads or **Fetch/XHR** for API calls. With none chosen, the profile applies to every type. Choose **Clear** to go back to every type.

The available types are **Pages**, **Frames**, **Fetch/XHR**, **Scripts**, **Stylesheets**, **Images**, **Fonts**, **Media**, **WebSockets**, **Plugins**, **Pings**, **CSP reports**, and **Other**.

## Request methods

Choose request methods to limit the profile to them, such as **POST** and **PUT** to only change requests that send data. With none chosen, the profile applies to every method. Choose **Clear** to go back to every method.

The available methods are **GET**, **POST**, **PUT**, **PATCH**, **DELETE**, **HEAD**, and **OPTIONS**.

:::note
A browser sends an **OPTIONS** preflight before some cross-origin requests. If you limit a profile to **PUT**, its headers don't reach that preflight. Add **OPTIONS** too if the server needs them there.
:::

## Tabs, windows, and groups

Turn on **Tabs, windows, and groups** to limit the profile to tabs, windows, and tab groups you choose. It starts with the current tab. Then:

- Choose **+ Add this tab** to add the current tab.
- Choose **+ Add another tab** to pick from your open tabs.
- Choose **+ Add this window** to add the window SurfHeader is open in.
- Choose **+ Add another window** to pick from your open windows. Each is named after its current tab, with its number of tabs.
- Choose **+ Add this tab's group** to add the group the current tab is in.
- Choose **+ Add another group** to pick from your open tab groups.
- Choose the **×** next to a tab, window, or group to remove it.

![The profile limited to a tab group, a window, and a tab](../../../assets/screenshots/filters-tabs.png)

A window or group covers every tab in it, including tabs you open or move into it later, and stops covering tabs you move out. A tab added to it can miss its very first request while SurfHeader catches up.

Closed tabs and windows are removed from the list automatically. Browsers don't keep tab or window identities across restarts, so they're cleared when you restart the browser.

Tab groups are kept by name instead:

- A named group stays in the list after it's closed, marked **not open**, and applies again when a group with that name opens, including after a restart. Renaming the group while it's open updates the list.
- If several open groups share the name, the profile applies to all of them.
- An unnamed group is removed when it closes or the browser restarts. Name a group to keep it.

### Tab group access

The first time you add a group, choose **+ Add a tab group…** and allow SurfHeader to access tab groups when your browser asks. SurfHeader asks only then, so it doesn't need this access unless you use groups.

Firefox for Android has no windows or tab groups, so there you can only choose tabs, under **Tabs**.

:::note
With the limit on and nothing in the list, the profile doesn't apply anywhere. Turn it off to apply the profile in every tab again.
:::

## Time limit

![Time limit turned on, with presets and a date and time picker](../../../assets/screenshots/filters-time.png)

Turn on **Time limit** to switch the profile off automatically. It starts at one hour. Choose a preset (**15 min**, **1 hour**, **4 hours**, or **8 hours**) to count from now, or pick an exact date and time.

SurfHeader shows when the profile turns off and how long is left. Once the time passes, the profile stops applying until you pick a new time or turn **Time limit** off.
