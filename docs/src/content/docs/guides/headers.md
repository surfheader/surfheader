---
title: Request and response headers
description: Add, remove, and change the headers sent to servers and received by pages.
sidebar:
  order: 2
---

Each profile has a **Request** tab, for headers the browser sends to servers, and a **Response** tab, for headers the page receives back. The number next to each tab counts the rows that are turned on and have a name.

## Add a header

1. Select a profile, then open **Request** or **Response**.
2. Choose **+ Add request header** (or **+ Add response header**).
3. Enter the header name. Common names are suggested as you type.
4. Enter the value.

![Request tab with rows that set, append, and remove headers](../../../assets/screenshots/request-headers.png)

The change applies as soon as you type. There's no save button.

Use the switch at the start of a row to turn that header off without deleting it.

## Remove a header

Leave the value empty to remove the header from the request or response. The row shows **Removes header**.

To send the header with an empty value instead, open the row's **⋯** menu and check **Send empty value**.

## Append instead of replace

By default a row replaces any existing value. To add to the existing value instead, open the row's **⋯** menu and check **Append to existing value**.

Response headers can always be appended to. Browsers only allow appending to some request headers, such as `Accept`, `Cookie`, `User-Agent`, and `X-Forwarded-For`. For other request headers the row replaces the value and shows **Replaces: can't append to this header**.

## Presets for response headers

![Response tab with a Presets menu next to the add button](../../../assets/screenshots/response-headers.png)

The **Response** tab has a **Presets** menu next to **+ Add response header**. A preset adds ready-made rows, labelled with the preset's name in their comment. After that they're ordinary rows you can edit, turn off, or delete.

- **Remove CSP** removes `Content-Security-Policy` and `Content-Security-Policy-Report-Only`, so the page can load and run scripts, styles, and other resources from anywhere.
- **Replace CSP** adds a `Content-Security-Policy` row that allows everything. Edit its value to write your own policy.
- **Allow framing** removes `X-Frame-Options` and `Content-Security-Policy`, so other sites can show the page in a frame.
- **Allow CORS** sets `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods`, `Access-Control-Allow-Headers`, and `Access-Control-Expose-Headers` to `*`, so any site's scripts can call the server and read its responses. Browsers don't accept `*` for requests that send cookies or other credentials. For those, change `Access-Control-Allow-Origin` to the calling site's origin, such as `http://localhost:3000`, and add `Access-Control-Allow-Credentials: true`.

Rows that are already in the list aren't added again. Once all of a preset's rows are in the list and turned on, the menu marks it **Added**.

Browsers only let extensions set or remove a whole header, so presets can't change one directive, such as `script-src`, while keeping the rest of the page's policy. **Replace CSP** swaps in your policy for the page's entire policy.

Profiles imported from ModHeader with CSP changes get one `Content-Security-Policy` row that combines their directives. It replaces the page's whole policy instead of editing single directives, so check that it still does what you need.

## Organize rows

Open a row's **⋯** menu to:

- **Add comment** to note what the header is for.
- **Duplicate** the row.
- **Move up** or **Move down**. You can also drag the handle at the start of the row.
- **Delete** the row. A notice lets you **Undo** for a few seconds.

If several rows set the same header, the lowest row in the list wins. Header names aren't case-sensitive, so `x-debug` and `X-Debug` count as the same header.

`Set-Cookie` response headers are the exception, because each one sets a separate cookie, so every row is used. If any of them replaces the header (append off) or removes it (empty value), the site's own cookies are dropped and only your rows' cookies are set. To set cookies with their options in one place, use [Set cookies](/surfheader/guides/cookies/#set-a-cookie).

## Rows that are ignored

A row is skipped, and marked with a warning, when:

- The name contains characters headers can't use. Names can contain letters, digits, and ``!#$%&'*+-.^_`|~``.
- The value contains a line break.
