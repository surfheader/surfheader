# Chrome Web Store listing

Fields from the [developer dashboard](https://chrome.google.com/webstore/devconsole), tab by tab. The listing for item `aholpkmlpnnmkikdgjoceckjiekidofn`.

## Store listing

**Description** (plain text, paste as is):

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
• Sync profiles between your computers through your Google account (off until you turn it on).
• Import and export profiles as JSON. Imports profiles exported from ModHeader.

Private by design:
• No SurfHeader accounts or servers, no telemetry, and no remote code.
• The extension makes no network requests of its own. Sync uses Chrome's own sync storage.
• Changes are applied with Chrome's declarativeNetRequest API, so SurfHeader never reads your traffic.

SurfHeader is open source: https://github.com/surfheader/surfheader
Guides: https://surfheader.github.io/surfheader/
```

**Category:** Developer Tools.

**Language:** English.

**Graphic assets:**

- Store icon: 128×128, from `assets/icon/`.
- Screenshots: up to five, 1280×800.
- Small promo tile (optional): 440×280. Items without one are shown after items that have one.

**Additional fields:**

- Homepage URL: https://surfheader.github.io/surfheader/
- Support URL: https://github.com/surfheader/surfheader/issues

## Privacy

**Single purpose:**

```text
SurfHeader modifies the HTTP request and response headers, cookies, and URLs of the requests the browser makes, using rules the user sets up, for web development and testing.
```

**Permission justifications:**

| Permission                   | Justification                                                                                               |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `declarativeNetRequest`      | Applies the user's header, cookie, and redirect rules to requests. This is the extension's single purpose.  |
| `storage`                    | Saves the user's profiles and settings, and syncs profiles through Chrome sync when the user turns sync on. |
| `contextMenus`               | Adds a "Pause header changes" item to the toolbar button's menu.                                            |
| `alarms`                     | Switches a profile off when its time limit runs out.                                                        |
| Host permission `<all_urls>` | Rules can apply to any site the user chooses, and Chrome needs host access to modify headers on a site.     |
| `tabGroups` (optional)       | Requested only when the user limits a profile to a tab group, to list groups and match them by name.        |

**Remote code:** No, I am not using remote code.

**Data usage:** collects none of the listed kinds of user data. Certify all three statements (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** https://surfheader.github.io/surfheader/privacy/

## Distribution

**Visibility:** Public. Switch it by hand in the dashboard the first time, then publish. The API can't publish until the new visibility has been published once (#57).
