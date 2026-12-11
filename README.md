# Nav Clip Check

Find header and navigation controls cut off at narrow viewport widths. The checker measures each link and button against the viewport and its horizontally clipping containers. It can catch a missing edge of a button even when the page has no horizontal scrollbar.

## Run it

Install Node.js 20 or newer. From the project folder, install the dependencies and Chromium.

```sh
npm ci
npx playwright install chromium
```

If Google Chrome is already installed, you can skip the browser download and run commands with `NAV_CLIP_BROWSER_CHANNEL=chrome`.

Pass one or more pages. The defaults are 390, 768 and 1440 CSS pixels.

```sh
node cli.js https://example.com/about https://example.com/projects
```

The checker looks for links and buttons inside `header`, `nav`, and `[role="navigation"]`. Pass a CSS selector for a site that uses different markup. Add `--json` to consume the report in another tool.

```sh
node cli.js http://localhost:3000 --widths 320,390,768 --selector '.site-nav a, .site-nav button' --json
```

Each finding includes the control label, its link target when available, the clipped width, and a clipping container or the viewport. The command exits with `0` when all checks pass, `1` when controls are clipped, and `2` when a page could not be checked.

The check covers the initial rendered state in headless Chromium. It does not open menus or scroll navigation strips. Narrow the selector to omit intentionally scrolling controls. Findings are a starting point for manual review, especially with transformed elements or controls that wrap onto multiple lines.

Run `npm test` after installing Chromium to check the detector against controlled pages.

[MIT license](LICENSE)
