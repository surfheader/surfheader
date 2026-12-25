---
title: Query parameters
description: Add, replace, or remove query parameters on the URLs a profile matches, such as turning on a debug flag or stripping tracking parameters.
sidebar:
  order: 5
---

A profile can set or remove query parameters on the requests it matches. For example, add `debug=1` to every request to your app, or remove `utm_source` from links. Query parameters are on a profile's **URL** tab, below [redirects](/surfheader/guides/redirects/). The number next to the tab counts the redirects and query parameter changes in use.

## Set or remove a parameter

1. Select a profile and open **URL**.
2. Under **Query parameters**, choose **+ Add query parameter**.
3. Enter the parameter name, such as `debug`.
4. Choose **Set** or **Remove**:
   - **Set** adds the parameter with the value you enter, or replaces its value if the URL already has it. An empty value sends `debug=`.
   - **Remove** takes the parameter out of every matching URL.

Use the switch at the start of a row to turn it off without deleting it, or choose the **×** to delete it.

![URL tab with query parameters to set and remove](../../../assets/screenshots/query-parameters.png)

With `debug` set to `1`, `lang` set to `en`, and `utm_source` removed:

| Request                                          | Becomes                                    |
| ------------------------------------------------ | ------------------------------------------ |
| `https://app.example.com/`                       | `https://app.example.com/?debug=1&lang=en` |
| `https://app.example.com/?lang=fr&utm_source=ad` | `https://app.example.com/?lang=en&debug=1` |

If two rows in a profile have the same name, the lower one wins.

### Only if the URL already has it

Turn on **Only if the URL already has it** under a **Set** row to change the parameter's value only when it's already in the URL. With it on for `lang`, `?lang=fr` becomes `?lang=en`, but URLs without `lang` aren't changed.

### Special characters

Type values as you'd like the site to read them. The browser encodes them in the URL, so `a b&c` is sent as `a+b%26c`. Don't encode them yourself: `%20` would arrive as the text `%20`. Names can't contain spaces.

## How changes are made

The browser redirects the request to the changed URL, so:

- For page loads, the address bar shows the changed URL.
- A request gets one redirect at a time. If one of the profile's [redirects](/surfheader/guides/redirects/) matches, it goes first, and the query parameters change on the redirected request.
- If several applying profiles change query parameters on the same request, only the [highest-precedence profile's](/surfheader/guides/profiles/#which-profiles-apply) changes apply. They aren't combined.

If a URL already has the changes (the parameter has that value, or is already gone), it isn't redirected.

## Query parameters and filters

Query parameter changes follow every [filter](/surfheader/guides/filters/), including include patterns. To change only your app's URLs, add an include pattern such as `*://localhost:3000/*`. To change only page loads, choose **Pages** under [request types](/surfheader/guides/filters/#request-types).

Each row counts toward the number on the toolbar badge.
