# Firefox Add-ons (AMO) listing

Fields for the listing in the [AMO Developer Hub](https://addons.mozilla.org/developers/), for add-on `surfheader@jimmymultani.com`. SurfHeader is unlisted on AMO until #57 moves it to the listed channel.

## Describe add-on

**Name:** SurfHeader

**Add-on URL:** `surfheader`, for https://addons.mozilla.org/firefox/addon/surfheader/.

**Summary** (250 characters at most):

```text
Modify HTTP request and response headers, cookies, redirects, and query parameters for local development. Group changes into profiles, filter them by URL, tab, window, or tab group, and sync them through your Firefox account. No telemetry.
```

**Description:**

```text
SurfHeader changes the HTTP requests your browser makes, for local development and testing. Group your changes into profiles and switch between them from the toolbar:

• Request and response headers: set, append to, or remove headers.
• Cookies: send extra cookies with requests, or set cookies in the browser from responses.
• Redirects: send requests from one URL to another, by prefix or regular expression.
• Query parameters: set, replace, or remove URL query parameters, optionally only when the URL already has them.
• Presets: remove or replace the Content Security Policy, allow framing, or allow CORS in one click.
• Filters: limit a profile to certain URLs, sites, request types, or methods; to chosen tabs, windows, or tab groups; or have it switch itself off after a set time.
• Always-on profiles, drag to reorder, and a badge showing how many changes are active.
• Pause everything from the toolbar menu or with Alt+Shift+P.
• Sync profiles between your computers through your Firefox account (off until you turn it on).
• Import and export profiles as JSON. Imports profiles exported from ModHeader.

Private by design:
• No SurfHeader accounts or servers, no telemetry, and no remote code.
• The extension makes no network requests of its own. Sync uses Firefox's own sync storage.
• Changes are applied with Firefox's declarativeNetRequest API, so SurfHeader never reads your traffic.

SurfHeader is open source: https://github.com/surfheader/surfheader
Guides: https://surfheader.github.io/surfheader/
```

**Categories:** Web Development.

**Tags:** `developer tools`, `http headers`, `cookies`, `redirect`, `cors`.

**Support website:** https://github.com/surfheader/surfheader/issues

**Homepage:** https://surfheader.github.io/surfheader/

**License:** MIT License.

**Privacy policy:** https://surfheader.github.io/surfheader/privacy/. If AMO asks for the policy text instead of a link, paste that page's text.

## Images

- Icon: 128×128, from `assets/icon/`.
- Screenshots: from `docs/src/assets/screenshots/`, with captions.

## Notes

- Searching AMO for "SurfHeader" also finds an unrelated 2019 add-on, **Firefox Surf Header** (`firefox-surf-header`). Keep the name and summary specific so the two aren't confused.
- Listed versions can't set `gecko.update_url`, and Mozilla reviews them before they're public (#57).
