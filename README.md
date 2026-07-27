# zach7036.github.io

The user site for [github.com/zach7036](https://github.com/zach7036) — a small landing page at
the root of the domain.

It exists mostly for three technical reasons, all of which only work from the **host root** and
so cannot be served from a project site:

1. **`favicon.ico`** — search engines associate favicons with the host, not the path, so this is
   what puts an icon next to `zach7036.github.io/...` results, including
   [BirdNET-Pi Enhanced](https://zach7036.github.io/BirdNET-Pi-Enhanced-Version/).
2. **`robots.txt`** — only honored at the host root. It points crawlers at both sitemaps.
3. **`404.html`** — replaces GitHub's generic "Site not found" page for unmatched paths.

Plain static HTML, no build step; `.nojekyll` tells Pages to serve the files as-is. Styles are
inlined because it's one page.

Publishes from `main` at root.
