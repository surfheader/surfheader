# Docs screenshots

Browsers block automation on extension pages, so this serves the real extension UI from `src/` as a plain web page. The extension APIs are replaced with WXT's in-memory fake, and the profiles come from `fixtures.ts`.

```sh
pnpm screenshots   # http://localhost:4400
```

Query options:

- `?theme=dark` for the dark theme (light by default)
- `?layout=page` for the full-page view (the popup by default)
- `?access=missing` to show the site access banner
- `?sync=on` to show sync turned on
- `?sync=conflict` to show a sync conflict

Reloading resets the demo data. Transitions are turned off so screenshots show final states.

Capture the `#root` element (the popup is 640 × 520) at 2× and save it to `docs/src/assets/screenshots/`. The guides reference these filenames:

| File                        | Shows                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| `request-headers.png`       | Default view                                                                               |
| `response-headers.png`      | **Response** tab                                                                           |
| `cookies.png`               | **Cookies** tab                                                                            |
| `cookies-set.png`           | **Cookies** tab, options open on the second set cookie, scrolled to the bottom             |
| `redirects.png`             | **URL** tab, top                                                                           |
| `query-parameters.png`      | **URL** tab, scrolled to the bottom                                                        |
| `filters-urls.png`          | **Filters** tab, top                                                                       |
| `filters-sites.png`         | **Filters** tab, **+ Add site** with `app.example.com`, scrolled to **Only requests from** |
| `filters-types-methods.png` | **Filters** tab, scrolled to **Request types**                                             |
| `filters-tabs.png`          | **Filters** tab, scrolled to **Tabs, windows, and groups**                                 |
| `filters-time.png`          | **Filters** tab, scrolled to the bottom                                                    |
| `settings.png`              | **Settings**                                                                               |
| `site-access.png`           | `?access=missing`                                                                          |
| `sync.png`                  | `?sync=on`, **Settings**, top                                                              |
| `sync-conflict.png`         | `?sync=conflict`                                                                           |
