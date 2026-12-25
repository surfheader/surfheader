---
title: Import and export
description: Back up your profiles, move them to another browser, or bring them over from ModHeader.
sidebar:
  order: 7
---

Import and export live in **Settings**. Choose the **Settings** icon at the bottom of the profile sidebar to open them.

![Settings with appearance, sync, import, and export sections](../../../assets/screenshots/settings.png)

To keep profiles in step between browsers automatically, use [sync](/surfheader/guides/sync/) instead.

## Export your profiles

Under **Export profiles**, choose:

- **Copy JSON** to copy every profile to the clipboard.
- **Download .json** to save them as `surfheader-profiles-<date>.json`.

The export includes every profile's settings, headers, cookies, redirects, query parameters, and filters. Tab filters are kept, but their tabs aren't, because tabs only exist in the browser session they came from. After importing, choose the tabs again.

## Import profiles

1. Under **Import profiles**, paste a SurfHeader or ModHeader export into the box. You can also choose **Choose a file…** to load a `.json` file.
2. Choose **Import**.

Imported profiles are added alongside your existing ones. Nothing is replaced or merged, so importing the same file twice gives you two copies.

The first imported profile becomes the selected profile, so its headers start applying right away. Select another profile, or [pause SurfHeader](/surfheader/guides/profiles/#pause-everything), if you want to review it first.

:::tip
In Firefox, the toolbar popup closes when a file picker opens. Paste the JSON instead, or choose the **Open in tab** icon first and load the file from the full-page view.
:::

If something in the file can't be imported, SurfHeader still imports the rest and lists what it skipped under **Some things couldn't be imported**.

## Move from ModHeader

SurfHeader reads profiles exported from the ModHeader extension. Export your profiles from ModHeader as JSON, then [import them](#import-profiles) as above.

Most settings carry over directly: profile names, badge text, colors, always on, request and response headers (including append and empty-value settings), request types, and time limits. A few things work differently:

### Include filters

ModHeader include filters are regular expressions, but SurfHeader include patterns use [wildcards](/surfheader/guides/filters/#only-apply-to-include-patterns). SurfHeader converts the common shapes:

| ModHeader regex                          | SurfHeader pattern       |
| ---------------------------------------- | ------------------------ |
| `.*`, `.+`, `[^/]*`, `\d+`, and similar  | `*`                      |
| `https?`                                 | `http*`                  |
| `^` and `$`                              | `\|` at the start or end |
| `\.`, `\/`, and other escaped characters | The character itself     |

An unescaped `.` is treated as a literal dot, since that's almost always what it means in a URL. Filters with groups, alternation (`|`), character classes, or quantifiers can't be converted safely, so they're skipped and listed after the import. Recreate them as one or more include patterns.

### Exclude filters

Exclude filters stay regular expressions. In SurfHeader, a matching URL also [skips lower-priority profiles](/surfheader/guides/filters/#never-apply-to-exclude-regexes), so check exclusions on profiles you use alongside others.

### Request methods

ModHeader set request methods on each URL filter. SurfHeader sets them for the whole profile under [request methods](/surfheader/guides/filters/#request-methods), so methods on include filters become the profile's methods. This only happens when every enabled include filter lists methods; otherwise they're dropped, since the other filters matched every method. Methods on exclude filters are dropped. Each case is listed after the import.

### Tab filters

A tab filter is kept, but its tabs need choosing again, since they came from another browser session. Until you add tabs, the profile doesn't apply anywhere.

### URL redirects

ModHeader URL replacements import as [regex redirects](/surfheader/guides/redirects/#regex-redirects), with `$1`-style groups kept. In ModHeader they only applied to page loads, but SurfHeader redirects every request type by default. To match the old behavior, limit the profile to **Pages** under [request types](/surfheader/guides/filters/#request-types). That limits the profile's header changes to page loads too.

### CSP changes

ModHeader changed single CSP directives, but browsers only let extensions replace a whole header. SurfHeader combines a profile's directives into one `Content-Security-Policy` response header row that replaces the page's entire policy. Check that it still allows what the page needs. See [Presets for response headers](/surfheader/guides/headers/#presets-for-response-headers) for other ways to handle CSP.

### Cookies

ModHeader cookie changes import as [sent cookies](/surfheader/guides/cookies/#send-a-cookie). ModHeader replaced a cookie the site had set, but SurfHeader adds yours alongside it, so a site cookie with the same name is still sent too, and comes first. See [How sent cookies are added](/surfheader/guides/cookies/#how-sent-cookies-are-added) for ways around that.

### Skipped

These are skipped, and listed after the import:

- `Set-Cookie` modifications, which changed cookies the site set. To set your own cookies instead, use [Set cookies](/surfheader/guides/cookies/#set-a-cookie).
- Tab group and window filters, because they only identify groups and windows in the browser that exported them. [Choose the groups and windows](/surfheader/guides/filters/#tabs-windows-and-groups) again after importing.
- Request methods on exclude filters
- Filters saved in an old ModHeader format
